// Your decisions, while waiting for others (real screen in step 6)
import { useLocalSearchParams } from 'expo-router';
import PlaceholderScreen from '@/components/PlaceholderScreen';

export default function DecisionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <PlaceholderScreen
      title="Your decisions"
      step={6}
      links={[{ label: 'Everyone finished: results', href: { pathname: '/room/[id]/results', params: { id } } }]}
    />
  );
}