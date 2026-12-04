// Lobby (guests) / Room ready (host). TEMPORARY: shows the live room; the real screen comes in step 4.
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { roomsApi } from '@/api/rooms';
import type { Room } from '@/api/types';
import { useSession } from '@/auth/SessionProvider';
import { FormError } from '@/components/FormError';
import PlaceholderScreen from '@/components/PlaceholderScreen';
import { colors, fonts, fontSize, spacing } from '@/constants/theme';

export default function LobbyScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, handleApiError } = useSession();
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !id) return;
    let active = true;
    const load = () => {
      roomsApi.get(token, id).then(
        (next) => {
          if (active) setRoom(next);
        },
        (e) => {
          if (active) setError(handleApiError(e));
        },
      );
    };
    load();
    const unsubscribe = roomsApi.subscribe(token, id, load);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [token, id, handleApiError]);

  return (
    <PlaceholderScreen
      title={room ? `Room ${room.code}` : 'Loading room…'}
      step={4}
      links={[{ label: 'Host: start prompting', href: { pathname: '/room/[id]/prompt', params: { id } } }]}
    >
      {error && <FormError message={error} />}
      {room && (
        <>
          <Text style={styles.line}>
            {room.decisionMode === 'unanimous' ? 'Unanimous' : 'Majority'} · {room.phase}
          </Text>
          <Text style={styles.line}>
            In the room:{' '}
            {room.roster.map((p) => `${p.displayName}${p.role === 'host' ? ' (host)' : ''}`).join(', ')}
          </Text>
        </>
      )}
    </PlaceholderScreen>
  );
}

const styles = StyleSheet.create({
  line: { marginBottom: spacing.sm, fontFamily: fonts.regular, fontSize: fontSize.md, color: colors.navy },
});