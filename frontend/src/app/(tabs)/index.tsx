// Rooms home (Figma "Home"): greeting, Create / Join, and your recent rooms.
import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Tappable } from '@/components/Tappable';
import { roomsApi } from '@/api/rooms';
import type { RoomPhase, RoomSummary } from '@/api/types';
import { useSession } from '@/auth/SessionProvider';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { FormError } from '@/components/FormError';
import Screen from '@/components/Screen';
import { colors, fonts, spacing } from '@/constants/theme';
import { useResponsive } from '@/hooks/useResponsive';

const PHASE_LABEL: Record<RoomPhase, string> = {
  lobby: 'Waiting to start',
  prompting: 'Planning',
  voting: 'Voting',
  completed: 'Decided',
  cancelled: 'Cancelled',
};

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function lastActive(iso: string) {
  const date = new Date(iso);
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000);
  if (days <= 0) return 'Active today';
  if (days === 1) return 'Active yesterday';
  return `Active ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`;
}

export default function RoomsHomeScreen() {
  const { sessionId, playerId } = useSession();
  if (!sessionId || !playerId) return null;
  return <RoomsHome key={JSON.stringify([sessionId, playerId])} />;
}

function RoomsHome() {
  const { user, handleApiError } = useSession();
  const { isDesktop, isSmallPhone } = useResponsive();
  const [rooms, setRooms] = useState<RoomSummary[] | null>(null); // null = still loading
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);

  const load = useCallback(() => {
    if (!roomsApi.listMine) return;
    const request = ++generation.current;
    setError(null);
    roomsApi.listMine().then(
      (list) => {
        if (request !== generation.current) return;
        setRooms(list);
        setError(null);
      },
      (e) => {
        if (request === generation.current) setError(handleApiError(e));
      },
    );
  }, [handleApiError]);

  // Reload every time this tab comes into view (e.g. coming back from a room).
  useFocusEffect(useCallback(() => {
    load();
    return () => { generation.current++; };
  }, [load]));

  const firstName = !user || user.isGuest ? 'there' : user.displayName.split(' ')[0];

  const greeting = (
    <View>
      <Text style={styles.eyebrow}>YOUR SPACE TO CONNECT</Text>
      <Text accessibilityRole="header" style={styles.hello}>
        Hey, {firstName}
      </Text>
      <Text style={styles.body}>{user?.isGuest ? 'You’re in as a guest.' : 'Good to have you back.'}</Text>

      <Text style={styles.sectionTitle}>What’s the plan today?</Text>
      <View style={[styles.actions, isSmallPhone && styles.actionsStacked]}>
        <Link href="/room/create" asChild>
        <Tappable
            accessibilityRole="button"
            accessibilityLabel="Create room. Start something new."
            style={StyleSheet.flatten([styles.card, styles.createCard])}
          >
            <Text style={[styles.cardIcon, { color: colors.ivory }]}>+</Text>
            <Text style={[styles.cardTitle, { color: colors.ivory }]}>Create room</Text>
            <Text style={[styles.cardText, { color: colors.cream }]}>Start something new</Text>
            <Text style={[styles.cardCorner, { color: colors.ivory }]}>↗</Text>
          </Tappable>
        </Link>
        <Link href="/room/join" asChild>
          <Tappable
            accessibilityRole="button"
            accessibilityLabel="Join room. Have a room code?"
            style={StyleSheet.flatten([styles.card, styles.joinCard])}
          >
            <Text style={[styles.cardIcon, { color: colors.orange }]}>→</Text>
            <Text style={[styles.cardTitle, { color: colors.brown }]}>Join room</Text>
            <Text style={[styles.cardText, { color: colors.brown }]}>Have a room code?</Text>
            <Text style={[styles.cardCorner, { color: colors.orange }]}>↗</Text>
          </Tappable>
        </Link>
      </View>
    </View>
  );

  const recent = (
    <View style={isDesktop ? undefined : styles.recentSection}>
      <Text style={styles.sectionTitleLarge}>Recent rooms</Text>
      {roomsApi.listMine && <Text style={styles.bodySmall}>Pick up where you left off.</Text>}

      <View style={styles.list}>
        {!roomsApi.listMine ? (
          <Text style={styles.emptyText}>TODO: Recent rooms will appear here when the server supports room history.</Text>
        ) : error ? (
          <>
            <FormError message={error} />
            <Button
              title="Try again"
              size="regular"
              color="white"
              onPress={load}
            />
          </>
        ) : rooms === null ? (
          <ActivityIndicator color={colors.brown} style={styles.loading} accessibilityLabel="Loading your rooms" />
        ) : rooms.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No rooms yet. Create one, or join with a code from a friend.</Text>
          </View>
        ) : (
          rooms.map((room) => <RecentRoomRow key={room.id} room={room} />)
        )}
      </View>
    </View>
  );

  return (
    <Screen tone="cream" wide>
      <View style={styles.header}>
        <Text style={styles.brand}>Unanimous</Text>
        <Link href="/profile" asChild>
          <Pressable accessibilityRole="button" accessibilityLabel="Your profile" hitSlop={8}>
            <Avatar name={user?.displayName ?? '?'} />
          </Pressable>
        </Link>
      </View>
      <View style={styles.divider} />

      <View style={isDesktop && styles.columns}>
        <View style={isDesktop && styles.column}>{greeting}</View>
        <View style={isDesktop && styles.column}>{recent}</View>
      </View>
    </Screen>
  );
}

function RecentRoomRow({ room }: { room: RoomSummary }) {
  const title = room.winnerTitles.length ? room.winnerTitles.join(' · ') : `Room ${room.code}`;
  const details = [
    PHASE_LABEL[room.phase],
    room.decisionMode === 'unanimous' ? 'Unanimous' : 'Majority',
    lastActive(room.updatedAt),
  ].join(' · ');

  return (
    <Link href={{ pathname: '/room/[id]', params: { id: room.id } }} asChild>
      <Tappable accessibilityRole="button" accessibilityLabel={`${title}. ${details}`} style={styles.row}>
        <View style={styles.tile}>
          <Text style={styles.tileText}>{room.code.slice(0, 2)}</Text>
        </View>
        <View style={styles.rowText}>
          <Text style={styles.rowTitle} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.rowDetails} numberOfLines={1}>
            {details}
          </Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Tappable>
    </Link>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { fontFamily: fonts.bold, fontSize: 26, color: colors.orange },
  divider: { height: 1, backgroundColor: colors.creamBorder, marginTop: spacing.lg, marginBottom: spacing.xxl },
  columns: { flexDirection: 'row', gap: spacing.xxxl, alignItems: 'flex-start' },
  column: { flex: 1 },

  eyebrow: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.4, color: colors.brown },
  hello: { marginTop: spacing.sm, fontFamily: fonts.semibold, fontSize: 38, lineHeight: 48, color: colors.orange },
  body: { marginTop: spacing.xs, fontFamily: fonts.regular, fontSize: 16, color: colors.brown },
  sectionTitle: { marginTop: 40, fontFamily: fonts.semibold, fontSize: 20, color: colors.orange },

  actions: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.lg },
  actionsStacked: { flexDirection: 'column' },
  card: { flex: 1, minHeight: 180, borderRadius: 22, padding: 20 },
  createCard: { backgroundColor: colors.brownDeep },
  joinCard: { backgroundColor: colors.creamLight, borderWidth: 1, borderColor: colors.creamBorder },
  cardIcon: { fontFamily: fonts.regular, fontSize: 35, lineHeight: 44 },
  cardTitle: { marginTop: 20, fontFamily: fonts.semibold, fontSize: 19 },
  cardText: { marginTop: 6, fontFamily: fonts.regular, fontSize: 12 },
  cardCorner: { position: 'absolute', right: 20, bottom: 14, fontSize: 22 },

  recentSection: { marginTop: spacing.xxxl },
  sectionTitleLarge: { fontFamily: fonts.semibold, fontSize: 22, color: colors.orange },
  bodySmall: { marginTop: 6, fontFamily: fonts.regular, fontSize: 14, color: colors.brown },
  list: { marginTop: spacing.lg, gap: spacing.sm },
  loading: { marginTop: spacing.xl },
  empty: { padding: 20, borderRadius: 14, backgroundColor: colors.creamLight },
  emptyText: { fontFamily: fonts.regular, fontSize: 14, color: colors.brown, textAlign: 'center' },

  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 69,
    paddingHorizontal: 14,
    paddingVertical: spacing.md,
    borderRadius: 14,
    backgroundColor: colors.creamLight,
  },
  tile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.tile,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileText: { fontFamily: fonts.semibold, fontSize: 13, color: colors.brown },
  rowText: { flex: 1 },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 15, color: colors.brown },
  rowDetails: { marginTop: 2, fontFamily: fonts.regular, fontSize: 12, color: colors.brown },
  chevron: { fontSize: 24, color: colors.brown },
});