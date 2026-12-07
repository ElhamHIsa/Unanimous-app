import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, layout, spacing } from '@/constants/theme';
import { useResponsive } from '@/hooks/useResponsive';

type Tone = 'yellow' | 'cream' | 'navy';

const backgrounds: Record<Tone, string> = {
  yellow: colors.yellow,
  cream: colors.cream,
  navy: colors.navy,
};

interface ScreenProps {
  children: ReactNode;
  tone?: Tone; // background color
  center?: boolean; // vertically center the content
  wide?: boolean; // allow a wider layout on desktop
  scroll?: boolean; // set false for screens that manage their own scrolling
}

export default function Screen({ children, tone = 'yellow', center = false, wide = false, scroll = true }: ScreenProps) {
  const { isDesktop, isSmallPhone } = useResponsive();

  const contentStyle = [
    styles.content,
    !scroll && styles.fill,
    {
      maxWidth: wide && isDesktop ? layout.wideContentWidth : layout.maxContentWidth,
      paddingHorizontal: isSmallPhone ? spacing.lg : spacing.xxl,
      paddingTop: isDesktop ? spacing.xxxl : spacing.xl,
    },
  ];
  const body = <View style={contentStyle}>{children}</View>;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.root, { backgroundColor: backgrounds[tone] }]}>
      {/* Moves content up when the on-screen keyboard opens (phones only) */}
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'web' ? undefined : 'padding'}>
        {scroll ? (
          <ScrollView
            contentContainerStyle={[styles.container, center && styles.center]}
            keyboardShouldPersistTaps="handled"
          >
            {body}
          </ScrollView>
        ) : (
            <View style={[styles.container, styles.fixed, center && styles.center]}>{body}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { flexGrow: 1, alignItems: 'center' },
  center: { justifyContent: 'center' },
  content: { width: '100%', paddingBottom: spacing.xxl },
  // Screens that scroll on their own (the planning chat): fill the window exactly.
  // minHeight: 0 matters on web, where content can otherwise push past the bottom
  // of the window instead of letting the inner ScrollView scroll.
  fixed: { flex: 1, minHeight: 0 },
  fill: { flex: 1, minHeight: 0 },
});