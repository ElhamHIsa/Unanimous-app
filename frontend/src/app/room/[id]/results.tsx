// Results: winner, ties, or back to prompting (real screen in step 6)
import PlaceholderScreen from '@/components/PlaceholderScreen';

export default function ResultsScreen() {
  return <PlaceholderScreen title="Results" step={6} links={[{ label: 'Back to rooms', href: '/' }]} />;
}