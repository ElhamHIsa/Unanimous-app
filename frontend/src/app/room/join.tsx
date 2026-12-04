// Join a room (Figma "Join room"): room code + the name you'll appear as.
// Opens pre-filled from an invite link: /room/join?code=ABCD1234
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ApiError } from '@/api/client';
import { roomsApi } from '@/api/rooms';
import { useSession } from '@/auth/SessionProvider';
import BackButton from '@/components/BackButton';
import { Button } from '@/components/Button';
import { FormError } from '@/components/FormError';
import Screen from '@/components/Screen';
import { TextField, type TextFieldRef } from '@/components/TextField';
import { colors, fonts, spacing } from '@/constants/theme';

// "abcd-1234", " ABCD1234 ", or a whole invite link -> "ABCD1234"
function normalizeCode(input: string) {
  const fromLink = /[?&]code=([A-Za-z0-9]+)/.exec(input)?.[1];
  return (fromLink ?? input)
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 12);
}

type Errors = { code?: string; name?: string };

export default function JoinRoomScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const { user, token, handleApiError } = useSession();
  const nameRef = useRef<TextFieldRef>(null);

  const [code, setCode] = useState(() => normalizeCode(params.code ?? ''));
  const [name, setName] = useState(user && !user.isGuest ? user.displayName : '');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleJoin = async () => {
    if (!token) return;
    const displayName = name.trim();
    const next: Errors = {};
    if (code.length < 4) next.code = 'Enter the room code from your invite.';
    if (!displayName) next.name = 'Enter the name people will see.';
    setErrors(next);
    setFormError(null);
    if (next.code || next.name) return;

    setBusy(true);
    try {
      const room = await roomsApi.join(token, { code, displayName });
      router.replace({ pathname: '/room/[id]', params: { id: room.id } });
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        setErrors({ code: 'No room has that code. Check it and try again.' });
      } else if (error instanceof ApiError && error.status === 409) {
        setFormError('That room has already started, so new people can’t join. Ask the host to start a new room.');
      } else {
        setFormError(handleApiError(error));
      }
      setBusy(false);
    }
  };

  return (
    <Screen tone="cream">
      <BackButton />
      <Text style={styles.eyebrow}>LET’S GET YOU IN</Text>
      <Text accessibilityRole="header" style={styles.title}>
        Join a room
      </Text>
      <Text style={styles.intro}>Good company is one code away.</Text>

      {formError && <FormError message={formError} />}

      <View style={styles.form}>
        <TextField
          tone="cream"
          label="Room code"
          placeholder="Enter room code"
          hint="Ask the host for the code, or paste their invite link."
          value={code}
          onChangeText={(value) => {
            setCode(normalizeCode(value));
            setErrors((e) => ({ ...e, code: undefined }));
          }}
          autoCapitalize="characters"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="next"
          onSubmitEditing={() => nameRef.current?.focus()}
          error={errors.code}
        />
        <TextField
          ref={nameRef}
          tone="cream"
          label="Join as"
          placeholder="Your name"
          hint="This is how you’ll appear in the room."
          value={name}
          onChangeText={(value) => {
            setName(value);
            setErrors((e) => ({ ...e, name: undefined }));
          }}
          autoCapitalize="words"
          autoComplete="name"
          maxLength={50}
          returnKeyType="go"
          onSubmitEditing={handleJoin}
          error={errors.name}
        />
      </View>

      <Button
        title="Join room  →"
        size="regular"
        color="orange"
        fullWidth
        loading={busy}
        onPress={handleJoin}
        style={styles.submit}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrow: { marginTop: spacing.xxl, fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.7, color: colors.brown },
  title: { marginTop: spacing.sm, fontFamily: fonts.semibold, fontSize: 38, lineHeight: 48, letterSpacing: -1.4, color: colors.orange },
  intro: { marginTop: spacing.xs, fontFamily: fonts.regular, fontSize: 16, color: colors.brown },
  form: { marginTop: 40, gap: 26 },
  submit: { marginTop: spacing.xxl },
});