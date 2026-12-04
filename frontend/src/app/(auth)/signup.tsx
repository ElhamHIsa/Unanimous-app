// Create account screen (real form in step 2)
import { useSession } from '@/auth/SessionProvider';
import { Button } from '@/components/Button';
import PlaceholderScreen from '@/components/PlaceholderScreen';

export default function SignupScreen() {
  const { signIn } = useSession();
  return (
    <PlaceholderScreen title="Create account" step={2}>
      <Button title="Pretend to sign up" size="regular" onPress={signIn} fullWidth />
    </PlaceholderScreen>
  );
}