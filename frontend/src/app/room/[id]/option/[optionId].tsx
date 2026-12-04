// Option details (swipe up) (real screen in step 5)
import { useLocalSearchParams } from 'expo-router';
import PlaceholderScreen from '@/components/PlaceholderScreen';

export default function OptionDetailsScreen() {
  const { optionId } = useLocalSearchParams<{ id: string; optionId: string }>();
  return <PlaceholderScreen title={`Option ${optionId}`} step={5} />;
}