// What replaces the card right after you decide. Nothing is sent until you move on,
// so "Undo decision" can simply bring the card back (the server locks a vote once it's sent).
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { RoomOption } from '@/api/types';
import { initials } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { colors, fonts, spacing } from '@/constants/theme';

const REASONS = ['Too expensive', 'Too far away', 'Not my thing', 'Did something like this recently'];
const REASON_LIMIT = 200;

interface AcceptedPanelProps {
  option: RoomOption;
  isLast: boolean;
  busy: boolean;
  onConfirm: () => void;
  onUndo: () => void;
}

export function AcceptedPanel({ option, isLast, busy, onConfirm, onUndo }: AcceptedPanelProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.accepted} accessibilityLiveRegion="polite">
        <Text style={styles.acceptedTitle}>Accepted</Text>
        <Text style={styles.acceptedText}>You accepted {option.title}.</Text>
      </View>
      <Button
        title={isLast ? 'Great! Finish voting' : 'Next option'}
        size="regular"
        color="sky"
        fullWidth
        loading={busy}
        onPress={onConfirm}
      />
      <Button title="Undo decision" size="regular" color="white" fullWidth disabled={busy} onPress={onUndo} />
      <Text style={styles.note}>Your choice is saved when you move on.</Text>
    </View>
  );
}

interface RejectReasonProps {
  option: RoomOption;
  busy: boolean;
  onSubmit: (reason?: string) => void;
  onUndo: () => void;
}

export function RejectReason({ option, busy, onSubmit, onUndo }: RejectReasonProps) {
  const [custom, setCustom] = useState('');
  const [chosen, setChosen] = useState<string | null>(null); // which button was pressed, for its spinner
  const trimmed = custom.trim();

  const submit = (reason: string | undefined, key: string) => {
    setChosen(key);
    onSubmit(reason);
  };

  return (
    <View>
      <View style={styles.rejectHeader}>
        <View style={styles.thumb}>
          <Text style={styles.thumbText}>{initials(option.title)}</Text>
        </View>
        <View style={styles.rejectHeaderText}>
          <Text style={styles.rejectTitle}>{option.title}</Text>
          <Text style={styles.rejectStatus}>Rejected</Text>
          <Pressable accessibilityRole="button" disabled={busy} onPress={onUndo} hitSlop={8}>
            <Text style={styles.undo}>Undo decision</Text>
          </Pressable>
        </View>
      </View>

      <Text accessibilityRole="header" style={styles.why}>
        Optional: What should change next round?
      </Text>
      <Text style={styles.whySub}>
        The AI will use your feedback to suggest alternatives. The host may see a general summary, but not your individual response or your name.
      </Text>

      <View style={styles.reasons}>
        {REASONS.map((reason) => (
          <Pressable
            key={reason}
            accessibilityRole="button"
            accessibilityLabel={`Reason: ${reason}`}
            disabled={busy}
            onPress={() => submit(reason, reason)}
            style={({ pressed }) => [styles.reason, pressed && styles.pressed]}
          >
            <Text style={styles.reasonText}>{reason}</Text>
            {busy && chosen === reason && <ActivityIndicator color={colors.navy} />}
          </Pressable>
        ))}
      </View>

      <Text style={styles.customLabel}>Your own reason (optional)</Text>
      <TextInput
        value={custom}
        onChangeText={setCustom}
        placeholder="Tell us why this isn’t a match…"
        placeholderTextColor={colors.navyMuted}
        accessibilityLabel="Your own reason"
        multiline
        maxLength={REASON_LIMIT}
        textAlignVertical="top"
        style={styles.customInput}
      />
      <Text style={styles.counter}>
        {custom.length} / {REASON_LIMIT}
      </Text>

      <View style={styles.buttons}>
        <Button
          title="Save reason"
          size="regular"
          color="sky"
          fullWidth
          disabled={!trimmed || busy}
          loading={busy && chosen === 'custom'}
          onPress={() => submit(trimmed, 'custom')}
        />
        <Button
          title="Skip without a reason"
          size="regular"
          color="white"
          fullWidth
          disabled={busy}
          loading={busy && chosen === 'skip'}
          onPress={() => submit(undefined, 'skip')}
        />
      </View>
      <Text style={styles.note}>Tap a reason above to send it right away.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  accepted: { alignItems: 'center', padding: spacing.xl, borderRadius: 20, backgroundColor: colors.acceptTint },
  acceptedTitle: { fontFamily: fonts.bold, fontSize: 28, color: colors.acceptDark },
  acceptedText: { marginTop: spacing.xs, fontFamily: fonts.regular, fontSize: 14, color: colors.acceptDark, textAlign: 'center' },
  note: { marginTop: spacing.sm, fontFamily: fonts.regular, fontSize: 13, color: colors.sky, textAlign: 'center' },

  rejectHeader: { flexDirection: 'row', gap: spacing.lg },
  thumb: { width: 100, height: 67, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sky },
  thumbText: { fontFamily: fonts.bold, fontSize: 24, color: colors.navy },
  rejectHeaderText: { flex: 1, gap: 2 },
  rejectTitle: { fontFamily: fonts.bold, fontSize: 20, color: colors.white },
  rejectStatus: { fontFamily: fonts.medium, fontSize: 14, color: colors.errorOnNavy },
  undo: { marginTop: spacing.xs, fontFamily: fonts.medium, fontSize: 14, color: colors.sky, textDecorationLine: 'underline' },

  why: { marginTop: 40, fontFamily: fonts.bold, fontSize: 30, color: colors.white },
  whySub: { marginTop: spacing.sm, fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: colors.sky },
  reasons: { marginTop: spacing.xl, gap: spacing.md },
  reason: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 64,
    paddingHorizontal: 20,
    borderRadius: 16,
    backgroundColor: colors.sky,
  },
  reasonText: { fontFamily: fonts.medium, fontSize: 16, color: colors.navy },
  pressed: { opacity: 0.8 },

  customLabel: { marginTop: spacing.xl, fontFamily: fonts.semibold, fontSize: 15, color: colors.white },
  customInput: {
    minHeight: 112,
    marginTop: spacing.sm,
    padding: 15,
    borderRadius: 16,
    backgroundColor: colors.white,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.navy,
  },
  counter: { marginTop: 6, fontFamily: fonts.regular, fontSize: 12, color: colors.sky, textAlign: 'right' },
  buttons: { marginTop: spacing.lg, gap: spacing.md },
});