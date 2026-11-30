export type RootStackParamList = {
  Home: undefined;
  SignIn: { mode?: 'signin' | 'create' } | undefined;
  AccountDashboard: undefined;
  Product: { slug: string };
  OrderStatus: { orderId: string };
  SellerDashboard: undefined;
  SellerApply: undefined;
  SellerNewProduct: undefined;
};
