// The option card you swipe: the place's photo fills the card, with its name and facts on a dark fade
// at the bottom and round Reject / Details / Accept buttons over the photo.
// Drag right = accept, left = reject, up = more details. Works with touch and mouse;
// on web, the ← → ↑ keys work too.
import { useEffect, useMemo, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Animated, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { RoomOption } from '@/api/types';
import { initials } from '@/components/Avatar';
import { PlaceFacts, PlacePhoto } from '@/components/PlaceInfo';
import { colors, fonts, spacing } from '@/constants/theme';

const SWIPE_X = 120; // drag this far sideways to decide
const SWIPE_UP = 100; // drag this far up to open details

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
  // As tall as the screen allows, leaving room for the header above and the chat footer below.
  const { height: windowHeight } = useWindowDimensions();
  const cardHeight = Math.round(Math.min(640, Math.max(400, windowHeight - 300)));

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

  const photo = option.place?.photoUrl ? option.place : null;

  return (
    <View>
      <Animated.View
        {...responder.panHandlers}
        style={[styles.card, { height: cardHeight, transform: [{ translateX: position.x }, { translateY: position.y }, { rotate }] }]}
      >
        <View
          style={StyleSheet.absoluteFill}
          accessible
          accessibilityLabel={`${option.title}. ${option.details}`}
          accessibilityHint="Swipe right to accept, left to reject, or up for more details. Or use the buttons on the card."
        >
          {photo ? (
            <PlacePhoto place={photo} height={cardHeight} creditAt="top" style={StyleSheet.absoluteFill} />
          ) : (
            <LinearGradient colors={[colors.sky, colors.borderOnNavy]} style={[StyleSheet.absoluteFill, styles.noPhoto]}>
              <Text style={styles.noPhotoText}>{initials(option.title)}</Text>
            </LinearGradient>
          )}

          {/* Darkens the bottom of the photo so the white text stays readable. */}
          <LinearGradient
            colors={['transparent', 'rgba(0, 0, 0, 0.55)', 'rgba(0, 0, 0, 0.9)']}
            locations={[0, 0.45, 1]}
            style={styles.fade}
            pointerEvents="none"
          />

          <View style={styles.info}>
            <Text style={styles.title} numberOfLines={2}>{option.title}</Text>
            <PlaceFacts place={option.place} tone="photo" />
            <Text style={styles.details} numberOfLines={2}>
              {option.details}
            </Text>
          </View>

          {stamps}
        </View>

        <View style={styles.actions}>
          <ActionButton
            kind="reject"
            label="Reject"
            hint="Same as swiping left"
            disabled={disabled}
            onPress={() => flyOut(position, false, () => onDecide(false))}
          />
          <ActionButton kind="details" label="More details" hint="Same as swiping up" disabled={disabled} onPress={onDetails} />
          <ActionButton
            kind="accept"
            label="Accept"
            hint="Same as swiping right"
            disabled={disabled}
            onPress={() => flyOut(position, true, () => onDecide(true))}
          />
        </View>
      </Animated.View>

      {Platform.OS === 'web' && <Text style={styles.keyHint}>Keyboard: ← reject · → accept · ↑ details</Text>}
    </View>
  );
}

const ACTIONS = {
  reject: { symbol: '✕', size: 60, color: colors.reject },
  details: { symbol: '↑', size: 48, color: colors.white },
  accept: { symbol: '♥', size: 60, color: colors.accept },
} as const;

interface ActionButtonProps {
  kind: keyof typeof ACTIONS;
  label: string;
  hint: string;
  disabled: boolean;
  onPress: () => void;
}

// A round, see-through button over the photo.
function ActionButton({ kind, label, hint, disabled, onPress }: ActionButtonProps) {
  const look = ACTIONS[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.circle,
        { width: look.size, height: look.size, borderRadius: look.size / 2 },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.symbol, { color: look.color, fontSize: look.size * 0.42 }]}>{look.symbol}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
    borderRadius: 28,
    backgroundColor: colors.inputOnNavy,
  },
  noPhoto: { alignItems: 'center', justifyContent: 'center', paddingBottom: 160 },
  noPhotoText: { fontFamily: fonts.bold, fontSize: 72, color: colors.navy },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%' },
  info: { position: 'absolute', left: 20, right: 20, bottom: 104, gap: spacing.sm },
  title: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, color: colors.white },
  details: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: 'rgba(255, 255, 255, 0.85)' },

  stamp: {
    position: 'absolute',
    top: 56,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 3,
    borderRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
  },
  acceptStamp: { left: spacing.lg, borderColor: colors.acceptDark, transform: [{ rotate: '-12deg' }] },
  rejectStamp: { right: spacing.lg, borderColor: colors.reject, transform: [{ rotate: '12deg' }] },
  stampText: { fontFamily: fonts.bold, fontSize: 20, letterSpacing: 2 },

  actions: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 28,
  },
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  symbol: { fontFamily: fonts.bold },
  pressed: { opacity: 0.7, transform: [{ scale: 0.94 }] },
  keyHint: { marginTop: spacing.lg, fontFamily: fonts.regular, fontSize: 12, color: colors.mutedOnNavy, textAlign: 'center' },
});
