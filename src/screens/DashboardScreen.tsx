import React, { useEffect, useState } from 'react';
import { Alert, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getWalletBalance } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/AppNavigator';

export default function DashboardScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { user, logout } = useAuth();
  const [balance, setBalance] = useState<any>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const phone = user?.phoneNumber;
        if (phone) {
          const result = await getWalletBalance(phone);
          setBalance(result);
        }
      } catch (error: any) {
        Alert.alert('Balance error', error.message || 'Unable to fetch wallet balance.');
      }
    };

    load();
  }, [user]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.greeting}>Hello</Text>
            <Text style={styles.name}>{user?.firstName || 'User'}</Text>
          </View>
          <TouchableOpacity onPress={() => logout()}>
            <Text style={styles.logout}>Logout</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardLabel}>Available balance</Text>
          <Text style={styles.balance}>{balance?.balance ?? '0.00'}</Text>
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity style={styles.actionButton} onPress={() => navigation.navigate('Payment')}>
            <Text style={styles.actionText}>Pay</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionButton} onPress={() => navigation.navigate('Transactions')}>
            <Text style={styles.actionText}>History</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f7fb' },
  content: { padding: 20 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  greeting: { fontSize: 14, color: '#6b7280' },
  name: { fontSize: 22, fontWeight: '700' },
  logout: { color: '#dc2626', fontWeight: '600' },
  card: { backgroundColor: '#2563eb', borderRadius: 18, padding: 20, marginBottom: 18 },
  cardLabel: { color: '#dbeafe', fontSize: 12 },
  balance: { color: '#fff', fontSize: 32, fontWeight: '700', marginTop: 8 },
  actionsRow: { flexDirection: 'row', gap: 12 },
  actionButton: { flex: 1, backgroundColor: '#fff', borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  actionText: { fontWeight: '600' },
});
