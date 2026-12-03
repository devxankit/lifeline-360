import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Phone, ShieldCheck, Ambulance } from 'lucide-react-native';
import { LifelineMark, Wordmark } from '../../components/brand';
import T from '../../components/T';
import { Button, Card, Field } from '../../components/ui';
import { colors, radius } from '../../theme';
import { useDriverStore } from '../../store/DriverStore';
import { authApi } from '../../api/auth';
import { ApiError } from '../../api/client';

export default function PhoneLoginScreen() {
  const nav = useNavigation<any>();
  const insets = useSafeAreaInsets();
  const { loginPhone } = useDriverStore();
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleContinue = async () => {
    const clean = phone.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(clean)) {
      setError('Please enter a valid 10-digit mobile number');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const { data } = await authApi.sendOtp(clean);
      loginPhone(clean);
      nav.navigate('OtpVerification', { phone: clean, resendAfter: data.resendAfter });
    } catch (e) {
      const err = e as ApiError;
      if (err.code === 'OTP_COOLDOWN') {
        loginPhone(clean);
        nav.navigate('OtpVerification', { phone: clean, resendAfter: 30 });
      } else setError(err.fieldErrors?.phone || err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: colors.white }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 24, paddingHorizontal: 20 }}>
        <View style={{ alignItems: 'center', marginBottom: 28 }}>
          <LifelineMark size={52} />
          <View style={{ height: 10 }} />
          <Wordmark size={20} />
          <T size={13} color={colors.muted} style={{ marginTop: 4 }}>
            Emergency Driver Partner Network
          </T>
        </View>

        <T w="extrabold" size={24} style={{ marginBottom: 6 }}>
          Log in or sign up
        </T>
        <T size={14} color={colors.muted} style={{ marginBottom: 24 }}>
          Already registered? Sign in with your mobile number. New here? Signing up creates your login. You then add your vehicle and documents, and we verify them before you can take trips.
        </T>

        <Field
          label="Mobile Number"
          placeholder="Enter 10-digit number"
          keyboardType="phone-pad"
          maxLength={10}
          value={phone}
          onChangeText={(t) => {
            setPhone(t);
            setError('');
          }}
          error={error}
          left={
            <View style={{ paddingRight: 10, borderRightWidth: 1, borderRightColor: colors.line }}>
              <T w="bold" size={15}>
                +91
              </T>
            </View>
          }
        />

        <View style={{ height: 12 }} />
        <Button title="Get OTP" loading={busy} onPress={handleContinue} />

        <View style={{ flex: 1, justifyContent: 'flex-end', paddingBottom: insets.bottom + 20, marginTop: 40 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <Ambulance size={16} color={colors.muted} />
            <T size={12} color={colors.muted}>
              Need fleet support? Contact 1800-360-911
            </T>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

