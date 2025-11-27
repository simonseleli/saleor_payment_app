// POINT TO NOTE

// I DONT USE PAYMENT_GATEWAY_INITIALIZE_SESSION BECAUSE I'M USING BRAIN_TREE_CLIENT_TOKEN, that handles client token generation

// The setup i'm using is based on Saleor's Transactions API, which handles payments through synchronous webhooks like `TRANSACTION_INITIALIZE_SESSION` 
// (for starting the payment) and `TRANSACTION_PROCESS_SESSION` (for handling any follow-up actions, such as completing a 3D Secure challenge if required). 
// This is a valid and modern approach in Saleor for building payment apps, as it provides flexibility for custom flows while abstracting much of the complexity.


// My app works without the `PAYMENT_GATEWAY_INITIALIZE_SESSION` webhook because:
// - I'm handling client token generation separately via a custom API endpoint (`/api/braintree-client-token`), which the frontend fetches directly to 
// initialize the Braintree Drop-in UI.
// - The transaction initialization (via `transactionInitialize` mutation) receives the payment nonce (generated client-side by the Drop-in) in its `data` field 
// and processes the full sale immediately in the `TRANSACTION_INITIALIZE_SESSION` webhook handler. This completes the charge or authorization in one step, 
// without needing pre-initialization.
// - Saleor's storefront or any custom Flutter app doesn't strictly require the gateway initialization step for this flow, as long as the nonce is valid and 
// the backend can process it.


// import { SaleorSyncWebhook } from "@saleor/app-sdk/handlers/next";
// import { saleorApp } from "@/saleor-app";
// import { PaymentGatewayInitializeSessionDocument } from "@/generated/graphql";
// import { createLogger } from "@/lib/logger/create-logger";
// import { wrapWithLoggerContext } from "@/lib/logger/logger-context";
// import { withOtel } from "@/lib/otel/otel-wrapper";
// import { loggerContext } from "@/logger-context";
// import braintree from "braintree";

// export const paymentGatewayInitializeSessionWebhook = new SaleorSyncWebhook({
//   name: "Payment Gateway Initialize Session",
//   webhookPath: "api/webhooks/payment-gateway-initialize-session",
//   event: "PAYMENT_GATEWAY_INITIALIZE_SESSION",
//   apl: saleorApp.apl,
//   query: PaymentGatewayInitializeSessionDocument,
// });

// export default wrapWithLoggerContext(
//   withOtel(
//     paymentGatewayInitializeSessionWebhook.createHandler(async (req, res, ctx) => {
//       const logger = createLogger("payment-gateway-initialize-session");
//       const { payload } = ctx;

//       logger.debug("Received webhook", { payload });

//       const requiredEnvVars = [
//         "BRAINTREE_ENVIRONMENT",
//         "BRAINTREE_MERCHANT_ID",
//         "BRAINTREE_PUBLIC_KEY",
//         "BRAINTREE_PRIVATE_KEY",
//       ];
//       const missingEnvVars = requiredEnvVars.filter((envVar) => !process.env[envVar]);
//       if (missingEnvVars.length > 0) {
//         logger.error("Missing environment variables", { missing: missingEnvVars });
//         return res.status(200).json({
//           message: `Missing environment variables: ${missingEnvVars.join(", ")}`,
//           data: {},
//         });
//       }

//       const gateway = new braintree.BraintreeGateway({
//         environment: braintree.Environment[process.env.BRAINTREE_ENVIRONMENT || "Sandbox"],
//         merchantId: process.env.BRAINTREE_MERCHANT_ID!,
//         publicKey: process.env.BRAINTREE_PUBLIC_KEY!,
//         privateKey: process.env.BRAINTREE_PRIVATE_KEY!,
//       });

//       try {
//         const clientToken = await gateway.clientToken.generate({
//           customerId: payload.sourceObject?.user?.id, // Optional: Link to customer
//         });
//         logger.info("Braintree client token generated successfully");
//         return res.status(200).json({
//           data: {
//             clientToken,
//             threeDSecure: true, // Indicate 3DS support
//           },
//         });
//       } catch (error) {
//         logger.error("Error generating Braintree client token", { error });
//         return res.status(200).json({
//           message: (error as Error).message || "Failed to generate client token",
//           data: {},
//         });
//       }
//     }),
//     "/api/webhooks/payment-gateway-initialize-session"
//   ),
//   loggerContext
// );

// export const config = {
//   api: {
//     bodyParser: false,
//   },
// };
