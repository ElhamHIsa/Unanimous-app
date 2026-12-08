import { Link, Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { demoInboxCode } from '@/api/mock/auth';
import { guestDestination, useAccountParams } from '@/auth/accountNavigation';
import { useSession } from '@/auth/SessionProvider';
import { Button } from '@/components/Button';
import { FormError } from '@/components/FormError';
import Screen from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { USE_MOCK_API } from '@/config';
import { colors, fonts, fontSize, spacing } from '@/constants/theme';

export default function VerifyScreen() {
  const { email, roomId } = useAccountParams();
  const { user, verifyEmail, resendVerification } = useSession();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null);
  const login = user?.isGuest ? '/account/switch' : '/login';
  if (!email) return <Redirect href={login} />;

  async function submit(action: 'verify' | 'resend') {
    if (busy) return;
    setError('');
    setNotice('');
    if (action === 'verify' && !/^\d{6}$/.test(otp)) {
      setError('Enter the six-digit code from your email.');
      return;
    }
    setBusy(action);
    try {
      if (action === 'resend') {
        await resendVerification(email);
        setOtp('');
        setNotice('A new code was requested. Use the newest code.');
      } else {
        await verifyEmail(email, otp);
        setOtp('');
        router.replace({ pathname: login, params: { email, roomId, verified: '1' } });
      }
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setBusy(null);
    }
  }

  const demoCode = USE_MOCK_API && demoInboxCode(email);
  return (
    <Screen>
      <View style={styles.form}>
        <Text accessibilityRole="header" style={styles.title}>Verify your email</Text>
        <Text style={styles.copy}>Enter the six-digit code for {email}. Codes expire after five minutes.</Text>
        {USE_MOCK_API && <Text style={styles.copy}>Offline demo inbox: {demoCode || 'request a new code below'}</Text>}
        <TextField label="Verification code" hint="Type or paste all six digits."
          keyboardType="number-pad" autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
          autoCorrect={false} value={otp} onChangeText={value => setOtp(value.replace(/\D/g, '').slice(0, 6))}
          editable={!busy} returnKeyType="done" onSubmitEditing={() => void submit('verify')} />
        {!!error && <FormError message={error} />}
        {!!notice && <Text accessibilityLiveRegion="polite" style={styles.copy}>{notice}</Text>}
        <Button size="regular" title="Verify email" loading={busy === 'verify'} disabled={!!busy} onPress={() => void submit('verify')} />
        <Button size="regular" color="white" title="Resend code" loading={busy === 'resend'} disabled={!!busy} onPress={() => void submit('resend')} />
        <Link replace href={{ pathname: login, params: { email, roomId } }} style={styles.link}>Back to log in</Link>
        {user?.isGuest && <Link replace href={guestDestination(roomId)} style={styles.link}>
          {roomId ? 'Return to my room as guest' : 'Keep playing as guest'}
        </Link>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { marginTop: spacing.xxl, gap: spacing.lg },
  title: { fontFamily: fonts.bold, fontSize: fontSize.xxl, color: colors.navy },
  copy: { fontFamily: fonts.regular, fontSize: fontSize.md, color: colors.navy },
  link: { fontFamily: fonts.semibold, textAlign: 'center', color: colors.navy, padding: spacing.sm, textDecorationLine: 'underline' },
});
