// Bottom tab bar layout
import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { colors, fonts } from '@/constants/theme';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.navy,
        tabBarInactiveTintColor: colors.navyMuted,
        tabBarStyle: { backgroundColor: colors.creamLight, borderTopColor: colors.borderSoft },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 12 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Rooms',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name="people" size={size} color={focused ? colors.navy : colors.navyMuted} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused, size }) => (
            <Ionicons name="person-circle" size={size} color={focused ? colors.navy : colors.navyMuted} />
          ),
        }}
      />
    </Tabs>
  );
}