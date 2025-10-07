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
      email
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


 VARIBALES

{
  "input": {
    "channel": "default-channel",
    "lines": [
      {
        "variantId": "UHJvZHVjdFZhcmlhbnQ6Nw==",
        "quantity": 10
      }
    ],
      "email":"customer_4@example.com"
  }
}



2. checkoutShippingAddressUpdate

mutation CheckoutShippingAddressUpdate($id: ID!, $shippingAddress: AddressInput!) {
  checkoutShippingAddressUpdate(id: $id, shippingAddress: $shippingAddress) {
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
      availableShippingMethods {
        id
        name
        price {
          amount
          currency
        }
      }
      availableCollectionPoints {
        id
        name
        address {
          streetAddress1
          city
          postalCode
          countryArea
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



variables


{
  "id": "Q2hlY2tvdXQ6MjM1YWY0OTMtMTA1My00Mzc1LThlMjctZTMwMzA0MTczYzlj",
  "shippingAddress": {
    "firstName": "Customer_2",
    "lastName": "Customer_2",
    "phone": "+13514386317",
    "streetAddress1": "86 Fabien Court",
    "streetAddress2": "Velit aut ea porro e",
    "postalCode": "36571",
    "city": "Orange Beach",
    "country": "US",
    "countryArea": "AL"
  }
}





3. checkoutDeliveryMethodUpdate

we not the id of shipping from above mutation and set it here

  <!-- "availableShippingMethods": [
          {
            "id": "U2hpcHBpbmdNZXRob2Q6MQ==",
             -->

mutation CheckoutDeliveryMethodUpdate($id: ID!, $deliveryMethodId: ID!) {
  checkoutDeliveryMethodUpdate(id: $id, deliveryMethodId: $deliveryMethodId) {
    checkout {
      id
      token
      deliveryMethod {
        __typename
        ... on ShippingMethod {
          id
          name
        }
        ... on Warehouse {
          id
          name
        }
      }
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

varaibles

{
  "id": "Q2hlY2tvdXQ6NzVlNzE0MjctZjQ3Mi00ZDE1LWE0ZTAtYTI0NmQ1ZTUzNDFh",
  "deliveryMethodId": "U2hpcHBpbmdNZXRob2Q6MQ=="
}





4. checkoutBillingAddressUpdate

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
  "id": "Q2hlY2tvdXQ6NzVlNzE0MjctZjQ3Mi00ZDE1LWE0ZTAtYTI0NmQ1ZTUzNDFh",
  "billingAddress": {
    "firstName": "Customer_4",
    "lastName": "Customer_4",
    "phone": "+13514386317",
    "streetAddress1": "86 Fabien Court",
    "streetAddress2": "Velit aut ea porro e",
    "postalCode": "36571",
    "city": "Orange Beach",
    "country": "US",
    "countryArea": "AL"
  }
}



5. checkoutEmailUpdate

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





6. CheckoutShippingMethods

query CheckoutShippingMethods($checkoutId: ID!) {
  checkout(id: $checkoutId) {
    id
    availableShippingMethods {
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
  "checkoutId": "Q2hlY2tvdXQ6NzVlNzE0MjctZjQ3Mi00ZDE1LWE0ZTAtYTI0NmQ1ZTUzNDFh"
}





7. checkoutAvailableShipping


query CheckoutAvailableShipping($token: UUID!) {
  checkout(token: $token) {
    deliveryMethod {
      __typename
      ... on ShippingMethod {
        id
        name
        price {
          amount
          currency
        }
      }
      ... on Warehouse {
        id
        name
      }
    }
  }
}




variables


{
  "token": "75e71427-f472-4d15-a4e0-a246d5e5341a"
}






8. TransactionInitialize


mutation TransactionInitialize(
  $id: ID!
  $amount: PositiveDecimal
  $paymentGateway: PaymentGatewayToInitialize!
) {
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
  "id": "Q2hlY2tvdXQ6NzVlNzE0MjctZjQ3Mi00ZDE1LWE0ZTAtYTI0NmQ1ZTUzNDFh",
  "amount": 92.6,
  "paymentGateway": {
    "id": "custom.braintree",
    "data": {
      "nonce": "fake-valid-nonce",
      "deviceData": ""
    }
  }
}






9. checkoutComplete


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
  "id": "Q2hlY2tvdXQ6NzVlNzE0MjctZjQ3Mi00ZDE1LWE0ZTAtYTI0NmQ1ZTUzNDFh"
}



