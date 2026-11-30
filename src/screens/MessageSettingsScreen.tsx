/** Choose SMS, WhatsApp or email for every wallet message, or one by one (same as the website's page). */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { getMessageSettings, setMessageChoice, type MessageSettings } from '../services/api';
import { useAppTheme } from '../theme/ThemeContext';

const OPTIONS = [['', 'Automatic'], ['SMS', 'SMS'], ['WHATSAPP', 'WhatsApp'], ['EMAIL', 'Email']] as const;

export default function MessageSettingsScreen() {
  const nav = useNavigation();
  const { C } = useAppTheme();
  const [settings, setSettings] = useState<MessageSettings | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      setSettings(await getMessageSettings());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Your message settings could not be loaded.');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const save = async (eventType: string, channel: string) => {
    setSaving(true);
    try {
      const out = await setMessageChoice(eventType, channel);
      setSettings(out.settings);
      if (!out.ok) Alert.alert('Not saved', out.message || 'Please try again.');
    } catch (e) {
      Alert.alert('Not saved', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const hasEmail = !!settings?.email;
  const card = [styles.card, { backgroundColor: C.card, borderColor: C.border }];
  const text = { color: C.white };
  const note = [styles.note, { color: C.textSecondary }];

  const picker = (name: string, value: string, eventType: string, automaticText?: string) => (
    <View style={styles.picker} accessibilityRole="radiogroup" accessibilityLabel={name}>
      {OPTIONS.map(([option, label]) => {
        const on = value === option;
        const off = saving || (option === 'EMAIL' && !hasEmail);
        return (
          <TouchableOpacity
            key={option}
            disabled={off}
            onPress={() => save(eventType, option)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled: off }}
            style={[styles.option, { borderColor: on ? C.accent : C.border, borderWidth: on ? 2 : 1, opacity: off ? 0.4 : 1 }]}
          >
            <Text style={[styles.optionText, { color: on ? C.accent : C.textSecondary }]}>
              {option === '' && automaticText ? automaticText : label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <TouchableOpacity onPress={() => nav.goBack()} accessibilityRole="button">
          <Text style={{ color: C.accent, fontWeight: '700' }}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={[styles.title, text]}>How messages reach you</Text>
        <Text style={note}>Codes and PIN links are not listed here: they go to your phone, the way you ask for them.</Text>

        {error ? (
          <View style={card}>
            <Text style={{ color: C.red }}>{error}</Text>
            <TouchableOpacity onPress={load}><Text style={{ color: C.accent, fontWeight: '700' }}>Try again</Text></TouchableOpacity>
          </View>
        ) : !settings ? (
          <ActivityIndicator color={C.accent} />
        ) : !settings.available ? (
          <View style={card}><Text style={text}>{settings.message}</Text></View>
        ) : (
          <>
            <Text style={note}>
              SMS and WhatsApp go to {settings.phone}. {hasEmail ? `Email goes to ${settings.email}.` : 'Add an email address to your wallet to choose email.'}
            </Text>
            <View style={card}>
              <Text style={[styles.heading, text]}>All messages</Text>
              <Text style={note}>Used for every message below that does not have its own choice.</Text>
              {picker('All messages', settings.default, '')}
            </View>
            <View style={card}>
              {settings.choices.map(c => (
                <View key={c.eventType} style={styles.row}>
                  <Text style={[styles.label, text]}>{c.label}</Text>
                  {picker(c.label, c.channel, c.eventType, settings.default ? 'Same as all' : undefined)}
                  {!c.whatsappReady && (c.channel || settings.default) === 'WHATSAPP' ? (
                    <Text style={note}>WhatsApp is not ready for this message yet, so it comes by SMS.</Text>
                  ) : null}
                </View>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 18, gap: 12 },
  title: { fontSize: 22, fontWeight: '800' },
  note: { fontSize: 12 },
  card: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 8 },
  heading: { fontSize: 15, fontWeight: '700' },
  row: { gap: 6, paddingVertical: 6 },
  label: { fontSize: 13, fontWeight: '600' },
  picker: { flexDirection: 'row', gap: 6 },
  option: { flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  optionText: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
});
