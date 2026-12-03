// Design tokens, picked from the landing page mockup.

export const colors = {
  cream: '#E9E1BD', // app background
  navy: '#22405A',
  orange: '#E8913A',
  white: '#FFFFFF',
} as const;

// Font family names, as registered with useFonts() in src/app/(auth)/welcome.tsx.
// Placeholders matched by eye: swap for the exact fonts from the Figma file.
export const fonts = {
  logoAI: 'BungeeOutline_400Regular',
  logoDeal: 'PinyonScript_400Regular',
  button: 'JosefinSans_400Regular',
} as const;
