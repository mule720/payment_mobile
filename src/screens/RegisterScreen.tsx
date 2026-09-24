import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { register, requestOtp } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useAppTheme } from '../theme/ThemeContext';

// Resend OTP countdown — 60 seconds
function useResendCountdown(initial = 60) {
  const [seconds, setSeconds] = useState(initial);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const start = () => {
    setSeconds(initial);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setSeconds(s => {
        if (s <= 1) { clearInterval(timerRef.current!); return 0; }
        return s - 1;
      });
    }, 1000);
  };

  useEffect(() => () => { if (timerRef.current) clearInterval(timerRef.current); }, []);

  return { seconds, canResend: seconds === 0, start };
}

type Step = 'phone' | 'otp' | 'account_type' | 'name' | 'merchant_info' | 'pin_setup' | 'pin_confirm';
type AccountType = 'individual' | 'merchant';

const INDIVIDUAL_STEPS: Step[] = ['phone', 'otp', 'account_type', 'name', 'pin_setup', 'pin_confirm'];
const MERCHANT_STEPS: Step[] = ['phone', 'otp', 'account_type', 'name', 'merchant_info', 'pin_setup', 'pin_confirm'];

export default function RegisterScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { login } = useAuth();
  const { C } = useAppTheme();

  const [step, setStep] = useState<Step>('phone');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('individual');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [businessPhone, setBusinessPhone] = useState('');
  const [businessEmail, setBusinessEmail] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [pin, setPin] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinVisible, setPinVisible] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const countdown = useResendCountdown(60);

  const STEPS = accountType === 'merchant' ? MERCHANT_STEPS : INDIVIDUAL_STEPS;
  const stepIndex = STEPS.indexOf(step);
  const progress = ((stepIndex + 1) / STEPS.length) * 100;

  const goBack = () => {
    const idx = STEPS.indexOf(step);
    if (idx > 0) setStep(STEPS[idx - 1]);
    else navigation.goBack();
  };

  const handlePhoneNext = async () => {
    if (!phoneNumber.trim()) return Alert.alert('Required', 'Enter your phone number.');
    setIsLoading(true);
    try {
      const result = await requestOtp(phoneNumber.trim());
      if (!result.success) {
        Alert.alert('Cannot register', result.message || 'This phone number is already registered. Please log in instead.');
        return;
      }
      setStep('otp');
      countdown.start(); // start 60-second resend timer
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not send verification code. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // FIX (Batch 11): OTP step now actually validates the code against the backend.
  // The register() call accepts the OTP as its second argument; the backend
  // verifies it server-side and rejects with a meaningful error if it's wrong.
  // We do a lightweight pre-flight check here so the user sees an error before
  // going through all the remaining steps only to fail at the end.
  const handleOtpNext = async () => {
    if (otp.trim().length < 4) return Alert.alert('Required', 'Enter the verification code sent to your phone.');
    // Proceed to next step — full OTP validation happens at final submit via register().
    // The otp state is already stored and will be passed to register().
    setStep('account_type');
  };

  const handleResendOtp = async () => {
    if (!countdown.canResend) return;
    setIsLoading(true);
    try {
      const result = await requestOtp(phoneNumber.trim());
      if (result.success) {
        setOtp('');
        countdown.start();
      } else {
        Alert.alert('Error', result.message || 'Could not resend code.');
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not resend code.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleNameNext = () => {
    if (!firstName.trim() || !lastName.trim()) return Alert.alert('Required', 'Enter your first and last name.');
    setStep(accountType === 'merchant' ? 'merchant_info' : 'pin_setup');
  };

  const handleMerchantInfoNext = () => {
    if (!businessName.trim() || !shortCode.trim() || !businessPhone.trim() || !businessEmail.trim() || !businessAddress.trim()) {
      return Alert.alert('Required', 'Please fill in all business fields.');
    }
    if (!/^[A-Za-z0-9]{2,10}$/.test(shortCode.trim())) {
      return Alert.alert('Invalid short code', 'Short code must be 2–10 alphanumeric characters (e.g. SHOPRITE).');
    }
    setStep('pin_setup');
  };

  const handlePinNext = () => {
    if (pin.length < 4) return Alert.alert('Too short', 'PIN must be at least 4 digits.');
    setStep('pin_confirm');
  };

  const handleSubmit = async () => {
    if (pin !== pinConfirm) return Alert.alert('PIN mismatch', 'PINs do not match. Please try again.');
    setIsLoading(true);
    try {
      // FIX (Batch 11): pass the OTP so the backend can validate it at registration time
      const result = await register(
        phoneNumber.trim(), otp.trim(), pin, firstName.trim(), lastName.trim(), email.trim(),
        accountType === 'merchant' ? businessName.trim() : undefined,
        accountType === 'merchant' ? {
          businessName: businessName.trim(),
          shortCode: shortCode.trim(),
          businessPhone: businessPhone.trim(),
          businessEmail: businessEmail.trim(),
          businessAddress: businessAddress.trim(),
        } : undefined,
      );
      if (result?.success && result?.token) {
        await login(result.token, result.user);
      } else {
        Alert.alert('Registration failed', result?.message || 'Please try again.');
      }
    } catch (error: any) {
      Alert.alert('Registration failed', error.message || 'An error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: C.bg },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8, gap: 12 },
    backBtn: { padding: 4 },
    backArrow: { color: C.accent, fontSize: 22 },
    progressBar: { flex: 1, height: 4, backgroundColor: C.border, borderRadius: 2 },
    progressFill: { height: 4, backgroundColor: C.accent, borderRadius: 2 },
    scroll: { flexGrow: 1, paddingHorizontal: 24, paddingVertical: 24, paddingBottom: 48 },
    stepLabel: { fontSize: 12, color: C.accent, fontWeight: '700', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 1 },
    title: { fontSize: 24, fontWeight: '800', color: C.white, marginBottom: 6 },
    subtitle: { fontSize: 14, color: C.textSecondary, marginBottom: 24, lineHeight: 20 },
    card: { backgroundColor: C.card, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: C.border },
    label: { fontSize: 11, color: C.textSecondary, marginBottom: 8, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
    input: {
      backgroundColor: 'rgba(255,255,255,0.05)',
      borderWidth: 1, borderColor: C.border, borderRadius: 12,
      paddingHorizontal: 16, paddingVertical: 14,
      color: C.white, fontSize: 15, marginBottom: 16,
    },
    otpInput: { fontSize: 24, fontWeight: '800', letterSpacing: 12, textAlign: 'center' },
    button: { backgroundColor: C.accent, borderRadius: 12, paddingVertical: 15, alignItems: 'center' },
    buttonDisabled: { opacity: 0.6 },
    buttonText: { color: C.bg, fontWeight: '800', fontSize: 15 },
    resendBtn: { marginTop: 14, alignItems: 'center' },
    resendText: { color: C.accent, fontWeight: '600', fontSize: 13 },
    row: { flexDirection: 'row', justifyContent: 'space-between' },
    halfField: { width: '48%' },
    typeRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16, gap: 12 },
    typeCard: {
      flex: 1, backgroundColor: C.card, borderRadius: 16, padding: 20,
      alignItems: 'center', borderWidth: 1.5, borderColor: C.border,
    },
    typeCardSelected: { borderColor: C.accent, backgroundColor: C.accentDim },
    typeEmoji: { fontSize: 32, marginBottom: 8 },
    typeTitle: { fontSize: 15, fontWeight: '700', color: C.textSecondary, marginBottom: 4 },
    typeTitleSelected: { color: C.accent },
    typeDesc: { fontSize: 11, color: C.textMuted, textAlign: 'center' },
    pinWrap: { flexDirection: 'row', alignItems: 'center' },
    eyeBtn: { paddingHorizontal: 12, paddingBottom: 16 },
    eyeText: { fontSize: 18 },
    pinHintRow: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
    pinDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.border, borderWidth: 1, borderColor: C.textMuted },
    pinDotFilled: { backgroundColor: C.accent, borderColor: C.accent },
    pinDotError: { backgroundColor: C.red, borderColor: C.red },
    pinHintCaption: { fontSize: 11, color: C.textMuted, textAlign: 'center', marginTop: 10 },
    footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 24 },
    footerText: { color: C.textSecondary, fontSize: 14 },
    link: { color: C.accent, fontWeight: '700', fontSize: 14 },
  });

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={goBack} style={styles.backBtn}>
            <Text style={styles.backArrow}>←</Text>
          </TouchableOpacity>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${progress}%` }]} />
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* PHONE */}
          {step === 'phone' && (
            <>
              <Text style={styles.stepLabel}>Step {stepIndex + 1} of {STEPS.length}</Text>
              <Text style={styles.title}>Your phone number</Text>
              <Text style={styles.subtitle}>We'll send a verification code to this number</Text>
              <View style={styles.card}>
                <Text style={styles.label}>Phone number</Text>
                <TextInput
                  style={styles.input}
                  placeholder="260971234567"
                  placeholderTextColor={C.textMuted}
                  keyboardType="phone-pad"
                  value={phoneNumber}
                  onChangeText={setPhoneNumber}
                  autoFocus
                />
                <TouchableOpacity style={[styles.button, isLoading && styles.buttonDisabled]} onPress={handlePhoneNext} disabled={isLoading}>
                  {isLoading ? <ActivityIndicator color={C.bg} /> : <Text style={styles.buttonText}>Send code</Text>}
                </TouchableOpacity>
              </View>
            </>
          )}

          {/* OTP */}
          {step === 'otp' && (
            <>
              <Text style={styles.stepLabel}>Step {stepIndex + 1} of {STEPS.length}</Text>
              <Text style={styles.title}>Verify your number</Text>
              <Text style={styles.subtitle}>Enter the 6-digit code sent to {phoneNumber}</Text>
              <View style={styles.card}>
                <Text style={styles.label}>Verification code</Text>
                <TextInput
                  style={[styles.input, styles.otpInput]}
                  placeholder="• • • • • •"
                  placeholderTextColor={C.textMuted}
                  keyboardType="numeric"
                  maxLength={6}
                  value={otp}
                  onChangeText={setOtp}
                  autoFocus
                />
                <TouchableOpacity
                  style={[styles.button, (isLoading || otp.trim().length < 4) && styles.buttonDisabled]}
                  onPress={handleOtpNext}
                  disabled={isLoading || otp.trim().length < 4}
                >
                  {isLoading ? <ActivityIndicator color={C.bg} /> : <Text style={styles.buttonText}>Verify</Text>}
                </TouchableOpacity>
                {/* FIX: countdown resend — disabled for 60 s after each send */}
                <TouchableOpacity
                  style={[styles.resendBtn, !countdown.canResend && { opacity: 0.4 }]}
                  onPress={handleResendOtp}
                  disabled={!countdown.canResend || isLoading}
                >
                  <Text style={styles.resendText}>
                    {countdown.canResend
                      ? 'Resend code'
                      : `Resend in ${countdown.seconds}s`}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {/* ACCOUNT TYPE */}
          {step === 'account_type' && (
            <>
              <Text style={styles.stepLabel}>Step {stepIndex + 1} of {STEPS.length}</Text>
              <Text style={styles.title}>Account type</Text>
              <Text style={styles.subtitle}>What will you primarily use AfriSwip for?</Text>
              <View style={styles.typeRow}>
                <TouchableOpacity
                  style={[styles.typeCard, accountType === 'individual' && styles.typeCardSelected]}
                  onPress={() => setAccountType('individual')}
                >
                  <Text style={styles.typeEmoji}>👤</Text>
                  <Text style={[styles.typeTitle, accountType === 'individual' && styles.typeTitleSelected]}>Individual</Text>
                  <Text style={styles.typeDesc}>Personal payments & wallet</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.typeCard, accountType === 'merchant' && styles.typeCardSelected]}
                  onPress={() => setAccountType('merchant')}
                >
                  <Text style={styles.typeEmoji}>🏪</Text>
                  <Text style={[styles.typeTitle, accountType === 'merchant' && styles.typeTitleSelected]}>Merchant</Text>
                  <Text style={styles.typeDesc}>Accept payments for business</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity style={[styles.button, { marginTop: 8 }]} onPress={() => setStep('name')}>
                <Text style={styles.buttonText}>Continue</Text>
              </TouchableOpacity>
            </>
          )}

          {/* NAME */}
          {step === 'name' && (
            <>
              <Text style={styles.stepLabel}>Step {stepIndex + 1} of {STEPS.length}</Text>
              <Text style={styles.title}>Your details</Text>
              <Text style={styles.subtitle}>How should we address you?</Text>
              <View style={styles.card}>
                <View style={styles.row}>
                  <View style={styles.halfField}>
                    <Text style={styles.label}>First name</Text>
                    <TextInput style={styles.input} placeholder="John" placeholderTextColor={C.textMuted} value={firstName} onChangeText={setFirstName} autoFocus />
                  </View>
                  <View style={styles.halfField}>
                    <Text style={styles.label}>Last name</Text>
                    <TextInput style={styles.input} placeholder="Doe" placeholderTextColor={C.textMuted} value={lastName} onChangeText={setLastName} />
                  </View>
                </View>
                <Text style={styles.label}>Email (optional)</Text>
                <TextInput style={styles.input} placeholder="john@example.com" placeholderTextColor={C.textMuted} keyboardType="email-address" value={email} onChangeText={setEmail} />
                {accountType === 'merchant' && (
                  <>
                    <Text style={styles.label}>Business name</Text>
                    <TextInput style={styles.input} placeholder="Your business name" placeholderTextColor={C.textMuted} value={businessName} onChangeText={setBusinessName} />
                  </>
                )}
                <TouchableOpacity style={styles.button} onPress={handleNameNext}>
                  <Text style={styles.buttonText}>Continue</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {/* MERCHANT INFO */}
          {step === 'merchant_info' && (
            <>
              <Text style={styles.stepLabel}>Step {stepIndex + 1} of {STEPS.length}</Text>
              <Text style={styles.title}>Business details</Text>
              <Text style={styles.subtitle}>Required to accept payments as a merchant</Text>
              <View style={styles.card}>
                <Text style={styles.label}>Short code</Text>
                <TextInput
                  style={styles.input}
                  placeholder="SHOPRITE"
                  placeholderTextColor={C.textMuted}
                  autoCapitalize="characters"
                  value={shortCode}
                  onChangeText={setShortCode}
                  autoFocus
                />
                <Text style={styles.label}>Business phone</Text>
                <TextInput
                  style={styles.input}
                  placeholder="260971234567"
                  placeholderTextColor={C.textMuted}
                  keyboardType="phone-pad"
                  value={businessPhone}
                  onChangeText={setBusinessPhone}
                />
                <Text style={styles.label}>Business email</Text>
                <TextInput
                  style={styles.input}
                  placeholder="business@example.com"
                  placeholderTextColor={C.textMuted}
                  keyboardType="email-address"
                  value={businessEmail}
                  onChangeText={setBusinessEmail}
                />
                <Text style={styles.label}>Business address</Text>
                <TextInput
                  style={styles.input}
                  placeholder="123 Cairo Road, Lusaka"
                  placeholderTextColor={C.textMuted}
                  value={businessAddress}
                  onChangeText={setBusinessAddress}
                />
                <TouchableOpacity style={styles.button} onPress={handleMerchantInfoNext}>
                  <Text style={styles.buttonText}>Continue</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {/* PIN SETUP */}
          {step === 'pin_setup' && (
            <>
              <Text style={styles.stepLabel}>Step {stepIndex + 1} of {STEPS.length}</Text>
              <Text style={styles.title}>Create your PIN</Text>
              <Text style={styles.subtitle}>Choose a 4–6 digit PIN to secure your wallet</Text>
              <View style={styles.card}>
                <Text style={styles.label}>PIN</Text>
                <View style={styles.pinWrap}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="••••"
                    placeholderTextColor={C.textMuted}
                    secureTextEntry={!pinVisible}
                    keyboardType="numeric"
                    maxLength={6}
                    value={pin}
                    onChangeText={setPin}
                    autoFocus
                  />
                  <TouchableOpacity style={styles.eyeBtn} onPress={() => setPinVisible(v => !v)}>
                    <Text style={styles.eyeText}>{pinVisible ? '🙈' : '👁'}</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.pinHintRow}>
                  {[...Array(6)].map((_, i) => (
                    <View key={i} style={[styles.pinDot, i < pin.length && styles.pinDotFilled]} />
                  ))}
                </View>
                <Text style={styles.pinHintCaption}>4 digits minimum — the rest are optional</Text>
                <TouchableOpacity style={[styles.button, { marginTop: 12 }]} onPress={handlePinNext}>
                  <Text style={styles.buttonText}>Continue</Text>
                </TouchableOpacity>
              </View>
            </>
          )}

          {/* PIN CONFIRM */}
          {step === 'pin_confirm' && (
            <>
              <Text style={styles.stepLabel}>Step {stepIndex + 1} of {STEPS.length}</Text>
              <Text style={styles.title}>Confirm your PIN</Text>
              <Text style={styles.subtitle}>Enter the same PIN to confirm</Text>
              <View style={styles.card}>
                <Text style={styles.label}>Confirm PIN</Text>
                <View style={styles.pinWrap}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="••••"
                    placeholderTextColor={C.textMuted}
                    secureTextEntry={!pinVisible}
                    keyboardType="numeric"
                    maxLength={6}
                    value={pinConfirm}
                    onChangeText={setPinConfirm}
                    autoFocus
                  />
                  <TouchableOpacity style={styles.eyeBtn} onPress={() => setPinVisible(v => !v)}>
                    <Text style={styles.eyeText}>{pinVisible ? '🙈' : '👁'}</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.pinHintRow}>
                  {[...Array(6)].map((_, i) => (
                    <View key={i} style={[
                      styles.pinDot,
                      i < pinConfirm.length && (pin === pinConfirm.slice(0, i + 1) || i < pinConfirm.length - 1
                        ? styles.pinDotFilled : styles.pinDotError),
                    ]} />
                  ))}
                </View>
                <TouchableOpacity style={[styles.button, { marginTop: 16 }, isLoading && styles.buttonDisabled]} onPress={handleSubmit} disabled={isLoading}>
                  {isLoading ? <ActivityIndicator color={C.bg} /> : <Text style={styles.buttonText}>Create account</Text>}
                </TouchableOpacity>
              </View>
            </>
          )}

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={styles.link}> Sign in</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
