import React, { useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Platform, ScrollView,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { payBill } from '../services/api';
import { useAppTheme } from '../theme/ThemeContext';

const BILL_TYPES = [
  { id: 'zesco',    label: 'ZESCO Electricity', icon: '⚡' },
  { id: 'lwsc',     label: 'LWSC Water',         icon: '💧' },
  { id: 'dstv',    label: 'DStv / Showmax',     icon: '📺' },
  { id: 'airtime', label: 'Airtime',             icon: '📱' },
  { id: 'nrc',     label: 'NRC / Passport',      icon: '🪪' },
];

export default function BillsScreen() {
  const nav = useNavigation();
  const { C } = useAppTheme();
  const [type, setType]       = useState(BILL_TYPES[0].id);
  const [account, setAccount] = useState('');
  const [amount, setAmount]   = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!account.trim()) { Alert.alert('Enter account number'); return; }
    const parsed = parseFloat(amount);
    if (!parsed || parsed <= 0) { Alert.alert('Enter amount'); return; }
    setLoading(true);
    try {
      const res = await payBill({ billType: type, accountNumber: account, amount: parsed });
      if (res?.success) {
        Alert.alert('Bill paid', res.message || 'Payment processed.', [{ text: 'OK', onPress: () => nav.goBack() }]);
      } else {
        Alert.alert('Failed', res?.message || 'Payment failed');
      }
    } catch (e: any) { Alert.alert('Error', e.message); }
    finally { setLoading(false); }
  };

  const selected = BILL_TYPES.find(b => b.id === type);

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    scroll:    { padding: 20, paddingBottom: 48 },
    titleRow:  { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 24 },
    back:      { color: C.accent, fontSize: 14, fontWeight: '600' },
    title:     { fontSize: 20, fontWeight: '800', color: C.white },
    card:      { backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 16, marginBottom: 14 },
    fieldLabel:{ fontSize: 12, color: C.textSecondary, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 10 },
    opt:       { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderRadius: 8, paddingHorizontal: 8 },
    optSel:    { backgroundColor: C.accentDim },
    optIcon:   { fontSize: 18 },
    optLabel:  { flex: 1, fontSize: 14, color: C.white, fontWeight: '500' },
    input:     { color: C.white, fontSize: 15, paddingVertical: 4 },
    amtRow:    { flexDirection: 'row', alignItems: 'center', gap: 6 },
    amtPfx:    { fontSize: 28, fontWeight: '800', color: C.accent },
    amtInput:  { flex: 1, fontSize: 36, fontWeight: '800', color: C.white, padding: 0 },
    btn:       { backgroundColor: C.accent, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 4 },
    btnText:   { fontSize: 16, fontWeight: '800', color: C.bg },
  });

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <View style={s.titleRow}>
            <TouchableOpacity onPress={() => nav.goBack()}><Text style={s.back}>← Back</Text></TouchableOpacity>
            <Text style={s.title}>Pay Bill</Text>
          </View>

          <View style={s.card}>
            <Text style={s.fieldLabel}>Bill Type</Text>
            {BILL_TYPES.map(b => (
              <TouchableOpacity key={b.id} style={[s.opt, type === b.id && s.optSel]} onPress={() => setType(b.id)}>
                <Text style={s.optIcon}>{b.icon}</Text>
                <Text style={[s.optLabel, type === b.id && { color: C.accent }]}>{b.label}</Text>
                {type === b.id && <Text style={{ color: C.accent, fontWeight: '700' }}>✓</Text>}
              </TouchableOpacity>
            ))}
          </View>

          <View style={s.card}>
            <Text style={s.fieldLabel}>Account / Meter Number</Text>
            <TextInput style={s.input} value={account} onChangeText={setAccount}
              placeholder={`${selected?.label} account number`} placeholderTextColor={C.textMuted}
              autoCapitalize="none" />
          </View>

          <View style={s.card}>
            <Text style={s.fieldLabel}>Amount (ZMW)</Text>
            <View style={s.amtRow}>
              <Text style={s.amtPfx}>K</Text>
              <TextInput style={s.amtInput} value={amount} onChangeText={setAmount}
                keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={C.textMuted} />
            </View>
          </View>

          <TouchableOpacity style={[s.btn, loading && { opacity: 0.6 }]} onPress={submit} disabled={loading}>
            <Text style={s.btnText}>{loading ? 'Processing…' : `Pay ${selected?.label}`}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
