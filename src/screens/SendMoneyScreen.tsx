import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { initiatePayment } from '../services/api';
import { RootStackParamList } from '../navigation/AppNavigator';
import { COLORS } from '../theme/colors';

type Method = 'wallet' | 'mobile_money' | 'bank';

const METHODS: { label: string; value: Method; icon: string; desc: string }[] = [
  { label: 'Wallet', value: 'wallet', icon: '👛', desc: 'To AfriSwip wallet' },
  { label: 'Mobile Money', value: 'mobile_money', icon: '📱', desc: 'MTN, Airtel, Zamtel' },
  { label: 'Bank', value: 'bank', icon: '🏦', desc: 'Bank transfer' },
];

export default function SendMoneyScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [amount, setAmount] = useState('');
  const [recipient, setRecipient] = useState('');
  const [memo, setMemo] = useState('');
  const [method, setMethod] = useState<Method>('wallet');
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'form' | 'confirm' | 'success'>('form');
  const [pin, setPin] = useState('');

  const handleContinue = () => {
    if (!amount || isNaN(Number(amount)) || Number(amount) <= 0)
      return Alert.alert('Invalid amount', 'Enter a valid amount.');
    if (!recipient.trim())
      return Alert.alert('Recipient required', 'Enter the recipient phone or wallet ID.');
    setStep('confirm');
  };

  const handleConfirm = async () => {
    if (!pin.match(/^\d{4,6}$/)) return Alert.alert('PIN required', 'Enter your 4–6 digit PIN.');
    setLoading(true);
    try {
      const result = await initiatePayment({ amount: Number(amount), recipient: recipient.trim(), pin, memo, method });
      if (!result?.success) throw new Error(result?.message || 'Transfer failed');
      setStep('success');
    } catch (error: any) {
      Alert.alert('Transfer failed', error.message || 'Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (step === 'success') {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.successWrap}>
          <View style={styles.successIcon}><Text style={styles.successEmoji}>✓</Text></View>
          <Text style={styles.successTitle}>Transfer Sent!</Text>
          <Text style={styles.successSub}>ZMW {Number(amount).toLocaleString()} sent to {recipient}</Text>
          <TouchableOpacity style={styles.button} onPress={() => navigation.goBack()}>
            <Text style={styles.buttonText}>Back to Dashboard</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.ghostBtn} onPress={() => { setStep('form'); setAmount(''); setRecipient(''); setMemo(''); setPin(''); }}>
            <Text style={styles.ghostBtnText}>Send again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => step === 'confirm' ? setStep('form') : navigation.goBack()} style={styles.backBtn}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Send Money</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {step === 'form' && (
            <>
              {/* Amount */}
              <View style={styles.amountCard}>
                <Text style={styles.amountLabel}>Amount (ZMW)</Text>
                <TextInput
                  style={styles.amountInput}
                  placeholder="0.00"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="decimal-pad"
                  value={amount}
                  onChangeText={setAmount}
                  autoFocus
                />
              </View>

              {/* Method */}
              <Text style={styles.sectionTitle}>Payment method</Text>
              {METHODS.map(m => (
                <TouchableOpacity
                  key={m.value}
                  style={[styles.methodCard, method === m.value && styles.methodCardSelected]}
                  onPress={() => setMethod(m.value)}
                >
                  <Text style={styles.methodEmoji}>{m.icon}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.methodLabel, method === m.value && { color: COLORS.accent }]}>{m.label}</Text>
                    <Text style={styles.methodDesc}>{m.desc}</Text>
                  </View>
                  <View style={[styles.radio, method === m.value && styles.radioSelected]}>
                    {method === m.value && <View style={styles.radioDot} />}
                  </View>
                </TouchableOpacity>
              ))}

              {/* Recipient */}
              <Text style={styles.sectionTitle}>Recipient</Text>
              <View style={styles.card}>
                <Text style={styles.fieldLabel}>Phone / Wallet ID</Text>
                <TextInput
                  style={styles.input}
                  placeholder="260971234567"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="phone-pad"
                  value={recipient}
                  onChangeText={setRecipient}
                />
                <Text style={styles.fieldLabel}>Note (optional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="What's this for?"
                  placeholderTextColor={COLORS.textMuted}
                  value={memo}
                  onChangeText={setMemo}
                />
              </View>

              <TouchableOpacity style={styles.button} onPress={handleContinue}>
                <Text style={styles.buttonText}>Continue</Text>
              </TouchableOpacity>
            </>
          )}

          {step === 'confirm' && (
            <>
              <View style={styles.confirmCard}>
                <Text style={styles.confirmTitle}>Review transfer</Text>
                <View style={styles.confirmRow}>
                  <Text style={styles.confirmKey}>Amount</Text>
                  <Text style={styles.confirmValue}>ZMW {Number(amount).toLocaleString()}</Text>
                </View>
                <View style={styles.confirmRow}>
                  <Text style={styles.confirmKey}>To</Text>
                  <Text style={styles.confirmValue}>{recipient}</Text>
                </View>
                <View style={styles.confirmRow}>
                  <Text style={styles.confirmKey}>Method</Text>
                  <Text style={styles.confirmValue}>{METHODS.find(m => m.value === method)?.label}</Text>
                </View>
                {memo ? (
                  <View style={styles.confirmRow}>
                    <Text style={styles.confirmKey}>Note</Text>
                    <Text style={styles.confirmValue}>{memo}</Text>
                  </View>
                ) : null}
                <View style={[styles.confirmRow, styles.confirmTotal]}>
                  <Text style={styles.confirmTotalKey}>Total</Text>
                  <Text style={styles.confirmTotalValue}>ZMW {Number(amount).toLocaleString()}</Text>
                </View>
              </View>

              <Text style={styles.fieldLabel}>Enter your PIN to confirm</Text>
              <TextInput
                style={[styles.input, { textAlign: 'center', fontSize: 20, letterSpacing: 4 }]}
                placeholder="••••"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                value={pin}
                onChangeText={t => setPin(t.replace(/\D/g, ''))}
              />

              <TouchableOpacity
                style={[styles.button, (loading || !pin.match(/^\d{4,6}$/)) && styles.buttonDisabled]}
                onPress={handleConfirm}
                disabled={loading || !pin.match(/^\d{4,6}$/)}
              >
                {loading ? <ActivityIndicator color={COLORS.bg} /> : <Text style={styles.buttonText}>Confirm & Send</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={styles.ghostBtn} onPress={() => setStep('form')}>
                <Text style={styles.ghostBtnText}>Edit details</Text>
              </TouchableOpacity>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 },
  backBtn: { width: 40 },
  backArrow: { color: COLORS.accent, fontSize: 22 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: COLORS.white },
  scroll: { padding: 20, paddingBottom: 48 },
  amountCard: { backgroundColor: COLORS.card, borderRadius: 20, padding: 24, alignItems: 'center', marginBottom: 24, borderWidth: 1, borderColor: COLORS.border },
  amountLabel: { fontSize: 12, color: COLORS.textSecondary, marginBottom: 8, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  amountInput: { fontSize: 48, fontWeight: '800', color: COLORS.white, textAlign: 'center', minWidth: 100 },
  sectionTitle: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '700', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  methodCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.card, borderRadius: 16, padding: 16,
    marginBottom: 10, borderWidth: 1.5, borderColor: COLORS.border,
  },
  methodCardSelected: { borderColor: COLORS.accent, backgroundColor: COLORS.accentDim },
  methodEmoji: { fontSize: 24, marginRight: 14 },
  methodLabel: { fontSize: 14, fontWeight: '700', color: COLORS.white, marginBottom: 2 },
  methodDesc: { fontSize: 12, color: COLORS.textMuted },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: COLORS.accent },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.accent },
  card: { backgroundColor: COLORS.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: COLORS.border, marginBottom: 20 },
  fieldLabel: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 },
  input: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: COLORS.border,
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13,
    color: COLORS.white, fontSize: 14, marginBottom: 14,
  },
  button: { backgroundColor: COLORS.accent, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginBottom: 12 },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: COLORS.bg, fontWeight: '800', fontSize: 15 },
  ghostBtn: { paddingVertical: 14, alignItems: 'center' },
  ghostBtnText: { color: COLORS.textSecondary, fontWeight: '600', fontSize: 14 },
  confirmCard: { backgroundColor: COLORS.card, borderRadius: 20, padding: 20, marginBottom: 24, borderWidth: 1, borderColor: COLORS.border },
  confirmTitle: { fontSize: 16, fontWeight: '800', color: COLORS.white, marginBottom: 16 },
  confirmRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.borderLight },
  confirmKey: { fontSize: 13, color: COLORS.textSecondary },
  confirmValue: { fontSize: 13, color: COLORS.white, fontWeight: '600' },
  confirmTotal: { borderBottomWidth: 0, marginTop: 8, paddingTop: 16, borderTopWidth: 1, borderTopColor: COLORS.accentBorder },
  confirmTotalKey: { fontSize: 15, color: COLORS.accent, fontWeight: '700' },
  confirmTotalValue: { fontSize: 18, color: COLORS.accent, fontWeight: '800' },
  successWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  successIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: COLORS.greenBg, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  successEmoji: { fontSize: 36, color: COLORS.green },
  successTitle: { fontSize: 26, fontWeight: '800', color: COLORS.white, marginBottom: 8 },
  successSub: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 40 },
});
