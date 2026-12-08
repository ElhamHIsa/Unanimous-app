import { Redirect } from 'expo-router';
import { useState } from 'react';
import { guestDestination, useAccountParams } from '@/auth/accountNavigation';
import LoginForm from '@/auth/LoginForm';
import { useSession } from '@/auth/SessionProvider';

export default function SwitchScreen() {
  const { user, sessionId, playerId } = useSession();
  const { roomId } = useAccountParams();
  const [guest] = useState(() => user?.isGuest ? playerId : null);
  return user?.isGuest ? <LoginForm key={sessionId} switching />
    : <Redirect href={roomId && guest && guest === playerId ? guestDestination(roomId) : '/'} />;
}
