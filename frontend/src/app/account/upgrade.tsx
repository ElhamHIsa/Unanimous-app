import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useSession } from '@/auth/SessionProvider';
import SignupForm from '@/auth/SignupForm';

export default function UpgradeScreen() {
  const { user, playerId, sessionId } = useSession();
  const { roomId } = useLocalSearchParams<{ roomId?: string | string[] }>();
  const [guest] = useState(() => user?.isGuest ? playerId : null);
  if (!user?.isGuest) {
    if (guest && guest === playerId && typeof roomId === 'string' && /^[a-zA-Z0-9_-]+$/.test(roomId)) {
      return <Redirect href={{ pathname: '/room/[id]', params: { id: roomId } }} />;
    }
    return <Redirect href="/profile" />;
  }
  return <SignupForm key={sessionId} upgrading />;
}
