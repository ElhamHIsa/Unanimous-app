// Rooms home tab: create, join, recent rooms (real screen in step 3)
import PlaceholderScreen from '@/components/PlaceholderScreen';

export default function RoomsHomeScreen() {
  return (
    <PlaceholderScreen
      title="Rooms"
      step={3}
      showBack={false}
      links={[
        { label: 'Create a room', href: '/room/create' },
        { label: 'Join a room', href: '/room/join' },
        { label: 'Open demo room', href: { pathname: '/room/[id]', params: { id: 'demo' } } },
      ]}
    />
  );
}