// Log in screen (Figma "Log in"): username + password, or continue as a guest.
import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { useSession } from '@/auth/SessionProvider';
import BackButton from '@/components/BackButton';
import { Button } from '@/components/Button';
import { FormError } from '@/components/FormError';
import Screen from '@/components/Screen';
import { TextField, type TextFieldRef } from '@/components/TextField';
import { colors, fonts, fontSize, spacing } from '@/constants/theme';

type Errors = { username?: string; password?: string };

export default function LoginScreen() {
  const { logIn, continueAsGuest } = useSession();
  const passwordRef = useRef<TextFieldRef>(null);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'login' | 'guest' | null>(null);

  const handleLogIn = async () => {
    const next: Errors = {};
    if (!username.trim()) next.username = 'Enter your username.';
    if (!password) next.password = 'Enter your password.';
    setErrors(next);
    setFormError(null);
    if (next.username || next.password) return;

    setBusy('login');
    try {
      await logIn({ username, password });
      // Success: the root layout sees you're signed in and opens the Rooms tab.
    } catch (error) {
      setFormError(errorMessage(error));
      setBusy(null);
    }
  };

  const handleGuest = async () => {
    setFormError(null);
    setBusy('guest');
    try {
      await continueAsGuest();
    } catch (error) {
      setFormError(errorMessage(error));
      setBusy(null);
    }
  };

  return (
    <Screen>
      <BackButton fallbackHref="/welcome" />
      <Text style={styles.eyebrow}>WELCOME BACK</Text>
      <Text accessibilityRole="header" style={styles.title}>
        Log in
      </Text>
      <Text style={styles.subtitle}>Good to see you again. Make yourself at home.</Text>

      {formError && <FormError message={formError} />}

      <View style={styles.form}>
        <TextField
          label="Username"
          placeholder="Enter your username"
          value={username}
          onChangeText={(value) => {
            setUsername(value);
            setErrors((e) => ({ ...e, username: undefined }));
          }}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          error={errors.username}
        />
        <TextField
          ref={passwordRef}
          label="Password"
          placeholder="Enter your password"
          secure
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            setErrors((e) => ({ ...e, password: undefined }));
          }}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={handleLogIn}
          error={errors.password}
        />
      </View>

      <Button
        title="Log in"
        size="regular"
        fullWidth
        loading={busy === 'login'}
        disabled={busy === 'guest'}
        onPress={handleLogIn}
        style={styles.primary}
      />

      <View style={styles.divider}>
        <View style={styles.line} />
        <Text style={styles.dividerText}>or</Text>
        <View style={styles.line} />
      </View>

      <Button
        title="Continue as guest"
        size="regular"
        color="white"
        fullWidth
        loading={busy === 'guest'}
        disabled={busy === 'login'}
        onPress={handleGuest}
      />
      <Text style={styles.guestNote}>Join rooms without an account. Your history won&apos;t be saved.</Text>

      <View style={styles.switchRow}>
        <Text style={styles.switchText}>New here?</Text>
        <Link href="/signup" replace style={styles.switchLink}>
          Create account
        </Link>
      </View>
      <Text style={styles.footnote}>Your next chapter starts here.</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrow: {
    marginTop: spacing.xxl,
    fontFamily: fonts.semibold,
    fontSize: fontSize.xs,
    letterSpacing: 1.8,
    color: colors.navy,
  },
  title: {
    marginTop: spacing.xs,
    fontFamily: fonts.semibold,
    fontSize: fontSize.xxl,
    lineHeight: 50,
    letterSpacing: -1.4,
    color: colors.navy,
  },
  subtitle: { marginTop: spacing.sm, fontFamily: fonts.regular, fontSize: fontSize.md, color: colors.navy },
  form: { marginTop: spacing.xxl, gap: spacing.xl },
  primary: { marginTop: spacing.xxl },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.xl },
  line: { flex: 1, height: 1, backgroundColor: colors.navy },
  dividerText: { fontFamily: fonts.regular, fontSize: fontSize.sm, color: colors.navy },
  guestNote: {
    marginTop: spacing.sm,
    fontFamily: fonts.regular,
    fontSize: fontSize.sm,
    color: colors.navy,
    textAlign: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xxxl,
  },
  switchText: { fontFamily: fonts.regular, fontSize: 14, color: colors.navy },
  switchLink: { fontFamily: fonts.semibold, fontSize: 14, color: colors.navy, textDecorationLine: 'underline' },
  footnote: {
    marginTop: spacing.xl,
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.navy,
    textAlign: 'center',
  },
});