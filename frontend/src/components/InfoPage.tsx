// Shared layout for the About, Meet the team and Contact pages:
// heading, content, and links between the three pages.
import type { ReactNode } from 'react';
import { Link, type Href } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import BackButton from '@/components/BackButton';
import Screen from '@/components/Screen';
import { colors, fonts, spacing } from '@/constants/theme';

type PageKey = 'about' | 'team' | 'contact';

const PAGES: { key: PageKey; label: string; href: Href }[] = [
  { key: 'about', label: 'About', href: '/about' },
  { key: 'team', label: 'Meet the team', href: '/team' },
  { key: 'contact', label: 'Contact', href: '/contact' },
];

interface InfoPageProps {
  current: PageKey;
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
}

export function InfoPage({ current, eyebrow, title, intro, children }: InfoPageProps) {
  return (
    <Screen tone="cream">
      <BackButton fallbackHref="/" />
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.intro}>{intro}</Text>

      <View style={styles.body}>{children}</View>

      <View style={styles.nav}>
        {PAGES.map((page) =>
          page.key === current ? (
            <Text key={page.key} style={styles.navCurrent} accessibilityState={{ selected: true }}>
              {page.label}
            </Text>
          ) : (
            <Link key={page.key} href={page.href} replace style={styles.navLink}>
              {page.label}
            </Link>
          ),
        )}
      </View>
    </Screen>
  );
}

export function InfoSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      {children}
    </View>
  );
}

export function Paragraph({ children }: { children: ReactNode }) {
  return <Text style={styles.paragraph}>{children}</Text>;
}

const styles = StyleSheet.create({
  eyebrow: { marginTop: spacing.xxl, fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.4, color: colors.brown },
  title: { marginTop: spacing.sm, fontFamily: fonts.bold, fontSize: 34, lineHeight: 44, color: colors.orange },
  intro: { marginTop: spacing.md, fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: colors.brown },
  body: { marginTop: spacing.xxl, gap: spacing.xxl },
  section: { gap: spacing.md },
  sectionTitle: { fontFamily: fonts.semibold, fontSize: 22, color: colors.orange },
  paragraph: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 23, color: colors.brown },
  nav: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.xl,
    marginTop: spacing.xxxl,
    paddingTop: spacing.xl,
    borderTopWidth: 1,
    borderTopColor: colors.creamBorder,
  },
  navLink: { fontFamily: fonts.semibold, fontSize: 14, color: colors.brown, textDecorationLine: 'underline' },
  navCurrent: { fontFamily: fonts.semibold, fontSize: 14, color: colors.brownMuted },
});