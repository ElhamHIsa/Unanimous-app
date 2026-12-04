// Layout for every screen inside one room: loads the room once, keeps it live,
// and moves everyone to the right screen when the room's phase changes.
import { Stack, useLocalSearchParams, useRouter, useSegments, type Href } from 'expo-router';
import { useEffect } from 'react';
import type { Room } from '@/api/types';
import { RoomProvider, useRoom } from '@/room/RoomProvider';

type RoomScreen = 'index' | 'prompt' | 'options' | 'swipe' | 'option' | 'decisions' | 'results';

// Which screens make sense in each phase. The first one is where people get sent.
function screensFor(room: Room, isHost: boolean): RoomScreen[] {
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

  useEffect(() => {
    if (!room) return;
    const allowed = screensFor(room, isHost);
    if (allowed.includes(current)) return;
    const target = allowed[0];
    // replace (not push): Back shouldn't return to a screen this room has moved past.
    router.replace((target === 'index' ? `/room/${roomId}` : `/room/${roomId}/${target}`) as Href);
  }, [room, isHost, current, roomId, router]);

  return null;
}

export default function RoomIdLayout() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <RoomProvider key={id} roomId={id}>
      <PhaseRouter />
      <Stack screenOptions={{ headerShown: false }} />
    </RoomProvider>
  );
}