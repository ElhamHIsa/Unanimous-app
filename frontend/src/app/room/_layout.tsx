// Room stack layout: create, join, [id]
import { Stack } from 'expo-router';
import { useSession } from '@/auth/SessionProvider';

export default function RoomLayout() {
  const { sessionId, playerId } = useSession();
  if (!sessionId || !playerId) return null;
  return <Stack key={JSON.stringify([sessionId, playerId])} screenOptions={{ headerShown: false }} />;
}