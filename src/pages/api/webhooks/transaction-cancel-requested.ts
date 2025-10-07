import { SaleorSyncWebhook } from "@saleor/app-sdk/handlers/next";
import { v7 as uuidv7 } from "uuid";
import { saleorApp } from "@/saleor-app";
import {
  TransactionCancelRequestedDocument,
  TransactionCancelRequestedEventFragment,
} from "@/generated/graphql";
import {
  CancelationRequestedResponse,
  cancelationRequestedInputSchema,
} from "@/modules/validation/cancel-webhook";
import { getZodErrorMessage } from "@/lib/zod-error";
import { getTransactionActions } from "@/lib/transaction-actions";
import { AppUrlGenerator } from "@/modules/url/app-url-generator";
import { createLogger } from "@/lib/logger/create-logger";
import { wrapWithLoggerContext } from "@/lib/logger/logger-context";
import { withOtel } from "@/lib/otel/otel-wrapper";
import { loggerContext } from "@/logger-context";
import braintree from "braintree";

export const transactionCancelationRequestedWebhook =
  new SaleorSyncWebhook<TransactionCancelRequestedEventFragment>({
    name: "Transaction Cancelation Requested",
    webhookPath: "api/webhooks/transaction-cancel-requested",
    event: "TRANSACTION_CANCELATION_REQUESTED",
    apl: saleorApp.apl,
    query: TransactionCancelRequestedDocument,
  });

export default wrapWithLoggerContext(
  withOtel(
    transactionCancelationRequestedWebhook.createHandler(async (req, res, ctx) => {
      const logger = createLogger("transaction-cancelation-requested");
      const { payload } = ctx;

      logger.debug("Received webhook", { payload });

      const payloadResult = cancelationRequestedInputSchema.safeParse(payload);

      if (payloadResult.error) {
        logger.warn("Data received from Saleor didn't pass validation", {
          error: payloadResult.error,
        });

        const failureResponse: CancelationRequestedResponse = {
          pspReference: uuidv7(),
          result: "CANCEL_FAILURE",
          message: getZodErrorMessage(payloadResult.error),
          actions: getTransactionActions("CANCEL_FAILURE"),
          amount: 0,
        };

        logger.info("Returning error response to Saleor", { response: failureResponse });

        return res.status(200).json(failureResponse);
      }

      const parsedPayload = payloadResult.data;
      const amount = parsedPayload.transaction.authorizedAmount.amount;
      const urlGenerator = new AppUrlGenerator(ctx.authData);

      // Validate environment variables
      const requiredEnvVars = [
        "BRAINTREE_ENVIRONMENT",
        "BRAINTREE_MERCHANT_ID",
        "BRAINTREE_PUBLIC_KEY",
        "BRAINTREE_PRIVATE_KEY",
      ];
      const missingEnvVars = requiredEnvVars.filter((envVar) => !process.env[envVar]);
      if (missingEnvVars.length > 0) {
        logger.error("Missing environment variables", { missing: missingEnvVars });
        const errorResponse: CancelationRequestedResponse = {
          pspReference: uuidv7(),
          result: "CANCEL_FAILURE",
          message: `Missing environment variables: ${missingEnvVars.join(", ")}`,
          actions: [],
          amount,
        };
        return res.status(200).json(errorResponse);
      }

      // Get original transaction ID
      const originalPspReference = parsedPayload.transaction.pspReference;
      if (!originalPspReference) {
        logger.warn("Missing original pspReference");
        const errorResponse: CancelationRequestedResponse = {
          pspReference: uuidv7(),
          result: "CANCEL_FAILURE",
          message: "Missing original transaction reference",
          actions: [],
          amount,
        };
        return res.status(200).json(errorResponse);
      }

      // Initialize Braintree gateway
      const gateway = new braintree.BraintreeGateway({
        environment: braintree.Environment[process.env.BRAINTREE_ENVIRONMENT || "Sandbox"],
        merchantId: process.env.BRAINTREE_MERCHANT_ID!,
        publicKey: process.env.BRAINTREE_PUBLIC_KEY!,
        privateKey: process.env.BRAINTREE_PRIVATE_KEY!,
      });

      try {
        const result = await gateway.transaction.void(originalPspReference);

        if (!result.success) {
          logger.warn("Braintree transaction void failed", { message: result.message });
          const errorMessage = result.message || "Transaction void failed";
          const failureResponse: CancelationRequestedResponse = {
            pspReference: uuidv7(),
            result: "CANCEL_FAILURE",
            message: errorMessage,
            actions: [],
            amount,
          };
          logger.info("Returning failure response to Saleor", { response: failureResponse });
          return res.status(200).json(failureResponse);
        }

        logger.info("Braintree transaction voided successfully", { transactionId: result.transaction.id });

        const successResponse: CancelationRequestedResponse = {
          pspReference: result.transaction.id,
          result: "CANCEL_SUCCESS",
          message: "Transaction cancelled successfully",
          actions: getTransactionActions("CANCEL_SUCCESS"),
          amount,
          externalUrl: urlGenerator.getTransactionDetailsUrl(parsedPayload.transaction.id),
        };

        logger.info("Returning success response to Saleor", { response: successResponse });

        return res.status(200).json(successResponse);
      } catch (error) {
        logger.error("Error processing Braintree transaction void", { error });
        const errorResponse: CancelationRequestedResponse = {
          pspReference: uuidv7(),
          result: "CANCEL_FAILURE",
          message: (error as Error).message || "Failed to process transaction cancellation",
          actions: [],
          amount,
        };
        logger.info("Returning error response to Saleor", { response: errorResponse });
        return res.status(200).json(errorResponse);
      }
    }),
    "/api/webhooks/transaction-cancel-requested"
  ),
  loggerContext
);

/**
 * Disable body parser for this endpoint, so signature can be verified
 */
export const config = {
  api: {
    bodyParser: false,
  },
};
