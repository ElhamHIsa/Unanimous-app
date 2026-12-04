// Confirmation pop-up (Figma "Start room — confirmation"). Use before actions that can't be undone.
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, spacing } from '@/constants/theme';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  detail?: string; // small caps line, e.g. "ROOM A1B2 C3D4 · 3 PARTICIPANTS"
  confirmLabel: string;
  cancelLabel?: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  detail,
  confirmLabel,
  cancelLabel = 'Cancel',
  busy = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const close = busy ? () => {} : onCancel;

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={close}>
      <View style={styles.backdrop}>
        {/* Tapping outside the dialog closes it */}
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" />

        <View style={styles.dialog} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
          <Text style={styles.message}>{message}</Text>
          {detail && <Text style={styles.detail}>{detail}</Text>}
          {error && (
            <Text style={styles.error} accessibilityLiveRegion="assertive">
              {error}
            </Text>
          )}

          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={onCancel}
              style={({ pressed }) => [styles.button, styles.cancel, pressed && styles.pressed]}
            >
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy }}
              disabled={busy}
              onPress={onConfirm}
              style={({ pressed }) => [styles.button, styles.confirm, pressed && styles.pressed]}
            >
              {busy ? (
                <ActivityIndicator color={colors.brownDark} />
              ) : (
                <Text style={styles.confirmText}>{confirmLabel}</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    backgroundColor: colors.backdrop,
  },
  dialog: { width: '100%', maxWidth: 376, padding: spacing.xl, borderRadius: 20, backgroundColor: colors.creamLight },
  title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 34, color: colors.brown },
  message: { marginTop: spacing.md, fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: colors.brown },
  detail: { marginTop: spacing.lg, fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1, color: colors.brown },
  error: { marginTop: spacing.md, fontFamily: fonts.medium, fontSize: 14, color: colors.errorText },
  actions: { flexDirection: 'row', gap: spacing.md, marginTop: 28 },
  button: { flex: 1, minHeight: 56, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cancel: { borderWidth: 1, borderColor: colors.brown },
  confirm: { backgroundColor: colors.orange },
  cancelText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.brown },
  confirmText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.brownDark },
  pressed: { opacity: 0.85 },
});