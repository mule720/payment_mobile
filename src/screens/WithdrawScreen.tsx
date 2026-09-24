import React, { useState, useEffect } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
  SafeAreaView, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { withdraw, withdrawToBank, getBanks, resolveBankAccount, Bank } from '../services/api';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useAppTheme } from '../theme/ThemeContext';

const CHANNELS = [
  { label: 'MTN Mobile Money', value: 'mtn', icon: '📱', enabled: true },
  { label: 'Airtel Money', value: 'airtel', icon: '📲', enabled: true },
  { label: 'Zamtel Kwacha', value: 'zamtel', icon: '📡', enabled: true },
  { label: 'Bank Account', value: 'bank', icon: '🏦', enabled: true },
];

export default function WithdrawScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { C } = useAppTheme();
  const [amount, setAmount] = useState('');
  const [channel, setChannel] = useState('mtn');
  const [destination, setDestination] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Bank-specific state
  const [banks, setBanks] = useState<Bank[]>([]);
  const [selectedBankId, setSelectedBankId] = useState('');
  const [verifiedName, setVerifiedName] = useState('');
  const [verifying, setVerifying] = useState(false);

  const isBank = channel === 'bank';

  useEffect(() => {
    if (isBank && banks.length === 0) {
      getBanks('zm').then(setBanks).catch(() => Alert.alert('Error', 'Could not load bank list.'));
    }
  }, [isBank, banks.length]);

  const handleWithdraw = async () => {
    if (!amount || Number(amount) <= 0) return Alert.alert('Invalid amount', 'Enter a valid amount.');
    if (!destination.trim()) return Alert.alert('Destination required', isBank ? 'Enter your account number.' : 'Enter your mobile money number.');
    if (isBank && !selectedBankId) return Alert.alert('Bank required', 'Select a bank.');
    if (pin.length < 4) return Alert.alert('PIN required', 'Enter your 4–6 digit wallet PIN to authorise this withdrawal.');

    setLoading(true);
    try {
      if (isBank) {
        setVerifying(true);
        const resolved = await resolveBankAccount(destination.trim(), selectedBankId).catch((e) => {
          throw new Error(e.message || 'Could not verify this account — check the account number and bank.');
        });
        setVerifiedName(resolved.accountName);
        setVerifying(false);

        const result = await withdrawToBank({ amount: Number(amount), accountNumber: destination.trim(), bankId: selectedBankId, pin });
        if (!result?.ok) throw new Error(result?.error || 'Withdrawal failed');
      } else {
        const result = await withdraw({ amount: Number(amount), channel, destination: destination.trim(), pin });
        if (!result?.ok) throw new Error(result?.error || 'Withdrawal failed');
      }
      setSuccess(true);
    } catch (error: any) {
      Alert.alert('Withdrawal failed', error.message || 'Please try again.');
    } finally {
      setLoading(false);
      setVerifying(false);
    }
  };

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 14 },
    backBtn: { width: 40 },
    backArrow: { color: C.accent, fontSize: 22 },
    headerTitle: { fontSize: 18, fontWeight: '700', color: C.white },
    scroll: { padding: 20, paddingBottom: 48 },
    amountCard: { backgroundColor: C.card, borderRadius: 20, padding: 24, alignItems: 'center', marginBottom: 24, borderWidth: 1, borderColor: C.border },
    amountLabel: { fontSize: 12, color: C.textSecondary, marginBottom: 8, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
    amountInput: { fontSize: 48, fontWeight: '800', color: C.white, textAlign: 'center', minWidth: 100 },
    feeNote: { marginTop: 12, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: C.yellowBg, borderRadius: 10 },
    feeText: { fontSize: 12, color: C.yellow, fontWeight: '600' },
    sectionTitle: { fontSize: 12, color: C.textSecondary, fontWeight: '700', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
    channelCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 14, padding: 16, marginBottom: 10, borderWidth: 1.5, borderColor: C.border },
    channelCardSelected: { borderColor: C.accent, backgroundColor: C.accentDim },
    channelCardDisabled: { opacity: 0.4 },
    bankScroll: { marginBottom: 14 },
    bankScrollContent: { gap: 8, paddingRight: 8 },
    bankChip: {
      paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12,
      backgroundColor: C.card, borderWidth: 1.5, borderColor: C.border,
    },
    bankChipSelected: { borderColor: C.accent, backgroundColor: C.accentDim },
    bankChipText: { fontSize: 13, color: C.textSecondary, fontWeight: '600' },
    bankChipTextSelected: { color: C.accent },
    channelEmoji: { fontSize: 22, marginRight: 14 },
    channelLabel: { flex: 1, fontSize: 14, fontWeight: '600', color: C.white },
    radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: C.border, alignItems: 'center', justifyContent: 'center' },
    radioSelected: { borderColor: C.accent },
    radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.accent },
    card: { backgroundColor: C.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.border, marginBottom: 20 },
    input: { backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: C.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, color: C.white, fontSize: 15 },
    button: { backgroundColor: C.orange, borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
    buttonDisabled: { opacity: 0.6 },
    buttonText: { color: C.white, fontWeight: '800', fontSize: 15 },
    successWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
    successIcon: { width: 80, height: 80, borderRadius: 40, backgroundColor: C.orangeBg, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
    successEmoji: { fontSize: 36, color: C.orange },
    successTitle: { fontSize: 26, fontWeight: '800', color: C.white, marginBottom: 8 },
    successSub: { fontSize: 14, color: C.textSecondary, textAlign: 'center', marginBottom: 40, lineHeight: 22 },
  });

  if (success) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.successWrap}>
          <View style={styles.successIcon}><Text style={styles.successEmoji}>✓</Text></View>
          <Text style={styles.successTitle}>Withdrawal Requested!</Text>
          <Text style={styles.successSub}>
            ZMW {Number(amount).toLocaleString()} will be sent to {verifiedName ? `${verifiedName} (${destination})` : destination}
          </Text>
          <TouchableOpacity style={styles.button} onPress={() => navigation.goBack()}>
            <Text style={styles.buttonText}>Back to Dashboard</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.headerRow}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Withdraw</Text>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.amountCard}>
            <Text style={styles.amountLabel}>Amount (ZMW)</Text>
            <TextInput
              style={styles.amountInput}
              placeholder="0.00"
              placeholderTextColor={C.textMuted}
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
              autoFocus
            />
            <View style={styles.feeNote}>
              <Text style={styles.feeText}>⚠ Withdrawal fee may apply</Text>
            </View>
          </View>

          <Text style={styles.sectionTitle}>Withdraw to</Text>
          {CHANNELS.map(c => (
            <TouchableOpacity
              key={c.value}
              style={[
                styles.channelCard,
                channel === c.value && styles.channelCardSelected,
                !c.enabled && styles.channelCardDisabled,
              ]}
              onPress={() => c.enabled && setChannel(c.value)}
              disabled={!c.enabled}
            >
              <Text style={styles.channelEmoji}>{c.icon}</Text>
              <Text style={[styles.channelLabel, channel === c.value && { color: C.accent }, !c.enabled && { color: C.textMuted }]}>{c.label}</Text>
              {c.enabled && (
                <View style={[styles.radio, channel === c.value && styles.radioSelected]}>
                  {channel === c.value && <View style={styles.radioDot} />}
                </View>
              )}
            </TouchableOpacity>
          ))}

          {isBank && (
            <>
              <Text style={styles.sectionTitle}>Bank</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bankScroll} contentContainerStyle={styles.bankScrollContent}>
                {banks.map(b => (
                  <TouchableOpacity
                    key={b.id}
                    style={[styles.bankChip, selectedBankId === b.id && styles.bankChipSelected]}
                    onPress={() => setSelectedBankId(b.id)}
                  >
                    <Text style={[styles.bankChipText, selectedBankId === b.id && styles.bankChipTextSelected]}>{b.name}</Text>
                  </TouchableOpacity>
                ))}
                {banks.length === 0 && <ActivityIndicator color={C.accent} style={{ marginLeft: 4 }} />}
              </ScrollView>
            </>
          )}

          <Text style={styles.sectionTitle}>{isBank ? 'Account number' : 'Mobile money number'}</Text>
          <View style={styles.card}>
            <TextInput
              style={styles.input}
              placeholder={isBank ? 'Enter account number' : '260971234567'}
              placeholderTextColor={C.textMuted}
              keyboardType={isBank ? 'numeric' : 'phone-pad'}
              value={destination}
              onChangeText={setDestination}
            />
          </View>

          <Text style={styles.sectionTitle}>Wallet PIN</Text>
          <View style={styles.card}>
            <TextInput
              style={styles.input}
              placeholder="••••"
              placeholderTextColor={C.textMuted}
              secureTextEntry
              keyboardType="numeric"
              maxLength={6}
              value={pin}
              onChangeText={setPin}
            />
          </View>

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleWithdraw}
            disabled={loading}
          >
            {loading ? <ActivityIndicator color={C.bg} /> : <Text style={styles.buttonText}>{verifying ? 'Verifying account…' : 'Withdraw Now'}</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
