This is the Dummy Payment app, modified to use BrainTree SDK


To use this, i can use it via the app UI or the mutations

i will focus on mutations



steps to follow to accomplish the payment process well with no errors!

1. CreateCheckout

mutation CreateCheckout($input: CheckoutCreateInput!) {
  checkoutCreate(input: $input) {
    checkout {
      id
      token
      user{
        id
        lastName
      }
      totalPrice {
        gross {
          amount
          currency
        }
      }
      availablePaymentGateways {
        id  
        name
      }
      lines {
        id
        quantity
        variant {
          id
          name
        }
      }
    }
    errors {
      field
      message
    }
  }
}


HEADERS

{
  "Authorization": "Bearer eyJhbGciOiJSUzI1NiIsImtpZCI6Im9xdU9iRFZTalBNNEoxUWdmVGhYV3kyNGJDajdRY2o3Wk5wenNkeDhlY3ciLCJ0eXAiOiJKV1QifQ.eyJpYXQiOjE3NjEyMTgwNDUsIm93bmVyIjoic2FsZW9yIiwiaXNzIjoiaHR0cDovL2xvY2FsaG9zdDo4MDAwL2dyYXBocWwvIiwiZXhwIjoxNzYxMzA0NDQ1LCJ0b2tlbiI6IjVEREpGVXhXdk1FVCIsImVtYWlsIjoiMWJiYkBnbWFpbC5jb20iLCJ0eXBlIjoiYWNjZXNzIiwidXNlcl9pZCI6IlZYTmxjam95TVE9PSIsImlzX3N0YWZmIjpmYWxzZX0.SHfhcpLLWrdq-bDUe0WS8AAJzL97LtknRfrUImMfa5PK2gnozZ0M7U_-FLHX_dn5vZDkKQcGVrKrY_kGrbJG8JEdj9BatMP2SbxTYJxNcEuyXbPur78qJFVdgPwEdk1hsKRnV3YSm4fLTNpB_9Z70KZklGxd2uXWELlea77CXi456DD1Pj2LKmoTd74paGpeGsrSkAtmaer1zhlF7u_BPptR75lL9j2AFscDKnU2j8H7KZR0QnQfcoRLiHfLSP6uuI9faIrmq785EmdOeaYVt1iqRYc6tRgR3sHm5WYpmLuGBM2Kp2jAmbmO83oq7BsZoxrkI7BJBNBGMOmDeGYWXw"
}


<!-- THIS HELPS TO IDENTIFY THE USER, SO NO NEED TO UPDATE THE USER EMAIL ON PROCEEDING TO CHECKOUT -->


 VARIBALES

{
  "input": {
    "channel": "default-channel",
    "lines": [
      {
        "variantId": "UHJvZHVjdFZhcmlhbnQ6MQ==",
        "quantity": 13
      }
    ]
  }
}


RESPONSE


{
  "data": {
    "checkoutCreate": {
      "checkout": {
        "id": "Q2hlY2tvdXQ6NTFjMzIwYzMtODZjZS00M2I3LTlhYmUtYzM4MTdlYWZiZTgw",
        "token": "51c320c3-86ce-43b7-9abe-c3817eafbe80",
        "user": {
          "id": "VXNlcjoyMQ==",
          "lastName": "1bbb "
        },
        "totalPrice": {
          "gross": {
            "amount": 42.9,
            "currency": "USD"
          }
        },
        "availablePaymentGateways": [
          {
            "id": "mirumee.payments.dummy",
            "name": "Dummy"
          },
          {
            "id": "custom.braintree",
            "name": "Custom Braintree Payment App"
          }
        ],
        "lines": [
          {
            "id": "Q2hlY2tvdXRMaW5lOmFkZmRiMjlmLTUyZDAtNDgzZC1iNWUxLTI5NDc5NzA0NDNiNQ==",
            "quantity": 13,
            "variant": {
              "id": "UHJvZHVjdFZhcmlhbnQ6MQ==",
              "name": "Rakes"
            }
          }
        ]
      },
      "errors": []
    }
  },
  "extensions": {
    "cost": {
      "requestedQueryCost": 3,
      "maximumAvailable": 50000
    }
  }
}



2. checkoutShippingAddressUpdate

mutation CheckoutShippingAddressUpdate($id: ID!, $shippingAddress: AddressInput!) {
  checkoutShippingAddressUpdate (id: $id, shippingAddress: $shippingAddress) {
    checkout {
      id
      token
      shippingAddress {
        firstName
        lastName
        streetAddress1
        city
        postalCode
        countryArea
      }
    }
    errors {
      field
      message
      code
    }
  }
}



variables


{
  "id": "Q2hlY2tvdXQ6NTFjMzIwYzMtODZjZS00M2I3LTlhYmUtYzM4MTdlYWZiZTgw",
  "shippingAddress": {
    "firstName": "1bbb",
    "lastName": "1bbb",
    "phone": "+13514386317",
    "streetAddress1": "86 Fabien Court",
    "streetAddress2": "Velit aut ea porro e",
    "postalCode": "36571",
    "city": "Orange Beach",
    "country": "TZ"
  }
}


RESPONSE

{
  "data": {
    "checkoutShippingAddressUpdate": {
      "checkout": {
        "id": "Q2hlY2tvdXQ6ZGFhNDMzMTYtYjE2MC00NDFjLWE2NTUtMDM5Zjk0ZmJlZmMw",
        "token": "daa43316-b160-441c-a655-039f94fbefc0",
        "shippingAddress": {
          "firstName": "1bbb",
          "lastName": "1bbb",
          "streetAddress1": "86 Fabien Court",
          "city": "ORANGE BEACH",
          "postalCode": "36571",
          "countryArea": ""
        }
      },
      "errors": []
    }
  },
  "extensions": {
    "cost": {
      "requestedQueryCost": 1,
      "maximumAvailable": 50000
    }
  }
}





3. checkoutBillingAddressUpdate

mutation CheckoutBillingAddressUpdate($id: ID!, $billingAddress: AddressInput!) {
  checkoutBillingAddressUpdate(id: $id, billingAddress: $billingAddress) {
    checkout {
      id
      billingAddress {
        firstName
        lastName
        streetAddress1
        city
        postalCode
        countryArea
      }
    }
    errors {
      field
      message
      code
    }
  }
}




variables


{
  "id": "Q2hlY2tvdXQ6NTFjMzIwYzMtODZjZS00M2I3LTlhYmUtYzM4MTdlYWZiZTgw",
  "billingAddress": {
    "firstName": "1BBB",
    "lastName": "BBB1",
    "phone": "+13514386317",
    "streetAddress1": "86 Fabien Court",
    "streetAddress2": "Velit aut ea porro e",
    "postalCode": "36571",
    "city": "Orange Beach",
    "country": "US",
    "countryArea": "AL"
  }
}


RESPONSE

{
  "data": {
    "checkoutBillingAddressUpdate": {
      "checkout": {
        "id": "Q2hlY2tvdXQ6NTFjMzIwYzMtODZjZS00M2I3LTlhYmUtYzM4MTdlYWZiZTgw",
        "billingAddress": {
          "firstName": "1BBB",
          "lastName": "BBB1",
          "streetAddress1": "86 Fabien Court",
          "city": "ORANGE BEACH",
          "postalCode": "36571",
          "countryArea": "AL"
        }
      },
      "errors": []
    }
  },
  "extensions": {
    "cost": {
      "requestedQueryCost": 1,
      "maximumAvailable": 50000
    }
  }
}




4. AvailableShippingMethods

query AvailableShippingMethods ($id:ID!){
  checkout (id: $id){
    id
    token
    shippingAddress {
      firstName
      lastName
      streetAddress1
      city
      postalCode
      countryArea
    }
    shippingMethods {
      id
      name
      price {
        amount
        currency
      }
    }
  }
}


VARAIBLES

{
  "id": "Q2hlY2tvdXQ6NTFjMzIwYzMtODZjZS00M2I3LTlhYmUtYzM4MTdlYWZiZTgw"
}



RESPONSES


{
  "data": {
    "checkout": {
      "id": "Q2hlY2tvdXQ6NTFjMzIwYzMtODZjZS00M2I3LTlhYmUtYzM4MTdlYWZiZTgw",
      "token": "51c320c3-86ce-43b7-9abe-c3817eafbe80",
      "shippingAddress": {
        "firstName": "1bbb",
        "lastName": "1bbb",
        "streetAddress1": "86 Fabien Court",
        "city": "ORANGE BEACH",
        "postalCode": "36571",
        "countryArea": ""
      },
      "shippingMethods": [
        {
          "id": "U2hpcHBpbmdNZXRob2Q6NQ==",
          "name": "C",
          "price": {
            "amount": 0,
            "currency": "USD"
          }
        },
        {
          "id": "U2hpcHBpbmdNZXRob2Q6Ng==",
          "name": "Zero 1",
          "price": {
            "amount": 0,
            "currency": "USD"
          }
        },
        {
          "id": "U2hpcHBpbmdNZXRob2Q6Mw==",
          "name": "A",
          "price": {
            "amount": 1,
            "currency": "USD"
          }
        },
        {
          "id": "U2hpcHBpbmdNZXRob2Q6NA==",
          "name": "B",
          "price": {
            "amount": 4,
            "currency": "USD"
          }
        }
      ]
    }
  },
  "extensions": {
    "cost": {
      "requestedQueryCost": 3,
      "maximumAvailable": 50000
    }
  }
}





5. CheckoutDeliveryMethodUpdate

<!-- we note the id of shipping from above mutation and set it here -->

  <!-- "shippingMethods": [
          {
            "id": "U2hpcHBpbmdNZXRob2Q6Ng==",
            "name

            <!--  -->

mutation CheckoutDeliveryMethodUpdate($id: ID!, $deliveryMethodId: ID!) {
  checkoutDeliveryMethodUpdate(id: $id, deliveryMethodId: $deliveryMethodId) {
    checkout {
      id
      token
      shippingAddress {
        streetAddress1
        city
        postalCode
        countryArea
      }
      totalPrice {
        gross {
          amount
          currency
        }
      }
    }
    errors {
      field
      message
      code
    }
  }
}



VARIABLES



{
  "id": "Q2hlY2tvdXQ6NTFjMzIwYzMtODZjZS00M2I3LTlhYmUtYzM4MTdlYWZiZTgw",
  "deliveryMethodId": "U2hpcHBpbmdNZXRob2Q6Ng=="
}





RESPONSES


{
  "data": {
    "checkoutDeliveryMethodUpdate": {
      "checkout": {
        "id": "Q2hlY2tvdXQ6NTFjMzIwYzMtODZjZS00M2I3LTlhYmUtYzM4MTdlYWZiZTgw",
        "token": "51c320c3-86ce-43b7-9abe-c3817eafbe80",
        "shippingAddress": {
          "streetAddress1": "86 Fabien Court",
          "city": "ORANGE BEACH",
          "postalCode": "36571",
          "countryArea": ""
        },
        "totalPrice": {
          "gross": {
            "amount": 42.9,
            "currency": "USD"
          }
        }
      },
      "errors": []
    }
  },
  "extensions": {
    "cost": {
      "requestedQueryCost": 1,
      "maximumAvailable": 50000
    }
  }
}




6. checkoutEmailUpdate

THIS STEP IS USED, WHEN YOU CREATE A CHECKOUT WITHOUT HEADERS

mutation CheckoutEmailUpdate($id: ID!, $email: String!) {
  checkoutEmailUpdate(id: $id, email: $email) {
    checkout {
      id
      email
    }
    errors {
      field
      message
      code
    }
  }
}



varaibles


{
  "id": "Q2hlY2tvdXQ6NzVlNzE0MjctZjQ3Mi00ZDE1LWE0ZTAtYTI0NmQ1ZTUzNDFh",
  "email": "customer_4@example.com"
}





7. CheckoutShippingMethods

query CheckoutShippingMethods($checkoutId: ID!) {
  checkout(id: $checkoutId) {
    id
    shippingMethods {
      id
      name
      price {
        amount
        currency
      }
    }
  }
}




varaibles


{
  "checkoutId": "Q2hlY2tvdXQ6NTFjMzIwYzMtODZjZS00M2I3LTlhYmUtYzM4MTdlYWZiZTgw"
}


RESPONSE


{
  "data": {
    "checkout": {
      "id": "Q2hlY2tvdXQ6NTFjMzIwYzMtODZjZS00M2I3LTlhYmUtYzM4MTdlYWZiZTgw",
      "shippingMethods": [
        {
          "id": "U2hpcHBpbmdNZXRob2Q6NQ==",
          "name": "C",
          "price": {
            "amount": 0,
            "currency": "USD"
          }
        },
        {
          "id": "U2hpcHBpbmdNZXRob2Q6Ng==",
          "name": "Zero 1",
          "price": {
            "amount": 0,
            "currency": "USD"
          }
        },
        {
          "id": "U2hpcHBpbmdNZXRob2Q6Mw==",
          "name": "A",
          "price": {
            "amount": 1,
            "currency": "USD"
          }
        },
        {
          "id": "U2hpcHBpbmdNZXRob2Q6NA==",
          "name": "B",
          "price": {
            "amount": 4,
            "currency": "USD"
          }
        }
      ]
    }
  },
  "extensions": {
    "cost": {
      "requestedQueryCost": 2,
      "maximumAvailable": 50000
    }
  }
}




8. checkoutAvailableShipping


query CheckoutAvailableShipping($token: UUID!) {
  checkout(token: $token) {
    shippingMethods {
      id
      name
      price {
        amount
        currency
      }
    }
  }
}





variables


{
  "token": "03d1ce11-f44d-4a8b-ad32-d027bfe9b0e9"
}



RESPONSE



{
  "data": {
    "checkout": {
      "shippingMethods": [
        {
          "id": "U2hpcHBpbmdNZXRob2Q6MQ==",
          "name": "Default",
          "price": {
            "amount": 0,
            "currency": "USD"
          }
        }
      ]
    }
  },
  "extensions": {
    "cost": {
      "requestedQueryCost": 2,
      "maximumAvailable": 50000
    }
  }
}






9. AvailablePaymentGateways

query AvailablePaymentGateways($id:ID!){
  checkout (id: $id){
    availablePaymentGateways {
      id
      name
    }
  }
}


VARIABLES


{
  "id": "Q2hlY2tvdXQ6Zjg2YTg5Y2MtZDA0Yy00NDc0LWFkZjItZTZlMjc4YTk4M2Vl"
}



RESPONSES



{
  "data": {
    "checkout": {
      "availablePaymentGateways": [
        {
          "id": "mirumee.payments.dummy",
          "name": "Dummy"
        },
        {
          "id": "custom.braintree",
          "name": "Custom Braintree Payment App"
        }
      ],
      "lines": [
        {
          "id": "Q2hlY2tvdXRMaW5lOjFiNWRlZjY2LTgxMjAtNGNjMy05M2MzLWE4MDQ5ZGJhNDgxNQ==",
          "quantity": 13,
          "variant": {
            "id": "UHJvZHVjdFZhcmlhbnQ6MQ==",
            "name": "Rakes"
          }
        }
      ]
    }
  },
  "extensions": {
    "cost": {
      "requestedQueryCost": 3,
      "maximumAvailable": 50000
    }
  }
}






10. TransactionInitialize


mutation TransactionInitialize(
  $id: ID!
  $amount: PositiveDecimal
  $paymentGateway: PaymentGatewayToInitialize!) {
  transactionInitialize(
    id: $id
    amount: $amount
    paymentGateway: $paymentGateway
  ) {
    transaction {
      id
      pspReference
      authorizedAmount {
        amount
        currency
      }
      chargedAmount {
        amount
        currency
      }
    }
    transactionEvent {
      createdAt
      message
      pspReference
      externalUrl
    }
    errors {
      field
      message
    }
  }
}





variables

{
  "id": "Q2hlY2tvdXQ6NTFjMzIwYzMtODZjZS00M2I3LTlhYmUtYzM4MTdlYWZiZTgw",
  "amount": 43,
  "paymentGateway": {
    "id": "custom.braintree",
    "data": {
      "nonce": "fake-valid-nonce",
      "deviceData": ""
    }
  }
}




RESPONSE



{
  "data": {
    "transactionInitialize": {
      "transaction": {
        "id": "VHJhbnNhY3Rpb25JdGVtOjkxYTYyMzc2LTQ2YTctNDViZi05YWEwLTk5N2VlMjIwOWY1ZA==",
        "pspReference": "msg73987",
        "authorizedAmount": {
          "amount": 0,
          "currency": "USD"
        },
        "chargedAmount": {
          "amount": 43,
          "currency": "USD"
        }
      },
      "transactionEvent": {
        "createdAt": "2025-10-23T14:02:59.435291+00:00",
        "message": "Transaction processed successfully",
        "pspReference": "msg73987",
        "externalUrl": "http://ecommerce.tunnel.ictpack.net/extensions/app/QXBwOjM%3D/app/transactions/VHJhbnNhY3Rpb25JdGVtOjkxYTYyMzc2LTQ2YTctNDViZi05YWEwLTk5N2VlMjIwOWY1ZA=="
      },
      "errors": []
    }
  },
  "extensions": {
    "cost": {
      "requestedQueryCost": 0,
      "maximumAvailable": 50000
    }
  }
}





11. checkoutComplete


mutation CheckoutComplete($id: ID!) {
  checkoutComplete(id: $id) {
    order {
      id
      number
      total {
        gross {
          amount
          currency
        }
      }
      paymentStatus
      status
    }
    errors {
      field
      message
      code
    }
  }
}



varables


{
  "id": "Q2hlY2tvdXQ6NTFjMzIwYzMtODZjZS00M2I3LTlhYmUtYzM4MTdlYWZiZTgw"
}


RESPONSE


{
  "data": {
    "checkoutComplete": {
      "order": {
        "id": "T3JkZXI6ZjAyYjljMGUtY2ZjZS00ZjMzLWI3ZWItZmQzNDY4NDkyYThh",
        "number": "13",
        "total": {
          "gross": {
            "amount": 42.9,
            "currency": "USD"
          }
        },
        "paymentStatus": "FULLY_CHARGED",
        "status": "UNFULFILLED"
      },
      "errors": []
    }
  },
  "extensions": {
    "cost": {
      "requestedQueryCost": 0,
      "maximumAvailable": 50000
    }
  }
}


<!-- AND HERE< THE TWO EMAILS ARE SENT TO THE USER

    1. Payment received succesffully
    2. Order created successfully

> -->



sample_queries_and_mutations