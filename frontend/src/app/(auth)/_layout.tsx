// Onboarding stack: welcome (landing) first, then login / signup.
import { Stack } from 'expo-router';
import { colors } from '@/constants/theme';

// Always open on the welcome/landing screen.
export const unstable_settings = { initialRouteName: 'welcome' };

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: colors.cream } }}>
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="signup" options={{ title: 'Create account' }} />
      <Stack.Screen name="login" options={{ title: 'Log in' }} />
    </Stack>
  );
}
