/**
 * TermsScreen.tsx
 *
 * Shown on first launch before Login/Register.
 * Apple App Store Guideline 5.1.1 requires explicit user consent to terms
 * and privacy policy before account creation or payment features are used.
 *
 * On acceptance, stores `@afriswipe:terms_accepted` in AsyncStorage and
 * navigates to Login. Decline exits the app.
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  BackHandler,
  Platform,
  Linking,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const TERMS_STORAGE_KEY = '@afriswipe:terms_accepted';

interface Props {
  onAccepted: () => void;
}

export default function TermsScreen({ onAccepted }: Props) {
  const [scrolledToBottom, setScrolledToBottom] = useState(false);

  const handleScroll = ({ nativeEvent }: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
    const isBottom =
      layoutMeasurement.height + contentOffset.y >= contentSize.height - 40;
    if (isBottom) setScrolledToBottom(true);
  };

  const handleAccept = async () => {
    await AsyncStorage.setItem(TERMS_STORAGE_KEY, new Date().toISOString());
    onAccepted();
  };

  const handleDecline = () => {
    Alert.alert(
      'Terms Required',
      'You must accept the Terms of Service and Privacy Policy to use AfriSwipe.',
      [
        { text: 'Review Again', style: 'cancel' },
        {
          text: 'Exit App',
          style: 'destructive',
          onPress: () => BackHandler.exitApp(),
        },
      ],
    );
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.logo}>
          <Text style={{ color: TEAL }}>Afri</Text>Swipe
        </Text>
        <Text style={styles.subtitle}>Terms of Service & Privacy Policy</Text>
      </View>

      {/* Scrollable content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator
      >
        {/* ── Terms of Service ── */}
        <Text style={styles.sectionTitle}>Terms of Service</Text>
        <Text style={styles.effectiveDate}>Effective: 1 January 2025</Text>

        <Text style={styles.body}>
          These Terms of Service ("Terms") govern your use of the AfriSwipe
          mobile application ("App") and payment services ("Services") operated
          by AfriSwipe Limited ("AfriSwipe", "we", "us").
        </Text>

        <Text style={styles.heading}>1. Eligibility</Text>
        <Text style={styles.body}>
          You must be at least 18 years old and a resident of a jurisdiction
          where AfriSwipe operates. By using the App you represent that you meet
          these requirements.
        </Text>

        <Text style={styles.heading}>2. Account Registration</Text>
        <Text style={styles.body}>
          You must provide accurate information during registration. You are
          responsible for maintaining the confidentiality of your PIN and login
          credentials. Notify us immediately at support@afriswipe.com if you
          suspect unauthorised access.
        </Text>

        <Text style={styles.heading}>3. Payment Services</Text>
        <Text style={styles.body}>
          AfriSwipe enables peer-to-peer transfers, merchant payments, bill
          payments, and airtime top-ups denominated in Zambian Kwacha (ZMW).
          All transactions are subject to the limits set for your KYC tier.
          Transactions are generally irreversible once completed.
        </Text>

        <Text style={styles.heading}>4. Fees</Text>
        <Text style={styles.body}>
          AfriSwipe may charge service fees on certain transaction types. Current
          fees are displayed before you confirm any transaction. We reserve the
          right to update fees with 14 days' notice.
        </Text>

        <Text style={styles.heading}>5. Prohibited Activities</Text>
        <Text style={styles.body}>
          You agree not to use AfriSwipe for money laundering, terrorism
          financing, fraud, gambling, or any activity that violates applicable
          law, including the Financial Intelligence Centre Act (FIC Act) of
          Zambia.
        </Text>

        <Text style={styles.heading}>6. Know Your Customer (KYC)</Text>
        <Text style={styles.body}>
          We are required by law to verify your identity. Full features are
          unlocked progressively as you complete identity verification. We may
          suspend your account if we are unable to verify your identity.
        </Text>

        <Text style={styles.heading}>7. Limitation of Liability</Text>
        <Text style={styles.body}>
          To the maximum extent permitted by law, AfriSwipe shall not be liable
          for indirect, incidental, or consequential damages. Our aggregate
          liability shall not exceed the value of your wallet balance at the
          time of the claim.
        </Text>

        <Text style={styles.heading}>8. Governing Law</Text>
        <Text style={styles.body}>
          These Terms are governed by the laws of the Republic of Zambia.
          Disputes shall be submitted to the courts of Lusaka, Zambia.
        </Text>

        {/* ── Privacy Policy ── */}
        <View style={styles.divider} />
        <Text style={styles.sectionTitle}>Privacy Policy</Text>
        <Text style={styles.effectiveDate}>Effective: 1 January 2025</Text>

        <Text style={styles.body}>
          This Privacy Policy explains how AfriSwipe Limited collects, uses,
          and protects your personal information in accordance with the Zambia
          Data Protection Act 2021 (ZDPA).
        </Text>

        <Text style={styles.heading}>Data We Collect</Text>
        <Text style={styles.body}>
          • Identity: full name, national ID / passport number, selfie photos{'\n'}
          • Contact: phone number, email address{'\n'}
          • Financial: transaction history, wallet balances, linked bank accounts
          (account numbers encrypted with AES-256){'\n'}
          • Device: IP address, device model, OS version (fraud detection only)
        </Text>

        <Text style={styles.heading}>How We Use Your Data</Text>
        <Text style={styles.body}>
          • To provide, operate, and improve our payment services{'\n'}
          • To verify your identity and comply with KYC/AML obligations{'\n'}
          • To detect and prevent fraud and money laundering{'\n'}
          • To communicate service updates and security alerts{'\n'}
          • To comply with legal obligations under the FIC Act and ZDPA
        </Text>

        <Text style={styles.heading}>Data Sharing</Text>
        <Text style={styles.body}>
          We do not sell your personal data. We share it only with:{'\n'}
          • Payment partners (Lenco, mobile money operators) to process
          transactions{'\n'}
          • Regulatory bodies (FIC, BoZ) as required by law{'\n'}
          • Identity verification providers for KYC
        </Text>

        <Text style={styles.heading}>Your Rights (ZDPA 2021)</Text>
        <Text style={styles.body}>
          You have the right to access, correct, or request deletion of your
          personal data. Submit a request via the Profile → Data & Privacy
          section of the App, or email privacy@afriswipe.com.
        </Text>

        <Text style={styles.heading}>Data Retention</Text>
        <Text style={styles.body}>
          Transaction records are retained for 7 years as required by the FIC
          Act. Account data is deleted within 90 days of a verified deletion
          request.
        </Text>

        <Text style={styles.heading}>Contact</Text>
        <Text style={styles.body}>
          AfriSwipe Limited{'\n'}
          Lusaka, Zambia{'\n'}
          privacy@afriswipe.com{'\n'}
          support@afriswipe.com
        </Text>

        <Text style={[styles.body, styles.scrollHint]}>
          ↑ Please scroll through the full document before accepting.
        </Text>
      </ScrollView>

      {/* Action buttons */}
      <View style={styles.footer}>
        {!scrolledToBottom && (
          <Text style={styles.scrollNotice}>
            Scroll to the bottom to enable acceptance
          </Text>
        )}
        <TouchableOpacity
          style={[styles.acceptBtn, !scrolledToBottom && styles.acceptBtnDisabled]}
          onPress={scrolledToBottom ? handleAccept : undefined}
          disabled={!scrolledToBottom}
          accessibilityRole="button"
          accessibilityLabel="Accept Terms of Service and Privacy Policy"
        >
          <Text style={styles.acceptBtnText}>I Accept</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.declineBtn}
          onPress={handleDecline}
          accessibilityRole="button"
          accessibilityLabel="Decline"
        >
          <Text style={styles.declineBtnText}>Decline</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

// Brand palette — matches web + mobile dark theme
const BG      = '#07090F';
const CARD    = '#0E1220';
const TEAL    = '#00D9C0';
const TEXT    = '#F0F5FF';
const MUTED   = '#8B95B8';
const BORDER  = 'rgba(255,255,255,0.07)';

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: BG },
  header:       {
    backgroundColor: CARD,
    paddingTop: 56, paddingBottom: 24, paddingHorizontal: 24,
    alignItems: 'center',
    borderBottomWidth: 1, borderBottomColor: BORDER,
  },
  logo:         { fontSize: 28, fontWeight: '900', color: TEXT, letterSpacing: -0.5 },
  subtitle:     { fontSize: 13, color: MUTED, marginTop: 4 },
  scroll:       { flex: 1 },
  scrollContent:{ padding: 24, paddingBottom: 16 },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: TEAL, marginBottom: 4 },
  effectiveDate:{ fontSize: 12, color: MUTED, marginBottom: 16 },
  heading:      { fontSize: 15, fontWeight: '600', color: TEXT, marginTop: 16, marginBottom: 4 },
  body:         { fontSize: 14, color: MUTED, lineHeight: 22 },
  divider:      { height: 1, backgroundColor: BORDER, marginVertical: 28 },
  scrollHint:   { color: MUTED, textAlign: 'center', marginTop: 24, fontSize: 12 },
  footer:       {
    padding: 20, paddingBottom: Platform.OS === 'ios' ? 36 : 20,
    borderTopWidth: 1, borderTopColor: BORDER,
    backgroundColor: CARD,
  },
  scrollNotice: { fontSize: 12, color: MUTED, textAlign: 'center', marginBottom: 10 },
  acceptBtn:    { backgroundColor: TEAL, borderRadius: 14, paddingVertical: 16, alignItems: 'center', marginBottom: 10 },
  acceptBtnDisabled: { opacity: 0.4 },
  acceptBtnText:{ color: BG, fontSize: 16, fontWeight: '800' },
  declineBtn:   { alignItems: 'center', paddingVertical: 10 },
  declineBtnText:{ color: MUTED, fontSize: 14 },
});
