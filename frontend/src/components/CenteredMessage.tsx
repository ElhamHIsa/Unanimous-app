// Full-screen message: loading, an error, or an ended room, with a way forward.
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import Screen from '@/components/Screen';
import { colors, fonts, spacing } from '@/constants/theme';

interface CenteredMessageProps {
  title?: string;
  message: string;
  loading?: boolean;
  actionLabel?: string;
  onAction?: () => void;
}

export function CenteredMessage({ title, message, loading = false, actionLabel, onAction }: CenteredMessageProps) {
  return (
    <Screen center>
      <View style={styles.box} accessibilityLiveRegion="polite">
        {loading && <ActivityIndicator size="large" color={colors.navy} />}
        {title && (
          <Text accessibilityRole="header" style={styles.title}>
            {title}
          </Text>
        )}
        <Text style={styles.message}>{message}</Text>
        {actionLabel && onAction && (
          <Button title={actionLabel} size="regular" onPress={onAction} fullWidth style={styles.action} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: spacing.md },
  title: { fontFamily: fonts.semibold, fontSize: 24, color: colors.navy, textAlign: 'center' },
  message: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.navy, textAlign: 'center' },
  action: { marginTop: spacing.lg },
});