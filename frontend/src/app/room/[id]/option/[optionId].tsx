// Option details as a full page (used from Results in step 6; also works as a direct link).
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import BackButton from '@/components/BackButton';
import { CenteredMessage } from '@/components/CenteredMessage';
import { OptionDetails } from '@/components/OptionDetails';
import Screen from '@/components/Screen';
import { spacing } from '@/constants/theme';
import { useRoom } from '@/room/RoomProvider';
import { modeRule, voteFor } from '@/room/voting';

export default function OptionDetailsScreen() {
  const router = useRouter();
  const { optionId } = useLocalSearchParams<{ id: string; optionId: string }>();
  const { room } = useRoom();

  if (!room) return <CenteredMessage loading message="Loading…" />;

  const option = room.options.find((o) => o.id === optionId);
  if (!option) {
    return (
      <CenteredMessage
        title="Option not found"
        message="It may be from an earlier round."
        actionLabel="Go back"
        onAction={() => router.back()}
      />
    );
  }

  const vote = voteFor(room, option.id);

  return (
    <Screen>
      <BackButton />
      <View style={styles.content}>
        <OptionDetails
          option={option}
          rule={modeRule(room)}
          status={vote ? (vote.accepted ? 'accepted' : 'rejected') : undefined}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { marginTop: spacing.xl },
});