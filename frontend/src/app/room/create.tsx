// Create a room: pick Unanimous or Majority (real screen in step 3)
import PlaceholderScreen from '@/components/PlaceholderScreen';

export default function CreateRoomScreen() {
  return (
    <PlaceholderScreen
      title="Create a room"
      step={3}
      links={[{ label: 'Create (go to demo room)', href: { pathname: '/room/[id]', params: { id: 'demo' } } }]}
    />
  );
}