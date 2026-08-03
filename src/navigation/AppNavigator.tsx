import React from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';

import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import DashboardScreen from '../screens/DashboardScreen';
import TransactionsScreen from '../screens/TransactionsScreen';
import ProfileScreen from '../screens/ProfileScreen';
import SendMoneyScreen from '../screens/SendMoneyScreen';
import TopUpScreen from '../screens/TopUpScreen';
import WithdrawScreen from '../screens/WithdrawScreen';
import BillsScreen from '../screens/BillsScreen';
import QRScreen from '../screens/QRScreen';
import USSDScreen from '../screens/USSDScreen';
import MerchantScreen from '../screens/MerchantScreen';
import AdminScreen from '../screens/AdminScreen';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';

export type RootStackParamList = {
  // Auth
  Login: undefined;
  Register: undefined;
  // Main (tabs)
  MainTabs: undefined;
  // Modal screens
  SendMoney: undefined;
  TopUp: undefined;
  Withdraw: undefined;
  Bills: undefined;
  QR: undefined;
  USSD: undefined;
  // Tab screens (referenced from Dashboard)
  Dashboard: undefined;
  Transactions: undefined;
  Merchant: undefined;
  Admin: undefined;
  Profile: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator();

function TabIcon({ label, focused }: { label: string; focused: boolean }) {
  const icons: Record<string, string> = {
    Dashboard: '🏠',
    Transactions: '📋',
    Merchant: '🏪',
    Admin: '🛠',
    Profile: '👤',
  };
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ fontSize: 20, marginBottom: 2 }}>{icons[label]}</Text>
    </View>
  );
}

function MainTabs() {
  const insets = useSafeAreaInsets();
  // accountType/isStaff/isSuperuser only come from the `me` query (see
  // AuthContext) — registerUser/loginWithPin don't return them, so these
  // tabs only appear once that's been fetched, same as the web app's
  // role-gated nav (AppLayout.tsx isMerchant/isAdmin).
  const { isMerchant, isAdmin } = useAuth();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: COLORS.card,
          borderTopColor: COLORS.border,
          borderTopWidth: 1,
          paddingTop: 8,
          paddingBottom: 8 + insets.bottom,
          height: 64 + insets.bottom,
        },
        tabBarActiveTintColor: COLORS.accent,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', marginTop: 2 },
        tabBarIcon: ({ focused }) => <TabIcon label={route.name} focused={focused} />,
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Transactions" component={TransactionsScreen} />
      {isMerchant && <Tab.Screen name="Merchant" component={MerchantScreen} />}
      {isAdmin && <Tab.Screen name="Admin" component={AdminScreen} />}
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const { token, isLoading } = useAuth();

  if (isLoading) return null;

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {token ? (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="SendMoney" component={SendMoneyScreen} options={{ presentation: 'modal' }} />
            <Stack.Screen name="TopUp" component={TopUpScreen} options={{ presentation: 'modal' }} />
            <Stack.Screen name="Withdraw" component={WithdrawScreen} options={{ presentation: 'modal' }} />
            <Stack.Screen name="Bills" component={BillsScreen} options={{ presentation: 'modal' }} />
            <Stack.Screen name="QR" component={QRScreen} options={{ presentation: 'modal' }} />
            <Stack.Screen name="USSD" component={USSDScreen} options={{ presentation: 'modal' }} />
          </>
        ) : (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
