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
import { getServicesStatus, getFraudSummary, getAdminUsers } from '../services/api';
import { COLORS } from '../theme/colors';

export default function AdminScreen() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [services, setServices] = useState<Record<string, any>>({});
  const [fraud, setFraud] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);

  const load = useCallback(async () => {
    try {
      const [s, f, u] = await Promise.allSettled([
        getServicesStatus(),
        getFraudSummary(),
        getAdminUsers(10),
      ]);
      if (s.status === 'fulfilled') setServices(s.value || {});
      if (f.status === 'fulfilled') setFraud(f.value);
      if (u.status === 'fulfilled') setUsers(u.value);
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

  const fraudStats = [
    { label: 'Open Alerts', value: fraud?.openAlerts ?? 0, color: COLORS.yellow },
    { label: 'Critical', value: fraud?.criticalAlerts ?? 0, color: COLORS.red },
    { label: 'Flagged Today', value: fraud?.flaggedToday ?? 0, color: COLORS.orange },
    { label: 'Blocked IPs', value: fraud?.blockedIps ?? 0, color: COLORS.textSecondary },
  ];

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.accent} />}
      >
        <Text style={styles.greeting}>Platform Admin</Text>
        <Text style={styles.name}>System Overview</Text>

        <Text style={styles.sectionTitle}>Services</Text>
        <View style={styles.card}>
          {Object.keys(services).length === 0 ? (
            <Text style={styles.emptyText}>No service status data</Text>
          ) : (
            Object.entries(services).map(([key, val]) => (
              <View key={key} style={styles.row}>
                <Text style={styles.label}>{key}</Text>
                <Text style={[styles.value, { color: String(val).toLowerCase().includes('up') || val === true ? COLORS.green : COLORS.textSecondary }]}>
                  {String(typeof val === 'object' ? JSON.stringify(val) : val)}
                </Text>
              </View>
            ))
          )}
        </View>

        <Text style={styles.sectionTitle}>Fraud & Risk</Text>
        <View style={styles.summaryGrid}>
          {fraudStats.map(s => (
            <View key={s.label} style={styles.summaryCard}>
              <Text style={[styles.summaryValue, { color: s.color }]}>{s.value}</Text>
              <Text style={styles.summaryLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>Recent Users</Text>
        {users.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No users found</Text>
          </View>
        ) : (
          users.map(u => (
            <View key={u.id} style={styles.userRow}>
              <View style={styles.userInfo}>
                <Text style={styles.userName} numberOfLines={1}>{u.fullName || u.phoneNumber}</Text>
                <Text style={styles.userMeta}>{u.phoneNumber} · {u.accountType}</Text>
              </View>
              <View style={[styles.badge, { backgroundColor: u.isFrozen ? COLORS.redBg : COLORS.greenBg }]}>
                <Text style={[styles.badgeText, { color: u.isFrozen ? COLORS.red : COLORS.green }]}>
                  {u.isFrozen ? 'Frozen' : u.isVerified ? 'Verified' : 'Active'}
                </Text>
              </View>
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
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.white, marginBottom: 12, marginTop: 4 },
  card: {
    backgroundColor: COLORS.card, borderRadius: 16, padding: 16,
    borderWidth: 1, borderColor: COLORS.border, marginBottom: 8,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  label: { color: COLORS.textSecondary, fontSize: 13 },
  value: { color: COLORS.white, fontWeight: '600', fontSize: 13 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8 },
  summaryCard: {
    width: '47%', flex: 1, minWidth: '47%',
    backgroundColor: COLORS.card, borderRadius: 14, padding: 14,
    borderWidth: 1, borderColor: COLORS.border, alignItems: 'center',
  },
  summaryValue: { fontSize: 22, fontWeight: '800' },
  summaryLabel: { fontSize: 11, color: COLORS.textMuted, marginTop: 4 },
  empty: { paddingVertical: 24, alignItems: 'center' },
  emptyText: { color: COLORS.textMuted, fontSize: 14 },
  userRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.borderLight,
  },
  userInfo: { flex: 1, marginRight: 12 },
  userName: { color: COLORS.white, fontSize: 14, fontWeight: '600' },
  userMeta: { color: COLORS.textMuted, fontSize: 11, marginTop: 2 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '700' },
});
