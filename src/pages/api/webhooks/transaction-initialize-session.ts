import { SaleorSyncWebhook } from "@saleor/app-sdk/handlers/next";
import { saleorApp } from "@/saleor-app";
import {
  TransactionEventTypeEnum,
  TransactionFlowStrategyEnum,
  TransactionInitializeSessionDocument,
  TransactionInitializeSessionEventFragment,
} from "@/generated/graphql";
import { v7 as uuidv7 } from "uuid";
import { getTransactionActions } from "@/lib/transaction-actions";
import { createLogger } from "@/lib/logger/create-logger";
import { getZodErrorMessage } from "@/lib/zod-error";
import { dataSchema, ResponseType } from "@/modules/validation/sync-transaction";
import { AppUrlGenerator } from "@/modules/url/app-url-generator";
import { wrapWithLoggerContext } from "@/lib/logger/logger-context";
import { withOtel } from "@/lib/otel/otel-wrapper";
import { loggerContext } from "@/logger-context";
import braintree from "braintree"; 

export const transactionInitializeSessionWebhook = new SaleorSyncWebhook<TransactionInitializeSessionEventFragment>({
  name: "Transaction Initialize Session",
  webhookPath: "api/webhooks/transaction-initialize-session",
  event: "TRANSACTION_INITIALIZE_SESSION",
  apl: saleorApp.apl,
  query: TransactionInitializeSessionDocument,
});

export default wrapWithLoggerContext(
  withOtel(
    transactionInitializeSessionWebhook.createHandler(async (req, res, ctx) => {
      const logger = createLogger("transaction-initialize-session");
      const { payload } = ctx;
      const { actionType, amount } = payload.action;

      logger.debug("Received webhook", { payload });
      logger.info({payload})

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

      // Data Validation with Zod dataschema defined
      const rawEventData = payload.data;
      const dataResult = dataSchema.safeParse(rawEventData);

      // If error occurs
      if (dataResult.error) {
        logger.warn("Invalid data field received in notification", { error: dataResult.error });

        const errorResponse: ResponseType = {
          pspReference: uuidv7(),
          result: actionType === TransactionFlowStrategyEnum.Charge ? "CHARGE_FAILURE" : "AUTHORIZATION_FAILURE",
          message: getZodErrorMessage(dataResult.error),
          amount,
          actions: [],
          data: { exception: true },
        };

        logger.info("Returning error response to Saleor", { response: errorResponse });

        return res.status(200).json(errorResponse);
      }

      // If no errors, assigning our dataResults into zod datachema format
      const data = dataResult.data;

      logger.info("Parsed data field from notification", { data });

      // Initiating URL (for success redirect)
      const urlGenerator = new AppUrlGenerator(ctx.authData);

      // Initialize Braintree gateway
      const gateway = new braintree.BraintreeGateway({
        environment: braintree.Environment[process.env.BRAINTREE_ENVIRONMENT || "Sandbox"],
        merchantId: process.env.BRAINTREE_MERCHANT_ID!,
        publicKey: process.env.BRAINTREE_PUBLIC_KEY!,
        privateKey: process.env.BRAINTREE_PRIVATE_KEY!,
      });

      // Nonce checking, throws if is missing
      try {
        if (!data.nonce) {
          throw new Error("Missing payment nonce. Ensure valid card details were submitted.");
        }

        // prepares params for Braintree's transaction.sale() API
        const submitForSettlement = actionType === TransactionFlowStrategyEnum.Charge;
        const saleParams = {
          amount: amount.toString(),
          paymentMethodNonce: data.nonce,
          deviceData: data.deviceData || undefined,
          options: {
            submitForSettlement,
            threeDSecure: { required: false }, // i can set true to enable 3DS threeDSecure
          },
        };

        // Executes the sale() API
        const result = await gateway.transaction.sale(saleParams);

        // Handling Braintree sale() API Failure
        if (!result.success) {
          logger.warn("Braintree transaction processing failed", { message: result.message });
          const errorMessage = result.message || "Transaction failed";

          // catches post-sale() failures (e.g., declined card, risk block, insufficient funds)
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

        // Handling Braintree sale() Success
        // runs when result.success: true (e.g., card approved, funds held/charged)
        const successResult = submitForSettlement ? "CHARGE_SUCCESS" : "AUTHORIZATION_SUCCESS";
        logger.info("Braintree transaction processed successfully", { transactionId: result.transaction.id });
        const successResponse: ResponseType = {
          pspReference: result.transaction.id, // Real Braintree transaction ID
          result: successResult,
          message: "Transaction processed successfully",
          actions: getTransactionActions(successResult as TransactionEventTypeEnum),
          amount,
          externalUrl: urlGenerator.getTransactionDetailsUrl(payload.transaction.id),
        };
        logger.info("Returning response to Saleor", { response: successResponse });
        return res.status(200).json(successResponse);

      } catch (error) {
        logger.error("Error processing Braintree transaction", { error });
        const errorResponse: ResponseType = {
          pspReference: uuidv7(),
          result: actionType === TransactionFlowStrategyEnum.Charge ? "CHARGE_FAILURE" : "AUTHORIZATION_FAILURE",
          message: (error as Error).message || "Failed to process transaction",
          amount,
          actions: [],
          data: { exception: true },
        };
        logger.info("Returning error response to Saleor", { response: errorResponse });
        return res.status(200).json(errorResponse);
      }
    }),
    "/api/webhooks/transaction-initialize-session"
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
