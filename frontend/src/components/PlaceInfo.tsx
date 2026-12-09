// Pieces for showing an option's real place: the photo (with the photographer credit Google
// requires next to it) and a row of facts: price, distance from you, rating.
import { Image, Linking, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { OptionPlace } from '@/api/types';
import { colors, fonts, spacing } from '@/constants/theme';
import { useDeviceLocation } from '@/hooks/useDeviceLocation';
import { formatDistance } from '@/room/distance';

interface PlacePhotoProps {
  place: OptionPlace;
  height: number;
  style?: StyleProp<ViewStyle>;
  linkCredit?: boolean; // make the credit a link (not on the swipe card, where taps are drags)
  children?: React.ReactNode; // overlays, e.g. the ACCEPT / REJECT stamps
  creditAt?: 'top' | 'bottom'; // top when text is laid over the bottom of the photo
}

export function PlacePhoto({ place, height, style, linkCredit = false, children, creditAt = 'bottom' }: PlacePhotoProps) {
  if (!place.photoUrl) return null;
  const author = place.photoAuthor;
  return (
    <View style={[{ height }, styles.photoBox, style]}>
      <Image
        source={{ uri: place.photoUrl }}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        accessibilityLabel={`Photo of ${place.name}`}
      />
      {children}
      {author && (
        <Text
          style={[styles.credit, creditAt === 'top' ? styles.creditTop : styles.creditBottom]}
          numberOfLines={1}
          accessibilityRole={linkCredit ? 'link' : undefined}
          onPress={linkCredit ? () => Linking.openURL(author.profileUrl) : undefined}
        >
          Photo: {author.name}
        </Text>
      )}
    </View>
  );
}

interface PlaceFactsProps {
  place: OptionPlace | null | undefined;
  tone?: 'light' | 'dark' | 'photo'; // dark = on a navy background, photo = over a photo
}

/** "$10–20 · 1.2 mi away · ★ 4.6". Distance only appears if this phone shared its location. */
export function PlaceFacts({ place, tone = 'light' }: PlaceFactsProps) {
  const { coords } = useDeviceLocation();
  if (!place) return null;

  const facts = [
    place.price,
    formatDistance(coords, place.location),
    place.rating !== null ? `★ ${place.rating.toFixed(1)}` : null,
  ].filter((fact): fact is string => !!fact);
  if (facts.length === 0) return null;

  const dark = tone !== 'light';
  return (
    <View style={styles.facts}>
      {facts.map((fact) => (
        <View key={fact} style={[styles.chip, tone === 'photo' ? styles.chipPhoto : dark ? styles.chipDark : styles.chipLight]}>
          <Text style={[styles.chipText, { color: dark ? colors.white : colors.navy }]}>{fact}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  photoBox: { overflow: 'hidden', backgroundColor: colors.sky },
  credit: {
    position: 'absolute',
    right: spacing.sm,
    maxWidth: '70%',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    color: colors.white,
    fontFamily: fonts.regular,
    fontSize: 11,
  },
  creditTop: { top: spacing.sm },
  creditBottom: { bottom: spacing.sm },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  chipLight: { backgroundColor: colors.sky },
  chipDark: { backgroundColor: colors.borderOnNavy },
  chipPhoto: { backgroundColor: 'rgba(255, 255, 255, 0.2)' },
  chipText: { fontFamily: fonts.semibold, fontSize: 13 },
});
