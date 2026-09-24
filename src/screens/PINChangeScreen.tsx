/**
 * PINChangeScreen — let the user change their 6-digit PIN.
 *
 * NEW (Batch 11).
 *
 * Flow:
 *   1. Enter current PIN
 *   2. Enter new PIN  (≥ 6 digits)
 *   3. Confirm new PIN
 *   4. POST to changePIN mutation
 */
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
  StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAppTheme } from '../theme/ThemeContext';
import { apiClient } from '../services/api';

async function changePIN(currentPin: string, newPin: string): Promise<void> {
  const m = `
    mutation($currentPin: String!, $newPin: String!) {
      changePin(currentPin: $currentPin, newPin: $newPin) {
        ok
        message
      }
    }
  `;
  const res = await apiClient(m, { currentPin, newPin });
  if (!res?.changePin?.ok) {
    throw new Error(res?.changePin?.message || 'PIN change failed');
  }
}

// ── PIN pad helper ─────────────────────────────────────────────────────────────

function PINField({ label, value, onChange, placeholder }: {
  label: string; value: string;
  onChange: (v: string) => void; placeholder?: string;
}) {
  const { C } = useAppTheme();
  const s = StyleSheet.create({
    wrap:  { marginBottom: 16 },
    lbl:   { fontSize: 12, color: C.textMuted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
    input: {
      borderWidth: 1, borderColor: C.border, borderRadius: 12,
      backgroundColor: C.card, padding: 14,
      fontSize: 22, color: C.white, letterSpacing: 8, fontWeight: '700',
    },
  });
  return (
    <View style={s.wrap}>
      <Text style={s.lbl}>{label}</Text>
      <TextInput
        style={s.input}
        value={value}
        onChangeText={v => onChange(v.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        secureTextEntry
        maxLength={6}
        placeholder={placeholder ?? '••••••'}
        placeholderTextColor={C.textMuted}
      />
    </View>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────

export default function PINChangeScreen() {
  const nav = useNavigation<any>();
  const { C } = useAppTheme();

  const [current, setCurrent] = useState('');
  const [next,    setNext]    = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (current.length < 6) { Alert.alert('Error', 'Enter your 6-digit current PIN.'); return; }
    if (next.length < 6)    { Alert.alert('Error', 'New PIN must be 6 digits.');        return; }
    if (next !== confirm)   { Alert.alert('Error', 'PINs do not match.');               return; }
    if (next === current)   { Alert.alert('Error', 'New PIN must differ from current.'); return; }

    setLoading(true);
    try {
      await changePIN(current, next);
      Alert.alert('Success', 'Your PIN has been changed.', [
        { text: 'OK', onPress: () => nav.goBack() },
      ]);
    } catch (e: any) {
      Alert.alert('Failed', e.message || 'Could not change PIN. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    inner:     { flex: 1, padding: 24 },
    header:    { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 32 },
    back:      { color: C.accent, fontSize: 14, fontWeight: '600' },
    title:     { fontSize: 22, fontWeight: '800', color: C.white },
    hint:      { fontSize: 13, color: C.textSecondary, marginBottom: 28, lineHeight: 20 },
    btn: {
      backgroundColor: C.accent, borderRadius: 14,
      paddingVertical: 16, alignItems: 'center', marginTop: 8,
    },
    btnText: { color: '#1A1F36', fontWeight: '800', fontSize: 16 },
    btnDisabled: { opacity: 0.5 },
  });

  const ready = current.length === 6 && next.length === 6 && confirm.length === 6;

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={s.inner}>
          <View style={s.header}>
            <TouchableOpacity onPress={() => nav.goBack()}>
              <Text style={s.back}>← Back</Text>
            </TouchableOpacity>
            <Text style={s.title}>Change PIN</Text>
          </View>

          <Text style={s.hint}>
            Your PIN is used to authenticate payments and log in to AfriSwipe.
            Choose a 6-digit PIN that you haven't used before.
          </Text>

          <PINField label="Current PIN"    value={current} onChange={setCurrent} />
          <PINField label="New PIN"        value={next}    onChange={setNext}    />
          <PINField label="Confirm New PIN" value={confirm} onChange={setConfirm} />

          <TouchableOpacity
            style={[s.btn, !ready && s.btnDisabled]}
            onPress={handleSubmit}
            disabled={!ready || loading}
          >
            {loading
              ? <ActivityIndicator color="#1A1F36" />
              : <Text style={s.btnText}>Change PIN</Text>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
