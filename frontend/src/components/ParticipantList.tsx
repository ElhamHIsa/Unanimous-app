// The people in a room (Figma lobby / participants): avatar, name, Host and You badges.
import { StyleSheet, Text, View } from 'react-native';
import type { RosterMember } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { colors, fonts, spacing } from '@/constants/theme';

interface ParticipantListProps {
  roster: RosterMember[];
  meId?: string | null;
  textColor?: string;
}

export function ParticipantList({ roster, meId, textColor = colors.navy }: ParticipantListProps) {
  return (
    <View style={styles.list}>
      {roster.map((person) => {
        const isHost = person.role === 'host';
        const isMe = person.id === meId;
        const label = [person.displayName, isHost && 'host', isMe && 'you'].filter(Boolean).join(', ');
        return (
          <View key={person.id} accessible accessibilityLabel={label} style={styles.row}>
            <Avatar name={person.displayName} size={40} tone="light" />
            <Text style={[styles.name, { color: textColor }]} numberOfLines={1}>
              {person.displayName}
            </Text>
            {isHost && <Badge label="Host" color={textColor} />}
            {isMe && <Badge label="You" color={textColor} />}
          </View>
        );
      })}
    </View>
  );
}

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={styles.badge}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    paddingRight: 14,
    borderRadius: 12,
    backgroundColor: colors.white,
  },
  name: { flex: 1, fontFamily: fonts.medium, fontSize: 16 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, backgroundColor: colors.badge },
  badgeText: { fontFamily: fonts.medium, fontSize: 11 },
});