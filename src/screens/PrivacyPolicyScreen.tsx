/**
 * PrivacyPolicyScreen.tsx
 *
 * Standalone privacy policy viewer, accessible from Profile → Data & Privacy.
 * Required by Apple App Store Guideline 5.1.1 and ZDPA 2021.
 */
import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Platform,
  Linking,
} from 'react-native';

interface Props {
  onClose?: () => void;
}

export default function PrivacyPolicyScreen({ onClose }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        {onClose && (
          <TouchableOpacity style={styles.closeBtn} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close">
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        )}
        <Text style={styles.title}>Privacy Policy</Text>
        <Text style={styles.date}>Effective: 1 January 2025</Text>
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text style={styles.intro}>
          AfriSwipe Limited ("we", "us") is committed to protecting your
          personal data in accordance with the Zambia Data Protection Act 2021
          (ZDPA 2021) and applicable international standards.
        </Text>

        {[
          ['Data We Collect',
            '• Full name, national ID / passport, selfie photos (KYC)\n• Phone number, email address\n• Transaction history, wallet balances\n• Bank account details (encrypted AES-256 at rest)\n• Device IP address, model, OS (fraud detection only)'],
          ['How We Use It',
            '• Provide and improve our payment services\n• Verify your identity (KYC/AML obligations)\n• Detect and prevent fraud and money laundering\n• Send security alerts and service updates\n• Comply with FIC Act, BoZ regulations, and ZDPA'],
          ['Who We Share It With',
            'We never sell your data. We share only with:\n• Payment processors (Lenco, MTN, Airtel, Zamtel) — to complete transactions\n• Financial Intelligence Centre (FIC) and Bank of Zambia (BoZ) — as legally required\n• Identity verification partners — for KYC processing'],
          ['Your Rights Under ZDPA 2021',
            '• Access: request a copy of your data (Profile → Data & Privacy → Export My Data)\n• Correction: update inaccurate data at any time\n• Deletion: request erasure via Profile → Data & Privacy → Delete Account (subject to legal retention requirements)\n• Portability: export your data in a machine-readable format'],
          ['Data Retention',
            'Transaction records: 7 years (FIC Act s.25 requirement)\nKYC documents: 5 years after account closure\nAccount data: deleted within 90 days of a verified deletion request'],
          ['Security',
            'All data in transit is encrypted with TLS 1.3. Bank account numbers and card PANs are encrypted at rest with AES-256-GCM. PINs are never stored — only a bcrypt hash is kept. We perform regular security audits.'],
          ['Cookies & Tracking',
            'The AfriSwipe app does not use advertising trackers or share data with ad networks. We use only essential local storage (AsyncStorage) to maintain your session.'],
          ['Children\'s Privacy',
            'AfriSwipe is not intended for users under 18. We do not knowingly collect data from minors.'],
          ['Changes to This Policy',
            'We will notify you in-app and by SMS at least 14 days before material changes take effect. Continued use after the effective date constitutes acceptance.'],
          ['Contact Us',
            'Data Protection Officer\nAfriSwipe Limited, Lusaka, Zambia\nprivacy@afriswipe.com\n+260 XXX XXX XXX'],
        ].map(([heading, body]) => (
          <View key={heading} style={styles.section}>
            <Text style={styles.heading}>{heading}</Text>
            <Text style={styles.body}>{body}</Text>
          </View>
        ))}

        <TouchableOpacity
          style={styles.emailBtn}
          onPress={() => Linking.openURL('mailto:privacy@afriswipe.com')}
          accessibilityRole="link"
          accessibilityLabel="Email our Data Protection Officer"
        >
          <Text style={styles.emailBtnText}>✉ Email Our DPO</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const BLUE = '#0A4FA8';

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#FFFFFF' },
  header:      { backgroundColor: BLUE, paddingTop: Platform.OS === 'ios' ? 56 : 40, paddingBottom: 20, paddingHorizontal: 24 },
  closeBtn:    { position: 'absolute', top: Platform.OS === 'ios' ? 56 : 40, right: 20, zIndex: 10, padding: 4 },
  closeBtnText:{ color: '#FFF', fontSize: 18 },
  title:       { fontSize: 22, fontWeight: '800', color: '#FFF' },
  date:        { fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 4 },
  scroll:      { flex: 1 },
  content:     { padding: 24, paddingBottom: 48 },
  intro:       { fontSize: 14, color: '#555', lineHeight: 22, marginBottom: 20 },
  section:     { marginBottom: 20 },
  heading:     { fontSize: 15, fontWeight: '700', color: '#111', marginBottom: 6 },
  body:        { fontSize: 14, color: '#444', lineHeight: 22 },
  emailBtn:    { marginTop: 12, backgroundColor: BLUE, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  emailBtnText:{ color: '#FFF', fontWeight: '600', fontSize: 15 },
});
