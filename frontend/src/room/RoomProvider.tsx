// Room context: the current room, kept live, shared by every screen inside /room/[id].
import { createContext, useContext, type ReactNode } from 'react';
import type { RosterMember } from '@/api/types';
import { useSession } from '@/auth/SessionProvider';
import { useRoomEvents } from '@/hooks/useRoomEvents';

interface RoomContextValue extends ReturnType<typeof useRoomEvents> {
  roomId: string;
  me: RosterMember | null;
  isHost: boolean;
}

const RoomContext = createContext<RoomContextValue | null>(null);

export function RoomProvider({ roomId, children }: { roomId: string; children: ReactNode }) {
  const { playerId, revalidate } = useSession();
  const events = useRoomEvents(roomId, revalidate);
  const me = events.room?.roster.find((p) => p.id === playerId) ?? null;
  const value = { ...events, roomId, me, isHost: me?.role === 'host' };
  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
}

export function useRoom() {
  const ctx = useContext(RoomContext);
  if (!ctx) throw new Error('useRoom must be used inside <RoomProvider>');
  return ctx;
}

// "A1B2C3D4" -> "A1B2 C3D4": easier to read out loud.
export function formatCode(code: string) {
  return code.length === 8 ? `${code.slice(0, 4)} ${code.slice(4)}` : code;
}