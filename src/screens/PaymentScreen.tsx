import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { initiatePayment } from '../services/api';
import { useAppTheme } from '../theme/ThemeContext';

const methods = ['Wallet', 'Bank', 'Card'];

export default function PaymentScreen() {
  const { C } = useAppTheme();
  const [amount, setAmount] = useState('');
  const [recipient, setRecipient] = useState('');
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [pin, setPin] = useState('');
  const [selectedMethod, setSelectedMethod] = useState('Wallet');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!amount || !recipient || !pin) {
      Alert.alert('Missing values', 'Amount, recipient, and PIN are required.');
      return;
    }

    setLoading(true);
    try {
      const result = await initiatePayment({
        amount: Number(amount),
        recipient,
        pin,
        memo: note,
        method: selectedMethod,
      });
      Alert.alert('Payment initiated', JSON.stringify(result));
    } catch (error: any) {
      Alert.alert('Payment failed', error.message || 'Unable to initiate payment.');
    } finally {
      setLoading(false);
    }
  };

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    content: { padding: 20, paddingBottom: 40 },
    title: { fontSize: 28, fontWeight: '800', color: C.white },
    subtitle: { fontSize: 13, color: C.textSecondary, marginTop: 4, marginBottom: 16 },
    card: {
      backgroundColor: C.card,
      borderRadius: 18,
      padding: 18,
      borderWidth: 1,
      borderColor: C.border,
    },
    label: { fontSize: 12, color: C.textSecondary, marginBottom: 6, fontWeight: '700' },
    amountInput: {
      backgroundColor: C.card2,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 14,
      fontSize: 26,
      fontWeight: '800',
      marginBottom: 16,
      color: C.white,
    },
    methodRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
    methodChip: {
      backgroundColor: C.card2,
      borderRadius: 999,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderWidth: 1,
      borderColor: C.border,
    },
    methodChipSelected: { backgroundColor: C.accent, borderColor: C.accent },
    methodText: { color: C.white, fontWeight: '700' },
    methodTextSelected: { color: C.bg },
    fieldGroup: { marginBottom: 12 },
    input: {
      backgroundColor: C.card2,
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 13,
      color: C.white,
    },
    button: {
      backgroundColor: C.green,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 14,
      marginTop: 8,
    },
    buttonText: { color: C.bg, fontWeight: '700' },
  });

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Send money</Text>
        <Text style={styles.subtitle}>Quick transfer to any wallet</Text>

        <View style={styles.card}>
          <Text style={styles.label}>Amount</Text>
          <TextInput
            style={styles.amountInput}
            keyboardType="numeric"
            placeholder="0.00"
            placeholderTextColor={C.textMuted}
            value={amount}
            onChangeText={setAmount}
          />

          <Text style={styles.label}>Payment method</Text>
          <View style={styles.methodRow}>
            {methods.map((method) => (
              <TouchableOpacity
                key={method}
                style={[styles.methodChip, selectedMethod === method && styles.methodChipSelected]}
                onPress={() => setSelectedMethod(method)}
              >
                <Text style={[styles.methodText, selectedMethod === method && styles.methodTextSelected]}>{method}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Recipient</Text>
            <TextInput style={styles.input} placeholder="Phone or wallet ID" placeholderTextColor={C.textMuted} value={recipient} onChangeText={setRecipient} />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Reference</Text>
            <TextInput style={styles.input} placeholder="Optional reference" placeholderTextColor={C.textMuted} value={reference} onChangeText={setReference} />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>PIN</Text>
            <TextInput
              style={styles.input}
              placeholder="••••"
              placeholderTextColor={C.textMuted}
              keyboardType="number-pad"
              secureTextEntry
              maxLength={6}
              value={pin}
              onChangeText={t => setPin(t.replace(/\D/g, ''))}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Note</Text>
            <TextInput style={styles.input} placeholder="Add a note" placeholderTextColor={C.textMuted} value={note} onChangeText={setNote} />
          </View>

          <TouchableOpacity style={styles.button} onPress={handleSubmit} disabled={loading}>
            <Text style={styles.buttonText}>{loading ? 'Processing...' : 'Confirm payment'}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
