import { Link, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { useSession } from '@/auth/SessionProvider';
import { useAccountParams } from '@/auth/accountNavigation';
import BackButton from '@/components/BackButton';
import { Button } from '@/components/Button';
import { FormError } from '@/components/FormError';
import Screen from '@/components/Screen';
import { TextField, type TextFieldRef } from '@/components/TextField';
import { colors, fonts, fontSize, spacing } from '@/constants/theme';
import { USE_MOCK_API } from '@/config';

type Fields = { displayName: string; email: string; password: string };
type Errors = Partial<Record<keyof Fields, string>>;

function validate({ displayName, email, password }: Fields): Errors {
  const errors: Errors = {};
  const name = displayName.trim();
  if (!name) errors.displayName = 'Enter your name.';
  else if (name.length > 50) errors.displayName = 'Use 50 characters or fewer.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = 'Enter a valid email address.';
  if (password.length < 8) errors.password = 'Use at least 8 characters.';
  return errors;
}

export default function SignupForm({ upgrading = false }: { upgrading?: boolean }) {
  const { signUp, user } = useSession();
  const { roomId } = useAccountParams();
  const emailRef = useRef<TextFieldRef>(null);
  const passwordRef = useRef<TextFieldRef>(null);

  const [fields, setFields] = useState<Fields>({ displayName: upgrading ? user?.displayName ?? '' : '', email: '', password: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Update one field and clear its error.
  const set = (key: keyof Fields) => (value: string) => {
    setFields((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const handleSignUp = async () => {
    if (busy) return;
    const next = validate(fields);
    setErrors(next);
    setFormError(null);
    if (Object.values(next).some(Boolean)) return;

    setBusy(true);
    try {
      const pending = await signUp({
        displayName: fields.displayName.trim(),
        email: fields.email.trim(),
        password: fields.password,
      });
      router.replace({ pathname: '/verify', params: { email: pending.email, roomId } });
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen tone="navy">
      <StatusBar style="light" />
      <BackButton fallbackHref={upgrading ? '/profile' : '/welcome'} />
      <Text style={styles.eyebrow}>LET’S GET STARTED</Text>
      <Text accessibilityRole="header" style={styles.title}>
        Create Account
      </Text>
      <Text style={styles.subtitle}>{upgrading ? 'Verify your email, then log in from this guest session to keep your rooms and votes.' : 'We’ll send a code to verify your email before you log in.'}</Text>
      {USE_MOCK_API && <Text style={styles.subtitle}>Offline demo: use a made-up email and a password you don’t use elsewhere.</Text>}

      {formError && <FormError message={formError} tone="dark" />}

      <View style={styles.form}>
        <TextField
          tone="dark"
          label="Display name"
          placeholder="Enter your display name"
          value={fields.displayName}
          onChangeText={set('displayName')}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          onSubmitEditing={() => emailRef.current?.focus()}
          error={errors.displayName}
        />
        <TextField
          ref={emailRef}
          tone="dark"
          label="Email"
          placeholder="Enter your email"
          value={fields.email}
          onChangeText={set('email')}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          error={errors.email}
        />
        <TextField
          ref={passwordRef}
          tone="dark"
          label="Password"
          placeholder="Create a password"
          hint="Use at least 8 characters."
          secure
          value={fields.password}
          onChangeText={set('password')}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="go"
          onSubmitEditing={handleSignUp}
          error={errors.password}
        />
      </View>

      <Button
        title="Create Account"
        size="regular"
        color="sky"
        fullWidth
        loading={busy}
        onPress={handleSignUp}
        style={styles.primary}
      />
      <Text style={styles.terms}>By creating an account, you agree to our Terms of Service and Privacy Policy.</Text>

      <View style={styles.switchRow}>
        <Text style={styles.switchText}>Already have an account?</Text>
        <Link href={upgrading ? { pathname: '/account/switch', params: { roomId } } : '/login'} replace style={styles.switchLink}>
          Log in
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrow: {
    marginTop: spacing.xxl,
    fontFamily: fonts.semibold,
    fontSize: fontSize.xs,
    letterSpacing: 1.8,
    color: colors.mutedOnNavy,
  },
  title: { marginTop: spacing.xs, fontFamily: fonts.bold, fontSize: 36, lineHeight: 43, color: colors.white },
  subtitle: { marginTop: spacing.sm, fontFamily: fonts.regular, fontSize: fontSize.md, color: colors.mutedOnNavy },
  form: { marginTop: spacing.xxl, gap: 22 },
  primary: { marginTop: spacing.xxl },
  terms: {
    marginTop: spacing.lg,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: colors.white,
    textAlign: 'center',
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.xxxl,
  },
  switchText: { fontFamily: fonts.regular, fontSize: 14, color: colors.mutedOnNavy },
  switchLink: { fontFamily: fonts.semibold, fontSize: 14, color: colors.white },
});