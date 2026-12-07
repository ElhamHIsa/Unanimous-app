// Meet the team: who built Unanimous (edit the list in constants/team.ts).
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { InfoPage } from '@/components/InfoPage';
import { REPO_URL, TEAM } from '@/constants/team';
import { colors, fonts, spacing } from '@/constants/theme';

export default function TeamScreen() {
  return (
    <InfoPage
      current="team"
      eyebrow="MEET THE TEAM"
      title="The people behind Unanimous"
      intro={`${TEAM.length} students who got tired of group chats that never decide anything.`}
    >
      <View style={styles.list}>
        {TEAM.map((member) => (
          <View
            key={member.name}
            style={styles.card}
            accessible
            accessibilityLabel={`${member.name}, ${member.role}. ${member.blurb}`}
          >
            <Avatar name={member.name} size={56} />
            <View style={styles.cardText}>
              <Text style={styles.name}>{member.name}</Text>
              <Text style={styles.role}>{member.role}</Text>
              <Text style={styles.blurb}>{member.blurb}</Text>
            </View>
          </View>
        ))}
      </View>

      <Button
        title="See our code on GitHub"
        size="regular"
        color="white"
        fullWidth
        onPress={() => Linking.openURL(REPO_URL)}
      />
    </InfoPage>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: 16,
    backgroundColor: colors.creamLight,
  },
  cardText: { flex: 1 },
  name: { fontFamily: fonts.semibold, fontSize: 18, color: colors.brown },
  role: { marginTop: 2, fontFamily: fonts.semibold, fontSize: 13, letterSpacing: 0.5, color: colors.brownMuted },
  blurb: { marginTop: spacing.sm, fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.brown },
});