// Temporary stand-in for unbuilt screens: a title plus buttons to the next screens in the flow.
import type { ReactNode } from 'react';
import { Link, type Href } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import BackButton from '@/components/BackButton';
import { Button } from '@/components/Button';
import Screen from '@/components/Screen';
import { colors, fonts, fontSize, spacing } from '@/constants/theme';

interface PlaceholderLink {
  label: string;
  href: Href;
}

interface PlaceholderScreenProps {
  title: string;
  step: number;
  links?: PlaceholderLink[];
  showBack?: boolean;
  children?: ReactNode;
}

export default function PlaceholderScreen({ title, step, links = [], showBack = true, children }: PlaceholderScreenProps) {
  return (
    <Screen>
      {showBack && <BackButton />}
      <Text accessibilityRole="header" style={[styles.title, showBack && styles.titleBelowBack]}>
        {title}
      </Text>
      <Text style={styles.note}>Placeholder. The real screen comes in step {step}.</Text>

      <View style={styles.actions}>
        {links.map((link) => (
          <Link key={link.label} href={link.href} asChild>
            <Button title={link.label} size="regular" color="white" fullWidth />
          </Link>
        ))}
        {children}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.semibold, fontSize: 32, color: colors.navy },
  titleBelowBack: { marginTop: spacing.xxl },
  note: { marginTop: spacing.sm, fontFamily: fonts.regular, fontSize: fontSize.md, color: colors.navy },
  actions: { marginTop: spacing.xxl, gap: spacing.md },
});