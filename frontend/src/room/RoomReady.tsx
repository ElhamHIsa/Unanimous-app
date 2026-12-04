// Room ready (Figma "Invite to room"): the host invites people, watches them join, then starts.
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { roomsApi } from '@/api/rooms';
import { useSession } from '@/auth/SessionProvider';
import BackButton from '@/components/BackButton';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ParticipantList } from '@/components/ParticipantList';
import Screen from '@/components/Screen';
import { colors, fonts, spacing } from '@/constants/theme';
import { formatCode, useRoom } from '@/room/RoomProvider';

export function RoomReady() {
  const router = useRouter();
  const { room, me, run } = useRoom();
  const { handleApiError } = useSession();
  const [showPeople, setShowPeople] = useState(true);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [dialog, setDialog] = useState<'start' | 'cancel' | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  if (!room) return null;

  const count = room.roster.length;
  const people = `${count} ${count === 1 ? 'participant' : 'participants'}`;
  // Opens the Join screen with the code filled in (exp://… in Expo Go, a web address on web).
  const inviteLink = Linking.createURL('/room/join', { queryParams: { code: room.code } });

  const copy = async (what: 'code' | 'link', text: string) => {
    await Clipboard.setStringAsync(text);
    setCopied(what);
    setTimeout(() => setCopied((current) => (current === what ? null : current)), 2000);
  };

  const share = async () => {
    try {
      await Share.share({ message: `Join my Unanimous room! Room ID: ${formatCode(room.code)}\n${inviteLink}` });
    } catch {
      await copy('link', inviteLink); // sharing isn't available here (some desktop browsers)
    }
  };

  const openDialog = (which: 'start' | 'cancel') => {
    setDialogError(null);
    setDialog(which);
  };

  const confirm = async () => {
    setBusy(true);
    setDialogError(null);
    try {
      if (dialog === 'start') {
        await run(roomsApi.start); // the room layout then moves you to the planning chat
      } else {
        await run(roomsApi.cancel);
        router.replace('/');
      }
      setDialog(null);
    } catch (error) {
      setDialogError(handleApiError(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen tone="cream">
      <View style={styles.header}>
        <BackButton />
        <Text style={styles.eyebrow}>INVITE YOUR GROUP</Text>
      </View>

      <Text accessibilityRole="header" style={styles.title}>
        Your room is ready
      </Text>
      <Text style={styles.intro}>Share the room ID or the link. Start when everyone’s in.</Text>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showPeople }}
        accessibilityLabel={`${people}. ${showPeople ? 'Hide list' : 'Show list'}`}
        onPress={() => setShowPeople((v) => !v)}
        style={({ pressed }) => [styles.peopleToggle, pressed && styles.pressed]}
      >
        <Text style={styles.peopleCount}>{people}</Text>
        <Text style={styles.peopleAction}>{showPeople ? 'Hide ▴' : 'View ▾'}</Text>
      </Pressable>
      {showPeople && (
        <View style={styles.people}>
          <ParticipantList roster={room.roster} meId={me?.id} textColor={colors.brown} />
        </View>
      )}
      {count === 1 && <Text style={styles.waiting}>Waiting for people to join. They’ll appear here.</Text>}

      <View style={styles.idCard}>
        <View style={styles.idText}>
          <Text style={styles.idLabel}>ROOM ID</Text>
          <Text style={styles.idValue} accessibilityLabel={`Room ID ${room.code.split('').join(' ')}`}>
            {formatCode(room.code)}
          </Text>
        </View>
        <SmallButton
          label={copied === 'code' ? 'Copied!' : 'Copy ID'}
          accessibilityLabel={copied === 'code' ? 'Room ID copied' : 'Copy room ID'}
          onPress={() => copy('code', room.code)}
        />
      </View>

      <Text style={styles.label}>Share link</Text>
      <View style={styles.linkBox}>
        <Text style={styles.linkText} numberOfLines={1}>
          {inviteLink}
        </Text>
        <SmallButton
          filled
          label={copied === 'link' ? 'Copied!' : 'Copy link'}
          accessibilityLabel={copied === 'link' ? 'Link copied' : 'Copy invite link'}
          onPress={() => copy('link', inviteLink)}
        />
      </View>
      <Button title="Share invite…" size="regular" color="white" fullWidth onPress={share} style={styles.share} />

      <Button
        title="Start room"
        size="regular"
        color="orange"
        fullWidth
        onPress={() => openDialog('start')}
        style={styles.start}
        textStyle={styles.startText}
      />
      <Pressable accessibilityRole="button" onPress={() => openDialog('cancel')} style={styles.cancelLink}>
        <Text style={styles.cancelText}>Cancel this room</Text>
      </Pressable>

      <ConfirmDialog
        visible={dialog === 'start'}
        title="Start room?"
        message="Ready to begin? Start the room for everyone who has joined. After this, nobody new can join."
        detail={`ROOM ${formatCode(room.code)}  ·  ${people.toUpperCase()}`}
        confirmLabel="Start room"
        busy={busy}
        error={dialogError}
        onConfirm={confirm}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        visible={dialog === 'cancel'}
        title="Cancel this room?"
        message="Everyone in it will see that it was cancelled. This can’t be undone."
        confirmLabel="Cancel room"
        cancelLabel="Keep room"
        busy={busy}
        error={dialogError}
        onConfirm={confirm}
        onCancel={() => setDialog(null)}
      />
    </Screen>
  );
}

interface SmallButtonProps {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  filled?: boolean;
}

function SmallButton({ label, accessibilityLabel, onPress, filled = false }: SmallButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.small, filled ? styles.smallFilled : styles.smallPlain, pressed && styles.pressed]}
    >
      <Text style={[styles.smallText, { color: filled ? colors.brownDark : colors.brown }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  eyebrow: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.6, color: colors.brown },
  title: { marginTop: spacing.xl, fontFamily: fonts.bold, fontSize: 34, lineHeight: 44, color: colors.orange },
  intro: { marginTop: spacing.sm, fontFamily: fonts.regular, fontSize: 16, lineHeight: 22, color: colors.brown },

  peopleToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    marginTop: spacing.xl,
    paddingHorizontal: spacing.lg,
    borderRadius: 14,
    backgroundColor: colors.creamLight,
  },
  peopleCount: { fontFamily: fonts.semibold, fontSize: 15, color: colors.brown },
  peopleAction: { fontFamily: fonts.semibold, fontSize: 14, color: colors.brown },
  people: { marginTop: spacing.sm },
  waiting: { marginTop: spacing.sm, fontFamily: fonts.regular, fontSize: 13, color: colors.brown },

  idCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xl,
    padding: 20,
    borderRadius: 16,
    backgroundColor: colors.creamLight,
  },
  idText: { flex: 1 },
  idLabel: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1, color: colors.brown },
  idValue: { marginTop: spacing.xs, fontFamily: fonts.bold, fontSize: 28, letterSpacing: 3, color: colors.orange },

  label: { marginTop: spacing.xl, fontFamily: fonts.semibold, fontSize: 15, color: colors.brown },
  linkBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 56,
    marginTop: spacing.sm,
    padding: 5,
    paddingLeft: 15,
    borderWidth: 1,
    borderColor: colors.brownDeep,
    borderRadius: 14,
    backgroundColor: colors.white,
  },
  linkText: { flex: 1, fontFamily: fonts.regular, fontSize: 13, color: colors.brown },
  share: { marginTop: spacing.md },

  small: { minHeight: 44, paddingHorizontal: spacing.lg, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  smallPlain: { backgroundColor: colors.white },
  smallFilled: { backgroundColor: colors.orange },
  smallText: { fontFamily: fonts.semibold, fontSize: 14 },

  start: { marginTop: spacing.xxl },
  startText: { color: colors.brownDark },
  cancelLink: { alignSelf: 'center', marginTop: spacing.sm, padding: spacing.md },
  cancelText: { fontFamily: fonts.medium, fontSize: 14, color: colors.brown, textDecorationLine: 'underline' },
  pressed: { opacity: 0.85 },
});