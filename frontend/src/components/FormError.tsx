// Banner above a form for errors from the server (wrong password, username taken, offline...).
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from '@/constants/theme';

interface FormErrorProps {
  message: string;
  tone?: 'light' | 'dark';
}

export function FormError({ message, tone = 'light' }: FormErrorProps) {
  const dark = tone === 'dark';
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={[styles.box, dark ? styles.dark : styles.light]}
    >
      <Text style={[styles.text, { color: dark ? colors.errorOnNavy : colors.errorText }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: spacing.xl,
    padding: spacing.md,
    borderWidth: 1,
    borderRadius: radius.sm,
  },
  light: { backgroundColor: colors.white, borderColor: colors.red },
  dark: { backgroundColor: colors.inputOnNavy, borderColor: colors.errorOnNavy },
  text: { fontFamily: fonts.medium, fontSize: 14 },
});