import React, { useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
  ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { topUpWallet } from '../services/api';
import { useAppTheme } from '../theme/ThemeContext';

const CHANNELS = [
  { id: 'mtn',    label: 'MTN Mobile Money',  icon: '📱' },
  { id: 'airtel', label: 'Airtel Money',       icon: '🔴' },
  { id: 'zamtel', label: 'Zamtel Kwacha',      icon: '🟢' },
];

export default function TopUpScreen() {
  const nav = useNavigation();
  const { user } = useAuth();
  const { C } = useAppTheme();
  const [amount, setAmount]     = useState('');
  const [channel, setChannel]   = useState(CHANNELS[0].id);
  const [phone, setPhone]       = useState(user?.phoneNumber || '');
  const [loading, setLoading]   = useState(false);

  const submit = async () => {
    const parsed = parseFloat(amount);
    if (!parsed || parsed <= 0) { Alert.alert('Enter amount'); return; }
    setLoading(true);
    try {
      const res = await topUpWallet({ amount: parsed, channel, phone });
      if (res?.ok) {
        Alert.alert('Top-up initiated', 'Check your phone for a mobile money prompt.', [
          { text: 'OK', onPress: () => nav.goBack() },
        ]);
      } else {
        Alert.alert('Failed', res?.error || 'Top-up failed — try again');
      }
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setLoading(false);
    }
  };

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    scroll:    { padding: 20, paddingBottom: 48 },
    titleRow:  { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 24 },
    back:      {},
    backText:  { color: C.accent, fontSize: 14, fontWeight: '600' },
    title:     { fontSize: 20, fontWeight: '800', color: C.white },
    card:      { backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 16, marginBottom: 14 },
    fieldLabel:{ fontSize: 12, color: C.textSecondary, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 10 },
    amtRow:    { flexDirection: 'row', alignItems: 'center', gap: 6 },
    amtPrefix: { fontSize: 28, fontWeight: '800', color: C.accent },
    amtInput:  { flex: 1, fontSize: 36, fontWeight: '800', color: C.white, padding: 0 },
    input:     { color: C.white, fontSize: 15, paddingVertical: 4 },
    optRow:    { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderRadius: 8, paddingHorizontal: 8 },
    optSelected:{ backgroundColor: C.accentDim },
    optIcon:   { fontSize: 20 },
    optLabel:  { flex: 1, fontSize: 14, color: C.white, fontWeight: '500' },
    optCheck:  { color: C.accent, fontWeight: '700' },
    btn:       { backgroundColor: C.accent, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginTop: 4 },
    btnText:   { fontSize: 16, fontWeight: '800', color: C.bg },
  });

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <View style={s.titleRow}>
            <TouchableOpacity onPress={() => nav.goBack()} style={s.back}>
              <Text style={s.backText}>← Back</Text>
            </TouchableOpacity>
            <Text style={s.title}>Top Up</Text>
          </View>

          <View style={s.card}>
            <Text style={s.fieldLabel}>Amount (ZMW)</Text>
            <View style={s.amtRow}>
              <Text style={s.amtPrefix}>K</Text>
              <TextInput style={s.amtInput} value={amount} onChangeText={setAmount}
                keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={C.textMuted} />
            </View>
          </View>

          <View style={s.card}>
            <Text style={s.fieldLabel}>Mobile Money Channel</Text>
            {CHANNELS.map(c => (
              <TouchableOpacity key={c.id} style={[s.optRow, channel === c.id && s.optSelected]}
                onPress={() => setChannel(c.id)}>
                <Text style={s.optIcon}>{c.icon}</Text>
                <Text style={[s.optLabel, channel === c.id && { color: C.accent }]}>{c.label}</Text>
                {channel === c.id && <Text style={s.optCheck}>✓</Text>}
              </TouchableOpacity>
            ))}
          </View>

          <View style={s.card}>
            <Text style={s.fieldLabel}>Phone Number</Text>
            <TextInput style={s.input} value={phone} onChangeText={setPhone}
              keyboardType="phone-pad" placeholder="+260 97..." placeholderTextColor={C.textMuted} />
          </View>

          <TouchableOpacity style={[s.btn, loading && { opacity: 0.6 }]} onPress={submit} disabled={loading}>
            {loading ? <ActivityIndicator color={C.bg} /> : <Text style={s.btnText}>Top Up Wallet</Text>}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
