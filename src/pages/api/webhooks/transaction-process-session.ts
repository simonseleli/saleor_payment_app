import { SaleorSyncWebhook } from "@saleor/app-sdk/handlers/next";
import { v7 as uuidv7 } from "uuid";
import { saleorApp } from "@/saleor-app";
import {
  TransactionEventTypeEnum,
  TransactionFlowStrategyEnum,
  TransactionProcessSessionDocument,
  TransactionProcessSessionEventFragment,
} from "@/generated/graphql";
import { createLogger } from "@/lib/logger/create-logger";
import { dataSchema, ResponseType } from "@/modules/validation/sync-transaction";
import { getZodErrorMessage } from "@/lib/zod-error";
import { getTransactionActions } from "@/lib/transaction-actions";
import { AppUrlGenerator } from "@/modules/url/app-url-generator";
import { wrapWithLoggerContext } from "@/lib/logger/logger-context";
import { withOtel } from "@/lib/otel/otel-wrapper";
import { loggerContext } from "@/logger-context";
import braintree from "braintree";

export const transactionProcessSessionWebhook =
  new SaleorSyncWebhook<TransactionProcessSessionEventFragment>({
    name: "Transaction Process Session",
    webhookPath: "api/webhooks/transaction-process-session",
    event: "TRANSACTION_PROCESS_SESSION",
    apl: saleorApp.apl,
    query: TransactionProcessSessionDocument,
  });

export default wrapWithLoggerContext(
  withOtel(
    transactionProcessSessionWebhook.createHandler(async (req, res, ctx) => {
      const logger = createLogger("transaction-process-session");
      const { payload } = ctx;
      const { actionType, amount } = payload.action;

      logger.debug("Received webhook", { payload });

      // Validate environment variables (added for consistency with initialize-session)
      const requiredEnvVars = [
        "BRAINTREE_ENVIRONMENT",
        "BRAINTREE_MERCHANT_ID",
        "BRAINTREE_PUBLIC_KEY",
        "BRAINTREE_PRIVATE_KEY",
      ];
      const missingEnvVars = requiredEnvVars.filter((envVar) => !process.env[envVar]);
      if (missingEnvVars.length > 0) {
        logger.error("Missing environment variables", { missing: missingEnvVars });
        return res.status(200).json({
          pspReference: uuidv7(),
          result: actionType === TransactionFlowStrategyEnum.Charge 
              ? "CHARGE_FAILURE" 
              : "AUTHORIZATION_FAILURE",
          message: `Missing environment variables: ${missingEnvVars.join(", ")}`,
          amount,
          actions: [],
          data: { exception: true },
        } as ResponseType);
      }

      const rawEventData = payload.data;
      const dataResult = dataSchema.safeParse(rawEventData);

      if (dataResult.error) {
        logger.warn("Invalid data field received in notification", { error: dataResult.error });

        const errorResponse: ResponseType = {
          pspReference: uuidv7(),
          result:
            actionType === TransactionFlowStrategyEnum.Charge
              ? "CHARGE_FAILURE"
              : "AUTHORIZATION_FAILURE",
          message: getZodErrorMessage(dataResult.error),
          amount,
          actions: [],
          data: {
            exception: true,
          },
        };

        logger.info("Returning error response to Saleor", { response: errorResponse });

        return res.status(200).json(errorResponse);
      }

      const data = dataResult.data;
      const nonce = data.nonce; // Expect nonce from client if 3DS or additional verification
      const urlGenerator = new AppUrlGenerator(ctx.authData);

      // Initialize Braintree gateway
      const gateway = new braintree.BraintreeGateway({
        environment: braintree.Environment[process.env.BRAINTREE_ENVIRONMENT || "Sandbox"],
        merchantId: process.env.BRAINTREE_MERCHANT_ID,
        publicKey: process.env.BRAINTREE_PUBLIC_KEY,
        privateKey: process.env.BRAINTREE_PRIVATE_KEY,
      });

      try {
        if (!nonce) {
          throw new Error("Missing payment nonce in data for processing");
        }

      // Check for existing transaction to prevent duplicates
      const idempotencyKey = payload.metadata?.orderId || payload.transaction.id;
      try {
        const existingTx = await gateway.transaction.find(idempotencyKey); // Query Braintree
        logger.info("Found existing transaction", { transactionId: existingTx.id });
        return res.status(200).json({
          pspReference: existingTx.id,
          result: existingTx.status === "settled" ? "CHARGE_SUCCESS" : "AUTHORIZATION_SUCCESS",
          message: "Transaction already processed",
          actions: getTransactionActions(existingTx.status === "settled" ? "CHARGE_SUCCESS" : "AUTHORIZATION_SUCCESS"),
          amount,
          externalUrl: urlGenerator.getTransactionDetailsUrl(payload.transaction.id),
          data: { braintreeStatus: existingTx.status },
        } as ResponseType);
      } catch (error) {
        if (error.message.includes("not found")) {
          // No existing same transaction - proceed with sale()
          logger.debug("No existing transaction found, proceeding with sale", { idempotencyKey });
        } else {
          throw error; // Unexpected error
        }
      }

        // Handling Braintree sale() Success
        // runs when result.success: true (e.g., card approved, funds held/charged)
        const submitForSettlement = actionType === TransactionFlowStrategyEnum.Charge;
        const result = await gateway.transaction.sale({
          amount: amount.toString(),
          paymentMethodNonce: nonce,
          options: {
            submitForSettlement,
            threeDSecure: { required: false }, // Optionally set to true for re-verification in edge cases
          },
        });

        if (!result.success) {
          logger.warn("Braintree transaction processing failed", { message: result.message });
          const errorMessage = result.message || "Transaction failed";

          // Unified error mapping (aligned with initialize-session for consistency)
          const saleorErrorMessage =
            result.message?.includes("authentication") ? "3D Secure authentication failed" :
            result.message?.includes("card") ? "Invalid card details" :
            errorMessage;

          const errorResponse: ResponseType = {
            pspReference: uuidv7(),
            result: actionType === TransactionFlowStrategyEnum.Charge ? "CHARGE_FAILURE" : "AUTHORIZATION_FAILURE",
            message: saleorErrorMessage,
            amount,
            actions: [],
            data: { braintreeError: result.message },
          };

          logger.info("Returning error response to Saleor", { response: errorResponse });
          return res.status(200).json(errorResponse);
        }

        const successResult = submitForSettlement ? "CHARGE_SUCCESS" : "AUTHORIZATION_SUCCESS";
        logger.info("Braintree transaction processed successfully", { transactionId: result.transaction.id });
        const successResponse: ResponseType = {
          pspReference: result.transaction.id,
          result: successResult,
          message: "Transaction processed successfully",
          actions: getTransactionActions(successResult as TransactionEventTypeEnum),
          amount,
          externalUrl: urlGenerator.getTransactionDetailsUrl(payload.transaction.id),
          data: { braintreeStatus: result.transaction.status },
        };
        logger.info("Returning response to Saleor", { response: successResponse });
        return res.status(200).json(successResponse);
      } catch (error) {
        logger.error("Error processing Braintree transaction", { error });
        return res.status(200).json({
          pspReference: uuidv7(),
          result: `${actionType}_FAILURE`,
          message: (error as Error).message || "Unknown error during processing",
          amount,
          actions: [],
          data: { exception: true },
        } as ResponseType);
      }
    }),
    "/api/webhooks/transaction-process-session"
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
