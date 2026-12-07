// Asks to use the phone's location, explaining why first. Renders nothing once answered or dismissed.
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { colors, fonts, spacing } from '@/constants/theme';
import { useDeviceLocation } from '@/hooks/useDeviceLocation';

interface LocationPromptProps {
  reason: string; // e.g. "to find places near you"
}

export function LocationPrompt({ reason }: LocationPromptProps) {
  const { status, canAskAgain, dismissed, request, dismiss } = useDeviceLocation();
  if (dismissed || (status !== 'undetermined' && status !== 'denied')) return null;

  const denied = status === 'denied';
  const opensSettings = denied && !canAskAgain && Platform.OS !== 'web';
  // A browser that was blocked can only be changed from its address bar.
  if (denied && !canAskAgain && Platform.OS === 'web') return null;

  return (
    <View style={styles.card} accessibilityRole="summary">
      <Text style={styles.icon} accessible={false}>📍</Text>
      <View style={styles.text}>
        <Text style={styles.title}>{denied ? 'Location is off' : 'Share your location?'}</Text>
        <Text style={styles.body}>
          Unanimous uses it {reason}. It stays on your phone; the group never sees where you are.
        </Text>
        <View style={styles.actions}>
          <Button
            title={opensSettings ? 'Open Settings' : 'Share location'}
            size="regular"
            onPress={request}
            style={styles.primary}
          />
          <Pressable accessibilityRole="button" onPress={dismiss} hitSlop={8} style={styles.later}>
            <Text style={styles.laterText}>Not now</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: spacing.md, padding: spacing.lg, borderRadius: 16, backgroundColor: colors.sky },
  icon: { fontSize: 22 },
  text: { flex: 1, gap: spacing.xs },
  title: { fontFamily: fonts.semibold, fontSize: 16, color: colors.navy },
  body: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.navy },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.sm },
  primary: { minHeight: 44, paddingHorizontal: spacing.lg },
  later: { paddingVertical: spacing.sm },
  laterText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.navy },
});
