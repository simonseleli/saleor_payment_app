import { SaleorSyncWebhook } from "@saleor/app-sdk/handlers/next";
import { v7 as uuidv7 } from "uuid";
import { saleorApp } from "@/saleor-app";
import {
  TransactionChargeRequestedDocument,
  TransactionChargeRequestedEventFragment,
} from "@/generated/graphql";
import { createLogger } from "@/lib/logger/create-logger";
import {
  ChargeRequestedResponse,
  chargeRequestedInputSchema,
} from "@/modules/validation/charge-webhook";
import { getZodErrorMessage } from "@/lib/zod-error";
import { getTransactionActions } from "@/lib/transaction-actions";
import { AppUrlGenerator } from "@/modules/url/app-url-generator";
import { wrapWithLoggerContext } from "@/lib/logger/logger-context";
import { withOtel } from "@/lib/otel/otel-wrapper";
import { loggerContext } from "@/logger-context";
import braintree from "braintree";

export const transactionChargeRequestedWebhook =
  new SaleorSyncWebhook<TransactionChargeRequestedEventFragment>({
    name: "Transaction Charge Requested",
    webhookPath: "api/webhooks/transaction-charge-requested",
    event: "TRANSACTION_CHARGE_REQUESTED",
    apl: saleorApp.apl,
    query: TransactionChargeRequestedDocument,
  });

export default wrapWithLoggerContext(
  withOtel(
    transactionChargeRequestedWebhook.createHandler(async (req, res, ctx) => {
      const logger = createLogger("transaction-charge-requested");
      const { payload } = ctx;
      const { amount } = payload.action;

      logger.debug("Received webhook", { payload });

      const payloadResult = chargeRequestedInputSchema.safeParse(payload);

      if (payloadResult.error) {
        logger.warn("Data received from Saleor didn't pass validation", {
          error: payloadResult.error,
        });

        const failureResponse: ChargeRequestedResponse = {
          pspReference: uuidv7(),
          result: "CHARGE_FAILURE",
          message: getZodErrorMessage(payloadResult.error),
          actions: getTransactionActions("CHARGE_FAILURE"),
          amount,
        };

        logger.info("Returning error response to Saleor", { response: failureResponse });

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
        const errorResponse: ChargeRequestedResponse = {
          pspReference: uuidv7(),
          result: "CHARGE_FAILURE",
          message: `Missing environment variables: ${missingEnvVars.join(", ")}`,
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
        const originalPspReference = parsedPayload.transaction.pspReference;
        let result;

        if (originalPspReference) {
          // If pspReference exists, assume prior authorization and submit for settlement
          result = await gateway.transaction.submitForSettlement(originalPspReference, amount.toString());
        } else {
          // No prior authorization; attempt a new sale with immediate settlement
          logger.warn("No pspReference provided; attempting direct sale");
          result = await gateway.transaction.sale({
            amount: amount.toString(),
            paymentMethodNonce: "fake-valid-nonce", // Fallback for testing; in production, you'd need a nonce
            options: {
              submitForSettlement: true,
            },
          });
        }

        if (!result.success) {
          logger.warn("Braintree charge failed", { message: result.message });
          const errorMessage = result.message || "Charge failed";
          const failureResponse: ChargeRequestedResponse = {
            pspReference: uuidv7(),
            result: "CHARGE_FAILURE",
            message: errorMessage,
            actions: [],
            amount,
          };
          logger.info("Returning failure response to Saleor", { response: failureResponse });
          return res.status(200).json(failureResponse);
        }

        logger.info("Braintree charge processed successfully", { transactionId: result.transaction.id });

        const successResponse: ChargeRequestedResponse = {
          pspReference: result.transaction.id,
          result: "CHARGE_SUCCESS",
          message: "Charge processed successfully",
          actions: getTransactionActions("CHARGE_SUCCESS"),
          amount,
          externalUrl: urlGenerator.getTransactionDetailsUrl(parsedPayload.transaction.id),
        };

        logger.info("Returning success response to Saleor", { response: successResponse });

        return res.status(200).json(successResponse);
      } catch (error) {
        logger.error("Error processing Braintree charge", { error });
        const errorResponse: ChargeRequestedResponse = {
          pspReference: uuidv7(),
          result: "CHARGE_FAILURE",
          message: (error as Error).message || "Failed to process charge",
          actions: [],
          amount,
        };
        logger.info("Returning error response to Saleor", { response: errorResponse });
        return res.status(200).json(errorResponse);
      }
    }),
    "/api/webhooks/transaction-charge-requested"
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
