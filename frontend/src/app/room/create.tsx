// Create room (Figma "Create room"): pick Unanimous or Majority, then open the new room.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { roomsApi } from '@/api/rooms';
import type { DecisionMode } from '@/api/types';
import { useSession } from '@/auth/SessionProvider';
import BackButton from '@/components/BackButton';
import { Button } from '@/components/Button';
import { FormError } from '@/components/FormError';
import Screen from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { colors, fonts, spacing } from '@/constants/theme';

const MODES: { value: DecisionMode; title: string; description: string }[] = [
  {
    value: 'unanimous',
    title: 'Unanimous',
    description: 'Everyone must agree on the same option. If nobody agrees, the group gets a new round of ideas.',
  },
  {
    value: 'majority',
    title: 'Majority',
    description: 'The option with the most votes wins. Ties are shown together.',
  },
];

export default function CreateRoomScreen() {
  const router = useRouter();
  const { user, token, handleApiError } = useSession();
  const [mode, setMode] = useState<DecisionMode>('unanimous');
  const [name, setName] = useState(user && !user.isGuest ? user.displayName : '');
  const [nameError, setNameError] = useState<string>();
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleCreate = async () => {
    if (!token) return;
    const displayName = name.trim();
    if (!displayName) {
      setNameError('Enter the name people will see.');
      return;
    }

    setBusy(true);
    setFormError(null);
    try {
      const room = await roomsApi.create(token, { displayName, decisionMode: mode });
      // replace: Back from the new room goes to Home, not to this form.
      router.replace({ pathname: '/room/[id]', params: { id: room.id } });
    } catch (error) {
      setFormError(handleApiError(error));
      setBusy(false);
    }
  };

  return (
    <Screen tone="cream">
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.eyebrow}>ROOM SETUP</Text>
      </View>

      <Text accessibilityRole="header" style={styles.title}>
        Create room
      </Text>
      <Text style={styles.intro}>Bring your group together and decide how you’ll pick a winner.</Text>

      {formError && <FormError message={formError} />}

      {user?.isGuest && (
        <View style={styles.nameField}>
          <TextField
            tone="cream"
            label="Your name"
            placeholder="Your name"
            hint="This is how you’ll appear in the room."
            value={name}
            onChangeText={(value) => {
              setName(value);
              setNameError(undefined);
            }}
            autoCapitalize="words"
            autoComplete="name"
            maxLength={50}
            error={nameError}
          />
        </View>
      )}

      <Text style={styles.sectionTitle}>Room options</Text>
      <Text style={styles.sectionHint}>Choose a decision style</Text>

      <View accessibilityRole="radiogroup" style={styles.modes}>
        {MODES.map((option) => (
          <ModeCard
            key={option.value}
            title={option.title}
            description={option.description}
            selected={mode === option.value}
            onSelect={() => setMode(option.value)}
          />
        ))}
      </View>

      <Button
        title="Create room"
        size="regular"
        color="orange"
        fullWidth
        loading={busy}
        onPress={handleCreate}
        style={styles.submit}
      />
      <Text style={styles.footnote}>Invite your group after creating a room.</Text>
    </Screen>
  );
}

interface ModeCardProps {
  title: string;
  description: string;
  selected: boolean;
  onSelect: () => void;
}

function ModeCard({ title, description, selected, onSelect }: ModeCardProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${title}. ${description}`}
      onPress={onSelect}
      style={({ pressed }) => [styles.mode, selected ? styles.modeSelected : styles.modeIdle, pressed && styles.pressed]}
    >
      <View style={[styles.radio, selected ? styles.radioOn : styles.radioOff]}>
        {selected && <View style={styles.radioDot} />}
      </View>
      <View style={styles.modeText}>
        <Text style={[styles.modeTitle, { color: selected ? colors.ivory : colors.orange }]}>{title}</Text>
        <Text style={[styles.modeDescription, { color: selected ? colors.cream : colors.brown }]}>{description}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  eyebrow: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.6, color: colors.brown },
  title: { marginTop: spacing.xxl, fontFamily: fonts.bold, fontSize: 36, lineHeight: 48, color: colors.orange },
  intro: { marginTop: 10, fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: colors.brown },
  nameField: { marginTop: spacing.xxl },
  sectionTitle: { marginTop: 40, fontFamily: fonts.semibold, fontSize: 22, color: colors.orange },
  sectionHint: { marginTop: spacing.xs, fontFamily: fonts.regular, fontSize: 15, color: colors.brown },
  modes: { marginTop: 20, gap: 20 },
  mode: { flexDirection: 'row', gap: spacing.lg, borderRadius: 18 },
  // Selected has a 2px border, so it gets 1px less padding to keep both cards the same size
  modeSelected: { backgroundColor: colors.brownDeep, borderWidth: 2, borderColor: colors.orange, padding: 21 },
  modeIdle: { backgroundColor: colors.creamLight, borderWidth: 1, borderColor: colors.borderSoft, padding: 22 },
  radio: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: colors.orange },
  radioOff: { backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.creamBorder },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.white },
  modeText: { flex: 1 },
  modeTitle: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 26 },
  modeDescription: { marginTop: 6, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  pressed: { opacity: 0.85 },
  submit: { marginTop: spacing.xxxl },
  footnote: { marginTop: 14, fontFamily: fonts.regular, fontSize: 13, color: colors.brown, textAlign: 'center' },
});