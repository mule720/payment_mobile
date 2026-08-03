import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getMyMerchants, getMyCommissions, getCommissionSummary } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/colors';

export default function MerchantScreen() {
  const { user } = useAuth();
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

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}><ActivityIndicator color={COLORS.accent} /></View>
      </SafeAreaView>
    );
  }

  const merchant = merchants[0];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.accent} />}
      >
        <Text style={styles.greeting}>Merchant Dashboard</Text>
        <Text style={styles.name}>{merchant?.businessName || user?.firstName || 'Merchant'}</Text>

        {merchant && (
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.label}>Status</Text>
              <Text style={[styles.value, { color: merchant.status === 'active' ? COLORS.green : COLORS.yellow }]}>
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
            <Text style={[styles.summaryValue, { color: COLORS.green }]}>K {summary.paid_total ?? '0.00'}</Text>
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

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: 20, paddingBottom: 48 },
  greeting: { fontSize: 13, color: COLORS.textSecondary },
  name: { fontSize: 22, fontWeight: '800', color: COLORS.white, marginTop: 2, marginBottom: 16 },
  card: {
    backgroundColor: COLORS.card, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: COLORS.border, marginBottom: 16,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  label: { color: COLORS.textSecondary, fontSize: 13 },
  value: { color: COLORS.white, fontWeight: '600', fontSize: 13 },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  summaryCard: {
    flex: 1, backgroundColor: COLORS.card, borderRadius: 14,
    padding: 14, borderWidth: 1, borderColor: COLORS.border,
  },
  summaryLabel: { fontSize: 11, color: COLORS.textMuted, marginBottom: 6 },
  summaryValue: { fontSize: 17, fontWeight: '800', color: COLORS.white },
  summarySub: { fontSize: 11, color: COLORS.textMuted, marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.white, marginBottom: 12 },
  empty: { paddingVertical: 24, alignItems: 'center' },
  emptyText: { color: COLORS.textMuted, fontSize: 14 },
  txRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.borderLight,
  },
  txInfo: { flex: 1, marginRight: 12 },
  txDesc: { color: COLORS.white, fontSize: 14, fontWeight: '600' },
  txDate: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  txAmount: { color: COLORS.green, fontWeight: '700', fontSize: 14 },
});
