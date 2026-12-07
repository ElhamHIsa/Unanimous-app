// The option card you swipe (Figma "Option - Big Picture View") and the buttons under it.
// Drag right = accept, left = reject, up = more details. Works with touch and mouse;
// on web, the ← → ↑ keys work too.
import { useEffect, useMemo, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { RoomOption } from '@/api/types';
import { initials } from '@/components/Avatar';
import { PlaceFacts, PlacePhoto } from '@/components/PlaceInfo';
import { colors, fonts, spacing } from '@/constants/theme';

const SWIPE_X = 120; // drag this far sideways to decide
const SWIPE_UP = 100; // drag this far up to open details
const PHOTO_HEIGHT = 300; // the place's photo, shown big

function flyOut(position: Animated.ValueXY, accepted: boolean, done: () => void) {
  Animated.timing(position, {
    toValue: { x: accepted ? 600 : -600, y: 0 },
    duration: 220,
    useNativeDriver: false,
  }).start(done);
}

function springBack(position: Animated.ValueXY) {
  Animated.spring(position, { toValue: { x: 0, y: 0 }, friction: 6, useNativeDriver: false }).start();
}

interface SwipeDeckProps {
  option: RoomOption;
  disabled?: boolean; // e.g. while the details sheet is open
  onDecide: (accepted: boolean) => void;
  onDetails: () => void;
}

export function SwipeDeck({ option, disabled = false, onDecide, onDetails }: SwipeDeckProps) {
  const [position] = useState(() => new Animated.ValueXY());

  // Rebuilt only when these props change, never during a drag (the card moves through Animated, not state).
  const responder = useMemo(
    () =>
      PanResponder.create({
        // Only start dragging after a real movement, so taps still work.
        onMoveShouldSetPanResponder: (_, g) => !disabled && (Math.abs(g.dx) > 8 || Math.abs(g.dy) > 8),
        onPanResponderMove: (_, g) => position.setValue({ x: g.dx, y: g.dy < 0 ? g.dy : g.dy * 0.2 }),
        onPanResponderRelease: (_, g) => {
          const flickRight = g.vx > 0.8 && g.dx > 40;
          const flickLeft = g.vx < -0.8 && g.dx < -40;
          if (g.dx > SWIPE_X || flickRight) {
            flyOut(position, true, () => onDecide(true));
          } else if (g.dx < -SWIPE_X || flickLeft) {
            flyOut(position, false, () => onDecide(false));
          } else {
            springBack(position);
            if (g.dy < -SWIPE_UP) onDetails();
          }
        },
        onPanResponderTerminate: () => springBack(position),
      }),
    [position, disabled, onDecide, onDetails],
  );

  // Web: arrow keys.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || disabled) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return; // typing, not swiping
      if (event.key === 'ArrowRight') flyOut(position, true, () => onDecide(true));
      else if (event.key === 'ArrowLeft') flyOut(position, false, () => onDecide(false));
      else if (event.key === 'ArrowUp') {
        event.preventDefault();
        onDetails();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [position, disabled, onDecide, onDetails]);

  const rotate = position.x.interpolate({ inputRange: [-300, 0, 300], outputRange: ['-12deg', '0deg', '12deg'] });
  const acceptOpacity = position.x.interpolate({ inputRange: [0, SWIPE_X], outputRange: [0, 1], extrapolate: 'clamp' });
  const rejectOpacity = position.x.interpolate({ inputRange: [-SWIPE_X, 0], outputRange: [1, 0], extrapolate: 'clamp' });

  const stamps = (
    <>
      <Animated.View style={[styles.stamp, styles.acceptStamp, { opacity: acceptOpacity }]}>
        <Text style={[styles.stampText, { color: colors.acceptDark }]}>ACCEPT</Text>
      </Animated.View>
      <Animated.View style={[styles.stamp, styles.rejectStamp, { opacity: rejectOpacity }]}>
        <Text style={[styles.stampText, { color: colors.reject }]}>REJECT</Text>
      </Animated.View>
    </>
  );

  return (
    <View>
      <Animated.View
        {...responder.panHandlers}
        accessible
        accessibilityLabel={`${option.title}. ${option.details}`}
        accessibilityHint="Swipe right to accept, left to reject, or up for more details. Or use the buttons below."
        style={[styles.card, { transform: [{ translateX: position.x }, { translateY: position.y }, { rotate }] }]}
      >
        {option.place?.photoUrl ? (
          // The place's photo, big. The stamps sit on top of it.
          <PlacePhoto place={option.place} height={PHOTO_HEIGHT}>
            {stamps}
          </PlacePhoto>
        ) : (
          <View style={styles.hero}>
            <Text style={styles.heroText}>{initials(option.title)}</Text>
            {stamps}
          </View>
        )}
        <View style={styles.body}>
          <Text style={styles.eyebrow}>ON THE LIST</Text>
          <Text style={styles.title}>{option.title}</Text>
          <PlaceFacts place={option.place} tone="dark" />
          <Text style={styles.details} numberOfLines={4}>
            {option.details}
          </Text>
        </View>
      </Animated.View>

      <View style={styles.divider} />
      <Text style={styles.question}>Is this a yes for you?</Text>

      <View style={styles.actions}>
        <ActionButton
          kind="reject"
          label="Reject"
          hint="Swipe left"
          disabled={disabled}
          onPress={() => flyOut(position, false, () => onDecide(false))}
        />
        <ActionButton kind="details" label="More details" hint="Swipe up" disabled={disabled} onPress={onDetails} />
        <ActionButton
          kind="accept"
          label="Accept"
          hint="Swipe right"
          disabled={disabled}
          onPress={() => flyOut(position, true, () => onDecide(true))}
        />
      </View>

      {Platform.OS === 'web' && <Text style={styles.keyHint}>Keyboard: ← reject · → accept · ↑ details</Text>}
    </View>
  );
}

const ACTIONS = {
  reject: { symbol: '←', circle: colors.rejectTint, symbolColor: colors.reject, labelColor: colors.errorOnNavy },
  details: { symbol: '↑', circle: colors.sky, symbolColor: colors.navy, labelColor: colors.sky },
  accept: { symbol: '→', circle: colors.acceptTint, symbolColor: colors.acceptDark, labelColor: colors.accept },
} as const;

interface ActionButtonProps {
  kind: keyof typeof ACTIONS;
  label: string;
  hint: string;
  disabled: boolean;
  onPress: () => void;
}

function ActionButton({ kind, label, hint, disabled, onPress }: ActionButtonProps) {
  const look = ACTIONS[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, pressed && styles.pressed]}
    >
      <View style={[styles.circle, { backgroundColor: look.circle }]}>
        <Text style={[styles.symbol, { color: look.symbolColor }]}>{look.symbol}</Text>
      </View>
      <Text style={[styles.actionLabel, { color: look.labelColor }]}>{label}</Text>
      <Text style={styles.actionHint}>{hint}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderOnNavy,
    borderRadius: 24,
    backgroundColor: colors.inputOnNavy,
  },
  hero: { height: 170, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sky },
  heroText: { fontFamily: fonts.bold, fontSize: 56, color: colors.navy },
  stamp: { position: 'absolute', top: spacing.lg, backgroundColor: 'rgba(255, 255, 255, 0.85)', paddingHorizontal: 10, paddingVertical: 4, borderWidth: 3, borderRadius: 8 },
  acceptStamp: { left: spacing.lg, borderColor: colors.acceptDark, transform: [{ rotate: '-12deg' }] },
  rejectStamp: { right: spacing.lg, borderColor: colors.reject, transform: [{ rotate: '12deg' }] },
  stampText: { fontFamily: fonts.bold, fontSize: 20, letterSpacing: 2 },
  body: { padding: 20, gap: 8 },
  eyebrow: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.6, color: colors.sky },
  title: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 36, color: colors.white },
  details: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: colors.sky },

  divider: { height: 1, marginTop: spacing.xl, backgroundColor: colors.borderOnNavy },
  question: {
    marginTop: spacing.lg,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.white,
    textAlign: 'center',
  },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.lg },
  action: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: spacing.xs },
  circle: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  symbol: { fontFamily: fonts.medium, fontSize: 30, lineHeight: 36 },
  actionLabel: { marginTop: spacing.xs, fontFamily: fonts.semibold, fontSize: 14 },
  actionHint: { fontFamily: fonts.regular, fontSize: 12, color: colors.sky },
  pressed: { opacity: 0.75 },
  keyHint: { marginTop: spacing.lg, fontFamily: fonts.regular, fontSize: 12, color: colors.mutedOnNavy, textAlign: 'center' },
});