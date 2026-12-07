// Options preview: every option at a glance before (and during) swiping. Tap one for details.
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { RoomOption } from '@/api/types';
import BackButton from '@/components/BackButton';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { LocationPrompt } from '@/components/LocationPrompt';
import { OptionDetailsSheet } from '@/components/OptionDetails';
import { PlaceFacts, PlacePhoto } from '@/components/PlaceInfo';
import Screen from '@/components/Screen';
import { colors, fonts, spacing } from '@/constants/theme';
import { useResponsive } from '@/hooks/useResponsive';
import { useRoom } from '@/room/RoomProvider';
import { modeRule, remainingOptions, voteFor } from '@/room/voting';

export default function OptionsScreen() {
  const router = useRouter();
  const { room, roomId } = useRoom();
  const { isDesktop } = useResponsive();
  const [detailsFor, setDetailsFor] = useState<RoomOption | null>(null);

  if (!room) return <CenteredMessage loading message="Loading options…" />;

  const remaining = remainingOptions(room).length;
  const started = remaining < room.options.length;
  const detailsVote = detailsFor ? voteFor(room, detailsFor.id) : undefined;

  return (
    <Screen tone="navy" wide>
      <StatusBar style="light" />
      <BackButton fallbackHref="/" label="Back to rooms" />

      <Text style={styles.eyebrow}>
        ROUND {room.round} · {room.decisionMode === 'unanimous' ? 'UNANIMOUS' : 'MAJORITY'}
      </Text>
      <Text accessibilityRole="header" style={styles.title}>
        Here are your options
      </Text>
      <Text style={styles.sub}>
        {room.options.length} ideas from your host. Swipe right if you’d go, left if you wouldn’t. {modeRule(room)}
      </Text>

      {room.options.some((option) => option.place?.location) && (
        <View style={styles.location}>
          <LocationPrompt reason="to show how far away each place is" />
        </View>
      )}

      <View style={[styles.grid, isDesktop && styles.gridWide]}>
        {room.options.map((option, index) => {
          const vote = voteFor(room, option.id);
          return (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              accessibilityLabel={`${option.title}${vote ? (vote.accepted ? ', accepted' : ', rejected') : ''}. Show details`}
              onPress={() => setDetailsFor(option)}
              style={({ pressed }) => [styles.card, isDesktop && styles.cardWide, pressed && styles.pressed]}
            >
              {option.place && <PlacePhoto place={option.place} height={140} style={styles.cardPhoto} />}
              <View style={styles.cardHeader}>
                <View style={styles.number}>
                  <Text style={styles.numberText}>{String(index + 1).padStart(2, '0')}</Text>
                </View>
                <Text style={styles.cardTitle}>{option.title}</Text>
              </View>
              <PlaceFacts place={option.place} />
              <Text style={styles.cardDetails} numberOfLines={2}>
                {option.details}
              </Text>
              <View style={styles.cardFooter}>
                {vote ? (
                  <Text style={[styles.badge, { color: vote.accepted ? colors.acceptDark : colors.errorText }]}>
                    {vote.accepted ? '✓ Accepted' : '✕ Rejected'}
                  </Text>
                ) : (
                  <View />
                )}
                <Text style={styles.more}>Details ↗</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <Button
        title={started ? `Keep swiping (${remaining} left)` : 'Start swiping'}
        size="regular"
        color="sky"
        fullWidth
        onPress={() => router.push({ pathname: '/room/[id]/swipe', params: { id: roomId } })}
        style={[styles.start, isDesktop && styles.startWide]}
      />
      <Text style={styles.progress}>
        {room.progress.cast} of {room.progress.required} votes are in across the room.
      </Text>

      <OptionDetailsSheet
        visible={detailsFor !== null}
        option={detailsFor}
        rule={modeRule(room)}
        status={detailsVote ? (detailsVote.accepted ? 'accepted' : 'rejected') : undefined}
        onClose={() => setDetailsFor(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrow: { marginTop: spacing.xxl, fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.6, color: colors.sky },
  title: { marginTop: spacing.sm, fontFamily: fonts.bold, fontSize: 30, lineHeight: 38, color: colors.white },
  sub: { marginTop: spacing.sm, fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: colors.sky },

  grid: { marginTop: spacing.xl, gap: spacing.md },
  gridWide: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  card: { gap: spacing.sm, padding: spacing.lg, borderRadius: 16, backgroundColor: colors.white, overflow: 'hidden' },
  cardPhoto: { marginTop: -spacing.lg, marginHorizontal: -spacing.lg, marginBottom: spacing.xs },
  location: { marginTop: spacing.xl },
  cardWide: { flexBasis: '48%', flexGrow: 1 },
  pressed: { opacity: 0.85 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  number: {
    height: 26,
    paddingHorizontal: 7,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.sky,
  },
  numberText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.navy },
  cardTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 17, color: colors.navy },
  cardDetails: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.navy },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  badge: { fontFamily: fonts.semibold, fontSize: 13 },
  more: { fontFamily: fonts.semibold, fontSize: 12, color: colors.navy },

  start: { marginTop: spacing.xxl },
  startWide: { alignSelf: 'center', width: 480 },
  progress: { marginTop: spacing.md, fontFamily: fonts.regular, fontSize: 13, color: colors.sky, textAlign: 'center' },
});