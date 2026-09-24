/**
 * USSD Screen — shows the AfriSwipe USSD short codes for feature-phone users.
 * Also lets smartphone users dial directly.
 */
import React, { useState } from 'react';
import {
  Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAppTheme } from '../theme/ThemeContext';

const USSD_CODES = [
  { action: 'Check Balance',   code: '*115#',         icon: '💰' },
  { action: 'Send Money',      code: '*115*1#',        icon: '↑' },
  { action: 'Buy Airtime',     code: '*115*2#',        icon: '📱' },
  { action: 'Pay Bill',        code: '*115*3#',        icon: '⚡' },
  { action: 'Mini Statement',  code: '*115*5#',        icon: '📋' },
  { action: 'Change PIN',      code: '*115*0*0*2#',    icon: '🔒' },
];

export default function USSDScreen() {
  const nav = useNavigation();
  const { C } = useAppTheme();
  const [dialling, setDialling] = useState<string | null>(null);

  const dial = async (code: string) => {
    setDialling(code);
    try {
      const encoded = encodeURIComponent(code);
      await Linking.openURL(`tel:${encoded}`);
    } catch (_) {}
    setTimeout(() => setDialling(null), 2000);
  };

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    scroll:    { padding: 20, paddingBottom: 48 },
    titleRow:  { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
    back:      { color: C.accent, fontSize: 14, fontWeight: '600' },
    title:     { fontSize: 20, fontWeight: '800', color: C.white },

    infoBox: {
      backgroundColor: C.accentDim, borderRadius: 12,
      borderWidth: 1, borderColor: C.accent,
      padding: 14, marginBottom: 20,
    },
    infoTitle: { fontSize: 13, fontWeight: '700', color: C.accent, marginBottom: 4 },
    infoText:  { fontSize: 13, color: C.textSecondary, lineHeight: 20 },

    row: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      backgroundColor: C.card, borderRadius: 12,
      borderWidth: 1, borderColor: C.border,
      padding: 14, marginBottom: 10,
    },
    rowIcon:   { width: 38, height: 38, borderRadius: 10, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' },
    rowText:   { flex: 1 },
    rowAction: { fontSize: 14, fontWeight: '600', color: C.white },
    rowCode:   { fontSize: 14, color: C.accent, fontFamily: 'monospace', marginTop: 2 },
    dialBtn:   { fontSize: 13, color: C.textSecondary, fontWeight: '600' },

    note:     { marginTop: 12 },
    noteText: { fontSize: 12, color: C.textMuted, textAlign: 'center' },
  });

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <ScrollView contentContainerStyle={s.scroll}>
        <View style={s.titleRow}>
          <TouchableOpacity onPress={() => nav.goBack()}><Text style={s.back}>← Back</Text></TouchableOpacity>
          <Text style={s.title}>USSD Banking</Text>
        </View>

        <View style={s.infoBox}>
          <Text style={s.infoTitle}>Works on any phone</Text>
          <Text style={s.infoText}>
            Dial these codes to access AfriSwipe from any mobile phone — even feature phones without internet.
          </Text>
        </View>

        {USSD_CODES.map(item => (
          <TouchableOpacity
            key={item.code}
            style={s.row}
            onPress={() => dial(item.code)}
            activeOpacity={0.7}
          >
            <View style={s.rowIcon}>
              <Text style={{ fontSize: 18 }}>{item.icon}</Text>
            </View>
            <View style={s.rowText}>
              <Text style={s.rowAction}>{item.action}</Text>
              <Text style={s.rowCode}>{item.code}</Text>
            </View>
            <Text style={[s.dialBtn, dialling === item.code && { color: C.green }]}>
              {dialling === item.code ? '✓' : 'Dial →'}
            </Text>
          </TouchableOpacity>
        ))}

        <View style={s.note}>
          <Text style={s.noteText}>Standard network charges apply. Available 24/7.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
