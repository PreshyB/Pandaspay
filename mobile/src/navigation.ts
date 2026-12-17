export type RootStackParamList = {
  Onboarding: undefined;
  Welcome: undefined;
  SignIn: { mode?: 'signin' | 'create' } | undefined;
  Main: undefined;
  Product: { slug: string };
  OrderStatus: { orderId: string };
  Payment: { orderId: string };
  Cart: undefined;
  Checkout: { sellerId: string; source: 'cart' | 'now'; lines?: import('./lib/cart').CartLine[] };
  RefundAccount: undefined;
  Security: undefined;
  SellerApply: undefined;
  SellerNewProduct: undefined;
  SellerDelivery: undefined;
  SellerPayouts: undefined;
};
