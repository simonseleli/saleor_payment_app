import { SaleorSyncWebhook } from "@saleor/app-sdk/handlers/next";
import { v7 as uuidv7 } from "uuid";
import { saleorApp } from "@/saleor-app";
import {
  TransactionRefundRequestedDocument,
  TransactionRefundRequestedEventFragment,
} from "@/generated/graphql";
import { createLogger } from "@/lib/logger/create-logger";
import {
  RefundRequestedResponse,
  refundRequestedInputSchema,
} from "@/modules/validation/refund-webhook";
import { TransactionRefundChecker } from "@/modules/transaction/transaction-refund-checker";
import { getZodErrorMessage } from "@/lib/zod-error";
import { getTransactionActions } from "@/lib/transaction-actions";
import { AppUrlGenerator } from "@/modules/url/app-url-generator";
import { wrapWithLoggerContext } from "@/lib/logger/logger-context";
import { withOtel } from "@/lib/otel/otel-wrapper";
import { loggerContext } from "@/logger-context";
import braintree from "braintree";

export const transactionRefundRequestedWebhook =
  new SaleorSyncWebhook<TransactionRefundRequestedEventFragment>({
    name: "Transaction Refund Requested",
    webhookPath: "api/webhooks/transaction-refund-requested",
    event: "TRANSACTION_REFUND_REQUESTED",
    apl: saleorApp.apl,
    query: TransactionRefundRequestedDocument,
  });

export default wrapWithLoggerContext(
  withOtel(
    transactionRefundRequestedWebhook.createHandler(async (req, res, ctx) => {
      const logger = createLogger("transaction-refund-requested");
      const { payload } = ctx;
      const { amount } = payload.action;

      const transactionRefundChecker = new TransactionRefundChecker();

      logger.debug("Received webhook", { payload });
      logger.debug("Transaction object in payload", { transaction: payload.transaction });

      const payloadResult = refundRequestedInputSchema.safeParse(payload);

      if (payloadResult.error) {
        logger.warn("Data received from Saleor didn't pass validation", {
          error: payloadResult.error,
        });

        const failureResponse: RefundRequestedResponse = {
          pspReference: uuidv7(),
          result: "REFUND_FAILURE",
          message: getZodErrorMessage(payloadResult.error),
          actions: getTransactionActions("REFUND_FAILURE"),
          amount,
        };

        logger.info("Returning error response from Saleor", { response: failureResponse });

        return res.status(200).json(failureResponse);
      }

      const parsedPayload = payloadResult.data;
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
        const errorResponse: RefundRequestedResponse = {
          pspReference: uuidv7(),
          result: "REFUND_FAILURE",
          message: `Missing environment variables: ${missingEnvVars.join(", ")}`,
          actions: [],
          amount,
        };
        return res.status(200).json(errorResponse);
      }

      // Get original transaction ID
      const originalPspReference = parsedPayload.transaction.pspReference;
      if (!originalPspReference) {
        logger.warn("Missing original pspReference", { transaction: parsedPayload.transaction });
        const errorResponse: RefundRequestedResponse = {
          pspReference: uuidv7(),
          result: "REFUND_FAILURE",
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
        const result = await gateway.transaction.refund(originalPspReference, amount.toString());

        if (!result.success) {
          logger.warn("Braintree refund failed", { message: result.message });
          const errorMessage = result.message || "Refund failed";
          const failureResponse: RefundRequestedResponse = {
            pspReference: uuidv7(),
            result: "REFUND_FAILURE",
            message: errorMessage,
            actions: [],
            amount,
          };
          logger.info("Returning failure response to Saleor", { response: failureResponse });
          return res.status(200).json(failureResponse);
        }

        logger.info("Braintree refund processed successfully", { refundId: result.transaction.id });

        const successResponse: RefundRequestedResponse = {
          pspReference: result.transaction.id,
          result: "REFUND_SUCCESS",
          message: "Refund processed successfully",
          actions: transactionRefundChecker.checkIfAnotherRefundIsPossible(
            amount,
            payload.transaction?.chargedAmount
          )
            ? ["REFUND"]
            : [],
          amount,
          externalUrl: urlGenerator.getTransactionDetailsUrl(parsedPayload.transaction.id),
        };

        logger.info("Returning success response to Saleor", { response: successResponse });

        return res.status(200).json(successResponse);
      } catch (error) {
        logger.error("Error processing Braintree refund", { error });
        const errorResponse: RefundRequestedResponse = {
          pspReference: uuidv7(),
          result: "REFUND_FAILURE",
          message: (error as Error).message || "Failed to process refund",
          actions: [],
          amount,
        };
        logger.info("Returning error response to Saleor", { response: errorResponse });
        return res.status(200).json(errorResponse);
      }
    }),
    "/api/webhooks/transaction-refund-requested"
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
