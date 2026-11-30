import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, RefreshControl, ScrollView,
  StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getWalletBalance, getTransactions, type WalletBalances } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/ThemeContext';
import { RootStackParamList } from '../navigation/AppNavigator';

type Nav = NativeStackNavigationProp<RootStackParamList>;

// Each button gets its own brand color — matches the web frontend
const ACTION_BTNS: {
  label: string; icon: string; route: keyof RootStackParamList; color: string; bg: string;
}[] = [
  { label: 'Send Money', icon: '↑',  route: 'SendMoney', color: '#00D9C0', bg: 'rgba(0,217,192,0.15)'   },
  { label: 'Top Up',     icon: '↓',  route: 'TopUp',     color: '#4D9EFF', bg: 'rgba(77,158,255,0.15)'  },
  { label: 'Withdraw',   icon: '↥',  route: 'Withdraw',  color: '#F97316', bg: 'rgba(249,115,22,0.15)'  },
  { label: 'QR Pay',     icon: '⊞',  route: 'QR',        color: '#A78BFA', bg: 'rgba(167,139,250,0.15)' },
  { label: 'Bills',      icon: '⚡', route: 'Bills',     color: '#FFB830', bg: 'rgba(255,184,48,0.15)'  },
  { label: 'USSD',       icon: '☎',  route: 'USSD',      color: '#10D98A', bg: 'rgba(16,217,138,0.15)'  },
];

export default function DashboardScreen() {
  const nav           = useNavigation<Nav>();
  const { user, logout } = useAuth();
  const { C, isDark, toggle } = useAppTheme();

  const [balance,  setBalance]   = useState<WalletBalances | null>(null);
  const [balanceError, setBalanceError] = useState(false);
  const [txns,     setTxns]      = useState<any[]>([]);
  const [loading,  setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [hidden,   setHidden]    = useState(false);

  const load = useCallback(async () => {
    try {
      const phone = user?.phoneNumber || '';
      const [bal, history] = await Promise.allSettled([
        getWalletBalance(phone),
        getTransactions(phone),
      ]);
      if (bal.status === 'fulfilled') setBalance(bal.value);
      setBalanceError(bal.status === 'rejected');   // never show a zero balance because loading failed
      if (history.status === 'fulfilled') setTxns((history.value as any[]).slice(0, 5));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const fmt = (v: number) =>
    v.toLocaleString('en-ZM', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // FIX (Batch 11): compute real money-in/out from loaded transactions
  const moneyIn  = txns.filter(t => ['receive', 'topup'].includes(t.type))
                       .reduce((s: number, t: any) => s + (Number(t.amount) || 0), 0);
  const moneyOut = txns.filter(t => !['receive', 'topup'].includes(t.type))
                       .reduce((s: number, t: any) => s + (Number(t.amount) || 0), 0);

  const txColor = (type: string) => {
    if (['receive', 'topup'].includes(type)) return C.green;
    if (type === 'merchant') return C.accent;
    return C.red;
  };
  const txSign = (type: string) => (['receive', 'topup'].includes(type) ? '+' : '−');

  // Dynamic styles from theme
  const s = makeStyles(C, isDark);

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={s.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} />
        }
      >
        {/* ── Header ──────────────────────────────────────────────────── */}
        <View style={s.header}>
          <View>
            <Text style={s.greeting}>Good day,</Text>
            <Text style={s.name}>{user?.firstName || 'User'} {user?.lastName || ''}</Text>
          </View>
          <View style={s.headerRight}>
            {/* Theme toggle */}
            <TouchableOpacity style={s.themeBtn} onPress={toggle}>
              <Text style={{ fontSize: 16 }}>{isDark ? '☀️' : '🌙'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => nav.navigate('Profile')} style={s.avatar}>
              <Text style={s.avatarText}>{(user?.firstName?.[0] || '?').toUpperCase()}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Balance card — glows from inside ────────────────────────── */}
        <View style={s.balCard}>
          {/* Glow layers (simulated radial gradient) */}
          <View style={s.glowTeal} />
          <View style={s.glowViolet} />

          <View style={s.balTop}>
            <View>
              <Text style={s.balLabel}>AfriSwip Wallet</Text>
              <Text style={s.balSub}>
                {isDark ? '◆ Dark Mode' : '◇ Light Mode'}
              </Text>
            </View>
            <TouchableOpacity onPress={() => setHidden(h => !h)} style={s.eyeBtn}>
              <Text style={{ fontSize: 20 }}>{hidden ? '👁' : '🫣'}</Text>
            </TouchableOpacity>
          </View>

          <Text style={s.balCurrency}>Total balance · {balance?.currency ?? 'ZMW'}</Text>
          {loading
            ? <ActivityIndicator color={C.accent} style={{ marginVertical: 12 }} />
            : <Text style={s.balAmount}>
                {hidden ? '• • • • •' : balance ? fmt(balance.total) : '—'}
              </Text>
          }
          {!loading && balanceError && (
            <Text style={s.balNote}>We could not load your balance. Pull down to try again.</Text>
          )}

          {balance && (
            <View style={s.splitRow}>
              <View style={[s.splitBox, { borderColor: C.accent }]}>
                <Text style={s.balStatLabel}>Available to withdraw</Text>
                <Text style={s.splitValue}>{hidden ? '• • •' : fmt(balance.available)}</Text>
              </View>
              <View style={[s.splitBox, { borderColor: C.border }]}>
                <Text style={s.balStatLabel}>On hold</Text>
                <Text style={s.splitValue}>{hidden ? '• • •' : fmt(balance.onHold)}</Text>
              </View>
            </View>
          )}

          {balance && balance.heldSales.length > 0 && (
            <View style={s.heldList}>
              <Text style={s.balNote}>
                Online sales waiting for pickup. Each becomes available once its pickup is confirmed with the pickup code.
              </Text>
              {balance.heldSales.slice(0, 5).map(sale => (
                <View key={sale.orderReference} style={s.heldRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.heldOrder} numberOfLines={1}>Order {sale.orderReference}</Text>
                    <Text style={s.balNote}>{sale.statusLabel}</Text>
                  </View>
                  <Text style={s.heldOrder}>{hidden ? '• • •' : fmt(sale.amount)}</Text>
                </View>
              ))}
              {balance.heldSales.length > 5 && <Text style={s.balNote}>and {balance.heldSales.length - 5} more</Text>}
            </View>
          )}

          <View style={s.balStatsRow}>
            <View style={s.balStat}>
              <Text style={s.balStatLabel}>Money In</Text>
              <Text style={[s.balStatVal, { color: C.green }]}>
                {loading ? '—' : `▲ ${fmt(moneyIn)}`}
              </Text>
            </View>
            <View style={s.balStatDivider} />
            <View style={s.balStat}>
              <Text style={s.balStatLabel}>Money Out</Text>
              <Text style={[s.balStatVal, { color: C.red }]}>
                {loading ? '—' : `▼ ${fmt(moneyOut)}`}
              </Text>
            </View>
            <View style={s.balStatDivider} />
            <View style={s.balStat}>
              <Text style={s.balStatLabel}>KYC</Text>
              <Text style={[s.balStatVal, { color: C.accent }]}>
                {balance ? balance.kycTier : '—'}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Action buttons — each with its own brand color ──────────── */}
        <View style={s.actionsGrid}>
          {ACTION_BTNS.map((btn) => (
            <TouchableOpacity
              key={btn.route}
              style={s.actionBtn}
              onPress={() => nav.navigate(btn.route)}
              activeOpacity={0.75}
            >
              <View style={[s.actionIcon, { backgroundColor: btn.bg, borderColor: btn.color + '40' }]}>
                <Text style={[s.actionIconText, { color: btn.color }]}>
                  {btn.icon}
                </Text>
              </View>
              <Text style={[s.actionLabel, { color: btn.color }]}>
                {btn.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Tap to Pay promo card ────────────────────────────────────── */}
        <TouchableOpacity style={s.tapCard} onPress={() => nav.navigate('SoftPOS')} activeOpacity={0.85}>
          <View style={s.tapGlow} />
          <View style={s.tapLeft}>
            <Text style={s.tapIcon}>💳</Text>
            <View>
              <Text style={s.tapTitle}>Tap to Pay</Text>
              <Text style={s.tapSub}>Accept card payments via NFC</Text>
            </View>
          </View>
          <Text style={s.tapArrow}>›</Text>
        </TouchableOpacity>

        {/* ── Recent transactions ──────────────────────────────────────── */}
        <View style={s.sectionHead}>
          <Text style={s.sectionTitle}>Recent</Text>
          <TouchableOpacity onPress={() => nav.navigate('Transactions')}>
            <Text style={s.sectionLink}>See all</Text>
          </TouchableOpacity>
        </View>

        <View style={s.txList}>
          {txns.length === 0 && !loading ? (
            <View style={s.empty}>
              <Text style={{ fontSize: 28, marginBottom: 8 }}>🌟</Text>
              <Text style={s.emptyText}>No transactions yet</Text>
            </View>
          ) : (
            txns.map(tx => (
              <View key={tx.id} style={s.txRow}>
                <View style={[s.txIcon, { backgroundColor: txColor(tx.type) + '20' }]}>
                  <Text style={{ fontSize: 16 }}>
                    {['receive', 'topup'].includes(tx.type) ? '↓' :
                     tx.type === 'merchant' ? '🏪' : '↑'}
                  </Text>
                </View>
                <View style={s.txInfo}>
                  <Text style={s.txName} numberOfLines={1}>
                    {tx.counterparty || tx.memo || tx.type}
                  </Text>
                  <Text style={s.txDate}>
                    {tx.timestamp ? new Date(tx.timestamp).toLocaleDateString() : ''} · {tx.status}
                  </Text>
                </View>
                <Text style={[s.txAmt, { color: txColor(tx.type) }]}>
                  {txSign(tx.type)} {tx.currency} {tx.amount?.toLocaleString('en-ZM', { minimumFractionDigits: 2 })}
                </Text>
              </View>
            ))
          )}
        </View>

        {/* ── Sign out ─────────────────────────────────────────────────── */}
        <TouchableOpacity style={s.logoutBtn} onPress={logout}>
          <Text style={s.logoutText}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

/* ── Dynamic styles — recreated when theme changes ──────────────────── */
function makeStyles(C: ReturnType<typeof import('../theme/ThemeContext').useAppTheme>['C'], isDark: boolean) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    scroll:    { padding: 20, paddingBottom: 56 },

    /* Header */
    header:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    greeting:    { fontSize: 12, color: C.textSecondary, fontWeight: '600' },
    name:        { fontSize: 22, fontWeight: '800', color: C.white, letterSpacing: -0.5, marginTop: 2 },
    headerRight: { flexDirection: 'row', gap: 10, alignItems: 'center' },
    themeBtn: {
      width: 36, height: 36, borderRadius: 10,
      backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
      borderWidth: 1, borderColor: C.border,
      alignItems: 'center', justifyContent: 'center',
    },
    avatar: {
      width: 38, height: 38, borderRadius: 12,
      backgroundColor: C.accentDim, borderWidth: 1.5, borderColor: C.accentBorder,
      alignItems: 'center', justifyContent: 'center',
    },
    avatarText: { fontSize: 15, fontWeight: '800', color: C.accent },

    /* Balance card */
    balCard: {
      borderRadius: 24, padding: 22, marginBottom: 20,
      backgroundColor: isDark ? '#0E1525' : '#FFFFFF',
      borderWidth: 1, borderColor: isDark ? 'rgba(0,217,192,0.18)' : 'rgba(0,184,168,0.25)',
      overflow: 'hidden', position: 'relative',
      ...(isDark
        ? { shadowColor: '#00D9C0', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 20, elevation: 8 }
        : { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 4 }),
    },
    /* Glow blobs */
    glowTeal: {
      position: 'absolute', width: 180, height: 180, borderRadius: 90,
      backgroundColor: isDark ? 'rgba(0,217,192,0.14)' : 'rgba(0,184,168,0.08)',
      top: -60, right: -60,
    },
    glowViolet: {
      position: 'absolute', width: 140, height: 140, borderRadius: 70,
      backgroundColor: isDark ? 'rgba(124,92,250,0.12)' : 'rgba(124,92,250,0.05)',
      bottom: -40, left: -40,
    },
    balTop:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 },
    balLabel:{ fontSize: 12, fontWeight: '700', color: C.textSecondary, textTransform: 'uppercase', letterSpacing: 0.6 },
    balSub:  { fontSize: 10, color: C.textMuted, marginTop: 2 },
    eyeBtn:  { padding: 4 },
    balCurrency: { fontSize: 13, color: C.textSecondary, marginBottom: 4 },
    balAmount:   { fontSize: 42, fontWeight: '800', color: C.white, letterSpacing: -1.5, lineHeight: 48 },
    balNote:     { fontSize: 11, color: C.textMuted, marginTop: 4 },
    splitRow:    { flexDirection: 'row', gap: 10, marginTop: 14 },
    splitBox:    { flex: 1, borderWidth: 1, borderRadius: 14, padding: 10 },
    splitValue:  { fontSize: 18, fontWeight: '800', color: C.white },
    heldList:    { marginTop: 12, gap: 6 },
    heldRow:     { flexDirection: 'row', alignItems: 'center', gap: 10 },
    heldOrder:   { fontSize: 13, fontWeight: '700', color: C.white },
    balStatsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 18, paddingTop: 14, borderTopWidth: 1, borderTopColor: C.border },
    balStat:     { flex: 1, alignItems: 'center' },
    balStatLabel:{ fontSize: 10, color: C.textMuted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 3 },
    balStatVal:  { fontSize: 13, fontWeight: '700' },
    balStatDivider: { width: 1, height: 28, backgroundColor: C.border },

    /* Actions — 3-col grid, each button has its own accent color */
    actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 20 },
    actionBtn: {
      width: '30%', paddingVertical: 18,
      backgroundColor: isDark ? C.card : '#FFFFFF',
      borderRadius: 20,
      borderWidth: 1, borderColor: C.border,
      alignItems: 'center', justifyContent: 'center', gap: 10,
      ...(isDark
        ? { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 }
        : { shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2 }),
    },
    actionIcon: {
      width: 48, height: 48, borderRadius: 16,
      alignItems: 'center', justifyContent: 'center',
      borderWidth: 1,
    },
    actionIconText:    { fontSize: 22, fontWeight: '700' },
    actionLabel:       { fontSize: 11, fontWeight: '700', letterSpacing: 0.2, textAlign: 'center' },

    /* Tap to Pay promo */
    tapCard: {
      borderRadius: 18, padding: 16, marginBottom: 22,
      backgroundColor: isDark ? '#0E1525' : '#FFFFFF',
      borderWidth: 1, borderColor: C.accentBorder,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      overflow: 'hidden', position: 'relative',
    },
    tapGlow: {
      position: 'absolute', width: 100, height: 100, borderRadius: 50,
      backgroundColor: C.accentDim, right: 30, top: -20,
    },
    tapLeft:  { flexDirection: 'row', alignItems: 'center', gap: 12 },
    tapIcon:  { fontSize: 26 },
    tapTitle: { fontSize: 15, fontWeight: '800', color: C.white, marginBottom: 2 },
    tapSub:   { fontSize: 12, color: C.textSecondary },
    tapArrow: { fontSize: 28, color: C.accent, fontWeight: '300' },

    /* Section header */
    sectionHead:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    sectionTitle: { fontSize: 16, fontWeight: '800', color: C.white, letterSpacing: -0.3 },
    sectionLink:  { fontSize: 13, color: C.accent, fontWeight: '600' },

    /* Transactions */
    txList: {
      backgroundColor: C.card, borderRadius: 18,
      borderWidth: 1, borderColor: C.border,
      overflow: 'hidden', marginBottom: 20,
    },
    txRow:  {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      padding: 14, borderBottomWidth: 1, borderBottomColor: C.borderLight,
    },
    txIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    txInfo: { flex: 1, minWidth: 0 },
    txName: { fontSize: 13, fontWeight: '600', color: C.white },
    txDate: { fontSize: 11, color: C.textMuted, marginTop: 2 },
    txAmt:  { fontWeight: '700', fontSize: 13, flexShrink: 0, fontVariant: ['tabular-nums'] },

    empty:     { padding: 32, alignItems: 'center' },
    emptyText: { color: C.textMuted, fontSize: 14 },

    logoutBtn:  { alignItems: 'center', paddingVertical: 14 },
    logoutText: { color: C.red, fontSize: 14, fontWeight: '600' },
  });
}
