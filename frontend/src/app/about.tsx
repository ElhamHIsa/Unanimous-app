// About page: what Unanimous is and how it works.
import { StyleSheet, Text, View } from 'react-native';
import { InfoPage, InfoSection, Paragraph } from '@/components/InfoPage';
import { colors, fonts, spacing } from '@/constants/theme';

const STEPS = [
  {
    title: 'Ask for ideas',
    text: 'The host tells the planning assistant what the group wants, like “something outdoors this Saturday, not too expensive.” It finds real places nearby, with prices, ratings and photos.',
  },
  {
    title: 'Everyone swipes',
    text: 'Each person swipes privately: right on what they’d do, left on what they wouldn’t. A left swipe can include a quick reason, like “too expensive.”',
  },
  {
    title: 'The room decides',
    text: 'In a Unanimous room, an option wins when everyone said yes. In a Majority room, the most yeses win. No agreement? The group gets a new round of ideas that answer what held people back.',
  },
];

export default function AboutScreen() {
  return (
    <InfoPage
      current="about"
      eyebrow="ABOUT UNANIMOUS"
      title="Group plans, settled together."
      intro="Making plans with a group usually stalls: someone searches, pastes options into the chat, and the conversation dies with nothing decided. Unanimous turns that into a few swipes."
    >
      <InfoSection title="How it works">
        {STEPS.map((step, index) => (
          <View key={step.title} style={styles.step}>
            <View style={styles.number}>
              <Text style={styles.numberText}>{index + 1}</Text>
            </View>
            <View style={styles.stepText}>
              <Text style={styles.stepTitle}>{step.title}</Text>
              <Text style={styles.stepBody}>{step.text}</Text>
            </View>
          </View>
        ))}
      </InfoSection>

      <InfoSection title="Honest, without the awkwardness">
        <Paragraph>
          Your swipes are private. When someone turns an option down, the group can learn why without learning who, so
          the one thing holding everyone back actually gets said.
        </Paragraph>
      </InfoSection>

      <InfoSection title="Who it’s for">
        <Paragraph>
          Friends picking dinner, roommates planning a weekend, a team choosing an outing: any group that’s tired of
          “I’m fine with anything.”
        </Paragraph>
      </InfoSection>

      <InfoSection title="How it’s built">
        <Paragraph>
          Unanimous is our final project for our web programming class. One React Native (Expo) app runs on phones and
          the web, backed by Node.js and PostgreSQL, with Better Auth accounts, a Gemma AI planning assistant and Google
          Places data.
        </Paragraph>
      </InfoSection>
    </InfoPage>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: 'row', gap: spacing.lg, padding: spacing.lg, borderRadius: 16, backgroundColor: colors.creamLight },
  number: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brownDeep,
  },
  numberText: { fontFamily: fonts.bold, fontSize: 16, color: colors.ivory },
  stepText: { flex: 1, gap: spacing.xs },
  stepTitle: { fontFamily: fonts.semibold, fontSize: 17, color: colors.brown },
  stepBody: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 21, color: colors.brown },
});