// Shared button.
//   size="landing" (default): the big pill from the landing page (navy = Sign Up, orange = Log In).
//   size="regular": the 56px rounded button used on the other Figma screens.
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type PressableProps,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { colors, fonts, fontSize, layout, radius, spacing } from '@/constants/theme';

type ButtonColor = 'navy' | 'orange' | 'white' | 'sky';

const palette: Record<ButtonColor, { bg: string; fg: string; border: string }> = {
  navy: { bg: colors.navy, fg: colors.white, border: colors.navy },
  orange: { bg: colors.orange, fg: colors.white, border: colors.orange },
  white: { bg: colors.white, fg: colors.navy, border: colors.navy },
  sky: { bg: colors.sky, fg: colors.navy, border: colors.sky },
};

interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  title: string;
  color?: ButtonColor;
  size?: 'landing' | 'regular';
  fullWidth?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

export function Button({
  title,
  color = 'navy',
  size = 'landing',
  fullWidth = false,
  loading = false,
  disabled,
  style,
  textStyle,
  ...rest
}: ButtonProps) {
  const p = palette[color];
  const isDisabled = !!disabled || loading;
  const isLanding = size === 'landing';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      {...rest}
      disabled={isDisabled}
      style={({ pressed }) => [
        isLanding ? styles.landing : styles.regular,
        { backgroundColor: p.bg, borderColor: p.border },
        fullWidth && styles.fullWidth,
        pressed && styles.pressed,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={p.fg} />
      ) : (
        <Text style={[isLanding ? styles.landingLabel : styles.regularLabel, { color: p.fg }, textStyle]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  landing: {
    width: 186,
    paddingVertical: 18,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  landingLabel: { fontSize: 22, fontFamily: fonts.button },
  regular: {
    minHeight: layout.controlHeight,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  regularLabel: { fontSize: fontSize.md, fontFamily: fonts.semibold },
  fullWidth: { alignSelf: 'stretch' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.5 },
});