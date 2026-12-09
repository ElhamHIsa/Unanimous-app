// Room context: the current room, kept live, shared by every screen inside /room/[id].
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import type { RosterMember } from '@/api/types';
import { useSession } from '@/auth/SessionProvider';
import { useRoomEvents } from '@/hooks/useRoomEvents';

interface RoomContextValue extends ReturnType<typeof useRoomEvents> {
  roomId: string;
  me: RosterMember | null;
  isHost: boolean;
  unreadMessages: number; // chat messages from others since you last looked
  markChatRead: () => void;
}

const RoomContext = createContext<RoomContextValue | null>(null);

export function RoomProvider({ roomId, children }: { roomId: string; children: ReactNode }) {
  const { playerId, revalidate } = useSession();
  const events = useRoomEvents(roomId, revalidate);
  const me = events.room?.roster.find((p) => p.id === playerId) ?? null;

  // Time of the newest message you've seen. undefined until the room first loads: messages already
  // there when you open the room count as read; only ones arriving afterwards are "new".
  const messages = events.room?.messages ?? [];
  const latest = messages.at(-1)?.sentAt ?? null;
  const [readUpTo, setReadUpTo] = useState<string | null | undefined>(undefined);
  if (events.room && readUpTo === undefined) setReadUpTo(latest);
  const unreadMessages = readUpTo === undefined
    ? 0
    : messages.filter((m) => m.from !== playerId && (readUpTo === null || m.sentAt > readUpTo)).length;
  const markChatRead = useCallback(() => setReadUpTo(latest), [latest]);

  const value = { ...events, roomId, me, isHost: me?.role === 'host', unreadMessages, markChatRead };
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
