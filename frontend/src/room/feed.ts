import type { Room, RoomsApi } from '../api/types';

// Each focused room/identity owns one feed. Neither a late request nor a
// callback already queued by a closed socket can update its successor.
export function startRoomFeed(
  api: Pick<RoomsApi, 'get' | 'subscribe'>,
  id: string,
  accept: (room: Room) => void,
  fail: (error: unknown) => void,
) {
  let active = true;
  let revision = 0;
  let unsubscribe: (() => void) | undefined;

  function stop() {
    active = false;
    unsubscribe?.();
    unsubscribe = undefined;
  }

  function reject(error: unknown) {
    if (!active) return;
    stop();
    fail(error);
  }

  async function refresh() {
    if (!active) return;
    const request = ++revision;
    try {
      const room = await api.get(id);
      if (!active || request !== revision) return;
      accept(room);
      if (!unsubscribe) {
        const cleanup = api.subscribe(id, refresh, reject);
        if (active) unsubscribe = cleanup;
        else cleanup();
      }
    } catch (error) {
      if (!active || request !== revision) return;
      const status = error && typeof error === 'object' && 'status' in error ? error.status : null;
      if (unsubscribe && typeof status === 'number' && (status === 0 || status >= 500)) {
        // Keep listening across a temporary outage; reconnect/open fetches again.
        fail(error);
      } else {
        reject(error);
      }
    }
  }

  void refresh();
  return {
    stop,
    async run(action: (id: string) => Promise<Room>) {
      if (!active) throw new Error('Room is no longer active');
      const request = ++revision;
      try {
        const room = await action(id);
        if (!active) throw new Error('Room is no longer active');
        if (request === revision) accept(room);
        else void refresh(); // a refresh or another action overlapped the mutation
        return room;
      } catch (error) {
        if (!active) throw new Error('Room is no longer active');
        if (error && typeof error === 'object' && 'status' in error) {
          if (error.status === 401) reject(error);
          else if (error.status === 403 || error.status === 404 || error.status === 409) void refresh();
        }
        throw error;
      }
    },
  };
}
