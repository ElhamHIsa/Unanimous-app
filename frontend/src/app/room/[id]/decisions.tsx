// Your decisions (Figma "Your decisions summary"): where you landed on every option
// while the rest of the group finishes. Moves on to Results automatically.
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { RoomOption } from '@/api/types';
import { CenteredMessage } from '@/components/CenteredMessage';
import { OptionDetailsSheet } from '@/components/OptionDetails';
import Screen from '@/components/Screen';
import { colors, fonts, spacing } from '@/constants/theme';
import { useResponsive } from '@/hooks/useResponsive';
import { useRoom } from '@/room/RoomProvider';
import { modeRule, voteFor } from '@/room/voting';

export default function DecisionsScreen() {
  const { room } = useRoom();
  const { isDesktop } = useResponsive();
  const [detailsFor, setDetailsFor] = useState<RoomOption | null>(null);

  if (!room) return <CenteredMessage loading message="Loading your picks…" />;

  const accepted = room.ownVotes.filter((v) => v.accepted).length;
  const rejected = room.ownVotes.length - accepted;
  const { cast, required } = room.progress;
  const percent = required ? Math.round((cast / required) * 100) : 0;
  const detailsVote = detailsFor ? voteFor(room, detailsFor.id) : undefined;

  const summary = (
    <View>
      <Text style={styles.eyebrow}>YOUR PICKS</Text>
      <Text accessibilityRole="header" style={styles.title}>
        Your decisions
      </Text>
      <Text style={styles.sub}>Every option, and where you landed.</Text>

      <View style={styles.tiles}>
        <View style={[styles.tile, { backgroundColor: colors.acceptTint }]}>
          <Text style={[styles.tileText, { color: colors.acceptDark }]}>✓  {accepted} accepted</Text>
        </View>
        <View style={[styles.tile, { backgroundColor: colors.rejectTint }]}>
          <Text style={[styles.tileText, { color: colors.errorText }]}>✕  {rejected} rejected</Text>
        </View>
      </View>

      <View
        style={styles.waiting}
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={`Waiting for others. ${cast} of ${required} votes are in.`}
      >
        <Text style={styles.waitingDots}>•••</Text>
        <View style={styles.waitingText}>
          <Text style={styles.waitingTitle}>Waiting for others</Text>
          <Text style={styles.waitingSub}>
            Your picks are saved. {cast} of {required} votes are in.
          </Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${percent}%` }]} />
          </View>
        </View>
      </View>
      <Text style={styles.note}>You’ll see the result here as soon as everyone’s done.</Text>
    </View>
  );

  const list = (
    <View style={!isDesktop && styles.listSection}>
      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>All options</Text>
        <Text style={styles.listCount}>{room.options.length} total</Text>
      </View>

      {room.options.map((option, index) => {
        const vote = voteFor(room, option.id);
        const status = !vote ? 'Not voted yet' : vote.accepted ? 'Accepted' : 'Rejected';
        return (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityLabel={`${option.title}, ${status}. Show details`}
            onPress={() => setDetailsFor(option)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.number}>
              <Text style={styles.numberText}>{String(index + 1).padStart(2, '0')}</Text>
            </View>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {option.title}
              </Text>
              <Text style={styles.rowStatus}>{status}</Text>
            </View>
            {vote && (
              <View style={[styles.mark, { backgroundColor: vote.accepted ? colors.acceptTint : colors.rejectTint }]}>
                <Text style={[styles.markText, { color: vote.accepted ? colors.acceptDark : colors.reject }]}>
                  {vote.accepted ? '✓' : '✕'}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <Screen tone="navy" wide>
      <StatusBar style="light" />
      <View style={isDesktop && styles.columns}>
        <View style={isDesktop && styles.column}>{summary}</View>
        <View style={isDesktop && styles.column}>{list}</View>
      </View>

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
  columns: { flexDirection: 'row', gap: spacing.xxxl, alignItems: 'flex-start' },
  column: { flex: 1 },

  eyebrow: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 1.4, color: colors.white },
  title: { marginTop: spacing.sm, fontFamily: fonts.bold, fontSize: 32, lineHeight: 45, color: colors.white },
  sub: { marginTop: spacing.xs, fontFamily: fonts.regular, fontSize: 15, color: colors.white },

  tiles: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  tile: { flex: 1, minHeight: 62, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12 },
  tileText: { fontFamily: fonts.semibold, fontSize: 16 },

  waiting: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xl,
    padding: spacing.lg,
    borderRadius: 12,
    backgroundColor: colors.sky,
  },
  waitingDots: { fontFamily: fonts.bold, fontSize: 18, color: colors.navy },
  waitingText: { flex: 1 },
  waitingTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.navy },
  waitingSub: { marginTop: spacing.xs, fontFamily: fonts.regular, fontSize: 13, color: colors.navy },
  track: { height: 6, marginTop: spacing.md, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.white },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.navy },
  note: { marginTop: spacing.md, fontFamily: fonts.regular, fontSize: 12, color: colors.mutedOnNavy, textAlign: 'center' },

  listSection: { marginTop: spacing.xxl },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  listTitle: { fontFamily: fonts.semibold, fontSize: 18, color: colors.white },
  listCount: { fontFamily: fonts.medium, fontSize: 13, color: colors.white },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    minHeight: 84,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderOnNavy,
  },
  pressed: { opacity: 0.8 },
  number: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.sky,
  },
  numberText: { fontFamily: fonts.medium, fontSize: 14, color: colors.navy },
  rowText: { flex: 1 },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 16, color: colors.white },
  rowStatus: { marginTop: spacing.xs, fontFamily: fonts.regular, fontSize: 13, color: colors.sky },
  mark: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  markText: { fontFamily: fonts.medium, fontSize: 20 },
});