/**
 * TransactionsScreen — real transaction history list.
 *
 * FIX (Batch 11): Was a placeholder.  Now loads from getTransactions(),
 * renders each entry with type icon, counterparty, amount, and status.
 * Supports pull-to-refresh and shows an empty state.
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, FlatList, RefreshControl,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/ThemeContext';
import { getTransactions } from '../services/api';

// ── Helpers ───────────────────────────────────────────────────────────────────

const TYPE_META: Record<string, { icon: string; label: string; sign: '+' | '−' }> = {
  send:     { icon: '↑', label: 'Sent',         sign: '−' },
  receive:  { icon: '↓', label: 'Received',      sign: '+' },
  topup:    { icon: '↓', label: 'Top Up',        sign: '+' },
  withdraw: { icon: '⬡', label: 'Withdrawal',    sign: '−' },
  merchant: { icon: '🏪', label: 'Payment',      sign: '−' },
  bill:     { icon: '⚡', label: 'Bill Payment', sign: '−' },
};

function txMeta(type: string) {
  return TYPE_META[type] ?? { icon: '•', label: 'Transaction', sign: '−' as const };
}

function fmtAmount(v: number) {
  return v.toLocaleString('en-ZM', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(iso: string) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('en-ZM', { day: 'numeric', month: 'short' }) +
    '  ' + d.toLocaleTimeString('en-ZM', { hour: '2-digit', minute: '2-digit' });
}

function statusColor(status: string, C: any) {
  if (status === 'completed' || status === 'success') return C.green;
  if (status === 'failed' || status === 'declined')   return C.red;
  return C.textMuted;
}

// ── Component ─────────────────────────────────────────────────────────────────

interface Tx {
  id: string;
  type: string;
  counterparty: string;
  amount: number;
  currency: string;
  status: string;
  timestamp: string;
  memo?: string;
}

export default function TransactionsScreen() {
  const { user } = useAuth();
  const { C }    = useAppTheme();
  const s        = makeStyles(C);

  const [txns,      setTxns]      = useState<Tx[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [refreshing,setRefreshing]= useState(false);
  const [filter,    setFilter]    = useState<'all' | 'send' | 'receive' | 'topup'>('all');
  const [error,     setError]     = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await getTransactions(user?.phoneNumber || '');
      setTxns(data);
    } catch (e: any) {
      setError(e.message || 'Could not load transactions');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const FILTERS = [
    { key: 'all',     label: 'All'      },
    { key: 'send',    label: 'Sent'     },
    { key: 'receive', label: 'Received' },
    { key: 'topup',   label: 'Top Up'   },
  ] as const;

  const visible = filter === 'all' ? txns : txns.filter(t => t.type === filter);

  const renderItem = ({ item }: { item: Tx }) => {
    const meta  = txMeta(item.type);
    const color = meta.sign === '+' ? C.green : C.white;
    return (
      <View style={s.item}>
        <View style={[s.iconBubble, meta.sign === '+' ? s.iconGreen : s.iconBlue]}>
          <Text style={s.iconText}>{meta.icon}</Text>
        </View>
        <View style={s.itemBody}>
          <Text style={s.itemLabel} numberOfLines={1}>{meta.label}</Text>
          <Text style={s.itemSub} numberOfLines={1}>{item.counterparty || item.memo || '—'}</Text>
          <Text style={[s.itemStatus, { color: statusColor(item.status, C) }]}>
            {item.status}
          </Text>
        </View>
        <View style={s.itemRight}>
          <Text style={[s.itemAmount, { color }]}>
            {meta.sign} {item.currency} {fmtAmount(item.amount)}
          </Text>
          <Text style={s.itemDate}>{fmtDate(item.timestamp)}</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      {/* Header */}
      <View style={s.header}>
        <Text style={s.title}>Transaction History</Text>
      </View>

      {/* Filter tabs */}
      <View style={s.filterRow}>
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f.key}
            style={[s.filterBtn, filter === f.key && s.filterBtnActive]}
            onPress={() => setFilter(f.key)}
          >
            <Text style={[s.filterText, filter === f.key && s.filterTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <ActivityIndicator style={{ flex: 1 }} color={C.accent} />
      ) : error ? (
        <View style={s.center}>
          <Text style={s.errorText}>{error}</Text>
          <TouchableOpacity style={s.retryBtn} onPress={load}>
            <Text style={s.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={t => t.id}
          renderItem={renderItem}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} />
          }
          ItemSeparatorComponent={() => <View style={s.sep} />}
          contentContainerStyle={visible.length === 0 ? { flex: 1 } : { paddingBottom: 24 }}
          ListEmptyComponent={() => (
            <View style={s.center}>
              <Text style={s.emptyIcon}>📋</Text>
              <Text style={s.emptyTitle}>No transactions</Text>
              <Text style={s.emptySub}>
                {filter === 'all' ? 'Your transaction history will appear here.' : `No ${filter} transactions.`}
              </Text>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────

function makeStyles(C: any) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    header:    { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
    title:     { fontSize: 22, fontWeight: '800', color: C.white },

    filterRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingBottom: 12 },
    filterBtn: {
      paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20,
      backgroundColor: C.card, borderWidth: 1, borderColor: C.border,
    },
    filterBtnActive: { backgroundColor: C.accent, borderColor: C.accent },
    filterText:      { fontSize: 13, color: C.textSecondary, fontWeight: '600' },
    filterTextActive:{ color: '#1A1F36' },

    item: {
      flexDirection: 'row', alignItems: 'center',
      paddingHorizontal: 20, paddingVertical: 14,
    },
    iconBubble: {
      width: 40, height: 40, borderRadius: 20,
      alignItems: 'center', justifyContent: 'center', marginRight: 12,
    },
    iconGreen: { backgroundColor: 'rgba(0,215,158,0.15)' },
    iconBlue:  { backgroundColor: 'rgba(0,130,255,0.15)' },
    iconText:  { fontSize: 18 },
    itemBody:  { flex: 1, gap: 2 },
    itemLabel: { fontSize: 14, fontWeight: '700', color: C.white },
    itemSub:   { fontSize: 12, color: C.textSecondary },
    itemStatus:{ fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
    itemRight: { alignItems: 'flex-end', gap: 2 },
    itemAmount:{ fontSize: 14, fontWeight: '800' },
    itemDate:  { fontSize: 11, color: C.textMuted },
    sep:       { height: 1, backgroundColor: C.border, marginLeft: 72 },

    center:    { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
    emptyIcon: { fontSize: 48, marginBottom: 12 },
    emptyTitle:{ fontSize: 17, fontWeight: '700', color: C.white, marginBottom: 6 },
    emptySub:  { fontSize: 13, color: C.textSecondary, textAlign: 'center' },
    errorText: { fontSize: 14, color: C.red, textAlign: 'center', marginBottom: 12 },
    retryBtn:  { paddingHorizontal: 24, paddingVertical: 10, backgroundColor: C.accent, borderRadius: 20 },
    retryText: { color: '#1A1F36', fontWeight: '700' },
  });
}
