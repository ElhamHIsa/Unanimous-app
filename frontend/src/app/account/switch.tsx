import { Redirect } from 'expo-router';
import LoginForm from '@/auth/LoginForm';
import { useSession } from '@/auth/SessionProvider';

export default function SwitchScreen() {
  const { user, sessionId } = useSession();
  return user?.isGuest ? <LoginForm key={sessionId} switching /> : <Redirect href="/" />;
}
