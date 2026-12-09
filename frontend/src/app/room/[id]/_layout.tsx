// Layout for every screen inside one room: loads the room once, keeps it live,
// and moves everyone to the right screen when the room's phase changes.
import { Link, Stack, useFocusEffect, useLocalSearchParams, useRouter, useSegments, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Room } from '@/api/types';
import { useSession } from '@/auth/SessionProvider';
import { CenteredMessage } from '@/components/CenteredMessage';
import { BottomChromeContext } from '@/components/Screen';
import { colors, spacing } from '@/constants/theme';
import { ChatFooter } from '@/room/ChatFooter';
import { RoomProvider, useRoom } from '@/room/RoomProvider';

type RoomScreen = 'index' | 'prompt' | 'options' | 'swipe' | 'option' | 'decisions' | 'results' | 'chat';

// Which screens make sense in each phase. The first one is where people get sent.
// The chat is open in every phase.
function screensFor(room: Room, isHost: boolean): RoomScreen[] {
  return [...phaseScreens(room, isHost), 'chat'];
}

function phaseScreens(room: Room, isHost: boolean): RoomScreen[] {
  switch (room.phase) {
    case 'lobby':
    case 'cancelled':
      return ['index'];
    case 'prompting':
      return isHost ? ['prompt'] : ['index'];
    case 'voting': {
      const finished = room.options.length > 0 && room.ownVotes.length >= room.options.length;
      return finished ? ['decisions', 'option'] : ['options', 'swipe', 'option', 'decisions'];
    }
    case 'completed':
      return ['results', 'option'];
  }
}

function PhaseRouter() {
  const { room, isHost, roomId } = useRoom();
  const router = useRouter();
  const segments = useSegments() as string[]; // e.g. ["room", "[id]", "prompt"]
  const current = (segments[2] ?? 'index') as RoomScreen;

  useFocusEffect(useCallback(() => {
    if (!room || segments[0] !== 'room' || segments[1] !== '[id]') return;
    const allowed = screensFor(room, isHost);
    if (allowed.includes(current)) return;
    const target = allowed[0];
    // replace (not push): Back shouldn't return to a screen this room has moved past.
    router.replace((target === 'index' ? `/room/${roomId}` : `/room/${roomId}/${target}`) as Href);
  }, [room, isHost, current, roomId, router, segments]));

  return null;
}

function RoomScreens() {
  const { roomId, room, error, refresh } = useRoom();
  const { user } = useSession();
  const segments = useSegments() as string[];
  const [footerHeight, setFooterHeight] = useState(0);
  if (error) {
    return (
      <>
        <CenteredMessage title="Can’t open this room" message={error} actionLabel="Try again" onAction={refresh} />
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.cream }}>
          <Link replace href="/" style={{ padding: spacing.md, textAlign: 'center', color: colors.brown }}>
            Back to rooms
          </Link>
        </SafeAreaView>
      </>
    );
  }
  const showUpgrade = !!room && !!user?.isGuest;
  // The glass chat footer, except on screens with their own text box at the bottom
  // (the chat itself, and the host's AI planning chat, which has a Room chat button instead).
  const showFooter = !!room && segments[2] !== 'chat' && segments[2] !== 'prompt';
  const bottom = { bar: showUpgrade && !showFooter, overlay: showFooter ? footerHeight : 0 };
  return (
    <>
      <View style={{ flex: 1 }}>
        <BottomChromeContext.Provider value={bottom}>
          <PhaseRouter />
          <Stack screenOptions={{ headerShown: false }} />
        </BottomChromeContext.Provider>
        {showFooter && <ChatFooter showUpgrade={showUpgrade} onHeight={setFooterHeight} />}
      </View>
      {showUpgrade && !showFooter && (
        <SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.cream }}>
          <Link href={{ pathname: '/account/upgrade', params: { roomId } }}
            style={{ padding: spacing.md, textAlign: 'center', color: colors.brown, textDecorationLine: 'underline' }}>
            Create an account and keep your seat
          </Link>
        </SafeAreaView>
      )}
    </>
  );
}

export default function RoomIdLayout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { sessionId, playerId } = useSession();
  if (!sessionId || !playerId) return null;
  return (
    <RoomProvider key={JSON.stringify([id, sessionId, playerId])} roomId={id}>
      <RoomScreens />
    </RoomProvider>
  );
}