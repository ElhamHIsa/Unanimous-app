// Pill-shaped button from the landing page (navy = Sign Up, orange = Log In).
import { Pressable, StyleSheet, Text, type PressableProps } from 'react-native';
import { colors, fonts } from '@/constants/theme';

interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  title: string;
  color?: 'navy' | 'orange';
}

export function Button({ title, color = 'navy', ...rest }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, { backgroundColor: colors[color] }, pressed && styles.pressed]}
      {...rest}
    >
      <Text style={styles.label}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 186,
    paddingVertical: 18,
    borderRadius: 999,
    alignItems: 'center',
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  label: { color: colors.white, fontSize: 22, fontFamily: fonts.button },
});
