// Swipe right/left/up on options (real screen in step 5)
import { useLocalSearchParams } from 'expo-router';
import PlaceholderScreen from '@/components/PlaceholderScreen';

export default function SwipeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <PlaceholderScreen
      title="Swipe"
      step={5}
      links={[
        { label: 'Swipe up: option details', href: { pathname: '/room/[id]/option/[optionId]', params: { id, optionId: 'opt-1' } } },
        { label: 'Finished swiping', href: { pathname: '/room/[id]/decisions', params: { id } } },
      ]}
    />
  );
}