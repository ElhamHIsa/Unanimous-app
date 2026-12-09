import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, AppState, StyleSheet, Text, View } from 'react-native';
import { roomsApi } from '@/api/rooms';
import type { LatLng, Room } from '@/api/types';
import { Button } from '@/components/Button';
import { colors, fonts, spacing } from '@/constants/theme';
import { useRoom } from './RoomProvider';

type Props = { round: number; status: NonNullable<Room['retryStatus']>; near?: LatLng };

// Mounted only for the host, keyed by room and round. A request failure stays manual.
export function RetryDraft({ round, status, near }: Props) {
  const { run } = useRoom();
  const attempt = useRef<object | null>(null);
  const [local, setLocal] = useState<'idle' | 'sending' | 'failed'>('idle');

  const generate = useCallback(async () => {
    const token = {};
    attempt.current = token;
    setLocal('sending');
    try {
      const snapshot = await run((id) => roomsApi.retry(id, round, near));
      if (attempt.current === token) setLocal(snapshot.retryStatus === 'pending' ? 'failed' : 'idle');
    } catch {
      if (attempt.current === token) setLocal('failed');
    }
  }, [near, round, run]);

  useFocusEffect(useCallback(() => {
    let active = true;
    let checking = false;
    const check = async () => {
      if (!active || checking || AppState.currentState === 'background' || AppState.currentState === 'inactive') return;
      if (status === 'pending') {
        if (!attempt.current) void generate();
      } else if (status === 'generating') {
        // Expiring a server claim doesn't emit a socket event. Read without
        // restarting the provider/feed, which would clear the transcript.
        checking = true;
        try {
          await run(roomsApi.get);
        } catch {
          // A transient read failure is not a generation failure; check again.
        } finally {
          checking = false;
        }
      }
    };
    if (status === 'generating') {
      attempt.current = null; // a later pending snapshot is a fresh claim
      setLocal('idle');
    } else {
      void check();
    }
    const interval = status === 'generating' ? setInterval(check, 10_000) : undefined;
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') void check();
    });
    return () => {
      active = false;
      clearInterval(interval);
      subscription.remove();
    };
  }, [generate, run, status]));

  const failed = status !== 'generating' && (local === 'failed' || (status === 'failed' && local !== 'sending'));
  return (
    <View style={styles.panel} accessibilityLiveRegion="polite">
      <Text style={styles.text}>
        {failed ? 'Couldn’t prepare new options. Your planning history is still here.' : 'Preparing options for this round…'}
      </Text>
      {failed
        ? <Button title="Retry" size="regular" onPress={generate} />
        : <ActivityIndicator color={colors.navy} />}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: spacing.lg, gap: spacing.md, borderRadius: 16, backgroundColor: colors.white },
  text: { fontFamily: fonts.medium, fontSize: 14, color: colors.navy },
});
