import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getMyMerchants, getMyCommissions, getCommissionSummary } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/ThemeContext';
import type { RootStackParamList } from '../navigation/AppNavigator';

export default function MerchantScreen() {
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { C } = useAppTheme();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [merchants, setMerchants] = useState<any[]>([]);
  const [commissions, setCommissions] = useState<any[]>([]);
  const [summary, setSummary] = useState<{ pending_count?: number; pending_total?: string; paid_count?: number; paid_total?: string }>({});

  const load = useCallback(async () => {
    try {
      const [m, c, s] = await Promise.allSettled([
        getMyMerchants(),
        getMyCommissions(10),
        getCommissionSummary(),
      ]);
      if (m.status === 'fulfilled') setMerchants(m.value);
      if (c.status === 'fulfilled') setCommissions(c.value);
      if (s.status === 'fulfilled') setSummary(s.value);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    content: { padding: 20, paddingBottom: 48 },
    greeting: { fontSize: 13, color: C.textSecondary },
    name: { fontSize: 22, fontWeight: '800', color: C.white, marginTop: 2, marginBottom: 16 },
    card: {
      backgroundColor: C.card, borderRadius: 16, padding: 16,
      borderWidth: 1, borderColor: C.border, marginBottom: 16,
    },
    row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
    label: { color: C.textSecondary, fontSize: 13 },
    value: { color: C.white, fontWeight: '600', fontSize: 13 },
    summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
    summaryCard: {
      flex: 1, backgroundColor: C.card, borderRadius: 14,
      padding: 14, borderWidth: 1, borderColor: C.border,
    },
    summaryLabel: { fontSize: 11, color: C.textMuted, marginBottom: 6 },
    summaryValue: { fontSize: 17, fontWeight: '800', color: C.white },
    summarySub: { fontSize: 11, color: C.textMuted, marginTop: 4 },
    sectionTitle: { fontSize: 15, fontWeight: '700', color: C.white, marginBottom: 12 },
    empty: { paddingVertical: 24, alignItems: 'center' },
    emptyText: { color: C.textMuted, fontSize: 14 },
    txRow: {
      flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
      paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.border,
    },
    txInfo: { flex: 1, marginRight: 12 },
    txDesc: { color: C.white, fontSize: 14, fontWeight: '600' },
    txDate: { color: C.textMuted, fontSize: 11, marginTop: 2 },
    txAmount: { color: C.green, fontWeight: '700', fontSize: 14 },

    tapBtn: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      backgroundColor: C.accentDim,
      borderRadius: 14, padding: 16,
      borderWidth: 1.5, borderColor: C.accent,
      marginBottom: 16,
    },
    tapBtnIcon:  { fontSize: 28 },
    tapBtnText:  { flex: 1 },
    tapBtnTitle: { color: C.accent, fontSize: 15, fontWeight: '800' },
    tapBtnSub:   { color: C.textMuted, fontSize: 12, marginTop: 2 },
    tapBtnArrow: { color: C.accent, fontSize: 22, fontWeight: '700' },
  });

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}><ActivityIndicator color={C.accent} /></View>
      </SafeAreaView>
    );
  }

  const merchant = merchants[0];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} />}
      >
        <Text style={styles.greeting}>Merchant Dashboard</Text>
        <Text style={styles.name}>{merchant?.businessName || user?.firstName || 'Merchant'}</Text>

        {/* ── Tap to Pay quick-launch ──────────────────────────────────── */}
        <TouchableOpacity
          style={styles.tapBtn}
          onPress={() => navigation.navigate('SoftPOS')}
          activeOpacity={0.8}
        >
          <Text style={styles.tapBtnIcon}>💳</Text>
          <View style={styles.tapBtnText}>
            <Text style={styles.tapBtnTitle}>Tap to Pay</Text>
            <Text style={styles.tapBtnSub}>Accept card payments via NFC</Text>
          </View>
          <Text style={styles.tapBtnArrow}>›</Text>
        </TouchableOpacity>

        {merchant && (
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.label}>Status</Text>
              <Text style={[styles.value, { color: merchant.status === 'active' ? C.green : C.yellow }]}>
                {merchant.status}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Short Code</Text>
              <Text style={styles.value}>{merchant.shortCode}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.label}>Verified</Text>
              <Text style={styles.value}>{merchant.isVerified ? 'Yes' : 'Pending'}</Text>
            </View>
          </View>
        )}

        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Pending Payout</Text>
            <Text style={styles.summaryValue}>K {summary.pending_total ?? '0.00'}</Text>
            <Text style={styles.summarySub}>{summary.pending_count ?? 0} records</Text>
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryLabel}>Paid Out</Text>
            <Text style={[styles.summaryValue, { color: C.green }]}>K {summary.paid_total ?? '0.00'}</Text>
            <Text style={styles.summarySub}>{summary.paid_count ?? 0} records</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Recent Commissions</Text>
        {commissions.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No commission records yet</Text>
          </View>
        ) : (
          commissions.map(c => (
            <View key={c.id} style={styles.txRow}>
              <View style={styles.txInfo}>
                <Text style={styles.txDesc} numberOfLines={1}>{c.description || 'Commission'}</Text>
                <Text style={styles.txDate}>{new Date(c.createdAt).toLocaleDateString()} · {c.status}</Text>
              </View>
              <Text style={styles.txAmount}>+{c.currency} {parseFloat(c.netAmount).toLocaleString()}</Text>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
