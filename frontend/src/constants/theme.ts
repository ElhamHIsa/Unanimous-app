// Design tokens. Colors and sizes are the exact values from the Figma file.

export const colors = {
  cream: '#EAE2B7', // landing page background
  navy: '#003049', // main text, primary buttons
  orange: '#F77F00', // accent buttons, back arrow
  yellow: '#FFC14B', // background of the in-app screens
  creamLight: '#F7F2D9',
  sky: '#DEF4FF', // info cards (e.g. "Host is prompting")
  red: '#D62828', // reject
  green: '#2A9D5C', // accept
  white: '#FFFFFF',
  borderSoft: '#E6E1ED',
  navyMuted: '#5C7A8A', // inactive tab icons, secondary text

  // Create Account screen (navy background), from Figma
  mutedOnNavy: '#B2C9D4',
  inputOnNavy: '#0B3B52',
  borderOnNavy: '#396377',
  // Error text: darker than `red` so it stays readable on yellow; lighter version for navy
  errorText: '#9B1C1C',
  errorOnNavy: '#FFB4A9',

  // Rooms screens (cream background), from Figma
  brown: '#894A07', // body text on cream
  brownDeep: '#80490E', // "Create room" card, selected option
  brownMuted: '#8C6A45', // placeholders on white inputs
  ivory: '#FAF7E8', // text on brownDeep
  tile: '#E8DFC0', // initials tiles in room lists
  creamBorder: '#CEC7A3', // dividers and card borders on cream
  inputBorder: '#DDE0E1', // input border on cream screens

  // Room screens, from Figma
  brownDark: '#422400', // text on orange buttons (readable, unlike white)
  backdrop: 'rgba(38, 23, 3, 0.44)', // behind pop-ups
  badge: '#F0F2F1', // "Host" / "You" badges
  composerBorder: '#D9DDD3', // chat message box

  // Swiping, from Figma
  accept: '#0DC215', // accept green on navy
  acceptDark: '#1B6E1F', // accept green on light backgrounds (readable)
  acceptTint: '#EAF4E4', // accept button / "Accepted" panel background
  reject: '#F13311', // reject arrow on its light circle
  rejectTint: '#FBE9E4', // reject button background
} as const;

export const fonts = {
  // Landing page fonts (loaded in src/app/(auth)/welcome.tsx).
  logoAI: 'BungeeOutline_400Regular',
  logoDeal: 'PinyonScript_400Regular',
  button: 'JosefinSans_400Regular',
  // App text (loaded in src/app/_layout.tsx). Use these instead of fontWeight:
  // custom fonts need one family per weight on Android.
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const fontSize = { xs: 11, sm: 13, md: 15, lg: 20, xl: 28, xxl: 40 } as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

export const radius = { sm: 12, md: 14, lg: 20, pill: 999 } as const;

export const layout = {
  controlHeight: 56, // buttons and inputs, as in Figma
  maxContentWidth: 480, // phone-width column, centered on big screens
  wideContentWidth: 960, // screens that use two columns on desktop
  desktopBreakpoint: 768,
  smallPhoneBreakpoint: 360,
} as const;