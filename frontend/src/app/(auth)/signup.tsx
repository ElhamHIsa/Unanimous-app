// Create Account screen (Figma "Create Account", navy).
// Figma asks for an email, but Log in uses a username, so this asks for a username to match.
import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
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

type Fields = { displayName: string; username: string; password: string };
type Errors = Partial<Record<keyof Fields, string>>;

const USERNAME_RULE = /^[a-zA-Z0-9_]{3,20}$/;

function validate({ displayName, username, password }: Fields): Errors {
  const errors: Errors = {};
  const name = displayName.trim();
  if (!name) errors.displayName = 'Enter your name.';
  else if (name.length > 50) errors.displayName = 'Use 50 characters or fewer.';
  if (!USERNAME_RULE.test(username.trim())) errors.username = 'Use 3–20 letters, numbers or underscores.';
  if (password.length < 8) errors.password = 'Use at least 8 characters.';
  return errors;
}

export default function SignupScreen() {
  const { signUp } = useSession();
  const usernameRef = useRef<TextFieldRef>(null);
  const passwordRef = useRef<TextFieldRef>(null);

  const [fields, setFields] = useState<Fields>({ displayName: '', username: '', password: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Update one field and clear its error.
  const set = (key: keyof Fields) => (value: string) => {
    setFields((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const handleSignUp = async () => {
    const next = validate(fields);
    setErrors(next);
    setFormError(null);
    if (Object.values(next).some(Boolean)) return;

    setBusy(true);
    try {
      await signUp({
        displayName: fields.displayName.trim(),
        username: fields.username.trim(),
        password: fields.password,
      });
      // Success: the root layout opens the Rooms tab.
    } catch (error) {
      setFormError(errorMessage(error));
      setBusy(false);
    }
  };

  return (
    <Screen tone="navy">
      <StatusBar style="light" />
      <BackButton fallbackHref="/welcome" />
      <Text style={styles.eyebrow}>LET’S GET STARTED</Text>
      <Text accessibilityRole="header" style={styles.title}>
        Create Account
      </Text>
      <Text style={styles.subtitle}>A fresh start is just a few details away.</Text>

      {formError && <FormError message={formError} tone="dark" />}

      <View style={styles.form}>
        <TextField
          tone="dark"
          label="Full name"
          placeholder="Enter your full name"
          value={fields.displayName}
          onChangeText={set('displayName')}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          returnKeyType="next"
          onSubmitEditing={() => usernameRef.current?.focus()}
          error={errors.displayName}
        />
        <TextField
          ref={usernameRef}
          tone="dark"
          label="Username"
          placeholder="Pick a username"
          hint="3–20 letters, numbers or underscores. You'll log in with this."
          value={fields.username}
          onChangeText={set('username')}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username-new"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          error={errors.username}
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
        <Link href="/login" replace style={styles.switchLink}>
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