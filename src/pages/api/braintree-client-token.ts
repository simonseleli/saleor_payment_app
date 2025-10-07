import braintree from "braintree";
import { NextApiRequest, NextApiResponse } from "next";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const gateway = new braintree.BraintreeGateway({
    environment: braintree.Environment[process.env.BRAINTREE_ENVIRONMENT || "Sandbox"],
    merchantId: process.env.BRAINTREE_MERCHANT_ID,
    publicKey: process.env.BRAINTREE_PUBLIC_KEY,
    privateKey: process.env.BRAINTREE_PRIVATE_KEY,
  });

  try {
    const response = await gateway.clientToken.generate({});
    return res.status(200).json({ clientToken: response.clientToken });
  } catch (error) {
    console.error("Error generating client token:", error);
    return res.status(500).json({ error: "Failed to generate client token" });
  }
}