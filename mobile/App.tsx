import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { RootStackParamList } from './src/navigation';
import { useAccount } from './src/lib/useDevIdentity';
import { hydrateCart } from './src/lib/cart';
import { hydrateOnboarding, markOnboarded, useOnboarding } from './src/lib/onboarding';
import { hydrateTheme, useThemeName, useTokens } from './src/theme/tokens';
import { withSafeArea } from './src/components/SafeScreen';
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
import OnboardingScreen from './src/screens/OnboardingScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

// Each screen is kept out of the status bar and the phone's own buttons. Created once, here, so
// screens are not rebuilt on every render. The dashboard and the first two signed-out screens place
// their own bottom bars, so they only take the top gap or none.
const Main = withSafeArea(MainScreen, { top: false, bottom: false });
const Onboarding = withSafeArea(OnboardingScreen, { bottom: false });
const Welcome = withSafeArea(WelcomeScreen, { bottom: false });
const SignIn = withSafeArea(SignInScreen);
const Product = withSafeArea(ProductScreen);
const Cart = withSafeArea(CartScreen);
const Checkout = withSafeArea(CheckoutScreen);
const OrderStatus = withSafeArea(OrderStatusScreen);
const Payment = withSafeArea(PaymentScreen);
const SellerApply = withSafeArea(SellerApplyScreen);
const SellerNewProduct = withSafeArea(SellerNewProductScreen);
const RefundAccount = withSafeArea(RefundAccountScreen);
const Security = withSafeArea(SecurityScreen);
const SellerDelivery = withSafeArea(SellerDeliveryScreen);
const SellerPayouts = withSafeArea(SellerPayoutsScreen);

/**
 * Signed out, first launch: Onboarding (slides, Next) then Welcome (create an account or log in).
 * Signed out, every launch after: Welcome. Signed in: the dashboard for that account.
 * Signing in or out swaps the two sets of screens by itself.
 */
export default function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}

function Root() {
  const t = useTokens();
  const themeName = useThemeName();
  const onboarding = useOnboarding();
  const { user, loading } = useAccount();

  useEffect(() => {
    void hydrateTheme();
    void hydrateCart();
    void hydrateOnboarding();
  }, []);

  // Someone who is already signed in has obviously been past the introduction.
  useEffect(() => {
    if (user && onboarding === 'new') void markOnboarded();
  }, [user, onboarding]);

  if (loading || onboarding === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.paper }}>
        <ActivityIndicator color={t.primary} />
      </View>
    );
  }

  const base = themeName === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = { ...base, colors: { ...base.colors, background: t.paper, card: t.paper, primary: t.primary, text: t.ink, border: t.line } };

  return (
    <NavigationContainer theme={navTheme}>
      <StatusBar style={themeName === 'dark' ? 'light' : 'dark'} />
      <Stack.Navigator
        initialRouteName={onboarding === 'new' ? 'Onboarding' : 'Welcome'}
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.paper } }}
      >
        {user ? (
          <>
            <Stack.Screen name="Main" component={Main} />
            <Stack.Screen name="SellerApply" component={SellerApply} />
            <Stack.Screen name="SellerNewProduct" component={SellerNewProduct} />
            <Stack.Screen name="RefundAccount" component={RefundAccount} />
            <Stack.Screen name="Security" component={Security} />
            <Stack.Screen name="SellerDelivery" component={SellerDelivery} />
            <Stack.Screen name="SellerPayouts" component={SellerPayouts} />
          </>
        ) : (
          <>
            <Stack.Screen name="Onboarding" component={Onboarding} options={{ animation: 'fade' }} />
            <Stack.Screen name="Welcome" component={Welcome} options={{ animation: 'fade' }} />
            <Stack.Screen name="SignIn" component={SignIn} />
          </>
        )}
        <Stack.Screen name="Product" component={Product} />
        <Stack.Screen name="Cart" component={Cart} />
        <Stack.Screen name="Checkout" component={Checkout} />
        <Stack.Screen name="OrderStatus" component={OrderStatus} />
        <Stack.Screen name="Payment" component={Payment} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
