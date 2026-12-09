import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import type { RootStackParamList } from './src/navigation';
import { useAccount } from './src/lib/useDevIdentity';
import { hydrateCart } from './src/lib/cart';
import { hydrateTheme, useThemeName, useTokens } from './src/theme/tokens';
import MainScreen from './src/screens/MainScreen';
import OrderStatusScreen from './src/screens/OrderStatusScreen';
import PaymentScreen from './src/screens/PaymentScreen';
import RefundAccountScreen from './src/screens/RefundAccountScreen';
import ProductScreen from './src/screens/ProductScreen';
import SellerApplyScreen from './src/screens/SellerApplyScreen';
import SellerNewProductScreen from './src/screens/SellerNewProductScreen';
import SellerDeliveryScreen from './src/screens/SellerDeliveryScreen';
import SellerPayoutsScreen from './src/screens/SellerPayoutsScreen';
import CartScreen from './src/screens/CartScreen';
import CheckoutScreen from './src/screens/CheckoutScreen';
import SecurityScreen from './src/screens/SecurityScreen';
import SignInScreen from './src/screens/SignInScreen';
import WelcomeScreen from './src/screens/WelcomeScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Signed out: the welcome banner, then create an account or sign in.
 * Signed in: the dashboard for that account (buyer, or buyer and seller).
 * Signing in or out swaps the two sets of screens by itself.
 */
export default function App() {
  const t = useTokens();
  const themeName = useThemeName();
  useEffect(() => {
    void hydrateTheme();
    void hydrateCart();
  }, []);
  const { user, loading } = useAccount();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.paper }}>
        <ActivityIndicator color={t.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar style={themeName === 'dark' ? 'light' : 'dark'} />
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {user ? (
          <>
            <Stack.Screen name="Main" component={MainScreen} />
            <Stack.Screen name="SellerApply" component={SellerApplyScreen} />
            <Stack.Screen name="SellerNewProduct" component={SellerNewProductScreen} />
            <Stack.Screen name="RefundAccount" component={RefundAccountScreen} />
            <Stack.Screen name="Security" component={SecurityScreen} />
            <Stack.Screen name="SellerDelivery" component={SellerDeliveryScreen} />
            <Stack.Screen name="SellerPayouts" component={SellerPayoutsScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="Welcome" component={WelcomeScreen} />
            <Stack.Screen name="SignIn" component={SignInScreen} />
          </>
        )}
        <Stack.Screen name="Product" component={ProductScreen} />
        <Stack.Screen name="Cart" component={CartScreen} />
        <Stack.Screen name="Checkout" component={CheckoutScreen} />
        <Stack.Screen name="OrderStatus" component={OrderStatusScreen} />
        <Stack.Screen name="Payment" component={PaymentScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
