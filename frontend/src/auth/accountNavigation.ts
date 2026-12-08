import { useLocalSearchParams, type Href } from 'expo-router';

export function useAccountParams() {
  const params = useLocalSearchParams<{ email?: string; roomId?: string; verified?: string }>();
  const email = typeof params.email === 'string' ? params.email : '';
  const roomId = typeof params.roomId === 'string' && /^[a-zA-Z0-9_-]+$/.test(params.roomId) ? params.roomId : '';
  return { email, roomId, verified: params.verified === '1' };
}

export function guestDestination(roomId: string): Href {
  return roomId ? { pathname: '/room/[id]', params: { id: roomId } } : '/profile';
}
