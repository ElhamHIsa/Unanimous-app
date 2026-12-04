// Circle with someone's initials (Figma: profile button, participant lists).
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/constants/theme';

export function initials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const letters = words.length > 1 ? words[0][0] + words[words.length - 1][0] : words[0].slice(0, 2);
  return letters.toUpperCase();
}

interface AvatarProps {
  name: string;
  size?: number;
  tone?: 'brown' | 'light';
}

export function Avatar({ name, size = 44, tone = 'brown' }: AvatarProps) {
  const dark = tone === 'brown';
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: dark ? colors.brownDeep : colors.tile },
      ]}
    >
      <Text style={[styles.text, { fontSize: Math.round(size * 0.32), color: dark ? colors.ivory : colors.brown }]}>
        {initials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: fonts.semibold },
});