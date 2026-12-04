// Results (Figma "Final decision · Unanimous", "· Majority wins", "· Majority wins · Tie").
// Wording comes from the room: Unanimous or Majority, one winner or a tie.
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { RoomOption } from '@/api/types';
import { initials } from '@/components/Avatar';
import BackButton from '@/components/BackButton';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import Screen from '@/components/Screen';
import { colors, fonts, spacing } from '@/constants/theme';
import { useRoom } from '@/room/RoomProvider';
import { voteFor } from '@/room/voting';

// Looks random, but every phone in the room gets the same pick (it's computed from the room id).
function diceIndex(seed: string, count: number) {
  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % count;
}

export default function ResultsScreen() {
  const router = useRouter();
  const { room, roomId } = useRoom();
  const [dice, setDice] = useState<'idle' | 'rolling' | 'done'>('idle');

  if (!room) return <CenteredMessage loading message="Loading the result…" />;

  const backToRooms = () => router.replace('/');
  const winners = room.options.filter((o) => room.winners.includes(o.id));
  if (winners.length === 0) {
    return (
      <CenteredMessage
        title="No result yet"
        message="This room doesn’t have a winner to show."
        actionLabel="Back to rooms"
        onAction={backToRooms}
      />
    );
  }

  const unanimous = room.decisionMode === 'unanimous';
  const tie = winners.length > 1;
  const people = room.roster.length;
  const topCount = room.acceptCounts?.[winners[0].id]; // undefined if the server doesn't send counts
  const picked = tie && dice === 'done' ? winners[diceIndex(`${room.id}:${room.round}`, winners.length)] : null;
  const featured = tie ? picked : winners[0];

  const title = unanimous ? 'Everyone’s on board.' : 'Majority wins.';
  const subtitle = tie
    ? unanimous
      ? `Everyone said yes to ${winners.length} options.`
      : `It’s a tie! ${winners.length} options share the top spot.`
    : unanimous
      ? 'One choice. A yes from everyone.'
      : 'The group’s top-voted choice is here.';

  const openDetails = (option: RoomOption) =>
    router.push({ pathname: '/room/[id]/option/[optionId]', params: { id: roomId, optionId: option.id } });

  const rollDice = () => {
    setDice('rolling');
    setTimeout(() => setDice('done'), 900);
  };

  return (
    <Screen tone="navy">
      <StatusBar style="light" />

      <View style={styles.header}>
        <Text style={styles.eyebrow}>FINAL DECISION</Text>
        <BackButton fallbackHref="/" label="Back to rooms" />
      </View>
      <Text accessibilityRole="header" style={styles.title}>
        {title}
      </Text>
      <Text style={styles.sub}>{subtitle}</Text>

      <View style={styles.style}>
        <Text style={styles.styleLabel}>DECISION STYLE</Text>
        <Text style={styles.styleValue}>{unanimous ? 'Unanimous decision' : 'Majority wins'}</Text>
      </View>

      {!tie && (
        <WinnerCard
          option={winners[0]}
          badge={unanimous ? 'Everyone agreed' : 'Majority choice'}
          myVote={voteFor(room, winners[0].id)?.accepted}
        />
      )}

      <Summary
        big={
          tie
            ? String(winners.length)
            : unanimous
              ? '100%'
              : topCount !== undefined
                ? `${topCount} / ${people}`
                : '✓'
        }
        title={
          tie
            ? 'options tied for first'
            : unanimous
              ? 'Agreed. Together.'
              : topCount !== undefined
                ? 'votes for the winner'
                : 'The group has decided'
        }
        detail={
          tie
            ? topCount !== undefined
              ? `${topCount} of ${people} votes each.`
              : unanimous
                ? 'Everyone accepted each of these.'
                : 'They got the same number of yes votes.'
            : unanimous
              ? `All ${people} of you accepted this choice.`
              : topCount !== undefined
                ? `Chosen by ${Math.round((topCount / people) * 100)}% of the group.`
                : 'This option got the most yes votes.'
        }
      />

      {tie && (
        <>
          <Text style={styles.tiedLabel}>TIED OPTIONS</Text>
          <View style={styles.tied}>
            {winners.map((option) => {
              const count = room.acceptCounts?.[option.id];
              const isPicked = picked?.id === option.id;
              return (
                <View key={option.id} style={[styles.tiedCard, isPicked && styles.tiedCardPicked]}>
                  {isPicked && <Text style={styles.pickedTag}>🎲 THE DICE PICKED THIS</Text>}
                  <Text style={styles.tiedTitle}>{option.title}</Text>
                  <Text style={styles.tiedDetails}>{option.details}</Text>
                  {count !== undefined && (
                    <View style={styles.countPill}>
                      <Text style={styles.countText}>
                        {count} / {people} votes · {Math.round((count / people) * 100)}%
                      </Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: dice !== 'idle', busy: dice === 'rolling' }}
            disabled={dice !== 'idle'}
            onPress={rollDice}
            style={({ pressed }) => [styles.dice, pressed && styles.pressed]}
          >
            <Die />
            <View style={styles.diceText} accessibilityLiveRegion="polite">
              {dice === 'idle' && (
                <>
                  <Text style={styles.diceTitle}>Break the tie?</Text>
                  <Text style={styles.diceSub}>Roll the dice to pick one of the tied options.</Text>
                </>
              )}
              {dice === 'rolling' && (
                <View style={styles.rolling}>
                  <ActivityIndicator color={colors.navy} />
                  <Text style={styles.diceTitle}>Rolling…</Text>
                </View>
              )}
              {dice === 'done' && picked && (
                <>
                  <Text style={styles.diceTitle}>The dice picked {picked.title}</Text>
                  <Text style={styles.diceSub}>Everyone in the room gets the same roll.</Text>
                </>
              )}
            </View>
          </Pressable>
        </>
      )}

      <Button title="Back to rooms" size="regular" color="white" fullWidth onPress={backToRooms} style={styles.back} />
      {featured && (
        <Pressable accessibilityRole="link" onPress={() => openDetails(featured)} style={styles.detailsLink}>
          <Text style={styles.detailsText}>View choice details</Text>
        </Pressable>
      )}
    </Screen>
  );
}

function WinnerCard({ option, badge, myVote }: { option: RoomOption; badge: string; myVote?: boolean }) {
  return (
    <View style={styles.winner}>
      <View style={styles.hero}>
        <Text style={styles.heroText}>{initials(option.title)}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>✓  {badge}</Text>
        </View>
      </View>
      <View style={styles.winnerBody}>
        <Text style={styles.winnerEyebrow}>YOUR GROUP’S CHOICE</Text>
        <Text style={styles.winnerTitle}>{option.title}</Text>
        <Text style={styles.winnerDetails}>{option.details}</Text>
        {myVote !== undefined && (
          <Text style={styles.myVote}>
            {myVote ? 'You said yes to this one.' : 'You passed on this one, but the group went for it.'}
          </Text>
        )}
      </View>
    </View>
  );
}

function Summary({ big, title, detail }: { big: string; title: string; detail: string }) {
  return (
    <View style={styles.summary} accessible accessibilityLabel={`${big} ${title}. ${detail}`}>
      <Text style={styles.summaryBig}>{big}</Text>
      <View style={styles.summaryText}>
        <Text style={styles.summaryTitle}>{title}</Text>
        <Text style={styles.summaryDetail}>{detail}</Text>
      </View>
    </View>
  );
}

// The five-pip die from Figma, drawn with plain views.
function Die() {
  return (
    <View style={styles.die} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <View style={[styles.pip, { top: 6, left: 6 }]} />
      <View style={[styles.pip, { top: 6, right: 6 }]} />
      <View style={[styles.pip, { top: 15, left: 15 }]} />
      <View style={[styles.pip, { bottom: 6, left: 6 }]} />
      <View style={[styles.pip, { bottom: 6, right: 6 }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.2, color: colors.white },
  title: { marginTop: spacing.md, fontFamily: fonts.bold, fontSize: 31, lineHeight: 43, color: colors.white },
  sub: { marginTop: spacing.xs, fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.white },

  style: { marginTop: spacing.xl, padding: spacing.lg, borderRadius: 16, backgroundColor: colors.sky },
  styleLabel: { fontFamily: fonts.semibold, fontSize: 10, letterSpacing: 1, color: colors.navy },
  styleValue: { marginTop: spacing.xs, fontFamily: fonts.semibold, fontSize: 18, color: colors.navy },

  winner: { marginTop: spacing.xl, overflow: 'hidden', borderRadius: 20, backgroundColor: colors.white },
  hero: { height: 170, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sky },
  heroText: { fontFamily: fonts.bold, fontSize: 56, color: colors.navy },
  badge: {
    position: 'absolute',
    top: spacing.lg,
    left: spacing.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: 15,
    backgroundColor: colors.acceptTint,
  },
  badgeText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.acceptDark },
  winnerBody: { padding: 20 },
  winnerEyebrow: { fontFamily: fonts.semibold, fontSize: 10, letterSpacing: 1, color: colors.navy },
  winnerTitle: { marginTop: spacing.sm, fontFamily: fonts.bold, fontSize: 26, lineHeight: 34, color: colors.navy },
  winnerDetails: { marginTop: spacing.sm, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.navy },
  myVote: { marginTop: spacing.md, fontFamily: fonts.medium, fontSize: 13, color: colors.navyMuted },

  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginTop: 20,
    padding: 18,
    borderRadius: 16,
    backgroundColor: colors.acceptTint,
  },
  summaryBig: { fontFamily: fonts.bold, fontSize: 28, color: colors.acceptDark },
  summaryText: { flex: 1 },
  summaryTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.acceptDark },
  summaryDetail: { marginTop: spacing.xs, fontFamily: fonts.regular, fontSize: 12, color: colors.acceptDark },

  tiedLabel: { marginTop: spacing.xl, fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1, color: colors.white },
  tied: { marginTop: spacing.md, gap: spacing.md },
  tiedCard: { padding: 20, borderWidth: 2, borderColor: colors.white, borderRadius: 16, backgroundColor: colors.white },
  tiedCardPicked: { borderColor: colors.orange },
  pickedTag: { marginBottom: spacing.sm, fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1, color: colors.brownDark },
  tiedTitle: { fontFamily: fonts.bold, fontSize: 22, color: colors.navy },
  tiedDetails: { marginTop: spacing.xs, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.navy },
  countPill: {
    alignSelf: 'flex-start',
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: colors.acceptTint,
  },
  countText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.acceptDark },

  dice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    marginTop: spacing.xl,
    padding: 20,
    borderRadius: 16,
    backgroundColor: colors.white,
  },
  die: { width: 36, height: 36, borderRadius: 8, backgroundColor: colors.navy },
  pip: { position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: colors.white },
  diceText: { flex: 1 },
  diceTitle: { fontFamily: fonts.semibold, fontSize: 18, color: colors.navy },
  diceSub: { marginTop: spacing.xs, fontFamily: fonts.regular, fontSize: 13, color: colors.navy },
  rolling: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  pressed: { opacity: 0.85 },

  back: { marginTop: spacing.xxl },
  detailsLink: { alignSelf: 'center', marginTop: spacing.sm, padding: spacing.md },
  detailsText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.white, textDecorationLine: 'underline' },
});