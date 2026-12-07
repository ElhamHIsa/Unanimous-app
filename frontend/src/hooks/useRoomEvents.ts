import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ApiError, errorMessage } from '@/api/client';
import { roomsApi } from '@/api/rooms';
import type { Room } from '@/api/types';
import { startRoomFeed } from '@/room/feed';

export function useRoomEvents(roomId: string, revalidate: () => Promise<void>) {
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState<string | null>(null);
  const feed = useRef<ReturnType<typeof startRoomFeed> | null>(null);

  const refresh = useCallback(() => {
    feed.current?.stop();
    setRoom(null);
    setError(null);
    feed.current = startRoomFeed(roomsApi, roomId, (next) => {
      setRoom(next);
      setError(null);
    }, (cause) => {
      setRoom(null);
      setError(errorMessage(cause));
      if (cause instanceof ApiError && cause.status === 401) void revalidate();
    });
  }, [roomId, revalidate]);

  useFocusEffect(useCallback(() => {
    refresh();
    return () => {
      feed.current?.stop();
      feed.current = null;
    };
  }, [refresh]));

  const run = useCallback(async (action: (id: string) => Promise<Room>) => {
    if (!feed.current) throw new Error('Room is no longer active');
    return feed.current.run(action);
  }, []);
  return { room, error, refresh, run };
}
