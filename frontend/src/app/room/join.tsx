// Join a room: code and display name (real screen in step 3)
import PlaceholderScreen from '@/components/PlaceholderScreen';

export default function JoinRoomScreen() {
  return (
    <PlaceholderScreen
      title="Join a room"
      step={3}
      links={[{ label: 'Join (go to demo room)', href: { pathname: '/room/[id]', params: { id: 'demo' } } }]}
    />
  );
}