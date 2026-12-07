// Everything about one option (Figma "Option - Scrollable Details Overlay").
// <OptionDetails> is the content; <OptionDetailsSheet> shows it as a sheet that slides up from the bottom.
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RoomOption } from '@/api/types';
import { Button } from '@/components/Button';
import { PlaceFacts, PlacePhoto } from '@/components/PlaceInfo';
import { colors, fonts, spacing } from '@/constants/theme';
import { useResponsive } from '@/hooks/useResponsive';

interface OptionDetailsProps {
  option: RoomOption;
  rule: string; // how the room decides
  status?: 'accepted' | 'rejected'; // your vote, if you've cast one
}

export function OptionDetails({ option, rule, status }: OptionDetailsProps) {
  const place = option.place;
  return (
    <View>
      {place && <PlacePhoto place={place} height={220} linkCredit style={styles.photo} />}
      <Text style={styles.eyebrow}>MORE DETAILS</Text>
      <Text accessibilityRole="header" style={styles.title}>
        {option.title}
      </Text>
      {place && (
        <View style={styles.placeInfo}>
          <PlaceFacts place={place} />
          {!!place.address && <Text style={styles.address}>{place.address}</Text>}
          {place.mapsUrl && (
            <Button
              title="Open in Google Maps"
              size="regular"
              color="white"
              onPress={() => Linking.openURL(place.mapsUrl!)}
            />
          )}
        </View>
      )}
      {status && (
        <View style={[styles.status, status === 'accepted' ? styles.statusAccepted : styles.statusRejected]}>
          <Text style={[styles.statusText, { color: status === 'accepted' ? colors.acceptDark : colors.errorText }]}>
            {status === 'accepted' ? '✓ You accepted this' : '✕ You rejected this'}
          </Text>
        </View>
      )}

      <View style={styles.divider} />
      <Text style={styles.section}>About this option</Text>
      <Text style={styles.body}>{option.details}</Text>

      {place?.description && (
        <>
          <View style={styles.divider} />
          <Text style={styles.section}>About {place.name}</Text>
          <Text style={styles.body}>{place.description}</Text>
          {place.descriptionIsAiGenerated && <Text style={styles.source}>Summarized with Gemini</Text>}
        </>
      )}
      {place?.reviewSummary && (
        <>
          <View style={styles.divider} />
          <Text style={styles.section}>What people say</Text>
          <Text style={styles.body}>{place.reviewSummary}</Text>
          <Text style={styles.source}>Summarized with Gemini</Text>
        </>
      )}

      <View style={styles.divider} />
      <Text style={styles.section}>How this room decides</Text>
      <Text style={styles.body}>{rule}</Text>
    </View>
  );
}

interface OptionDetailsSheetProps {
  visible: boolean;
  option: RoomOption | null;
  rule: string;
  status?: 'accepted' | 'rejected';
  onClose: () => void;
}

export function OptionDetailsSheet({ visible, option, rule, status, onClose }: OptionDetailsSheetProps) {
  const { isDesktop } = useResponsive();
  const insets = useSafeAreaInsets();

  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.backdrop, isDesktop && styles.backdropDesktop]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close details" />

        <View style={[styles.sheet, isDesktop && styles.sheetDesktop]} accessibilityViewIsModal>
          {!isDesktop && <View style={styles.handle} />}
          <View style={styles.sheetHeader}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close details"
              onPress={onClose}
              hitSlop={8}
              style={({ pressed }) => [styles.close, pressed && styles.pressed]}
            >
              <Text style={styles.closeText}>✕</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.sheetContent}>
            {option && <OptionDetails option={option} rule={rule} status={status} />}
          </ScrollView>

          <View style={[styles.sheetFooter, { paddingBottom: spacing.xl + insets.bottom }]}>
            <Button title="Back to big picture" size="regular" fullWidth onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  photo: { marginBottom: spacing.lg, borderRadius: 16 },
  placeInfo: { gap: spacing.md, marginTop: spacing.md },
  address: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.navy },
  source: { marginTop: spacing.xs, fontFamily: fonts.regular, fontSize: 12, color: colors.navyMuted },
  eyebrow: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.2, color: colors.navy },
  title: { marginTop: spacing.xs, fontFamily: fonts.bold, fontSize: 28, lineHeight: 36, color: colors.navy },
  status: { alignSelf: 'flex-start', marginTop: spacing.md, paddingHorizontal: spacing.md, paddingVertical: 6, borderRadius: 14 },
  statusAccepted: { backgroundColor: colors.acceptTint },
  statusRejected: { backgroundColor: colors.rejectTint },
  statusText: { fontFamily: fonts.semibold, fontSize: 13 },
  divider: { height: 1, marginVertical: 20, backgroundColor: colors.white },
  section: { fontFamily: fonts.semibold, fontSize: 20, color: colors.navy },
  body: { marginTop: spacing.sm, fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: colors.navy },

  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.backdrop },
  backdropDesktop: { justifyContent: 'center', alignItems: 'center', padding: spacing.xxl },
  sheet: { maxHeight: '85%', borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.sky },
  sheetDesktop: { width: '100%', maxWidth: 520, borderRadius: 24 },
  handle: { alignSelf: 'center', width: 40, height: 5, marginTop: 10, borderRadius: 3, backgroundColor: colors.navyMuted },
  sheetHeader: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: spacing.xl, paddingTop: spacing.sm },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  closeText: { fontSize: 18, color: colors.navy },
  pressed: { opacity: 0.8 },
  sheetContent: { paddingHorizontal: spacing.xl, paddingBottom: spacing.lg },
  sheetFooter: { paddingHorizontal: spacing.xl, paddingTop: spacing.md },
});