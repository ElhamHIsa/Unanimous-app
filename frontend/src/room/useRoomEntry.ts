import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import type { Room } from '@/api/types';

// Leaving the form while the request is in flight must not navigate back
// into the room, or report its auth error to the next session.
export function useRoomEntry() {
  const router = useRouter();
  const generation = useRef(0);
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  useFocusEffect(useCallback(() => {
    pending.current = false;
    setBusy(false);
    return () => { generation.current++; };
  }, []));

  async function enter(request: () => Promise<Room>, onError: (error: unknown) => void) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    const version = generation.current;
    try {
      const room = await request();
      if (version === generation.current) router.replace({ pathname: '/room/[id]', params: { id: room.id } });
    } catch (error) {
      if (version === generation.current) onError(error);
    } finally {
      if (version === generation.current) {
        pending.current = false;
        setBusy(false);
      }
    }
  }
  return { busy, enter };
}
