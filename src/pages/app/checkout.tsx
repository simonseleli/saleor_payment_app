// pages/checkout.tsx
import { actions, useAppBridge } from "@saleor/app-sdk/app-bridge";
import {
  ArrowRightIcon,
  Box,
  Button,
  Combobox,
  ExternalLinkIcon,
  List,
  Text,
  Toggle,
} from "@saleor/macaw-ui";
import {
  useChannelsListQuery,
  useCompleteCheckoutMutation,
  useCreateCheckoutMutation,
  useInitializeTransactionMutation,
  useProductListQuery,
  useUpdateDeliveryMutation,
} from "@/generated/graphql";
import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";
import dropin from "braintree-web-drop-in";
// import { dataCollector } from "braintree-web/data-collector";

const CheckoutPage = () => {
  const router = useRouter();
  const { appBridge, appBridgeState } = useAppBridge();
  const [channelSlug, setChannelSlug] = useState<string>("");
  const [clientToken, setClientToken] = useState<string | null>(null);
  const [dropInInstance, setDropInInstance] = useState<any>(null);
  const dropInContainerRef = useRef<HTMLDivElement>(null);

  const [{ data: channelsData, fetching: fetchingChannels }] = useChannelsListQuery();
  const [{ data: productsData, fetching: fetchingProducts }] = useProductListQuery({
    pause: channelSlug === "",
    variables: { channelSlug },
  });
  const [checkoutCreateResult, checkoutCreateExecute] = useCreateCheckoutMutation();

  const [deliveryUpdateResult, deliveryUpdateExecute] = useUpdateDeliveryMutation();
  const [transactionInitializeResult, transactionInitializeExecute] = useInitializeTransactionMutation();
  const [completeCheckoutResult, completeCheckoutExecute] = useCompleteCheckoutMutation();

  // Fetch Braintree client token, (This made a query to server, to generate the token here via the frontend app)
  useEffect(() => {
    const fetchClientToken = async () => {
      const response = await fetch("/api/braintree-client-token");
      const data = await response.json();
      if (data.clientToken) {
        setClientToken(data.clientToken);
      } else {
        console.error("Failed to fetch client token");
      }
    };
    fetchClientToken();
  }, []);

// Initialize Braintree Drop-in with 3DS ( then  here, via the generated token, the token is checked and verified, to initializwe the braintree Drop-in UI )
//   What dropin.create() does:

// The Braintree JS SDK (imported as dropin from "braintree-web-drop-in") uses the authorization (client token) to authenticate with Braintree's servers.
// It decodes the token and extracts config (e.g., merchant ID, environment).
// Loads the Drop-in UI: Creates iframes for card inputs, styles them, and handles validation/tokenization.
// If 3DS is enabled (threeDSecure: true), it prepares for liability shift (fraud protection).

// No visible "issues": The UI loads asynchronously. If the token is valid, it just appears. If invalid (e.g., expired or wrong environment), Braintree's SDK throws an error to the console, but your code catches it silently—no alert to the user unless you add one.
// Security: The token allows the SDK to tokenize cards into nonces without sending raw data to your server.


  useEffect(() => {
    if (clientToken && dropInContainerRef.current) {
      dropin.create({
        authorization: clientToken,
        container: dropInContainerRef.current,
        threeDSecure: false, // Enable 3DS ( i can set true to enable OTP )
        dataCollector: false, // Enable device data for fraud detection
        card: {
          overrides: {
            fields: {
              number: { placeholder: "Card Number" },
              cvv: { placeholder: "CVV" },
              postalCode: { placeholder: "Postal Code" },
            },
          },
        },
      }).then((instance: any) => {
        setDropInInstance(instance);
      }).catch((error: any) => {
        console.error("Error creating Drop-in:", error);
      });
    }
  }, [clientToken]);

  const handleExecuteDeliveryUpdate = () => {
    deliveryUpdateExecute({
      id: checkoutCreateResult.data?.checkoutCreate?.checkout?.id ?? "",
      methodId: checkoutCreateResult.data?.checkoutCreate?.checkout?.shippingMethods[0]?.id ?? "",
    });
  };

  const handleExecuteInitializeTransaction = async () => {
    if (!dropInInstance) {
      alert("Payment form not ready");
      return;
    }

    try {
      const amount = checkoutCreateResult.data?.checkoutCreate?.checkout?.totalPrice?.gross?.amount || 100;
      const { nonce, deviceData } = await dropInInstance.requestPaymentMethod({
        threeDSecure: {
          amount: amount.toString()
        },
      });
      const result = await transactionInitializeExecute({
        id: checkoutCreateResult.data?.checkoutCreate?.checkout?.id ?? "",
        data: { nonce, deviceData },
      });
      // Handle 3DS challenge redirect
      if (result.data?.transactionInitialize?.transactionEvent?.result === "AUTHORIZATION_ACTION_REQUIRED" && result.data?.transactionInitialize?.transactionEvent?.externalUrl) {
        window.location.href = result.data.transactionInitialize.transactionEvent.externalUrl;
      }
    } catch (error) {
      console.error("Error getting payment nonce:", error);
      alert("Payment form error: " + (error.message || "Unknown error"));
    }
  };

  const handleExecuteCheckoutCreate = () => {
    checkoutCreateExecute({
      channelSlug,
      variants: [
        {
          quantity: 1,
          variantId: productsData?.products?.edges[0]?.node.defaultVariant?.id ?? "",
        },
      ],
    });
  };

  const handleExecuteCompleteCheckout = () => {
    completeCheckoutExecute({
      id: checkoutCreateResult.data?.checkoutCreate?.checkout?.id ?? "",
    });
  };

  const navigateToTransaction = (id: string | undefined) => {
    if (id) {
      router.push(`/app/transactions/${id}`);
    }
  };

  const navigateToOrder = (id: string) => {
    appBridge?.dispatch(
      actions.Redirect({
        to: `/orders/${id}`,
        newContext: true,
      })
    );
  };

  return (
    <>
      <Box display="flex" flexDirection="column" alignItems="center" gap={4}>
        <Text size={8} marginTop={4}>
          Quick checkout tool with Braintree
        </Text>
        <Box display="flex" gap={4} marginTop={2} alignItems="center">
          <Button
            disabled={channelSlug === "" || fetchingChannels || fetchingProducts}
            onClick={() => handleExecuteCheckoutCreate()}
          >
            Create checkout
          </Button>
          <ArrowRightIcon />
          <Button
            onClick={() => handleExecuteDeliveryUpdate()}
            disabled={!checkoutCreateResult.data}
          >
            Set delivery
          </Button>
          <ArrowRightIcon />
          <Button
            disabled={!checkoutCreateResult.data || !dropInInstance}
            onClick={() => handleExecuteInitializeTransaction()}
          >
            Initialize transaction (with Braintree)
          </Button>
          <ArrowRightIcon />
          <Button
            disabled={!checkoutCreateResult.data || !deliveryUpdateResult.data}
            onClick={() => handleExecuteCompleteCheckout()}
          >
            Complete checkout
          </Button>
        </Box>
        <Box display="flex" gap={2} alignItems="center">
          <Text>Select channel:</Text>
          <Combobox
            value={channelSlug}
            onChange={(value) => setChannelSlug(value as string)}
            options={(channelsData?.channels ?? []).map((value) => ({
              value: value.slug,
              label: value.name,
            }))}
          />
        </Box>
        <Box marginTop={4} __width="full">
          <Text fontWeight="bold">Payment Form (Braintree):</Text>
          <div ref={dropInContainerRef} style={{ height: "300px" }} />
          {!clientToken && <Text>Loading payment form...</Text>}
        </Box>
        {checkoutCreateResult.data && (
          <Box display="flex" flexDirection="column" gap={4}>
            <Box display="flex" flexDirection="column" gap={2}>
              <Text fontWeight="bold">Checkout created: </Text>
              <Text>
                Checkout ID: {checkoutCreateResult.data.checkoutCreate?.checkout?.id ?? "Error"}
              </Text>
              <Text>
                Available gateways:{" "}
                {checkoutCreateResult.data.checkoutCreate?.checkout?.availablePaymentGateways?.map(
                  (gateway) => <Text key={gateway?.id}>{gateway?.name} </Text>
                ) ?? "Error "}
              </Text>
            </Box>
            {deliveryUpdateResult.data &&
              (!!deliveryUpdateResult.error ? (
                <Text color="critical1" fontWeight="bold">
                  Error setting shipping method
                </Text>
              ) : (
                <Text fontWeight="bold">Shipping method set!</Text>
              ))}
            <Box display="flex" flexDirection="column" gap={2}>
              {transactionInitializeResult.data && (
                <>
                  <Text fontWeight="bold">Transaction initialized: </Text>
                  <List display="flex" flexDirection="column" gap={1}>
                    <List.Item>
                      <Text marginRight={1}>pspReference:</Text>
                      <Text fontWeight="medium">
                        {transactionInitializeResult.data.transactionInitialize?.transactionEvent
                          ?.pspReference || "<missing>"}
                      </Text>
                    </List.Item>
                    <List.Item>
                      <Text marginRight={1}>transactionId:</Text>
                      <Text fontWeight="medium">
                        {transactionInitializeResult.data.transactionInitialize?.transaction?.id ||
                          "<missing>"}
                      </Text>
                    </List.Item>
                    <List.Item>
                      <Text marginRight={1}>Event type:</Text>
                      <Text fontWeight="medium">
                        {transactionInitializeResult.data.transactionInitialize?.transactionEvent
                          ?.type ?? "Error type"}
                      </Text>
                    </List.Item>
                  </List>
                  {transactionInitializeResult.data.transactionInitialize?.transaction?.id && (
                    <Box
                      onClick={() =>
                        navigateToTransaction(
                          transactionInitializeResult.data?.transactionInitialize?.transaction?.id
                        )
                      }
                      cursor="pointer"
                      color="accent1"
                      display="flex"
                      gap={2}
                      alignItems="center"
                    >
                      <ExternalLinkIcon />
                      <Text fontWeight="bold" color="accent1">
                        Report changes on Transaction
                      </Text>
                    </Box>
                  )}
                </>
              )}
              {transactionInitializeResult.error && (
                <Text color="critical1" fontWeight="bold">
                  Transaction error: {transactionInitializeResult.error.message || "Unknown error"}
                </Text>
              )}
            </Box>

            {completeCheckoutResult.data && (
              <Box
                onClick={() =>
                  navigateToOrder(completeCheckoutResult.data?.checkoutComplete?.order?.id ?? "")
                }
                cursor="pointer"
                color="accent1"
                display="flex"
                gap={2}
                alignItems="center"
              >
                <ExternalLinkIcon />
                <Text fontWeight="bold" color="accent1">
                  Created order{" "}
                  {completeCheckoutResult.data.checkoutComplete?.order?.number ?? "Error"}
                </Text>
              </Box>
            )}
          </Box>
        )}
      </Box>
    </>
  );
};

export default CheckoutPage;
