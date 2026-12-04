// Profile tab (real screen in step 3)
import { useSession } from '@/auth/SessionProvider';
import { Button } from '@/components/Button';
import PlaceholderScreen from '@/components/PlaceholderScreen';

export default function ProfileScreen() {
  const { user, signOut } = useSession();
  const title = !user ? 'Profile' : user.isGuest ? 'Guest' : `${user.displayName} (@${user.username})`;

  return (
    <PlaceholderScreen title={title} step={3} showBack={false}>
      <Button title="Log out" size="regular" onPress={signOut} fullWidth />
    </PlaceholderScreen>
  );
}