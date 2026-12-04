// Onboarding stack: welcome (landing) first, then login / signup.
// Screens draw their own back button and title (as in Figma), so the native header is off.
import { Stack } from 'expo-router';
import { colors } from '@/constants/theme';

// SDK 58: `anchor` keeps welcome underneath when /login or /signup is opened directly.
export const unstable_settings = { anchor: 'welcome' };

export default function AuthLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.cream } }} />;
}