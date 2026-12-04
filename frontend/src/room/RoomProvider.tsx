// Room context: the current room, kept live, shared by every screen inside /room/[id].
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { roomsApi } from '@/api/rooms';
import type { Room, RosterMember } from '@/api/types';
import { useSession } from '@/auth/SessionProvider';
import { useRoomEvents } from '@/hooks/useRoomEvents';

interface RoomContextValue {
  roomId: string;
  room: Room | null; // null while loading
  error: string | null; // couldn't load (not a member, not found, offline...)
  me: RosterMember | null;
  isHost: boolean;
  refresh: () => void;
  // Run a room action and show its result right away. Throws if it fails, so the screen can show the error.
  run: (action: (token: string, roomId: string) => Promise<Room>) => Promise<Room>;
}

const RoomContext = createContext<RoomContextValue | null>(null);

export function RoomProvider({ roomId, children }: { roomId: string; children: ReactNode }) {
  const { token, user, handleApiError } = useSession();
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    if (!token) return;
    roomsApi.get(token, roomId).then(
      (next) => {
        setRoom(next);
        setError(null);
      },
      (e) => setError(handleApiError(e)),
    );
  }, [token, roomId, handleApiError]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useRoomEvents(token, roomId, refresh);

  const value = useMemo<RoomContextValue>(() => {
    const me = room?.roster.find((p) => p.id === user?.id) ?? null;
    return {
      roomId,
      room,
      error,
      me,
      isHost: me?.role === 'host',
      refresh,
      run: async (action) => {
        if (!token) throw new Error('Not signed in');
        const next = await action(token, roomId);
        setRoom(next);
        return next;
      },
    };
  }, [roomId, room, error, user?.id, token, refresh]);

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