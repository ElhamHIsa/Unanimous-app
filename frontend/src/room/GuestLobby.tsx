// Lobby (Figma "Room lobby"): what guests see until the host shares options.
import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import BackButton from '@/components/BackButton';
import { ParticipantList } from '@/components/ParticipantList';
import Screen from '@/components/Screen';
import { colors, fonts, spacing } from '@/constants/theme';
import { formatCode, useRoom } from '@/room/RoomProvider';

export function GuestLobby() {
  const { room, me } = useRoom();
  if (!room) return null;

  const prompting = room.phase === 'prompting';
  const status = prompting
    ? {
        label: 'GETTING THINGS READY',
        title: 'Host is currently prompting',
        text:
          room.round > 1
            ? `Round ${room.round}: nobody agreed last time, so your host is finding new ideas.`
            : 'Hang tight — your host is setting the scene.',
      }
    : {
        label: 'WAITING TO START',
        title: 'Waiting for everyone to join',
        text: 'The host will start the room when the group is here.',
      };

  return (
    <Screen tone="yellow">
      <View style={styles.header}>
        <View style={styles.codePill} accessible accessibilityLabel={`Room ${room.code.split('').join(' ')}`}>
          <Text style={styles.codeLabel}>ROOM</Text>
          <Text style={styles.codeValue}>{formatCode(room.code)}</Text>
        </View>
        <BackButton label="Leave the lobby" />
      </View>

      <Text style={styles.eyebrow}>GOOD COMPANY, COMING UP</Text>
      <Text accessibilityRole="header" style={styles.title}>
        You’re in the lobby
      </Text>
      <Text style={styles.subtitle}>Settle in. We’ll start together.</Text>

      <View style={styles.status} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${status.title}. ${status.text}`}>
        <View style={styles.statusRow}>
          <PulsingDots />
          <Text style={styles.statusLabel}>{status.label}</Text>
        </View>
        <Text style={styles.statusTitle}>{status.title}</Text>
        <Text style={styles.statusText}>{status.text}</Text>
      </View>

      <View style={styles.peopleHeader}>
        <Text style={styles.peopleTitle}>Participants</Text>
        <Text style={styles.peopleCount}>{room.roster.length} in the room</Text>
      </View>
      <ParticipantList roster={room.roster} meId={me?.id} />

      <Text style={styles.footnote}>You’ll move on automatically when the host is ready.</Text>
    </Screen>
  );
}

// Three dots that slowly fade in and out: the screen is alive, not frozen.
function PulsingDots() {
  const [opacity] = useState(() => new Animated.Value(0.3));

  useEffect(() => {
    const useNativeDriver = Platform.OS !== 'web';
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 600, useNativeDriver }),
        Animated.timing(opacity, { toValue: 0.3, duration: 600, useNativeDriver }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View style={[styles.dots, { opacity }]}>
      <View style={styles.dot} />
      <View style={styles.dot} />
      <View style={styles.dot} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  codePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: 22,
    backgroundColor: colors.sky,
  },
  codeLabel: { fontFamily: fonts.semibold, fontSize: 10, letterSpacing: 1, color: colors.navy },
  codeValue: { fontFamily: fonts.semibold, fontSize: 17, color: colors.navy },

  eyebrow: { marginTop: 40, fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.7, color: colors.navy },
  title: { marginTop: spacing.sm, fontFamily: fonts.semibold, fontSize: 38, lineHeight: 48, letterSpacing: -1.4, color: colors.navy },
  subtitle: { marginTop: spacing.xs, fontFamily: fonts.regular, fontSize: 16, color: colors.navy },

  status: { marginTop: spacing.xxl, padding: 20, borderRadius: 16, backgroundColor: colors.sky },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: colors.navy },
  statusLabel: { fontFamily: fonts.semibold, fontSize: 10, letterSpacing: 1, color: colors.navy },
  statusTitle: { marginTop: spacing.md, fontFamily: fonts.semibold, fontSize: 20, lineHeight: 30, color: colors.navy },
  statusText: { marginTop: spacing.xs, fontFamily: fonts.regular, fontSize: 13, lineHeight: 20, color: colors.navy },

  peopleHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  peopleTitle: { fontFamily: fonts.semibold, fontSize: 18, color: colors.navy },
  peopleCount: { fontFamily: fonts.regular, fontSize: 13, color: colors.navy },
  footnote: {
    marginTop: spacing.xl,
    fontFamily: fonts.regular,
    fontSize: 12,
    color: colors.navy,
    textAlign: 'center',
  },
});