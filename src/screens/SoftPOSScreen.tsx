/**
 * SoftPOS — Tap to Pay screen.
 *
 * Flow:
 *   1. Merchant enters amount
 *   2. Taps "Accept Card"  →  phone NFC activates
 *   3. Customer taps their card
 *   4. EMV APDU exchange  →  ARQC extracted
 *   5. POST to backend  →  backend routes to Lenco / processor
 *   6. Show success / decline / error
 *
 * Requires:  npx expo install react-native-nfc-manager
 * Requires:  development build (not Expo Go)
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/ThemeContext';
import { DARK } from '../theme/colors';
import { submitCardTap, getMyPosTerminals, apiClient } from '../services/api';

// ── Terminal registration helper ───────────────────────────────────────────────

async function registerTerminal(label: string): Promise<string> {
  // Use a hardware-derived fingerprint; fallback to a random ID on simulators.
  let deviceId = '';
  try {
    // expo-device is already installed for Expo builds
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Device = require('expo-device');
    deviceId = Device.deviceName || Device.modelName || '';
  } catch (_) {}
  if (!deviceId) deviceId = 'SIM-' + Math.random().toString(36).slice(2, 10).toUpperCase();

  const m = `
    mutation($label: String!, $deviceId: String!) {
      registerSoftPosTerminal(label: $label, deviceId: $deviceId) {
        terminalId
        status
        ok
        error
      }
    }
  `;
  const res = await apiClient(m, { label, deviceId });
  if (res?.registerSoftPosTerminal?.error) throw new Error(res.registerSoftPosTerminal.error);
  const tid = res?.registerSoftPosTerminal?.terminalId;
  if (!tid) throw new Error('Registration failed');
  return tid;
}
import { readEMVCard, cancelNFC, isNFCSupported, type NFCStatus } from '../services/nfc';

// Module-level colour fallback (dark palette) — used by StyleSheet.create()
// and sub-components. Inside the main component, the themed `C` overrides.
const C = {
  bg:         DARK.bg,
  card:       DARK.card,
  card2:      DARK.card2,
  border:     DARK.border,
  teal:       DARK.accent,
  tealDim:    DARK.accentDim,
  tealBorder: DARK.accentBorder,
  white:      DARK.white,
  muted:      DARK.textSecondary,
  dim:        DARK.textMuted,
  green:      DARK.green,
  greenDim:   DARK.greenDim,
  red:        DARK.red,
  redDim:     DARK.redDim,
  amber:      DARK.yellow,
};

// ─── Status messages ─────────────────────────────────────────────────────────

const STATUS_LABEL: Record<NFCStatus, string> = {
  idle:       '',
  waiting:    'Hold card near the back of the phone',
  reading:    'Reading card…',
  processing: 'Authorising payment…',
  success:    'Payment accepted',
  declined:   'Payment declined',
  error:      'Card read failed',
};

const STATUS_COLOR: Record<NFCStatus, string> = {
  idle:       C.muted,
  waiting:    C.teal,
  reading:    C.teal,
  processing: C.amber,
  success:    C.green,
  declined:   C.red,
  error:      C.red,
};

// ─── NFC pulse animation ──────────────────────────────────────────────────────

function NFCPulse({ status }: { status: NFCStatus }) {
  const pulse1 = useRef(new Animated.Value(0)).current;
  const pulse2 = useRef(new Animated.Value(0)).current;
  const pulse3 = useRef(new Animated.Value(0)).current;

  const isActive = status === 'waiting' || status === 'reading';
  const isDone   = status === 'success';
  const isFail   = status === 'declined' || status === 'error';

  useEffect(() => {
    if (!isActive) {
      pulse1.setValue(0); pulse2.setValue(0); pulse3.setValue(0);
      return;
    }
    const anim = (val: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(val, { toValue: 1, duration: 1200, useNativeDriver: true, easing: Easing.out(Easing.ease) }),
          Animated.timing(val, { toValue: 0, duration: 0,    useNativeDriver: true }),
        ]),
      );
    const a1 = anim(pulse1, 0);
    const a2 = anim(pulse2, 400);
    const a3 = anim(pulse3, 800);
    a1.start(); a2.start(); a3.start();
    return () => { a1.stop(); a2.stop(); a3.stop(); };
  }, [isActive]);

  const ringColor = isFail ? C.red : isDone ? C.green : C.teal;
  const icon = isFail ? '✗' : isDone ? '✓' : '📱';

  return (
    <View style={pulse.container}>
      {[pulse1, pulse2, pulse3].map((p, i) => (
        <Animated.View
          key={i}
          style={[pulse.ring, {
            borderColor: ringColor,
            opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
            transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [1, 2.8] }) }],
          }]}
        />
      ))}
      <View style={[pulse.iconWrap, { backgroundColor: isFail ? C.redDim : isDone ? C.greenDim : C.tealDim, borderColor: isFail ? C.red : isDone ? C.green : C.teal }]}>
        <Text style={[pulse.icon, { color: isFail ? C.red : isDone ? C.green : C.teal }]}>
          {status === 'processing' ? '⏳' : icon}
        </Text>
      </View>
    </View>
  );
}

const pulse = StyleSheet.create({
  container: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center', marginVertical: 28 },
  ring: { position: 'absolute', width: 140, height: 140, borderRadius: 70, borderWidth: 2 },
  iconWrap: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  icon: { fontSize: 30 },
});

// ─── Last receipt card ────────────────────────────────────────────────────────

interface Receipt {
  amount: number;
  scheme: string;
  last4: string;
  ref: string;
  time: string;
}

function ReceiptCard({ r }: { r: Receipt }) {
  return (
    <View style={styles.receipt}>
      <View style={styles.receiptRow}>
        <Text style={styles.receiptLabel}>Amount</Text>
        <Text style={[styles.receiptValue, { color: C.teal, fontSize: 18, fontWeight: '800' }]}>
          K {r.amount.toLocaleString('en-ZM', { minimumFractionDigits: 2 })}
        </Text>
      </View>
      <View style={styles.receiptRow}>
        <Text style={styles.receiptLabel}>Card</Text>
        <Text style={styles.receiptValue}>{r.scheme} •••• {r.last4}</Text>
      </View>
      <View style={styles.receiptRow}>
        <Text style={styles.receiptLabel}>Reference</Text>
        <Text style={[styles.receiptValue, { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 11 }]}>{r.ref}</Text>
      </View>
      <View style={styles.receiptRow}>
        <Text style={styles.receiptLabel}>Time</Text>
        <Text style={styles.receiptValue}>{r.time}</Text>
      </View>
    </View>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────

export default function SoftPOSScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'SoftPOS'>>();
  const pushed = route.params;
  const { user } = useAuth();
  const { C: themeC, isDark, toggle: toggleTheme } = useAppTheme();

  // Map theme colours to the local C token shape expected by this screen
  const C = {
    bg:         themeC.bg,
    card:       themeC.card,
    card2:      themeC.card2,
    border:     themeC.border,
    teal:       themeC.accent,
    tealDim:    themeC.accentDim,
    tealBorder: themeC.accentBorder,
    white:      themeC.white,
    muted:      themeC.textSecondary,
    dim:        themeC.textMuted,
    green:      themeC.green,
    greenDim:   themeC.greenDim,
    red:        themeC.red,
    redDim:     themeC.redDim,
    amber:      themeC.yellow,
  };

  const [amount, setAmount]           = useState(pushed?.pushedAmount ? String(pushed.pushedAmount) : '');
  const [note, setNote]               = useState(pushed?.pushedPurpose || '');
  // Locks the amount field when it arrived via a Tap to Pay push — the
  // cashier shouldn't be able to silently collect a different amount than
  // what ERP (or whichever app) pushed and is waiting to hear back about.
  const isPushedAmount = !!pushed?.pushedAmount;
  const [status, setStatus]           = useState<NFCStatus>('idle');
  const [error, setError]             = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<Receipt | null>(null);
  const [terminalId, setTerminalId]   = useState<string | null>(null);
  const [nfcAvailable, setNfcAvailable] = useState<boolean | null>(null);
  // FIX (Batch 11): terminal registration state
  const [terminalLabel,   setTerminalLabel]   = useState('');
  const [registering,     setRegistering]     = useState(false);
  const [showRegister,    setShowRegister]    = useState(false);

  const isActive = status === 'waiting' || status === 'reading' || status === 'processing';

  // ── Check NFC availability + load first terminal ────────────────────────
  useEffect(() => {
    isNFCSupported().then(setNfcAvailable);
    // A push always names the exact terminal the amount was sent to — use
    // it directly rather than waiting on getMyPosTerminals' own guess.
    if (pushed?.pushedTerminalId) {
      setTerminalId(pushed.pushedTerminalId);
      return;
    }
    getMyPosTerminals().then(terminals => {
      const active = terminals.find((t: any) => t.status === 'active');
      if (active) setTerminalId(active.terminalId);
    }).catch(() => {});
  }, [pushed?.pushedTerminalId]);

  // ── Start NFC flow ────────────────────────────────────────────────────────
  const startAcceptCard = useCallback(async () => {
    const parsed = parseFloat(amount);
    if (!parsed || parsed <= 0) {
      Alert.alert('Enter amount', 'Please enter a valid payment amount before tapping.');
      return;
    }
    if (!terminalId) {
      Alert.alert(
        'No terminal',
        'Register a SoftPOS terminal first in the Merchant dashboard.',
        [{ text: 'OK' }],
      );
      return;
    }

    setError(null);
    setLastReceipt(null);
    setStatus('idle');

    // ── Read card ───────────────────────────────────────────────────────────
    const result = await readEMVCard(parsed, setStatus);

    if (!result.success || !result.cardData) {
      setError(result.error || 'Card read failed — please try again');
      setStatus('error');
      Vibration.vibrate([0, 100, 100, 100]); // triple buzz = fail
      return;
    }

    // ── Submit to backend ───────────────────────────────────────────────────
    setStatus('processing');
    try {
      const response = await submitCardTap({
        terminalId,
        amount: parsed,
        currency: 'ZMW',
        emvData: result.cardData,
        note: note.trim() || undefined,
      });

      if (response.ok) {
        setStatus('success');
        Vibration.vibrate(200); // single long buzz = success
        setLastReceipt({
          amount: parsed,
          scheme: result.cardData.cardScheme,
          last4: result.cardData.panLast4,
          ref: response.reference || 'POS-' + Date.now(),
          time: new Date().toLocaleTimeString(),
        });
        setAmount('');
        setNote('');
      } else {
        setStatus('declined');
        setError(response.error || 'Transaction declined by card issuer');
        Vibration.vibrate([0, 100, 100, 100]);
      }
    } catch (err: any) {
      setStatus('error');
      setError(err?.message || 'Could not connect to server');
      Vibration.vibrate([0, 100, 100, 100]);
    }
  }, [amount, note, terminalId]);

  // ── Register this device as a SoftPOS terminal ───────────────────────────
  const handleRegisterTerminal = useCallback(async () => {
    if (!terminalLabel.trim()) {
      Alert.alert('Label required', 'Enter a name for this terminal (e.g. "Counter 1").');
      return;
    }
    setRegistering(true);
    try {
      const tid = await registerTerminal(terminalLabel.trim());
      setTerminalId(tid);
      setShowRegister(false);
      setTerminalLabel('');
      Alert.alert('Terminal registered', `Terminal ID: ${tid}`);
    } catch (e: any) {
      Alert.alert('Registration failed', e.message || 'Try again.');
    } finally {
      setRegistering(false);
    }
  }, [terminalLabel]);

  // ── Cancel NFC on unmount ─────────────────────────────────────────────────
  useEffect(() => {
    return () => { cancelNFC().catch(() => {}); };
  }, []);

  const resetToIdle = () => {
    setStatus('idle');
    setError(null);
  };

  // ─── NFC not available ────────────────────────────────────────────────────
  if (nfcAvailable === false) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back}>
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Tap to Pay</Text>
        </View>
        <View style={styles.center}>
          <Text style={{ fontSize: 40, marginBottom: 16 }}>📵</Text>
          <Text style={[styles.statusLabel, { color: C.red }]}>NFC not available</Text>
          <Text style={[styles.statusSub, { marginTop: 8, textAlign: 'center', paddingHorizontal: 32 }]}>
            This device does not have NFC hardware. SoftPOS card acceptance requires an NFC-enabled Android phone.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Tap to Pay</Text>
        <View style={styles.terminalBadge}>
          <Text style={styles.terminalBadgeText}>
            {terminalId ? `📟 ${terminalId}` : '⚠ No terminal'}
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">

          {/* ── Pushed-session banner ──────────────────────────────────────── */}
          {isPushedAmount && !isActive && (
            <View style={styles.pushedBanner}>
              <Text style={styles.pushedBannerText}>
                📲 Amount sent from the till — tap the card to collect it
              </Text>
            </View>
          )}

          {/* ── Amount input ───────────────────────────────────────────────── */}
          {!isActive && (
            <View style={styles.amountCard}>
              <Text style={styles.amountLabel}>Amount (ZMW)</Text>
              <View style={styles.amountRow}>
                <Text style={styles.amountPrefix}>K</Text>
                <TextInput
                  style={styles.amountInput}
                  value={amount}
                  onChangeText={setAmount}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={C.dim}
                  returnKeyType="done"
                  editable={!isActive && !isPushedAmount}
                />
              </View>
              <TextInput
                style={styles.noteInput}
                value={note}
                onChangeText={setNote}
                placeholder="Note (optional)"
                placeholderTextColor={C.dim}
                returnKeyType="done"
                editable={!isActive}
              />
            </View>
          )}

          {/* ── NFC animation area ─────────────────────────────────────────── */}
          <View style={styles.nfcArea}>
            <NFCPulse status={status} />

            {amount && !isActive && status === 'idle' && (
              <Text style={styles.readyAmount}>
                K {parseFloat(amount || '0').toLocaleString('en-ZM', { minimumFractionDigits: 2 })}
              </Text>
            )}

            <Text style={[styles.statusLabel, { color: STATUS_COLOR[status] }]}>
              {STATUS_LABEL[status]}
            </Text>

            {error && (
              <Text style={styles.errorText}>{error}</Text>
            )}

            {(status === 'success' || status === 'error' || status === 'declined') && (
              <TouchableOpacity style={styles.resetBtn} onPress={resetToIdle}>
                <Text style={styles.resetBtnText}>New Transaction</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* ── Accept card button ─────────────────────────────────────────── */}
          {(status === 'idle' || status === 'error' || status === 'declined') && (
            <TouchableOpacity
              style={[styles.acceptBtn, (!amount || parseFloat(amount) <= 0) && styles.acceptBtnDisabled]}
              onPress={startAcceptCard}
              disabled={!amount || parseFloat(amount) <= 0 || isActive}
              activeOpacity={0.8}
            >
              <Text style={styles.acceptBtnIcon}>💳</Text>
              <Text style={styles.acceptBtnText}>Accept Card</Text>
            </TouchableOpacity>
          )}

          {/* ── Cancel (while NFC active) ──────────────────────────────────── */}
          {isActive && (
            <TouchableOpacity style={styles.cancelBtn} onPress={async () => { await cancelNFC(); resetToIdle(); }}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          )}

          {/* ── Last receipt ───────────────────────────────────────────────── */}
          {lastReceipt && status === 'success' && (
            <View style={{ marginTop: 8 }}>
              <Text style={styles.sectionTitle}>Receipt</Text>
              <ReceiptCard r={lastReceipt} />
            </View>
          )}

          {/* ── Scheme badges ──────────────────────────────────────────────── */}
          <View style={styles.schemeRow}>
            {['VISA', 'MC', 'AMEX'].map(s => (
              <View key={s} style={styles.schemeBadge}>
                <Text style={styles.schemeBadgeText}>{s}</Text>
              </View>
            ))}
          </View>

          {/* ── Info blurb ─────────────────────────────────────────────────── */}
          <View style={styles.infoBox}>
            <Text style={styles.infoTitle}>How to accept a card tap</Text>
            <Text style={styles.infoText}>
              1. Enter the amount above{'\n'}
              2. Tap Accept Card{'\n'}
              3. Ask customer to hold their card/phone near the back of this device{'\n'}
              4. Wait for the confirmation buzz
            </Text>
          </View>

          {/* ── FIX (Batch 11): Terminal registration panel ──────────────────── */}
          {!terminalId && (
            <View style={[styles.infoBox, { borderColor: C.teal, marginTop: 8 }]}>
              <Text style={styles.infoTitle}>Register this device</Text>
              {!showRegister ? (
                <>
                  <Text style={[styles.infoText, { marginBottom: 10 }]}>
                    This phone is not yet registered as a SoftPOS terminal.
                    Register it once to start accepting card payments.
                  </Text>
                  <TouchableOpacity
                    style={[styles.acceptBtn, { marginTop: 0, marginBottom: 0 }]}
                    onPress={() => setShowRegister(true)}
                  >
                    <Text style={styles.acceptBtnText}>Register Terminal</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <TextInput
                    style={[styles.noteInput, { marginBottom: 10 }]}
                    value={terminalLabel}
                    onChangeText={setTerminalLabel}
                    placeholder='Terminal name (e.g. "Counter 1")'
                    placeholderTextColor={C.dim}
                    returnKeyType="done"
                  />
                  <TouchableOpacity
                    style={[styles.acceptBtn, { marginTop: 0, marginBottom: 0 }, registering && styles.acceptBtnDisabled]}
                    onPress={handleRegisterTerminal}
                    disabled={registering}
                  >
                    {registering
                      ? <ActivityIndicator color="#1A1F36" />
                      : <Text style={styles.acceptBtnText}>Submit Registration</Text>}
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}

        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  center:    { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll:    { padding: 20, paddingBottom: 48 },

  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: C.border,
    backgroundColor: '#161B30',
  },
  back:     { marginRight: 12 },
  backText: { color: C.teal, fontSize: 14, fontWeight: '600' },
  headerTitle: { flex: 1, color: C.white, fontSize: 17, fontWeight: '700' },
  terminalBadge: {
    backgroundColor: C.card2, borderRadius: 6, borderWidth: 1, borderColor: C.border,
    paddingHorizontal: 8, paddingVertical: 3,
  },
  terminalBadgeText: { fontSize: 11, color: C.muted, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },

  pushedBanner: {
    backgroundColor: C.tealDim, borderRadius: 10, borderWidth: 1, borderColor: C.tealBorder,
    padding: 10, marginBottom: 8,
  },
  pushedBannerText: { color: C.teal, fontSize: 13, fontWeight: '600', textAlign: 'center' },

  amountCard: {
    backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border,
    padding: 18, marginBottom: 8,
  },
  amountLabel: { fontSize: 12, color: C.muted, fontWeight: '600', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  amountRow:   { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  amountPrefix:{ fontSize: 32, fontWeight: '800', color: C.teal, marginRight: 6 },
  amountInput: {
    flex: 1, fontSize: 40, fontWeight: '800', color: C.white,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    padding: 0,
  },
  noteInput: {
    backgroundColor: C.bg, borderRadius: 8, borderWidth: 1, borderColor: C.border,
    color: C.white, fontSize: 14, padding: 10,
  },

  nfcArea:  { alignItems: 'center', paddingVertical: 16 },
  readyAmount: { fontSize: 32, fontWeight: '800', color: C.white, marginBottom: 6, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  statusLabel: { fontSize: 15, fontWeight: '600', textAlign: 'center', marginBottom: 6 },
  statusSub:   { fontSize: 13, color: C.muted, textAlign: 'center' },
  errorText:   { fontSize: 13, color: C.red, textAlign: 'center', marginTop: 4, paddingHorizontal: 24 },

  acceptBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: C.teal, borderRadius: 14, paddingVertical: 16,
    marginTop: 4, marginBottom: 12,
  },
  acceptBtnDisabled: { opacity: 0.4 },
  acceptBtnIcon: { fontSize: 20 },
  acceptBtnText: { fontSize: 17, fontWeight: '800', color: '#1A1F36' },

  cancelBtn: {
    alignItems: 'center', justifyContent: 'center',
    borderRadius: 14, paddingVertical: 14,
    borderWidth: 1, borderColor: C.border, marginBottom: 12,
  },
  cancelBtnText: { fontSize: 15, color: C.muted, fontWeight: '600' },

  resetBtn: {
    marginTop: 16, paddingVertical: 10, paddingHorizontal: 20,
    borderRadius: 8, backgroundColor: C.card2, borderWidth: 1, borderColor: C.border,
  },
  resetBtnText: { color: C.teal, fontSize: 14, fontWeight: '600' },

  receipt: {
    backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.tealBorder,
    padding: 16,
  },
  receiptRow:   { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: C.border },
  receiptLabel: { color: C.muted, fontSize: 13 },
  receiptValue: { color: C.white, fontSize: 13, fontWeight: '600' },

  schemeRow: { flexDirection: 'row', gap: 8, justifyContent: 'center', marginTop: 20, marginBottom: 8 },
  schemeBadge: {
    paddingHorizontal: 12, paddingVertical: 5,
    borderRadius: 6, backgroundColor: C.card2, borderWidth: 1, borderColor: C.border,
  },
  schemeBadgeText: { color: C.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },

  sectionTitle: { fontSize: 14, fontWeight: '700', color: C.white, marginBottom: 10 },

  infoBox: {
    backgroundColor: C.card2, borderRadius: 10, borderWidth: 1, borderColor: C.border,
    padding: 14, marginTop: 8,
  },
  infoTitle: { fontSize: 12, fontWeight: '700', color: C.muted, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.4 },
  infoText:  { fontSize: 13, color: C.dim, lineHeight: 22 },
});
