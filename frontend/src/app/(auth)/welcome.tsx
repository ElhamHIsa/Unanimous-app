// Landing page. Animation: cream background -> "AI" writes in -> "Deal" flickers
// through fonts until it lands on the script logo font -> Sign Up / Log In appear.
import { AbrilFatface_400Regular } from '@expo-google-fonts/abril-fatface';
import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue';
import { BungeeOutline_400Regular } from '@expo-google-fonts/bungee-outline';
import { JosefinSans_400Regular } from '@expo-google-fonts/josefin-sans';
import { Lobster_400Regular } from '@expo-google-fonts/lobster';
import { Monoton_400Regular } from '@expo-google-fonts/monoton';
import { Pacifico_400Regular } from '@expo-google-fonts/pacifico';
import { PermanentMarker_400Regular } from '@expo-google-fonts/permanent-marker';
import { PinyonScript_400Regular } from '@expo-google-fonts/pinyon-script';
import { PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display';
import { PressStart2P_400Regular } from '@expo-google-fonts/press-start-2p';
import { SpecialElite_400Regular } from '@expo-google-fonts/special-elite';
import { useFonts } from 'expo-font';
import { Link, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { errorMessage } from '@/api/client';
import { useSession } from '@/auth/SessionProvider';
import { Button } from '@/components/Button';
import { colors, fonts } from '@/constants/theme';

// Fonts "Deal" flickers through before settling on fonts.logoDeal.
const CYCLE_FONTS = [
  'BebasNeue_400Regular',
  'PressStart2P_400Regular',
  'Lobster_400Regular',
  'Monoton_400Regular',
  'PlayfairDisplay_700Bold',
  'PermanentMarker_400Regular',
  'SpecialElite_400Regular',
  'AbrilFatface_400Regular',
  'Pacifico_400Regular',
];

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const play = (animation: Animated.CompositeAnimation) =>
  new Promise<void>((resolve) => animation.start(() => resolve()));

export default function WelcomeScreen() {
  const [fontsLoaded] = useFonts({
    AbrilFatface_400Regular,
    BebasNeue_400Regular,
    BungeeOutline_400Regular,
    JosefinSans_400Regular,
    Lobster_400Regular,
    Monoton_400Regular,
    Pacifico_400Regular,
    PermanentMarker_400Regular,
    PinyonScript_400Regular,
    PlayfairDisplay_700Bold,
    PressStart2P_400Regular,
    SpecialElite_400Regular,
  });

  // useState (not useRef) so the values are created once and are safe to read while rendering.
  const [aiReveal] = useState(() => new Animated.Value(0)); // 0 = hidden, 1 = fully written
  const [signUpIn] = useState(() => new Animated.Value(0));
  const [logInIn] = useState(() => new Animated.Value(0));
  const [dealFont, setDealFont] = useState<string | null>(null); // null = not shown yet
  const [buttonsReady, setButtonsReady] = useState(false);
  const { continueAsGuest } = useSession();
  const [guestBusy, setGuestBusy] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);

  // Success needs no navigation: the root layout sees you're signed in and opens Rooms.
  const handleGuest = async () => {
    setGuestError(null);
    setGuestBusy(true);
    try {
      await continueAsGuest();
    } catch (error) {
      setGuestError(errorMessage(error));
      setGuestBusy(false);
    }
  };

  useEffect(() => {
    if (!fontsLoaded) return; // the screen is just the cream background until fonts load
    let cancelled = false;

    const run = async () => {
      // Skip the animation for people who have Reduce Motion turned on.
      if (await AccessibilityInfo.isReduceMotionEnabled()) {
        aiReveal.setValue(1);
        signUpIn.setValue(1);
        logInIn.setValue(1);
        setDealFont(fonts.logoDeal);
        setButtonsReady(true);
        return;
      }

      // 1. Background only
      await wait(500);
      if (cancelled) return;

      // 2. "AI" is written in, left to right
      await play(Animated.timing(aiReveal, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }));

      // 3. "Deal" flickers through fonts, slowing down, then lands on the logo font
      for (let i = 0; i < CYCLE_FONTS.length; i++) {
        if (cancelled) return;
        setDealFont(CYCLE_FONTS[i]);
        await wait(70 + i * 18);
      }
      if (cancelled) return;
      setDealFont(fonts.logoDeal);
      await wait(450);
      if (cancelled) return;

      // 4. Buttons appear
      setButtonsReady(true);
      const rise = (value: Animated.Value) =>
        Animated.timing(value, { toValue: 1, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: true });
      Animated.stagger(150, [rise(signUpIn), rise(logInIn)]).start();
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [fontsLoaded, aiReveal, signUpIn, logInIn]);

  if (!fontsLoaded) return <View style={styles.screen} />;

  const appear = (value: Animated.Value) => ({
    opacity: value,
    transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }],
  });

  return (
    <View style={styles.screen}>
      <View style={styles.logo} accessible accessibilityRole="header" accessibilityLabel="AI Deal">
        <View>
          <Text style={styles.ai}>AI</Text>
          {/* A cream cover that slides off to the right, revealing "AI" as if being written */}
          <Animated.View
            style={[
              styles.aiCover,
              { left: aiReveal.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
            ]}
          />
        </View>
        <View style={styles.dealBox}>
          {dealFont && (
            <Text numberOfLines={1} style={[styles.deal, { fontFamily: dealFont }]}>
              Deal
            </Text>
          )}
        </View>
      </View>

      <View style={styles.buttons} pointerEvents={buttonsReady ? 'auto' : 'none'}>
        <Animated.View style={appear(signUpIn)}>
          <Button title="Sign Up" color="navy" onPress={() => router.push('/signup')} />
        </Animated.View>
        <Animated.View style={appear(logInIn)}>
          <Button title="Log In" color="orange" onPress={() => router.push('/login')} />
        </Animated.View>
        <Animated.View style={[appear(logInIn), styles.guest]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Continue as a guest. No account needed."
            accessibilityState={{ busy: guestBusy }}
            disabled={guestBusy}
            onPress={handleGuest}
            hitSlop={8}
            style={({ pressed }) => [styles.guestButton, pressed && styles.pressed]}
          >
            {guestBusy ? <ActivityIndicator color={colors.navy} /> : <Text style={styles.guestText}>Continue as a guest</Text>}
          </Pressable>
          <Text style={styles.guestNote}>No account needed. You can create one later.</Text>
          {guestError && (
            <Text style={styles.guestError} accessibilityLiveRegion="assertive">
              {guestError}
            </Text>
          )}
        </Animated.View>
      </View>

      <View style={styles.footer}>
        <Link href="/about" style={styles.footerLink}>About</Link>
        <Link href="/team" style={styles.footerLink}>Meet the team</Link>
        <Link href="/contact" style={styles.footerLink}>Contact</Link>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 56,
  },
  // No fixed height: these decorative fonts draw below their own line box,
  // and Android clips text to its box, which cut off the bottom of the logo.
  logo: { flexDirection: 'row', alignItems: 'center', minHeight: 90 },
  ai: { fontFamily: fonts.logoAI, fontSize: 64, lineHeight: 84, color: colors.orange },
  aiCover: { position: 'absolute', top: 0, bottom: 0, right: -4, backgroundColor: colors.cream },
  // Fixed width so "AI" doesn't jump around while "Deal" changes fonts
  dealBox: { width: 150, marginLeft: -6, justifyContent: 'center', overflow: 'visible' },
  // Extra line height and padding so the script font's tails and swashes have room on Android.
  deal: { fontSize: 56, lineHeight: 84, paddingBottom: 12, paddingHorizontal: 4, color: colors.navy },
  buttons: { gap: 28, alignItems: 'center' },
  guest: { alignItems: 'center', gap: 6 },
  guestButton: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' },
  guestText: { fontFamily: fonts.button, fontSize: 18, color: colors.navy, textDecorationLine: 'underline' },
  guestNote: { fontFamily: fonts.regular, fontSize: 13, color: colors.navy },
  guestError: { maxWidth: 300, fontFamily: fonts.medium, fontSize: 13, color: colors.errorText, textAlign: 'center' },
  pressed: { opacity: 0.7 },
  footer: { position: 'absolute', bottom: 32, flexDirection: 'row', gap: 20 },
  footerLink: { fontFamily: fonts.medium, fontSize: 14, color: colors.navy, textDecorationLine: 'underline' },
});
