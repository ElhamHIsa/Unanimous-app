// Live room updates: calls onChange whenever the room may have changed.
// Mock: instantly. Real backend: WebSocket on phones, a check every 2 seconds on web.
import { useEffect, useRef } from 'react';
import { roomsApi } from '@/api/rooms';

export function useRoomEvents(token: string | null, roomId: string | undefined, onChange: () => void) {
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });

  useEffect(() => {
    if (!token || !roomId) return;
    return roomsApi.subscribe(token, roomId, () => latest.current());
  }, [token, roomId]);
}