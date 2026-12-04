// Room's main screen: Room ready (host, before starting), Lobby (guests),
// or a message for loading, errors and cancelled rooms.
import { useRouter } from 'expo-router';
import { CenteredMessage } from '@/components/CenteredMessage';
import { GuestLobby } from '@/room/GuestLobby';
import { RoomReady } from '@/room/RoomReady';
import { useRoom } from '@/room/RoomProvider';

export default function RoomIndexScreen() {
  const router = useRouter();
  const { room, error, isHost } = useRoom();
  const backToRooms = () => router.replace('/');

  if (error && !room) {
    return <CenteredMessage title="Can’t open this room" message={error} actionLabel="Back to rooms" onAction={backToRooms} />;
  }
  if (!room) {
    return <CenteredMessage loading message="Opening the room…" />;
  }
  if (room.phase === 'cancelled') {
    return (
      <CenteredMessage
        title="This room was cancelled"
        message="The host ended it before the group decided."
        actionLabel="Back to rooms"
        onAction={backToRooms}
      />
    );
  }
  if (isHost && room.phase === 'lobby') return <RoomReady />;
  return <GuestLobby />;
}