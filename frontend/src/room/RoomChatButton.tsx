// The long "Room chat" button each room screen shows next to its main actions, with the unread count.
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, fonts, layout, spacing } from '@/constants/theme';
import { useRoom } from '@/room/RoomProvider';

interface RoomChatButtonProps {
  tone?: 'light' | 'dark'; // dark = on a navy screen
  style?: StyleProp<ViewStyle>;
}

export function RoomChatButton({ tone = 'light', style }: RoomChatButtonProps) {
  const router = useRouter();
  const { roomId, unreadMessages } = useRoom();
  const dark = tone === 'dark';
  const unread = unreadMessages > 9 ? '9+' : String(unreadMessages);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Room chat${unreadMessages ? `, ${unreadMessages} new ${unreadMessages === 1 ? 'message' : 'messages'}` : ''}`}
      onPress={() => router.push({ pathname: '/room/[id]/chat', params: { id: roomId } })}
      style={({ pressed }) => [styles.button, dark ? styles.dark : styles.light, pressed && styles.pressed, style]}
    >
      <Text style={[styles.label, { color: dark ? colors.white : colors.navy }]}>Room chat</Text>
      {unreadMessages > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{unread} new</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    width: '100%',
    minHeight: layout.controlHeight,
    paddingHorizontal: spacing.lg,
    borderRadius: 16,
    borderWidth: 1,
  },
  light: { borderColor: colors.navy, backgroundColor: 'transparent' },
  dark: { borderColor: colors.borderOnNavy, backgroundColor: colors.inputOnNavy },
  pressed: { opacity: 0.8 },
  label: { fontFamily: fonts.semibold, fontSize: 16 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: colors.orange },
  badgeText: { fontFamily: fonts.bold, fontSize: 12, color: colors.brownDark },
});
