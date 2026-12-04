// Host chats with the planning assistant (real screen in step 4)
import { useLocalSearchParams } from 'expo-router';
import PlaceholderScreen from '@/components/PlaceholderScreen';

export default function PromptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <PlaceholderScreen
      title="Planning assistant"
      step={4}
      links={[{ label: 'Done: preview options', href: { pathname: '/room/[id]/options', params: { id } } }]}
    />
  );
}