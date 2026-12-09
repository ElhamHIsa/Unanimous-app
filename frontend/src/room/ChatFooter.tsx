// The room chat as a frosted-glass footer floating over the bottom of room screens:
// the latest message and how many are new. Tap it to open the chat.
// (Real blur on iOS and web; Android shows a translucent panel instead.)
import { BlurView } from 'expo-blur';
import { Link, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/auth/SessionProvider';
import { colors, fonts, layout, spacing } from '@/constants/theme';
import { useRoom } from '@/room/RoomProvider';

interface ChatFooterProps {
  showUpgrade: boolean; // guests also get the "keep your seat" link, just below the footer
  onHeight: (height: number) => void; // space screens need to keep their content clear of the footer
}

export function ChatFooter({ showUpgrade, onHeight }: ChatFooterProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { playerId } = useSession();
  const { room, roomId, unreadMessages } = useRoom();
  if (!room) return null;

  const last = room.messages?.at(-1);
  const preview = last ? `${last.from === playerId ? 'You' : last.name}: ${last.text}` : 'Talk with the group';
  const unread = unreadMessages > 9 ? '9+' : String(unreadMessages);
  const gap = spacing.sm;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { paddingBottom: insets.bottom + gap }]}
      onLayout={(e) => onHeight(e.nativeEvent.layout.height + gap)}
    >
      <View style={styles.glass}>
        {/* Rendered after the screen content, so it blurs what scrolls underneath. */}
        <BlurView intensity={60} tint="light" style={StyleSheet.absoluteFill} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Room chat${unreadMessages ? `, ${unreadMessages} new` : ''}. ${preview}`}
          onPress={() => router.push({ pathname: '/room/[id]/chat', params: { id: roomId } })}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.text}>
            <Text style={styles.title}>Room chat</Text>
            <Text style={styles.preview} numberOfLines={1}>{preview}</Text>
          </View>
          {unreadMessages > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unread} new</Text>
            </View>
          )}
          <Text style={styles.chevron} accessible={false}>›</Text>
        </Pressable>
      </View>
      {/* Outside the glass box: a separate link, not part of the Room chat button. */}
      {showUpgrade && (
        <Link href={{ pathname: '/account/upgrade', params: { roomId } }} style={styles.upgrade}>
          Create an account and keep your seat
        </Link>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', paddingHorizontal: spacing.md },
  glass: {
    width: '100%',
    maxWidth: layout.maxContentWidth,
    overflow: 'hidden', // rounds the blur too
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.6)',
    backgroundColor: 'rgba(255, 255, 255, 0.35)',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 56, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  pressed: { opacity: 0.75 },
  text: { flex: 1 },
  title: { fontFamily: fonts.semibold, fontSize: 15, color: colors.navy },
  preview: { fontFamily: fonts.regular, fontSize: 13, color: colors.navy, opacity: 0.75 },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, backgroundColor: colors.orange },
  badgeText: { fontFamily: fonts.bold, fontSize: 12, color: colors.brownDark },
  chevron: { fontSize: 24, color: colors.navy },
  upgrade: {
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: 'rgba(234, 226, 183, 0.9)', // cream, so it reads on light and navy screens
    textAlign: 'center',
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.brown,
    textDecorationLine: 'underline',
  },
});
