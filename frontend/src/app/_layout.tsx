// Root layout: loads the app font, provides the session, and guards routes.
// Signed-out users only see (auth), which opens on the welcome/landing screen.
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SessionProvider, useSession } from '@/auth/SessionProvider';
import { CenteredMessage } from '@/components/CenteredMessage';
import { colors } from '@/constants/theme';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  // Wait for the font (or a font error, so the app never gets stuck on a blank screen).
  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <SessionProvider>
        <RootNavigator />
        <StatusBar style="dark" />
      </SessionProvider>
    </SafeAreaProvider>
  );
}

function RootNavigator() {
  const { isLoading, isSignedIn, user, status, sessionError, revalidate } = useSession();

  // Don't pick a screen until we know whether a saved session exists (avoids a flash of Welcome).
  if (isLoading) return <CenteredMessage message="Checking your session…" loading />;
  if (status === 'error') {
    return <CenteredMessage title="Couldn't check your session" message={sessionError!} actionLabel="Retry" onAction={revalidate} />;
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.cream } }}>
      {/* Signed in only; anyone else is sent to the landing page */}
      <Stack.Protected guard={isSignedIn} redirectTo="/welcome">
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="room" />
        <Stack.Screen name="account" />
      </Stack.Protected>

      {/* Signed out only; signing in moves you to the Rooms tab */}
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={!isSignedIn || !!user?.isGuest}>
        <Stack.Screen name="verify" />
      </Stack.Protected>
    </Stack>
  );
}