export type RootStackParamList = {
  Welcome: undefined;
  SignIn: { mode?: 'signin' | 'create' } | undefined;
  Main: undefined;
  Product: { slug: string };
  OrderStatus: { orderId: string };
  Payment: { orderId: string };
  RefundAccount: undefined;
  SellerApply: undefined;
  SellerNewProduct: undefined;
  SellerDelivery: undefined;
  SellerPayouts: undefined;
};
