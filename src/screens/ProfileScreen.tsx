/**
 * ProfileScreen — user account overview.
 *
 * FIX (Batch 11): Added action sections:
 *   - Notifications → NavigationsScreen
 *   - Change PIN → PINChangeScreen
 *   - Card Management → CardManagementScreen
 *   - Upgrade KYC → opens a modal bottom sheet (inline for now)
 */
import React, { useState } from 'react';
import {
  Alert, Modal, ScrollView, StyleSheet, Text,
  TextInput, TouchableOpacity, View, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useAppTheme } from '../theme/ThemeContext';
import { apiClient } from '../services/api';

// KYC tier info
const KYC_TIERS: Record<number, { label: string; daily: string; color: string }> = {
  0: { label: 'Unverified', daily: 'ZMW 0',        color: '#EF4444' },
  1: { label: 'Basic',      daily: 'ZMW 5,000',    color: '#F59E0B' },
  2: { label: 'Standard',   daily: 'ZMW 20,000',   color: '#3B82F6' },
  3: { label: 'Enhanced',   daily: 'ZMW 100,000',  color: '#10B981' },
};

// ── KYC Upgrade modal ─────────────────────────────────────────────────────────

function KYCUpgradeModal({ visible, onClose, currentTier }: {
  visible: boolean; onClose: () => void; currentTier: number;
}) {
  const { C } = useAppTheme();
  const [step, setStep] = useState<'select' | 'docs' | 'done'>('select');
  const [targetTier, setTargetTier] = useState<number>(currentTier + 1);
  const [idNumber, setIdNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (!idNumber.trim()) { Alert.alert('Required', 'Enter your national ID number.'); return; }
    setSubmitting(true);
    try {
      const m = `
        mutation($docType: String!, $docNumber: String!) {
          uploadKycDocument(docType: $docType, docNumber: $docNumber) {
            ok
            message
          }
        }
      `;
      const res = await apiClient(m, { docType: 'national_id', docNumber: idNumber.trim() });
      if (res?.uploadKycDocument?.ok === false) {
        Alert.alert('Submission error', res.uploadKycDocument.message || 'Try again.');
        return;
      }
    } catch (e: any) {
      Alert.alert('Error', e.message || 'Could not submit document. Try again.');
      return;
    } finally {
      setSubmitting(false);
    }
    setStep('done');
  };

  const s = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'flex-end' },
    sheet:   { backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
    title:   { fontSize: 18, fontWeight: '800', color: C.white, marginBottom: 4 },
    sub:     { fontSize: 13, color: C.textSecondary, marginBottom: 20 },
    tierBtn: {
      padding: 14, borderRadius: 12, borderWidth: 1.5, borderColor: C.border,
      marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12,
    },
    tierActive: { borderColor: C.accent, backgroundColor: C.accentDim },
    tierName:   { fontSize: 14, fontWeight: '700', color: C.white },
    tierLimit:  { fontSize: 12, color: C.textSecondary },
    input: {
      borderWidth: 1, borderColor: C.border, borderRadius: 10,
      backgroundColor: C.card, padding: 14, color: C.white,
      fontSize: 14, marginBottom: 16,
    },
    btn: {
      backgroundColor: C.accent, borderRadius: 12,
      paddingVertical: 14, alignItems: 'center',
    },
    btnText: { color: '#1A1F36', fontWeight: '800', fontSize: 15 },
    closeBtn: { alignItems: 'center', paddingTop: 12 },
    closeText: { color: C.textMuted, fontSize: 13 },
    doneIcon: { fontSize: 48, textAlign: 'center', marginBottom: 12 },
    doneTitle:{ fontSize: 18, fontWeight: '800', color: C.white, textAlign: 'center', marginBottom: 6 },
    doneSub:  { fontSize: 13, color: C.textSecondary, textAlign: 'center', marginBottom: 24 },
  });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.sheet}>
          {step === 'select' && (
            <>
              <Text style={s.title}>Upgrade KYC</Text>
              <Text style={s.sub}>Choose the tier you want to upgrade to:</Text>
              {Object.entries(KYC_TIERS)
                .filter(([k]) => Number(k) > currentTier)
                .map(([k, t]) => (
                  <TouchableOpacity
                    key={k}
                    style={[s.tierBtn, targetTier === Number(k) && s.tierActive]}
                    onPress={() => setTargetTier(Number(k))}
                  >
                    <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: t.color }} />
                    <View>
                      <Text style={s.tierName}>Tier {k} — {t.label}</Text>
                      <Text style={s.tierLimit}>Daily limit: {t.daily}</Text>
                    </View>
                  </TouchableOpacity>
                ))}
              <TouchableOpacity style={[s.btn, { marginTop: 8 }]} onPress={() => setStep('docs')}>
                <Text style={s.btnText}>Continue</Text>
              </TouchableOpacity>
            </>
          )}
          {step === 'docs' && (
            <>
              <Text style={s.title}>Provide Documents</Text>
              <Text style={s.sub}>Enter your Zambia national ID or passport number:</Text>
              <TextInput
                style={s.input}
                placeholder="ID / Passport number"
                placeholderTextColor={C.textMuted}
                value={idNumber}
                onChangeText={setIdNumber}
                autoCapitalize="characters"
              />
              <Text style={[s.sub, { marginBottom: 16 }]}>
                Our compliance team will verify your identity and notify you within 1–2 business days.
              </Text>
              <TouchableOpacity style={s.btn} onPress={submit} disabled={submitting}>
                {submitting
                  ? <ActivityIndicator color="#1A1F36" />
                  : <Text style={s.btnText}>Submit Application</Text>}
              </TouchableOpacity>
            </>
          )}
          {step === 'done' && (
            <>
              <Text style={s.doneIcon}>✅</Text>
              <Text style={s.doneTitle}>Application Submitted</Text>
              <Text style={s.doneSub}>
                We'll review your KYC documents and notify you within 1–2 business days.
              </Text>
              <TouchableOpacity style={s.btn} onPress={() => { setStep('select'); onClose(); }}>
                <Text style={s.btnText}>Done</Text>
              </TouchableOpacity>
            </>
          )}
          {step !== 'done' && (
            <TouchableOpacity style={s.closeBtn} onPress={onClose}>
              <Text style={s.closeText}>Cancel</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

// ── ProfileScreen ─────────────────────────────────────────────────────────────

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const { C, isDark, toggle } = useAppTheme();
  const nav = useNavigation<any>();
  const [kycModal, setKycModal] = useState(false);

  const kycTier = user?.kycTier ?? 0;
  const kycInfo = KYC_TIERS[kycTier] ?? KYC_TIERS[0];

  const infoRows: { label: string; value: string }[] = [
    { label: 'Phone',    value: user?.phoneNumber || '—' },
    { label: 'Name',     value: `${user?.firstName || ''} ${user?.lastName || ''}`.trim() || '—' },
    { label: 'Account',  value: user?.accountType || 'individual' },
    { label: 'KYC Tier', value: `Tier ${kycTier} — ${kycInfo.label}` },
    { label: 'Daily Limit', value: kycInfo.daily },
    { label: 'Verified', value: user?.isVerified ? 'Yes' : 'Pending' },
  ];

  const actionSections = [
    {
      title: 'Account',
      items: [
        { icon: '🔔', label: 'Notifications',   onPress: () => nav.navigate('Notifications') },
        { icon: '✉️', label: 'How messages reach me', onPress: () => nav.navigate('MessageSettings') },
        { icon: '💳', label: 'Card Management', onPress: () => nav.navigate('CardManagement') },
        { icon: '🔑', label: 'Change PIN',       onPress: () => nav.navigate('PINChange') },
        {
          icon: '⬆️',
          label: kycTier < 3 ? `Upgrade KYC (Tier ${kycTier} → ${kycTier + 1})` : 'KYC Fully Verified',
          onPress: kycTier < 3 ? () => setKycModal(true) : undefined,
          disabled: kycTier >= 3,
        },
      ],
    },
  ];

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    scroll:    { padding: 20, paddingBottom: 60 },
    titleRow:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 },
    title:     { fontSize: 22, fontWeight: '800', color: C.white },
    toggleBtn: { padding: 8, borderRadius: 20, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
    toggleText:{ fontSize: 18 },

    avatarWrap: { alignItems: 'center', marginBottom: 20 },
    avatar: {
      width: 72, height: 72, borderRadius: 36,
      backgroundColor: C.accentDim,
      borderWidth: 2, borderColor: C.accent,
      alignItems: 'center', justifyContent: 'center', marginBottom: 10,
    },
    avatarText:  { fontSize: 30, fontWeight: '800', color: C.accent },
    avatarName:  { fontSize: 18, fontWeight: '700', color: C.white },
    avatarPhone: { fontSize: 13, color: C.textSecondary, marginTop: 2 },
    kycBadge: {
      marginTop: 8, paddingHorizontal: 12, paddingVertical: 4,
      borderRadius: 12, borderWidth: 1,
    },
    kycBadgeText: { fontSize: 12, fontWeight: '700' },

    sectionTitle: { fontSize: 11, color: C.textMuted, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8, marginTop: 4 },
    card: {
      backgroundColor: C.card, borderRadius: 14,
      borderWidth: 1, borderColor: C.border, overflow: 'hidden',
      marginBottom: 20,
    },
    row:       { flexDirection: 'row', justifyContent: 'space-between', padding: 14, alignItems: 'center' },
    rowBorder: { borderBottomWidth: 1, borderBottomColor: C.border },
    label:     { fontSize: 13, color: C.textSecondary },
    value:     { fontSize: 13, fontWeight: '600', color: C.white },

    actionRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
    actionIcon:{ fontSize: 20 },
    actionLabel:{ fontSize: 14, fontWeight: '600', color: C.white, flex: 1 },
    chevron:   { fontSize: 16, color: C.textMuted },
    disabled:  { opacity: 0.4 },

    logoutBtn:  { alignItems: 'center', paddingVertical: 14 },
    logoutText: { color: C.red, fontSize: 14, fontWeight: '600' },
  });

  return (
    <SafeAreaView style={s.container} edges={['top']}>
      <ScrollView contentContainerStyle={s.scroll}>
        <View style={s.titleRow}>
          <Text style={s.title}>Profile</Text>
          <TouchableOpacity style={s.toggleBtn} onPress={toggle}>
            <Text style={s.toggleText}>{isDark ? '☀️' : '🌙'}</Text>
          </TouchableOpacity>
        </View>

        {/* Avatar */}
        <View style={s.avatarWrap}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{(user?.firstName?.[0] || '?').toUpperCase()}</Text>
          </View>
          <Text style={s.avatarName}>{user?.firstName} {user?.lastName}</Text>
          <Text style={s.avatarPhone}>{user?.phoneNumber}</Text>
          <View style={[s.kycBadge, { borderColor: kycInfo.color }]}>
            <Text style={[s.kycBadgeText, { color: kycInfo.color }]}>
              {kycInfo.label} · Tier {kycTier}
            </Text>
          </View>
        </View>

        {/* Info rows */}
        <Text style={s.sectionTitle}>Account Details</Text>
        <View style={s.card}>
          {infoRows.map((r, i) => (
            <View key={r.label} style={[s.row, i < infoRows.length - 1 && s.rowBorder]}>
              <Text style={s.label}>{r.label}</Text>
              <Text style={s.value}>{r.value}</Text>
            </View>
          ))}
        </View>

        {/* Action sections */}
        {actionSections.map(sec => (
          <View key={sec.title}>
            <Text style={s.sectionTitle}>{sec.title}</Text>
            <View style={s.card}>
              {sec.items.map((item, i) => (
                <TouchableOpacity
                  key={item.label}
                  style={[s.actionRow, i < sec.items.length - 1 && s.rowBorder, item.disabled && s.disabled]}
                  onPress={item.onPress}
                  disabled={item.disabled}
                >
                  <Text style={s.actionIcon}>{item.icon}</Text>
                  <Text style={s.actionLabel}>{item.label}</Text>
                  {!item.disabled && <Text style={s.chevron}>›</Text>}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}

        <TouchableOpacity style={s.logoutBtn} onPress={logout}>
          <Text style={s.logoutText}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>

      <KYCUpgradeModal
        visible={kycModal}
        onClose={() => setKycModal(false)}
        currentTier={kycTier}
      />
    </SafeAreaView>
  );
}
