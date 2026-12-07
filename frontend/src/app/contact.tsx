// Contact page: a short form that opens the person's email app with the message filled in,
// plus other ways to reach the team. (No backend needed.)
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { InfoPage, InfoSection } from '@/components/InfoPage';
import { TextField } from '@/components/TextField';
import { CONTACT_EMAIL, ISSUES_URL } from '@/constants/team';
import { colors, fonts, spacing } from '@/constants/theme';

export default function ContactScreen() {
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string>();
  const [status, setStatus] = useState<string | null>(null);

  const send = async () => {
    const body = message.trim();
    if (!body) {
      setError('Write a message first.');
      return;
    }
    const subject = `Unanimous feedback${name.trim() ? ` from ${name.trim()}` : ''}`;
    const url = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    try {
      await Linking.openURL(url);
      setStatus('Your email app should open with your message ready. Just press send.');
    } catch {
      setStatus(`We couldn’t open an email app. You can write to us at ${CONTACT_EMAIL}.`);
    }
  };

  return (
    <InfoPage
      current="contact"
      eyebrow="CONTACT"
      title="Get in touch"
      intro="Found a bug, have an idea, or want to tell us how your last group plan went? We’d love to hear it."
    >
      <InfoSection title="Send us a message">
        <TextField tone="cream" label="Your name (optional)" placeholder="Your name" value={name} onChangeText={setName} autoComplete="name" />
        <TextField
          tone="cream"
          label="Message"
          placeholder="What’s on your mind?"
          multiline
          maxLength={1000}
          value={message}
          onChangeText={(value) => {
            setMessage(value);
            setError(undefined);
          }}
          hint="This opens your email app with the message filled in."
          error={error}
        />
        <Button title="Send message" size="regular" color="orange" fullWidth onPress={send} textStyle={styles.sendText} />
        {status && (
          <Text style={styles.status} accessibilityLiveRegion="polite">
            {status}
          </Text>
        )}
      </InfoSection>

      <InfoSection title="Other ways to reach us">
        <ContactRow label="Email" value={CONTACT_EMAIL} onPress={() => Linking.openURL(`mailto:${CONTACT_EMAIL}`)} />
        <ContactRow label="Report a bug" value="Open an issue on GitHub" onPress={() => Linking.openURL(ISSUES_URL)} />
      </InfoSection>
    </InfoPage>
  );
}

function ContactRow({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${label}: ${value}`}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}  ↗</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  sendText: { color: colors.brownDark },
  status: { fontFamily: fonts.medium, fontSize: 14, lineHeight: 20, color: colors.brown },
  row: { padding: spacing.lg, borderRadius: 14, backgroundColor: colors.creamLight },
  pressed: { opacity: 0.8 },
  rowLabel: { fontFamily: fonts.semibold, fontSize: 12, letterSpacing: 0.5, color: colors.brownMuted },
  rowValue: { marginTop: spacing.xs, fontFamily: fonts.semibold, fontSize: 16, color: colors.brown },
});