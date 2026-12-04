// Labeled text input from the Figma forms: optional Show/Hide for passwords, hint or error underneath.
// tone: "light" (yellow screens), "dark" (navy screens), "cream" (rooms screens).
import { useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { colors, fonts, fontSize, layout, radius, spacing } from '@/constants/theme';

// What a ref to the input points at (has .focus()). Screens use this type for their refs.
export type TextFieldRef = ComponentRef<typeof TextInput>;

interface TextFieldProps extends Omit<TextInputProps, 'style' | 'secureTextEntry'> {
  label: string;
  error?: string;
  hint?: string;
  secure?: boolean; // password field with a Show/Hide toggle
  tone?: 'light' | 'dark' | 'cream';
  ref?: Ref<TextFieldRef>;
}

const tones = {
  light: {
    label: colors.navy,
    text: colors.navy,
    placeholder: colors.navyMuted,
    bg: colors.white,
    border: colors.navy,
    focus: colors.navy,
    hint: colors.navy,
    error: colors.errorText,
  },
  dark: {
    label: colors.white,
    text: colors.white,
    placeholder: colors.mutedOnNavy,
    bg: colors.inputOnNavy,
    border: colors.borderOnNavy,
    focus: colors.mutedOnNavy,
    hint: colors.mutedOnNavy,
    error: colors.errorOnNavy,
  },
  cream: {
    label: colors.brown,
    text: colors.brown,
    placeholder: colors.brownMuted,
    bg: colors.white,
    border: colors.inputBorder,
    focus: colors.orange,
    hint: colors.brown,
    error: colors.errorText,
  },
} as const;

export function TextField({
  label,
  error,
  hint,
  secure = false,
  tone = 'light',
  ref,
  onFocus,
  onBlur,
  ...inputProps
}: TextFieldProps) {
  const [hidden, setHidden] = useState(secure);
  const [focused, setFocused] = useState(false);
  const t = tones[tone];

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: t.label }]}>{label}</Text>

      <View
        style={[
          styles.box,
          { backgroundColor: t.bg, borderColor: error ? t.error : focused ? t.focus : t.border },
          (focused || !!error) && styles.boxEmphasis,
        ]}
      >
        <TextInput
          {...inputProps}
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          placeholderTextColor={t.placeholder}
          secureTextEntry={hidden}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, { color: t.text }]}
        />
        {secure && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            onPress={() => setHidden((h) => !h)}
            hitSlop={12}
          >
            <Text style={[styles.toggle, { color: t.label }]}>{hidden ? 'Show' : 'Hide'}</Text>
          </Pressable>
        )}
      </View>

      {error ? (
        <Text style={[styles.message, { color: t.error }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text style={[styles.message, { color: t.hint }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  label: { fontFamily: fonts.medium, fontSize: 14 },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.controlHeight,
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: 15,
  },
  // 1px thicker border; padding shrinks by 1px so the text doesn't shift
  boxEmphasis: { borderWidth: 2, paddingHorizontal: 14 },
  input: {
    flex: 1,
    alignSelf: 'stretch',
    paddingVertical: 0,
    fontFamily: fonts.regular,
    fontSize: fontSize.md,
  },
  toggle: { fontFamily: fonts.semibold, fontSize: fontSize.sm },
  message: { fontFamily: fonts.regular, fontSize: fontSize.sm },
});