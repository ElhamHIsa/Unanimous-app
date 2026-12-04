// Lobby (guests) / Room ready (host) (real screen in step 4)
import { useLocalSearchParams } from 'expo-router';
import PlaceholderScreen from '@/components/PlaceholderScreen';

export default function LobbyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <PlaceholderScreen
      title={`Lobby · ${id}`}
      step={4}
      links={[{ label: 'Host: start prompting', href: { pathname: '/room/[id]/prompt', params: { id } } }]}
    />
  );
}