// Room chat: everyone in the room can talk while they plan, swipe and after the result.
// Messages arrive live through the room's existing connection (no separate chat server).
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { roomsApi } from '@/api/rooms';
import type { RoomMessage } from '@/api/types';
import { useSession } from '@/auth/SessionProvider';
import BackButton from '@/components/BackButton';
import { CenteredMessage } from '@/components/CenteredMessage';
import { FormError } from '@/components/FormError';
import Screen from '@/components/Screen';
import { colors, fonts, spacing } from '@/constants/theme';
import { formatCode, useRoom } from '@/room/RoomProvider';

const MESSAGE_LIMIT = 500;

export default function ChatScreen() {
  const { playerId } = useSession();
  const { room, roomId, run, markChatRead } = useRoom();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messages = room?.messages ?? [];
  const lastId = messages.at(-1)?.id;
  // Everything on screen counts as read, including messages that arrive while it's open.
  useEffect(() => markChatRead(), [lastId, markChatRead]);

  if (!room) return <CenteredMessage loading message="Opening the chat…" />;

  const closed = room.phase === 'cancelled';
  const canSend = !closed && !sending && text.trim().length > 0;

  const send = async () => {
    const message = text.trim();
    if (!message || sending) return;
    setSending(true);
    setError(null);
    setText('');
    try {
      await run((id) => roomsApi.sendMessage(id, message));
    } catch (e) {
      setError(errorMessage(e));
      setText(message); // give the text back so it isn't lost
    } finally {
      setSending(false);
    }
  };

  return (
    <Screen tone="cream" scroll={false}>
      <View style={styles.header}>
        <BackButton fallbackHref={`/room/${roomId}`} label="Back to the room" />
        <View style={styles.headerText}>
          <Text accessibilityRole="header" style={styles.title}>Room chat</Text>
          <Text style={styles.sub}>
            Room {formatCode(room.code)} · {room.roster.length} {room.roster.length === 1 ? 'person' : 'people'}
          </Text>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.length === 0 ? (
          <Text style={styles.empty}>
            No messages yet. Talk about the plan here: everyone in this room can see it.
          </Text>
        ) : (
          messages.map((message, index) => (
            <Bubble
              key={message.id}
              message={message}
              mine={message.from === playerId}
              // Show the name only when the sender changes.
              showName={messages[index - 1]?.from !== message.from}
            />
          ))
        )}
      </ScrollView>

      {error && <FormError message={error} />}

      {closed ? (
        <Text style={styles.closed}>This room was cancelled, so the chat is read-only.</Text>
      ) : (
        <View style={styles.composer}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Message the room…"
            placeholderTextColor={colors.navyMuted}
            accessibilityLabel="Message the room"
            multiline
            maxLength={MESSAGE_LIMIT}
            submitBehavior="submit"
            returnKeyType="send"
            onSubmitEditing={send}
            style={styles.input}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send"
            accessibilityState={{ disabled: !canSend }}
            disabled={!canSend}
            onPress={send}
            style={[styles.send, !canSend && styles.disabled]}
          >
            <Text style={styles.sendIcon}>↑</Text>
          </Pressable>
        </View>
      )}
    </Screen>
  );
}

function Bubble({ message, mine, showName }: { message: RoomMessage; mine: boolean; showName: boolean }) {
  const time = new Date(message.sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return (
    <View
      style={[styles.turn, mine ? styles.turnMine : styles.turnTheirs, showName && styles.turnGap]}
      accessible
      accessibilityLabel={`${mine ? 'You' : message.name} at ${time}: ${message.text}`}
    >
      {showName && <Text style={styles.name}>{mine ? 'You' : message.name}</Text>}
      <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
        <Text style={[styles.text, mine && styles.textMine]}>{message.text}</Text>
      </View>
      <Text style={styles.time}>{time}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerText: { flex: 1 },
  title: { fontFamily: fonts.semibold, fontSize: 20, color: colors.navy },
  sub: { fontFamily: fonts.regular, fontSize: 12, color: colors.navy },

  list: { flex: 1, marginTop: spacing.lg },
  listContent: { paddingBottom: spacing.lg },
  empty: {
    marginTop: spacing.xxl,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.navyMuted,
    textAlign: 'center',
  },

  turn: { maxWidth: '85%', marginTop: 4, gap: 2 },
  turnGap: { marginTop: spacing.md },
  turnMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  turnTheirs: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  name: { fontFamily: fonts.medium, fontSize: 12, color: colors.navy },
  bubble: { paddingHorizontal: spacing.lg, paddingVertical: 10, borderRadius: 18 },
  bubbleMine: { backgroundColor: colors.navy },
  bubbleTheirs: { backgroundColor: colors.white },
  text: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21, color: colors.navy },
  textMine: { color: colors.white },
  time: { fontFamily: fonts.regular, fontSize: 11, color: colors.navyMuted },

  closed: {
    marginTop: spacing.md,
    marginBottom: spacing.md,
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.navyMuted,
    textAlign: 'center',
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.md,
    padding: spacing.sm,
    paddingLeft: spacing.lg,
    borderWidth: 1,
    borderColor: colors.composerBorder,
    borderRadius: 23,
    backgroundColor: colors.white,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    paddingVertical: 10,
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.navy,
  },
  send: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.navy,
  },
  sendIcon: { fontSize: 22, lineHeight: 26, color: colors.white },
  disabled: { opacity: 0.4 },
});
