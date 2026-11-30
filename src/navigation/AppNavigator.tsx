/**
 * AppNavigator.tsx
 *
 * Navigation structure:
 *   ┌─ Terms gate (first launch only, before anything else)
 *   ├─ Auth stack   (Login, Register, PrivacyPolicy)
 *   └─ Main stack   (MainTabs + modal screens + PrivacyPolicy)
 *
 * Apple App Store requirement: Terms must be shown and accepted before
 * account creation or payment features are available (Guideline 5.1.1).
 */
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View, ActivityIndicator, Text } from 'react-native';
import { useAppTheme } from '../theme/ThemeContext';
import { navigationRef, navigate } from './navigationRef';
import { registerForPushNotificationsAsync, subscribeToTapSessionPushes } from '../services/pushNotifications';

import { useAuth } from '../context/AuthContext';

// ── Screens ───────────────────────────────────────────────────────────────────
import LoginScreen       from '../screens/LoginScreen';
import RegisterScreen    from '../screens/RegisterScreen';
import DashboardScreen   from '../screens/DashboardScreen';
import TransactionsScreen from '../screens/TransactionsScreen';
import MerchantScreen    from '../screens/MerchantScreen';
import AdminScreen       from '../screens/AdminScreen';
import ProfileScreen     from '../screens/ProfileScreen';
import SendMoneyScreen   from '../screens/SendMoneyScreen';
import TopUpScreen       from '../screens/TopUpScreen';
import WithdrawScreen    from '../screens/WithdrawScreen';
import BillsScreen       from '../screens/BillsScreen';
import QRScreen          from '../screens/QRScreen';
import USSDScreen        from '../screens/USSDScreen';
import SoftPOSScreen     from '../screens/SoftPOSScreen';
import TermsScreen       from '../screens/TermsScreen';
import PrivacyPolicyScreen from '../screens/PrivacyPolicyScreen';
// NEW (Batch 11)
import PaymentScreen          from '../screens/PaymentScreen';
import NotificationsScreen    from '../screens/NotificationsScreen';
import PINChangeScreen        from '../screens/PINChangeScreen';
import MessageSettingsScreen  from '../screens/MessageSettingsScreen';
import CardManagementScreen   from '../screens/CardManagementScreen';

// ── Param lists ───────────────────────────────────────────────────────────────
export type RootStackParamList = {
  // Auth
  Login:         undefined;
  Register:      undefined;
  PrivacyPolicy: undefined;
  // Main tabs
  MainTabs:      undefined;
  // Modal screens
  SendMoney:       undefined;
  TopUp:           undefined;
  Withdraw:        undefined;
  Bills:           undefined;
  QR:              undefined;
  USSD:            undefined;
  SoftPOS: {
    // Set when opened from a Tap to Pay push (CreateTapSessionMutation on
    // the backend) — pre-fills the amount instead of making the cashier
    // type it in, and lets SoftPOSScreen tell SubmitCardTapMutation which
    // session this tap settles.
    pushedSessionId?: string;
    pushedTerminalId?: string;
    pushedAmount?: number;
    pushedCurrency?: string;
    pushedPurpose?: string;
  } | undefined;
  Payment:         undefined;          // NEW (Batch 11)
  Notifications:   undefined;          // NEW (Batch 11)
  PINChange:       undefined;          // NEW (Batch 11)
  MessageSettings: undefined;
  CardManagement:  undefined;          // NEW (Batch 11)
  // Tab screens (direct push)
  Dashboard:     undefined;
  Transactions:  undefined;
  Merchant:      undefined;
  Admin:         undefined;
  Profile:       undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab   = createBottomTabNavigator();

// ── Tab icon/label helper ─────────────────────────────────────────────────────
const TAB_META: Record<string, { icon: string; activeIcon: string }> = {
  Dashboard:    { icon: '⌂',  activeIcon: '⌂'  },
  Transactions: { icon: '◷',  activeIcon: '◷'  },
  Merchant:     { icon: '🏪', activeIcon: '🏪' },
  Admin:        { icon: '⚙',  activeIcon: '⚙'  },
  Profile:      { icon: '◯',  activeIcon: '●'  },
};

// ── Bottom tab navigator ───────────────────────────────────────────────────────
function MainTabs() {
  const insets              = useSafeAreaInsets();
  const { isMerchant, isAdmin } = useAuth();
  const { C, isDark }       = useAppTheme();

  const tabBg      = isDark ? '#0E1220' : '#FFFFFF';
  const tabBorder  = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)';
  const activeTint = '#00D9C0';
  const inactTint  = isDark ? '#4A5270' : '#8592A8';

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: tabBg,
          borderTopColor: tabBorder,
          borderTopWidth: 1,
          paddingBottom: insets.bottom + 4,
          paddingTop: 8,
          height: 58 + insets.bottom,
        },
        tabBarActiveTintColor:   activeTint,
        tabBarInactiveTintColor: inactTint,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginTop: 2 },
        tabBarIcon: ({ focused }) => {
          const meta = TAB_META[route.name] ?? { icon: '•', activeIcon: '•' };
          return (
            <Text style={{ fontSize: 20, color: focused ? activeTint : inactTint }}>
              {focused ? meta.activeIcon : meta.icon}
            </Text>
          );
        },
      })}
    >
      <Tab.Screen name="Dashboard"    component={DashboardScreen}    options={{ tabBarLabel: 'Home'    }} />
      <Tab.Screen name="Transactions" component={TransactionsScreen}  options={{ tabBarLabel: 'History' }} />
      {isMerchant && (
        <Tab.Screen name="Merchant"   component={MerchantScreen}     options={{ tabBarLabel: 'Business' }} />
      )}
      {isAdmin && (
        <Tab.Screen name="Admin"      component={AdminScreen}        options={{ tabBarLabel: 'Admin'    }} />
      )}
      <Tab.Screen name="Profile"      component={ProfileScreen}      options={{ tabBarLabel: 'Profile'  }} />
    </Tab.Navigator>
  );
}

// ── Root navigator ─────────────────────────────────────────────────────────────
export default function AppNavigator() {
  const { token, isLoading, hasAcceptedTerms, acceptTerms } = useAuth();

  // Register this device for push once logged in, and route any "Tap to
  // Pay" push straight into SoftPOS with the amount pre-filled, instead of
  // leaving the cashier to open the app and type it in by hand.
  React.useEffect(() => {
    if (!token) return;
    registerForPushNotificationsAsync();
    const unsubscribe = subscribeToTapSessionPushes(session => {
      navigate('SoftPOS', {
        pushedSessionId: session.sessionId,
        pushedTerminalId: session.terminalId,
        pushedAmount: session.amount,
        pushedCurrency: session.currency,
        pushedPurpose: session.purpose,
      });
    });
    return unsubscribe;
  }, [token]);

  // Show spinner while AsyncStorage bootstraps
  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#07090F' }}>
        <ActivityIndicator size="large" color="#FFFFFF" />
      </View>
    );
  }

  // ── Terms gate: shown exactly once, before anything else ───────────────────
  if (!hasAcceptedTerms) {
    return <TermsScreen onAccepted={acceptTerms} />;
  }

  // ── Main navigation ────────────────────────────────────────────────────────
  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {token ? (
          // ── Authenticated ───────────────────────────────────────────────────
          <>
            <Stack.Screen name="MainTabs"      component={MainTabs} />
            <Stack.Screen name="SendMoney"     component={SendMoneyScreen}  options={{ presentation: 'modal' }} />
            <Stack.Screen name="TopUp"         component={TopUpScreen}      options={{ presentation: 'modal' }} />
            <Stack.Screen name="Withdraw"      component={WithdrawScreen}   options={{ presentation: 'modal' }} />
            <Stack.Screen name="Bills"         component={BillsScreen}      options={{ presentation: 'modal' }} />
            <Stack.Screen name="QR"            component={QRScreen}         options={{ presentation: 'modal' }} />
            <Stack.Screen name="USSD"          component={USSDScreen}       options={{ presentation: 'modal' }} />
            <Stack.Screen name="SoftPOS"         component={SoftPOSScreen}        options={{ presentation: 'modal' }} />
            <Stack.Screen name="Payment"         component={PaymentScreen}         options={{ presentation: 'modal' }} />
            <Stack.Screen name="Notifications"   component={NotificationsScreen}   options={{ presentation: 'modal' }} />
            <Stack.Screen name="PINChange"       component={PINChangeScreen}       options={{ presentation: 'modal' }} />
            <Stack.Screen name="MessageSettings" component={MessageSettingsScreen} />
            <Stack.Screen name="CardManagement"  component={CardManagementScreen}  options={{ presentation: 'modal' }} />
            <Stack.Screen name="PrivacyPolicy"   component={PrivacyPolicyScreen}   options={{ presentation: 'modal', headerShown: true, title: 'Privacy Policy' }} />
          </>
        ) : (
          // ── Unauthenticated ─────────────────────────────────────────────────
          <>
            <Stack.Screen name="Login"         component={LoginScreen} />
            <Stack.Screen name="Register"      component={RegisterScreen} />
            <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} options={{ headerShown: true, title: 'Privacy Policy' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
