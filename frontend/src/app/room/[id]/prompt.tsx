// Planning room (Figma "New event · AI planning room"). Host only.
// The host chats with the assistant; the latest suggestions stay private until Done shares them.
import { useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { roomsApi } from '@/api/rooms';
import type { RoomOption, RosterMember } from '@/api/types';
import { errorMessage } from '@/api/client';
import { initials } from '@/components/Avatar';
import BackButton from '@/components/BackButton';
import { CenteredMessage } from '@/components/CenteredMessage';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FormError } from '@/components/FormError';
import { LocationPrompt } from '@/components/LocationPrompt';
import { PlaceFacts, PlacePhoto } from '@/components/PlaceInfo';
import Screen from '@/components/Screen';
import { colors, fonts, spacing } from '@/constants/theme';
import { useDeviceLocation } from '@/hooks/useDeviceLocation';
import { formatCode, useRoom } from '@/room/RoomProvider';
import { RoomChatButton } from '@/room/RoomChatButton';
import { RetryDraft } from '@/room/RetryDraft';

const STARTERS = ['Dinner for 6, under $20 each', 'Something outdoors this Saturday', 'Indoors and a little adventurous'];
const FOLLOW_UPS = ['Make it cheaper', 'Somewhere closer', 'Make it an indoor event'];

export default function PromptScreen() {
  const { room, isHost, run } = useRoom();
  const { coords, status } = useDeviceLocation();
  const near = status === 'granted' ? coords ?? undefined : undefined;
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [text, setText] = useState('');
  const [pending, setPending] = useState<string | null>(null); // the prompt being answered
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  if (!room || !isHost) return <CenteredMessage loading message="Opening the planning room…" />;

  const conversation = room.conversation ?? [];
  const draft = room.draft ?? [];
  const retry = room.phase === 'prompting' ? room.retryStatus : null;
  const canPrompt = room.phase === 'prompting' && !retry && !pending && !publishing;
  const canSend = canPrompt && text.trim().length > 0;
  const canFinish = draft.length > 0 && canPrompt;
  const showDraft = draft.length > 0 && !retry;

  const send = async (value: string) => {
    const prompt = value.trim();
    if (!prompt || !canPrompt) return;
    setPending(prompt);
    setText('');
    setError(null);
    try {
      await run((id) => roomsApi.prompt(id, prompt, near));
    } catch (e) {
      setError(errorMessage(e));
      setText(prompt); // give the text back so it isn't lost
    } finally {
      setPending(null);
    }
  };

  const publish = async () => {
    if (!canFinish) return;
    setPublishing(true);
    setPublishError(null);
    try {
      await run(roomsApi.publish); // the room layout then moves everyone to the options
    } catch (e) {
      setPublishError(errorMessage(e));
      setPublishing(false);
    }
  };

  return (
    <Screen tone="yellow" scroll={false}>
      <View style={styles.header}>
        <BackButton fallbackHref="/" label="Leave the planning room" />
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Planning room</Text>
          <Text style={styles.headerSub}>
            Room {formatCode(room.code)} · Round {room.round}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Done. Share the options with the room."
          accessibilityState={{ disabled: !canFinish }}
          disabled={!canFinish}
          onPress={() => {
            setPublishError(null);
            setConfirming(true);
          }}
          style={({ pressed }) => [styles.done, !canFinish && styles.disabled, pressed && styles.pressed]}
        >
          <Text style={styles.doneText}>Done</Text>
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.chat}
        contentContainerStyle={styles.chatContent}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        <View style={styles.intro}>
          <View style={styles.introText}>
            <Text style={styles.eyebrow}>PROMPT AI</Text>
            <Text accessibilityRole="header" style={styles.title}>
              A good plan starts here.
            </Text>
            <Text style={styles.sub}>Only you can see this chat. Your group sees the options when you tap Done.</Text>
          </View>
          <PresencePill roster={room.roster} />
        </View>
        <RoomChatButton />

        <LocationPrompt reason="to suggest places near you" />

        {conversation.length === 0 && canPrompt && (
          <View style={styles.suggestions}>
            <Text style={styles.suggestionsLabel}>Not sure where to start? Try one:</Text>
            {STARTERS.map((starter) => (
              <Chip key={starter} label={starter} onPress={() => send(starter)} />
            ))}
          </View>
        )}

        {conversation.map((turn, index) => (
          <View key={index} style={styles.turn}>
            {turn.round != null && conversation[index - 1]?.round !== turn.round && (
              <RoundMarker round={turn.round} />
            )}
            {turn.text ? <HostBubble text={turn.text} /> : null}
            <AssistantReply text={turn.reply} />
            {!!turn.ideas?.length && !(index === conversation.length - 1 && showDraft && !turn.published) && (
              <View style={styles.options}>
                <Text style={styles.eyebrow}>{turn.published ? 'SHARED FOR VOTING' : 'EARLIER DRAFT'}</Text>
                {turn.ideas.map((idea, i) => <OptionCard key={i} option={idea} index={i} />)}
              </View>
            )}
          </View>
        ))}

        {room.round > 1 && conversation.at(-1)?.round !== room.round && <RoundMarker round={room.round} />}
        {retry && <RetryDraft key={`${room.id}:${room.round}`} round={room.round} status={retry} near={near} />}

        {showDraft && (
          <View style={styles.options}>
            <Text style={styles.eyebrow}>CURRENT DRAFT</Text>
            {draft.map((option, index) => (
              <OptionCard key={option.id} option={option} index={index} />
            ))}
            {canPrompt && (
              <View style={styles.chips}>
                {FOLLOW_UPS.map((followUp) => (
                  <Chip key={followUp} label={`${followUp}  +`} onPress={() => send(followUp)} />
                ))}
              </View>
            )}
            {canFinish && <Text style={styles.doneHint}>Happy with these? Tap Done to share them with the room.</Text>}
          </View>
        )}

        {pending && (
          <View style={styles.turn}>
            <HostBubble text={pending} />
            <AssistantTyping />
          </View>
        )}

        {error && <FormError message={error} />}
      </ScrollView>

      <View style={styles.composer}>
        <TextInput
          value={text}
          onChangeText={setText}
          editable={!retry && !publishing}
          placeholder={draft.length ? 'Refine these, or ask for something new…' : 'Ask for ideas…'}
          placeholderTextColor={colors.navyMuted}
          accessibilityLabel="Message the planning assistant"
          multiline
          maxLength={1000}
          submitBehavior="submit"
          returnKeyType="send"
          onSubmitEditing={() => send(text)}
          style={styles.input}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send"
          accessibilityState={{ disabled: !canSend }}
          disabled={!canSend}
          onPress={() => send(text)}
          style={[styles.send, !canSend && styles.disabled]}
        >
          <Text style={styles.sendIcon}>↑</Text>
        </Pressable>
      </View>

      <ConfirmDialog
        visible={confirming && !retry}
        title="Share these options?"
        message={`Everyone in the room will start swiping on these ${draft.length} options. You can’t change them after this.`}
        confirmLabel="Share options"
        busy={publishing}
        error={publishError}
        onConfirm={publish}
        onCancel={() => setConfirming(false)}
      />
    </Screen>
  );
}

function HostBubble({ text }: { text: string }) {
  return (
    <View style={styles.hostTurn}>
      <Text style={styles.hostLabel}>You · Host</Text>
      <View style={styles.hostBubble}>
        <Text style={styles.hostText}>{text}</Text>
      </View>
    </View>
  );
}

function AssistantHeader() {
  return (
    <View style={styles.assistantHeader}>
      <View style={styles.assistantAvatar}>
        <Text style={styles.assistantIcon}>✳</Text>
      </View>
      <Text style={styles.assistantName}>Planning assistant</Text>
    </View>
  );
}

function AssistantReply({ text }: { text: string }) {
  return (
    <View style={styles.assistantTurn}>
      <AssistantHeader />
      <Text style={styles.assistantText}>{text}</Text>
    </View>
  );
}

function AssistantTyping() {
  return (
    <View style={styles.assistantTurn} accessibilityLiveRegion="polite">
      <AssistantHeader />
      <View style={styles.typing}>
        <ActivityIndicator size="small" color={colors.navy} />
        <Text style={styles.assistantText}>Thinking…</Text>
      </View>
    </View>
  );
}

function RoundMarker({ round }: { round: number }) {
  return <Text accessibilityRole="header" style={styles.round}>Round {round}</Text>;
}

function OptionCard({ option, index }: { option: Omit<RoomOption, 'id'>; index: number }) {
  return (
    <View style={styles.option}>
      {option.place && <PlacePhoto place={option.place} height={120} style={styles.optionPhoto} />}
      <View style={styles.optionHeader}>
        <View style={styles.optionNumber}>
          <Text style={styles.optionNumberText}>{String(index + 1).padStart(2, '0')}</Text>
        </View>
        <Text style={styles.optionTitle}>{option.title}</Text>
      </View>
      <PlaceFacts place={option.place} />
      <Text style={styles.optionDetails}>{option.details}</Text>
    </View>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.chip, pressed && styles.pressed]}
    >
      <Text style={styles.chipText}>{label}</Text>
    </Pressable>
  );
}

function PresencePill({ roster }: { roster: RosterMember[] }) {
  return (
    <View style={styles.presence} accessible accessibilityLabel={`${roster.length} people in the room`}>
      <View style={styles.presenceAvatars}>
        {roster.slice(0, 4).map((person, i) => (
          <View key={person.id} style={[styles.presenceAvatar, i > 0 && styles.overlap]}>
            <Text style={styles.presenceInitials}>{initials(person.displayName)}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.presenceText}>{roster.length} here</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingBottom: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.white,
  },
  headerText: { flex: 1 },
  headerTitle: { fontFamily: fonts.semibold, fontSize: 20, color: colors.navy },
  headerSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.navy },
  done: {
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.navy,
  },
  doneText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.white },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.8 },

  chat: { flex: 1, minHeight: 0 }, // web: scroll inside, instead of growing past the window
  chatContent: { paddingVertical: 20, gap: 20 },
  intro: { flexDirection: 'row', gap: spacing.md },
  introText: { flex: 1 },
  eyebrow: { fontFamily: fonts.semibold, fontSize: 10, letterSpacing: 1.4, color: colors.navy },
  title: { marginTop: spacing.xs, fontFamily: fonts.semibold, fontSize: 23, lineHeight: 31, color: colors.navy },
  sub: { marginTop: 2, fontFamily: fonts.regular, fontSize: 12, lineHeight: 18, color: colors.navy },

  round: { fontFamily: fonts.semibold, fontSize: 16, color: colors.navy },

  suggestions: { gap: spacing.sm },
  suggestionsLabel: { fontFamily: fonts.regular, fontSize: 13, color: colors.navy },

  turn: { gap: 20 },
  hostTurn: { alignItems: 'flex-end', gap: 6 },
  hostLabel: { fontFamily: fonts.medium, fontSize: 11, color: colors.navy },
  hostBubble: {
    maxWidth: '88%',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: 18,
    backgroundColor: colors.sky,
  },
  hostText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 22, color: colors.navy },
  assistantTurn: { gap: 10 },
  assistantHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  assistantAvatar: {
    width: 29,
    height: 29,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.navy,
  },
  assistantIcon: { fontSize: 18, color: colors.white },
  assistantName: { fontFamily: fonts.semibold, fontSize: 13, color: colors.navy },
  assistantText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 23, color: colors.navy },
  typing: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },

  options: { gap: spacing.md },
  option: {
    gap: spacing.sm,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.sky,
    borderRadius: 16,
    backgroundColor: colors.white,
    overflow: 'hidden',
  },
  optionPhoto: { marginTop: -14, marginHorizontal: -14, marginBottom: spacing.xs },
  optionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  optionNumber: {
    height: 26,
    paddingHorizontal: 7,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.sky,
  },
  optionNumberText: { fontFamily: fonts.semibold, fontSize: 11, color: colors.navy },
  optionTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22, color: colors.navy },
  optionDetails: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.navy },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.sky,
    borderRadius: 17,
    backgroundColor: colors.white,
  },
  chipText: { fontFamily: fonts.medium, fontSize: 12, color: colors.navy },
  doneHint: { fontFamily: fonts.regular, fontSize: 12, color: colors.navy },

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

  presence: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    height: 28,
    paddingLeft: 3,
    paddingRight: 10,
    borderRadius: 14,
    backgroundColor: colors.sky,
  },
  presenceAvatars: { flexDirection: 'row' },
  presenceAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.sky,
    backgroundColor: colors.white,
  },
  overlap: { marginLeft: -6 },
  presenceInitials: { fontFamily: fonts.semibold, fontSize: 8, color: colors.navy },
  presenceText: { fontFamily: fonts.medium, fontSize: 11, color: colors.navy },
});