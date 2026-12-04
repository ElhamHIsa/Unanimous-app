// Log in screen (real form in step 2)
import { useSession } from '@/auth/SessionProvider';
import { Button } from '@/components/Button';
import PlaceholderScreen from '@/components/PlaceholderScreen';

export default function LoginScreen() {
  const { signIn } = useSession();
  return (
    <PlaceholderScreen title="Log in" step={2}>
      <Button title="Pretend to log in" size="regular" onPress={signIn} fullWidth />
    </PlaceholderScreen>
  );
}