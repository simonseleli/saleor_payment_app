// CUSTOMIZED UI, RESEMBLES TO THAT OF MOBILE

import { NextApiRequest, NextApiResponse } from "next";
import braintree from "braintree";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const { checkoutId, amount } = req.query;
  
  if (!checkoutId || !amount) {
    return res.status(400).json({ error: "Missing checkoutId or amount" });
  }

  try {
    const gateway = new braintree.BraintreeGateway({
      environment: braintree.Environment[process.env.BRAINTREE_ENVIRONMENT || "Sandbox"],
      merchantId: process.env.BRAINTREE_MERCHANT_ID!,
      publicKey: process.env.BRAINTREE_PUBLIC_KEY!,
      privateKey: process.env.BRAINTREE_PRIVATE_KEY!,
    });

    const { clientToken } = await gateway.clientToken.generate({});
    const formattedAmount = parseFloat(amount as string).toFixed(2);

const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Secure Payment - Ujenzi eMarket</title>
  
  <!-- Braintree Drop-in -->
  <script src="https://js.braintreegateway.com/web/dropin/1.45.2/js/dropin.min.js"></script>

  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
      background-color: #ffffff;
      color: #000000;
      padding: 24px;
      line-height: 1.5;
    }

    .container {
      max-width: 480px;
      margin: 0 auto;
    }

    .header {
      text-align: center;
      margin-bottom: 32px;
    }

    .header h2 {
      font-size: 20px;
      font-weight: 700;
      color: #000;
      margin-bottom: 8px;
    }

    .amount {
      font-size: 18px;
      font-weight: 600;
      color: #1C3E71; /* ujenziBlue */ 
      text-align: center;
    }

    #dropin-container {
      margin: 24px 0;
      min-height: 120px;
      padding: 16px;
      background-color: #f9f9f9;
      border-radius: 12px;
      border: 1px solid #e0e0e0;
      box-shadow: 0 2px 8px rgba(0,0,0,0.05);
    }

    /* Custom Button - Matches Flutter ElevatedButton */
    #submit-button {
      width: 100%;
      height: 56px;
      background-color: #1C3E71 !important; /* ujenziBlue */
      color: white !important;
      font-size: 16px !important;
      font-weight: 600 !important;
      border: none !important;
      border-radius: 12px !important;
      cursor: pointer;
      transition: all 0.2s ease;
      box-shadow: 0 2px 8px rgba(25, 118, 210, 0.2);
      margin-top: 16px;
    }

    #submit-button:disabled {
      background-color: #e0e0e0 !important;
      color: #9e9e9e !important;
      cursor: not-allowed;
      box-shadow: none;
    }

    #submit-button.processing {
      background-color: #1C3E71 !important;
    }

    /* Loading Spinner inside button */
    .spinner {
      display: inline-block;
      width: 20px;
      height: 20px;
      border: 2px solid #ffffff;
      border-radius: 50%;
      border-top-color: transparent;
      animation: spin 1s linear infinite;
      margin-right: 8px;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    #error-message {
      color: #d32f2f;
      font-size: 14px;
      margin-top: 12px;
      text-align: center;
      min-height: 20px;
    }

    #debug-message {
      font-size: 12px;
      color: #666;
      text-align: center;
      margin-top: 16px;
      min-height: 16px;
    }

    /* Responsive */
    @media (max-width: 480px) {
      body { padding: 16px; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h2>Complete Your Payment</h2>
    </div>


    <div id="dropin-container"></div>

    <button id="submit-button" disabled>
      Pay Securely
    </button>

    <div id="error-message"></div>
    <div id="debug-message">Initializing payment form...</div>
  </div>

  <script>
    console.log('Initializing Braintree Drop-in with custom UI...');

    // Post debug to WebView
    const postToApp = (channel, data) => {
      if (window.WebView) {
        window.WebView.postMessage(JSON.stringify({ channel, ...data }));
      }
    };

    braintree.dropin.create({
      authorization: '${clientToken}',
      container: '#dropin-container',
      card: { cardholderName: { required: true } },
      threeDSecure: { amount: '${formattedAmount}' }
    }, function(createErr, instance) {
      const button = document.getElementById('submit-button');
      const errorDiv = document.getElementById('error-message');
      const debugDiv = document.getElementById('debug-message');

      if (createErr) {
        errorDiv.textContent = 'Payment form error: ' + createErr.message;
        debugDiv.textContent = 'Failed to load payment form';
        postToApp('BraintreeError', { message: createErr.message });
        console.error('Drop-in error:', createErr);
        return;
      }

      debugDiv.textContent = 'Payment form ready';
      button.disabled = false;
      postToApp('Debug', { message: 'Drop-in UI ready' });

      button.onclick = function() {
        button.disabled = true;
        button.innerHTML = '<span class="spinner"></span> Processing...';
        button.classList.add('processing');
        errorDiv.textContent = '';
        debugDiv.textContent = 'Verifying payment...';

        instance.requestPaymentMethod(function(err, payload) {
          button.innerHTML = 'Pay Securely';
          button.classList.remove('processing');
          button.disabled = false;

          if (err) {
            errorDiv.textContent = 'Payment failed: ' + err.message;
            debugDiv.textContent = 'Verification failed';
            postToApp('BraintreeError', { message: err.message });
            console.error('Payment error:', err);
            return;
          }

          debugDiv.textContent = 'Payment verified!';
          postToApp('BraintreeNonce', {
            message: payload.nonce,
            checkoutId: '${checkoutId}'
          });
          console.log('Nonce received:', payload.nonce);
        });
      };
    });
  </script>
</body>
</html>
`;

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(200).send(html);
  } catch (error) {
    console.error("Payment page error:", error);
    res.status(500).json({ error: "Failed to generate payment page" });
  }
}


//  THIS IS THE ORIGINAL PAGE, THAT WORKS WELL, BUT ITS UI IS DEFAULT, NOT SIMILAR TO THAT OF MOBILE


// import { NextApiRequest, NextApiResponse } from "next";
// import braintree from "braintree";

// export default async function handler(req: NextApiRequest, res: NextApiResponse) {
//   if (req.method !== "GET") {
//     return res.status(405).json({ error: "Method not allowed" });
//   }

//   const { checkoutId, amount } = req.query;
  
//   if (!checkoutId || !amount) {
//     return res.status(400).json({ error: "Missing checkoutId or amount" });
//   }

//   try {
//     const gateway = new braintree.BraintreeGateway({
//       environment: braintree.Environment[process.env.BRAINTREE_ENVIRONMENT || "Sandbox"],
//       merchantId: process.env.BRAINTREE_MERCHANT_ID!,
//       publicKey: process.env.BRAINTREE_PUBLIC_KEY!,
//       privateKey: process.env.BRAINTREE_PRIVATE_KEY!,
//     });

//     const { clientToken } = await gateway.clientToken.generate({});
//     const formattedAmount = parseFloat(amount as string).toFixed(2);

//     const html = `
//       <!DOCTYPE html>
//       <html>
//       <head>
//         <meta charset="utf-8">
//         <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
//         <title>Secure Payment - Ujenzi eMarket</title>
//         <script src="https://js.braintreegateway.com/web/dropin/1.45.2/js/dropin.min.js"></script>
//       </head>
//       <body>
//         <h2> 💳 Complete Your Payment</h2>
//         <div>Amount: $${formattedAmount}</div>
//         <div id="dropin-container"></div>
//         <button id="submit-button" disabled>Pay Securely</button>
//         <div id="error-message"></div>
//         <div id="debug-message">Initializing payment form...</div>
        
//         <script>
//           console.log('Starting 3DS Secure Drop-in initialization...');
//           if (window.WebView) {
//             window.WebView.postMessage(JSON.stringify({
//               channel: 'Debug',
//               message: 'JavaScript loaded, initializing Braintree with 3DS'
//             }));
//           }
          
//           braintree.dropin.create({
//             authorization: '${clientToken}',
//             container: '#dropin-container',
//             card: {
//               cardholderName: { required: true }
//             },
//             threeDSecure: {
//               amount: '${formattedAmount}',
//               // 3DS Secure enabled - liability shift for fraud protection
//               // versionRequested: '2' // Use V2 for better UX (optional)
//             }
//           }, function(createErr, instance) {
//             const button = document.getElementById('submit-button');
//             const errorDiv = document.getElementById('error-message');
//             const debugDiv = document.getElementById('debug-message');
            
//             if (createErr) {
//               errorDiv.textContent = 'Payment form error: ' + createErr.message;
//               debugDiv.textContent = '3DS initialization failed';
//               if (window.WebView) {
//                 window.WebView.postMessage(JSON.stringify({
//                   channel: 'BraintreeError',
//                   message: createErr.message
//                 }));
//               }
//               console.error('3DS Drop-in error:', createErr);
//               return;
//             }
            
//             debugDiv.textContent = '3DS Secure payment form loaded';
//             button.disabled = false;  // Enable button only after successful init
//             console.log('3DS Drop-in initialized successfully');
//             if (window.WebView) {
//               window.WebView.postMessage(JSON.stringify({
//                 channel: 'Debug',
//                 message: '3DS Drop-in UI initialized successfully'
//               }));
//             }
            
//             button.onclick = function() {
//               button.disabled = true;
//               button.textContent = 'Processing Secure Payment...';
//               debugDiv.textContent = 'Processing with 3DS verification...';
              
//               // 3DS SECURE ENABLED - Handles authentication automatically
//               instance.requestPaymentMethod(function(err, payload) {
//                 button.disabled = false;
//                 button.textContent = 'Pay Securely';
                
//                 if (err) {
//                   errorDiv.textContent = 'Payment error: ' + err.message;
//                   debugDiv.textContent = '3DS verification failed';
//                   if (window.WebView) {
//                     window.WebView.postMessage(JSON.stringify({
//                       channel: 'BraintreeError',
//                       message: err.message
//                     }));
//                   }
//                   console.error('3DS Payment error:', err);
//                   return;
//                 }
                
//                 // 3DS verification passed - nonce is liability-shifted
//                 debugDiv.textContent = 'Payment verified with 3DS - Complete!';
//                 if (window.WebView) {
//                   window.WebView.postMessage(JSON.stringify({
//                     channel: 'BraintreeNonce',
//                     message: payload.nonce,
//                     checkoutId: '${checkoutId}'
//                   }));
//                 }
//                 console.log(' 3DS Verified nonce:', payload.nonce);
//               });
//             };
//           });
//         </script>
//       </body>
//       </html>
//     `;

//     res.setHeader("Content-Type", "text/html; charset=utf-8");
//     res.status(200).send(html);
//   } catch (error) {
//     console.error("Payment page error:", error);
//     res.status(500).json({ error: "Failed to generate payment page" });
//   }
// }



// WITHOUT 3DS SECURE


// import { NextApiRequest, NextApiResponse } from "next";
// import braintree from "braintree";

// export default async function handler(req: NextApiRequest, res: NextApiResponse) {
//   if (req.method !== "GET") {
//     return res.status(405).json({ error: "Method not allowed" });
//   }

//   const { checkoutId, amount } = req.query;

//   if (!checkoutId || !amount) {
//     return res.status(400).json({ error: "Missing checkoutId or amount" });
//   }

//   try {
//     const gateway = new braintree.BraintreeGateway({
//       environment: braintree.Environment[process.env.BRAINTREE_ENVIRONMENT || "Sandbox"],
//       merchantId: process.env.BRAINTREE_MERCHANT_ID!,
//       publicKey: process.env.BRAINTREE_PUBLIC_KEY!,
//       privateKey: process.env.BRAINTREE_PRIVATE_KEY!,
//     });

//     const { clientToken } = await gateway.clientToken.generate({});
//     const formattedAmount = parseFloat(amount as string).toFixed(2);

//     const html = `
//       <!DOCTYPE html>
//       <html>
//       <head>
//         <meta charset="utf-8">
//         <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
//         <title>Secure Payment - Ujenzi eMarket</title>
//         <script src="https://js.braintreegateway.com/web/dropin/1.45.2/js/dropin.min.js"></script>
//       </head>
//       <body>
//         <h2> 💳 Complete Your Payment</h2>
//         <div>Amount: $${formattedAmount}</div>
//         <div id="dropin-container"></div>
//         <button id="submit-button" disabled>Pay Securely</button>
//         <div id="error-message"></div>
//         <div id="debug-message">Initializing payment form...</div>

//         <script>
//           console.log('Starting Drop-in initialization...');
//           if (window.WebView) {
//             window.WebView.postMessage(JSON.stringify({
//               channel: 'Debug',
//               message: 'JavaScript loaded, initializing Braintree'
//             }));
//           }

//           braintree.dropin.create({
//             authorization: '${clientToken}',
//             container: '#dropin-container',
//             card: {
//               cardholderName: { required: true }
//             }
//           }, function(createErr, instance) {
//             const button = document.getElementById('submit-button');
//             const errorDiv = document.getElementById('error-message');
//             const debugDiv = document.getElementById('debug-message');

//             if (createErr) {
//               errorDiv.textContent = 'Payment form error: ' + createErr.message;
//               debugDiv.textContent = 'Payment form initialization failed';
//               if (window.WebView) {
//                 window.WebView.postMessage(JSON.stringify({
//                   channel: 'BraintreeError',
//                   message: createErr.message
//                 }));
//               }
//               console.error('Drop-in error:', createErr);
//               return;
//             }

//             debugDiv.textContent = 'Payment form loaded';
//             button.disabled = false; // Enable button only after successful init
//             console.log('Drop-in initialized successfully');
//             if (window.WebView) {
//               window.WebView.postMessage(JSON.stringify({
//                 channel: 'Debug',
//                 message: 'Drop-in UI initialized successfully'
//               }));
//             }

//             button.onclick = function() {
//               button.disabled = true;
//               button.textContent = 'Processing Payment...';
//               debugDiv.textContent = 'Processing payment...';

//               instance.requestPaymentMethod(function(err, payload) {
//                 button.disabled = false;
//                 button.textContent = 'Pay Securely';

//                 if (err) {
//                   errorDiv.textContent = 'Payment error: ' + err.message;
//                   debugDiv.textContent = 'Payment failed';
//                   if (window.WebView) {
//                     window.WebView.postMessage(JSON.stringify({
//                       channel: 'BraintreeError',
//                       message: err.message
//                     }));
//                   }
//                   console.error('Payment error:', err);
//                   return;
//                 }

//                 debugDiv.textContent = 'Payment processed - Complete!';
//                 if (window.WebView) {
//                   window.WebView.postMessage(JSON.stringify({
//                     channel: 'BraintreeNonce',
//                     message: payload.nonce,
//                     checkoutId: '${checkoutId}'
//                   }));
//                 }
//                 console.log('Payment nonce:', payload.nonce);
//               });
//             };
//           });
//         </script>
//       </body>
//       </html>
//     `;

//     res.setHeader("Content-Type", "text/html; charset=utf-8");
//     res.status(200).send(html);
//   } catch (error) {
//     console.error("Payment page error:", error);
//     res.status(500).json({ error: "Failed to generate payment page" });
//   }
// }