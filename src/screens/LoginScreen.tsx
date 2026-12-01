/**
 * LoginScreen — redesigned to match the web frontend's visual language.
 *
 * Web reference: dark card on near-void bg, AfriSwip logo, teal accent,
 * phone + PIN fields, full-width teal CTA.
 */
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { loginWithPIN } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/AppNavigator';
import { useAppTheme } from '../theme/ThemeContext';

export default function LoginScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { login } = useAuth();
  const { C, isDark } = useAppTheme();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [pin, setPin]                 = useState('');
  const [isLoading, setIsLoading]     = useState(false);
  const [pinVisible, setPinVisible]   = useState(false);

  const handleLogin = async () => {
    const fullPhone = phoneNumber.startsWith('+') ? phoneNumber : `+260${phoneNumber.replace(/^0/, '')}`;
    if (!phoneNumber.trim() || !pin.trim()) {
      Alert.alert('Missing fields', 'Please enter your phone number and PIN.');
      return;
    }
    setIsLoading(true);
    try {
      const result = await loginWithPIN(fullPhone, pin);
      if (result?.success && result?.token) {
        await login(result.token, result.user);
      } else {
        Alert.alert('Login failed', result?.message || 'Please try again.');
      }
    } catch (error: any) {
      Alert.alert('Login failed', error.message || 'An error occurred.');
    } finally {
      setIsLoading(false);
    }
  };

  const s = StyleSheet.create({
    safe:      { flex: 1, backgroundColor: '#07090F' },
    kav:       { flex: 1 },
    scroll:    { flex: 1, justifyContent: 'center', paddingHorizontal: 24, paddingBottom: 32 },

    /* Logo area */
    logoWrap:  { alignItems: 'center', marginBottom: 36 },
    logoCircle:{
      width: 72, height: 72, borderRadius: 22,
      backgroundColor: 'rgba(0,217,192,0.15)',
      borderWidth: 1.5, borderColor: 'rgba(0,217,192,0.35)',
      alignItems: 'center', justifyContent: 'center', marginBottom: 16,
    },
    logoText:  { fontSize: 34 },
    appName:   { fontSize: 28, fontWeight: '900', letterSpacing: -0.5, color: '#F0F5FF' },
    appSub:    { fontSize: 13, color: '#8B95B8', marginTop: 4 },

    /* Card */
    card: {
      backgroundColor: '#0E1220',
      borderRadius: 24,
      padding: 24,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.07)',
    },
    cardTitle:   { fontSize: 20, fontWeight: '800', color: '#F0F5FF', marginBottom: 4 },
    cardSub:     { fontSize: 13, color: '#8B95B8', marginBottom: 24 },

    /* Phone row */
    phoneRow:    { flexDirection: 'row', gap: 10, marginBottom: 12 },
    prefixBox:   {
      backgroundColor: '#131828',
      borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
      borderRadius: 12, paddingHorizontal: 14,
      alignItems: 'center', justifyContent: 'center', minWidth: 80,
    },
    prefixText:  { color: '#F0F5FF', fontWeight: '700', fontSize: 14 },
    phoneInput:  {
      flex: 1, backgroundColor: '#131828',
      borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
      borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14,
      color: '#F0F5FF', fontSize: 15,
    },

    /* PIN row */
    pinRow:   { flexDirection: 'row', gap: 0, marginBottom: 24 },
    pinInput: {
      flex: 1, backgroundColor: '#131828',
      borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)',
      borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14,
      color: '#F0F5FF', fontSize: 15,
    },
    eyeBtn:   {
      position: 'absolute', right: 0, top: 0, bottom: 0,
      width: 52, alignItems: 'center', justifyContent: 'center',
    },
    eyeText: { fontSize: 18 },

    /* Button */
    btn: {
      backgroundColor: '#00D9C0',
      borderRadius: 14, paddingVertical: 16,
      alignItems: 'center', justifyContent: 'center',
      marginBottom: 16,
    },
    btnDisabled: { opacity: 0.6 },
    btnText:     { color: '#07090F', fontWeight: '800', fontSize: 16 },

    /* Links */
    linkRow:  { alignItems: 'center' },
    linkText: { color: '#8B95B8', fontSize: 14 },
    linkAct:  { color: '#00D9C0', fontWeight: '700' },

    /* Trust badges */
    trust:      { flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 32 },
    trustItem:  { flexDirection: 'row', alignItems: 'center', gap: 5 },
    trustText:  { color: '#4A5270', fontSize: 11, fontWeight: '600' },
  });

  const canLogin = phoneNumber.trim().length >= 8 && pin.trim().length >= 4;

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      {/* backgroundColor dropped: no longer a typed StatusBar prop under RN 0.88 (Android no longer
          honors a per-screen status bar color once edge-to-edge is in effect) */}
      <StatusBar barStyle="light-content" />
      <KeyboardAvoidingView
        style={s.kav}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={s.scroll}>
          {/* Logo */}
          <View style={s.logoWrap}>
            <View style={s.logoCircle}>
              <Text style={s.logoText}>💳</Text>
            </View>
            <Text style={s.appName}>
              <Text style={{ color: '#00D9C0' }}>Afri</Text>Swipe
            </Text>
            <Text style={s.appSub}>The Future of Digital Payments</Text>
          </View>

          {/* Login card */}
          <View style={s.card}>
            <Text style={s.cardTitle}>Welcome Back</Text>
            <Text style={s.cardSub}>Sign in to your payment account</Text>

            {/* Phone */}
            <View style={s.phoneRow}>
              <View style={s.prefixBox}>
                <Text style={s.prefixText}>ZM +260</Text>
              </View>
              <TextInput
                style={s.phoneInput}
                placeholder="97 123 4567"
                placeholderTextColor="#4A5270"
                keyboardType="phone-pad"
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                autoComplete="tel"
              />
            </View>

            {/* PIN */}
            <View style={[s.pinRow, { marginBottom: 24 }]}>
              <TextInput
                style={[s.pinInput, { paddingRight: 52 }]}
                placeholder="PIN"
                placeholderTextColor="#4A5270"
                secureTextEntry={!pinVisible}
                keyboardType="number-pad"
                value={pin}
                onChangeText={setPin}
              />
              <TouchableOpacity style={s.eyeBtn} onPress={() => setPinVisible(v => !v)}>
                <Text style={s.eyeText}>{pinVisible ? '🙈' : '👁'}</Text>
              </TouchableOpacity>
            </View>

            {/* Login button */}
            <TouchableOpacity
              style={[s.btn, (!canLogin || isLoading) && s.btnDisabled]}
              onPress={handleLogin}
              disabled={!canLogin || isLoading}
              activeOpacity={0.85}
            >
              {isLoading
                ? <ActivityIndicator color="#07090F" />
                : <Text style={s.btnText}>Sign In  →</Text>
              }
            </TouchableOpacity>

            {/* Create account */}
            <View style={s.linkRow}>
              <Text style={s.linkText}>
                Don't have an account?{' '}
                <Text style={s.linkAct} onPress={() => navigation.navigate('Register')}>
                  Sign up
                </Text>
              </Text>
            </View>
          </View>

          {/* Trust badges */}
          <View style={s.trust}>
            <View style={s.trustItem}>
              <Text style={s.trustText}>🔒 PCI DSS</Text>
            </View>
            <View style={s.trustItem}>
              <Text style={s.trustText}>🛡 AES-256</Text>
            </View>
            <View style={s.trustItem}>
              <Text style={s.trustText}>✓ KYC/AML</Text>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
