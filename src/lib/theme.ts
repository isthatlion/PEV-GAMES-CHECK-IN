/*
 * Branding matched to eriderracing.ca / The Mini PEV Games:
 * near-black backgrounds, racing red, Bebas Neue headlines, Barlow body text, square corners.
 */
export const colors = {
  bg: '#0A0A0D', // page
  section: '#0D0D11', // tab bar, table headers
  card: '#111116', // cards
  field: '#17171D', // inputs, chips
  line: 'rgba(255,255,255,0.12)', // card borders / dividers
  lineStrong: 'rgba(255,255,255,0.22)',
  ink: '#F2F0EE', // main text
  text2: '#D8D4D0', // body copy
  muted: '#9A958F', // secondary text
  placeholder: '#6B6762',
  brand: '#E10600', // buttons
  brandBright: '#FF3B30', // accents, headline highlights
  brandInk: '#FF3B30',
  brandGlow: 'rgba(225,6,0,0.55)',
  ok: '#34D399',
  okSolid: '#15803D',
  okBg: 'rgba(52,211,153,0.14)',
  bad: '#FF5A4F',
  badBg: 'rgba(255,59,48,0.14)',
  warn: '#FBBF24',
  todoBg: 'rgba(255,255,255,0.07)',
  noteBg: 'rgba(251,191,36,0.12)',
  vip: '#F5C542', // VIP guests (gold)
  vipBg: 'rgba(245,197,66,0.14)',
};

export const roleColors: Record<string, { bg: string; fg: string }> = {
  racer: { bg: 'rgba(255,59,48,0.16)', fg: '#FF7A70' },
  volunteer: { bg: 'rgba(99,102,241,0.2)', fg: '#A5A8FF' },
  staff: { bg: 'rgba(250,204,21,0.15)', fg: '#FACC15' },
  spectator: { bg: 'rgba(255,255,255,0.09)', fg: '#D8D4D0' },
};

/** Font families (loaded in src/app/_layout.tsx). Use these instead of fontWeight. */
export const font = {
  display: 'BebasNeue_400Regular',
  body: 'Barlow_400Regular',
  medium: 'Barlow_500Medium',
  semibold: 'Barlow_600SemiBold',
  bold: 'Barlow_700Bold',
};

export const radius = 2;
export const maxWidth = 980;

// Copied from eriderracing.ca/assets so they show even without internet at the venue.
export const logos = {
  games: require('../../assets/brand/mini-pev-games-logo.png'), // 1036 × 912
  erider: require('../../assets/brand/erider-racing-logo.png'), // 1489 × 316
};

/** Shared look for the top bars (stack and tabs). */
export const navHeader = {
  headerStyle: { backgroundColor: colors.bg },
  headerTintColor: colors.brandBright,
  headerTitleStyle: { color: colors.ink, fontFamily: font.display, fontSize: 24 },
  headerShadowVisible: false,
} as const;
