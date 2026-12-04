// Swiping (Figma "Option - Big Picture View", "Option — Accepted", "Rejection — Optional reason").
// The card is always your first option without a vote. After your last vote,
// the room layout moves you on automatically.
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { roomsApi } from '@/api/rooms';
import { useSession } from '@/auth/SessionProvider';
import { CenteredMessage } from '@/components/CenteredMessage';
import { FormError } from '@/components/FormError';
import { OptionDetailsSheet } from '@/components/OptionDetails';
import Screen from '@/components/Screen';
import { colors, fonts, spacing } from '@/constants/theme';
import { AcceptedPanel, RejectReason } from '@/room/DecisionPanels';
import { useRoom } from '@/room/RoomProvider';
import { SwipeDeck } from '@/room/SwipeDeck';
import { modeRule, remainingOptions } from '@/room/voting';

export default function SwipeScreen() {
  const router = useRouter();
  const { room, roomId, run } = useRoom();
  const { handleApiError } = useSession();
  const [decision, setDecision] = useState<{ optionId: string; accepted: boolean } | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!room) return <CenteredMessage loading message="Loading options…" />;

  const remaining = remainingOptions(room);
  const option = remaining[0];
  if (!option) return <CenteredMessage loading message="Saving your choices…" />;

  const total = room.options.length;
  const current = total - remaining.length + 1;

  // Sends the vote (and the optional reason). Until now, Undo only had to bring the card back.
  const submit = async (reason?: string) => {
    if (!decision) return;
    setBusy(true);
    setError(null);
    try {
      await run((token, id) => roomsApi.vote(token, id, decision.optionId, { accepted: decision.accepted, reason }));
      setDecision(null);
    } catch (e) {
      setError(handleApiError(e));
    } finally {
      setBusy(false);
    }
  };

  const showAllOptions = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/room/[id]/options', params: { id: roomId } });
  };

  return (
    <Screen tone="navy">
      <StatusBar style="light" />

      <View style={styles.header}>
        <Text style={styles.counter}>
          OPTION {current} OF {total}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="All options"
          onPress={showAllOptions}
          style={({ pressed }) => [styles.allOptions, pressed && styles.pressed]}
        >
          <View style={styles.gridIcon}>
            <View style={styles.gridCell} />
            <View style={styles.gridCell} />
            <View style={styles.gridCell} />
            <View style={styles.gridCell} />
          </View>
          <Text style={styles.allOptionsText}>All options</Text>
        </Pressable>
      </View>

      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: total, now: current - 1 }}
      >
        <View style={[styles.fill, { width: `${((current - 1) / total) * 100}%` }]} />
      </View>

      {error && <FormError tone="dark" message={error} />}

      <View style={styles.stage}>
        {!decision ? (
          <SwipeDeck
            key={option.id}
            option={option}
            disabled={detailsOpen || busy}
            onDecide={(accepted) => {
              setError(null);
              setDecision({ optionId: option.id, accepted });
            }}
            onDetails={() => setDetailsOpen(true)}
          />
        ) : decision.accepted ? (
          <AcceptedPanel
            option={option}
            isLast={remaining.length === 1}
            busy={busy}
            onConfirm={() => submit()}
            onUndo={() => setDecision(null)}
          />
        ) : (
          <RejectReason option={option} busy={busy} onSubmit={submit} onUndo={() => setDecision(null)} />
        )}
      </View>

      <OptionDetailsSheet
        visible={detailsOpen}
        option={option}
        rule={modeRule(room)}
        onClose={() => setDetailsOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  counter: { fontFamily: fonts.bold, fontSize: 15, color: colors.white },
  allOptions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: 24,
    backgroundColor: colors.sky,
  },
  gridIcon: { width: 15, flexDirection: 'row', flexWrap: 'wrap', gap: 3 },
  gridCell: { width: 6, height: 6, borderRadius: 1.5, backgroundColor: colors.navy },
  allOptionsText: { fontFamily: fonts.semibold, fontSize: 12, color: colors.navy },
  pressed: { opacity: 0.8 },

  track: { height: 6, marginTop: spacing.lg, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.borderOnNavy },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.sky },
  stage: { marginTop: spacing.xl },
});