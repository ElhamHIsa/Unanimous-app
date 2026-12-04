// Profile tab: who you're signed in as, and log out.
import { StyleSheet, Text, View } from 'react-native';
import { useSession } from '@/auth/SessionProvider';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import Screen from '@/components/Screen';
import { colors, fonts, spacing } from '@/constants/theme';

export default function ProfileScreen() {
  const { user, signOut } = useSession();
  if (!user) return null;

  return (
    <Screen tone="cream">
      <Text style={styles.eyebrow}>YOUR PROFILE</Text>

      <View style={styles.identity}>
        <Avatar name={user.displayName} size={64} />
        <View style={styles.identityText}>
          <Text accessibilityRole="header" style={styles.name}>
            {user.displayName}
          </Text>
          <Text style={styles.handle}>{user.isGuest ? 'Guest account' : `@${user.username}`}</Text>
        </View>
      </View>

      {user.isGuest && (
        <View style={styles.note}>
          <Text style={styles.noteText}>
            Guest accounts aren’t saved. When you log out, your rooms go with it. Create an account to keep your
            history.
          </Text>
        </View>
      )}

      <Button title="Log out" size="regular" fullWidth onPress={signOut} style={styles.logout} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.4, color: colors.brown },
  identity: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.xl },
  identityText: { flex: 1 },
  name: { fontFamily: fonts.semibold, fontSize: 28, color: colors.orange },
  handle: { marginTop: 2, fontFamily: fonts.regular, fontSize: 15, color: colors.brown },
  note: { marginTop: spacing.xl, padding: spacing.lg, borderRadius: 14, backgroundColor: colors.creamLight },
  noteText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.brown },
  logout: { marginTop: spacing.xxl },
});