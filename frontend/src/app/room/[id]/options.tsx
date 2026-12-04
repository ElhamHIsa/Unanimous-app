// Options preview before swiping (real screen in step 5)
import { useLocalSearchParams } from 'expo-router';
import PlaceholderScreen from '@/components/PlaceholderScreen';

export default function OptionsPreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <PlaceholderScreen
      title="Options"
      step={5}
      links={[{ label: 'Next: start swiping', href: { pathname: '/room/[id]/swipe', params: { id } } }]}
    />
  );
}