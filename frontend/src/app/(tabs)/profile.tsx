// Profile tab: who you're signed in as, and log out.
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { useSession } from '@/auth/SessionProvider';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { FormError } from '@/components/FormError';
import Screen from '@/components/Screen';
import { colors, fonts, spacing } from '@/constants/theme';

export default function ProfileScreen() {
  const { sessionId } = useSession();
  return <Profile key={sessionId} />;
}

function Profile() {
  const { user, signOut } = useSession();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!user) return null;

  const logout = async () => {
    setError(null);
    setBusy(true);
    try {
      await signOut();
    } catch (reason) {
      setError(errorMessage(reason));
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen tone="cream">
      <Text style={styles.eyebrow}>YOUR PROFILE</Text>

      <View style={styles.identity}>
        <Avatar name={user.displayName} size={64} />
        <View style={styles.identityText}>
          <Text accessibilityRole="header" style={styles.name}>
            {user.displayName}
          </Text>
          <Text style={styles.handle}>{user.isGuest ? 'Guest account' : user.email}</Text>
        </View>
      </View>

      {user.isGuest && (
        <View style={styles.note}>
          <Text style={styles.noteText}>
            Create an account to keep access to your guest rooms and votes.
          </Text>
          <Button title="Create account" size="regular" onPress={() => router.push('/account/upgrade')} />
          <Button title="Log in or finish verification" color="white" size="regular" onPress={() => router.push('/account/switch')} />
        </View>
      )}

      {error && <FormError message={error} />}
      <View style={styles.more}>
        <Text style={styles.moreTitle}>More</Text>
        <Link href="/about" style={styles.moreLink}>About Unanimous</Link>
        <Link href="/team" style={styles.moreLink}>Meet the team</Link>
        <Link href="/contact" style={styles.moreLink}>Contact us</Link>
      </View>
      <Button title="Log out" size="regular" fullWidth loading={busy} onPress={user.isGuest ? () => setConfirming(true) : logout} style={styles.logout} />
      {user.isGuest && <ConfirmDialog visible={confirming} title="Log out as a guest?"
        message="You may lose access to your guest rooms. To keep them, create an account, verify your email and log in here first."
        confirmLabel="Log out" busy={busy} onConfirm={logout} onCancel={() => setConfirming(false)} />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.4, color: colors.brown },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.xl },
  identityText: { flex: 1 },
  name: { fontFamily: fonts.semibold, fontSize: 28, color: colors.orange },
  handle: { marginTop: 2, fontFamily: fonts.regular, fontSize: 15, color: colors.brown },
  note: { marginTop: spacing.xl, gap: spacing.md, padding: spacing.lg, borderRadius: 14, backgroundColor: colors.creamLight },
  noteText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.brown },
  logout: { marginTop: spacing.xxl },
  more: { marginTop: spacing.xxl, gap: spacing.md },
  moreTitle: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.4, color: colors.brown },
  moreLink: { fontFamily: fonts.semibold, fontSize: 16, color: colors.brown, textDecorationLine: 'underline' },
});