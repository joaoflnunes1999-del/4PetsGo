/**
 * 4PetsGo design tokens — the single source of truth for the visual identity.
 * Never hard-code a colour, font size, spacing or radius in a screen: import from `@/theme`.
 */

/**
 * Brand palette — v5 (29/11/2026): Apple-native redesign, reviewed against Apple's Human Interface
 * Guidelines (apple-design skill). Inspirations: Uber (black primary actions, white space, bold type),
 * Vinted (soft grey pill filters, clean listings), Instagram (white canvas, profile and grid),
 * WhatsApp (chat wallpaper and bubbles).
 * - White canvas and iOS grouped greys; content is the colour.
 * - Black for the ONE primary action per screen and the selected filter/tab.
 * - Pet-care green as the brand accent: links, verified, success, send button.
 * - Warm yellow only for rewards and stars.
 *
 * Contrast on white: ink 900 18.9:1 · ink 500 (secondary text) 5.0:1 · green 700 6.1:1 · red 500 5.6:1.
 * White on ink 900 18.9:1, white on green 700 6.1:1. Ink 400 (3.3:1) is for placeholders and icons only.
 */
export const palette = {
  ink: {
    900: '#111111', // text, primary buttons, selected filter, active tab
    700: '#2C2C2E', // pressed primary
    500: '#6B6B70', // secondary text
    400: '#8E8E93', // placeholders, inactive icons
    300: '#C7C7CC',
    200: '#E5E5EA', // separators, borders
    100: '#F2F2F7', // grouped background, fields, idle chips
    50: '#F9F9FB',
  },
  white: '#FFFFFF',
  green: {
    50: '#EAF6F0', // soft brand surfaces
    100: '#D3EDE0',
    500: '#1E8A63',
    700: '#11704F', // brand green: links, verified, success, send
    800: '#0B5A3F',
  },
  gold: {
    100: '#FFF3DC',
    500: '#F2A900', // stars, Paw Points
    700: '#8A5A00', // text on gold surfaces
  },
  red: { 50: '#FDECEC', 500: '#C8102E' },
  /** Welcome screen ground, tuned to the green welcome logo (white paw and "Go"). */
  sage: '#CDD8C4',
  /** Home screen, from the founder's mock-up (30/11/2026): warm cream ground, terracotta accents. */
  cream: '#F6F1EA',
  /** Showcase "pain" page: a quieter, slightly greyed warm ground before the brand colours arrive. */
  mist: '#E9E5E0',
  terracotta: '#B9674E',
  /** Home banner green (white bold text 4.0:1). */
  leaf: '#5F8A63',
  leafSoft: '#A9C2A5',
  chat: {
    wallpaper: '#EFEAE2', // warm chat background, WhatsApp-style
    own: '#D7F5CC', // my bubbles
  },
} as const;

export const colors = {
  background: palette.white,
  /** iOS grouped background: behind inset cards and lists. */
  groupedBackground: palette.ink[100],
  surface: palette.white,
  surfaceMuted: palette.ink[100],
  field: palette.ink[100],
  border: palette.ink[200],
  text: palette.ink[900],
  textMuted: palette.ink[500],
  textSubtle: palette.ink[400],
  textInverse: palette.white,
  /** The one primary action per screen (black, Uber-style). */
  action: palette.ink[900],
  actionPressed: palette.ink[700],
  /** Brand green: links, icons that carry meaning, positive states. */
  primary: palette.green[700],
  primaryPressed: palette.green[800],
  primarySoft: palette.green[50],
  secondary: palette.green[700],
  brand: palette.green[700],
  brandText: palette.green[700],
  brandTint: palette.green[50],
  brandSurface: palette.green[50],
  /** Welcome / sign-in screen. */
  welcomeBackground: palette.sage,
  wordmark: palette.ink[900],
  /** Selected filter chip and segmented pill: black, white label. */
  selected: palette.ink[900],
  selectedBorder: palette.ink[900],
  selectedText: palette.white,
  accent: palette.gold[500],
  accentStrong: palette.gold[700],
  accentSoft: palette.gold[100],
  success: palette.green[700],
  successSoft: palette.green[50],
  warning: palette.gold[700],
  warningSoft: palette.gold[100],
  danger: palette.red[500],
  dangerSoft: palette.red[50],
  info: palette.green[700],
  infoSoft: palette.green[50],
  /** Home screen (founder's mock-up): cream ground, white cards, green banner, terracotta active tab and favourites. */
  homeBackground: palette.cream,
  homeBanner: palette.leaf,
  homeBannerAccent: palette.leafSoft,
  tabActive: palette.terracotta,
  /** Search map (founder's mock-up): forest pins, terracotta selected pin and "Voir le profil". */
  mapPin: palette.green[700],
  mapPinSelected: palette.terracotta,
  mapAction: palette.terracotta,
  /** Schematic web map: land, blocks and roads. */
  mapLand: '#EFEBE3',
  mapBlock: '#E5E0D6',
  mapRoad: '#FFFFFF',
  mapPark: '#D9E6CF',
  mapWater: '#BFD9EA',
  meDot: '#2F80ED',
  /** Showcase pages before sign-in (01/12/2026): the ground glides from sage to cream to mint while swiping. */
  introMist: palette.mist,
  introSage: palette.sage,
  introCream: palette.cream,
  introMint: palette.green[50],
  favorite: palette.terracotta,
  /** Chat (WhatsApp-like) */
  chatBackground: palette.chat.wallpaper,
  bubbleOwn: palette.chat.own,
  bubbleOther: palette.white,
  readTicks: palette.green[500],
  sendButton: palette.green[700],
  overlay: 'rgba(0, 0, 0, 0.92)',
  scrim: 'rgba(0, 0, 0, 0.35)',
  photoBackdrop: palette.white,
} as const;

/** 4-pt spacing scale. */
export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/** iOS-like shapes: 12 pt controls, 16 pt cards, capsule filters, circles for profile photos. */
export const radius = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

/**
 * System font (San Francisco on iOS, system-ui on the web): Apple recommends it over embedded fonts.
 * Keys kept for compatibility; weights carry the hierarchy.
 */
export const fontFamily = {
  display: 'System',
  displayBold: 'System',
  heading: 'System',
  body: 'System',
  bodyMedium: 'System',
  bodySemiBold: 'System',
  bodyBold: 'System',
} as const;

/** Apple's iOS type ramp at the default Dynamic Type size (body 17 pt). */
export const typography = {
  displayXL: { fontFamily: fontFamily.display, fontWeight: '800', fontSize: 40, lineHeight: 46, letterSpacing: -0.8 },
  /** Large Title. */
  displayL: { fontFamily: fontFamily.display, fontWeight: '700', fontSize: 34, lineHeight: 41, letterSpacing: -0.5 },
  /** Title 2. */
  displayM: { fontFamily: fontFamily.display, fontWeight: '700', fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  /** Title 3. */
  displayS: { fontFamily: fontFamily.heading, fontWeight: '600', fontSize: 20, lineHeight: 25, letterSpacing: -0.2 },
  /** Headline. */
  title: { fontFamily: fontFamily.heading, fontWeight: '600', fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: fontFamily.body, fontWeight: '400', fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  bodyStrong: { fontFamily: fontFamily.bodySemiBold, fontWeight: '600', fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  /** Subheadline. */
  callout: { fontFamily: fontFamily.bodyMedium, fontWeight: '400', fontSize: 15, lineHeight: 20, letterSpacing: -0.1 },
  /** Footnote. */
  caption: { fontFamily: fontFamily.body, fontWeight: '400', fontSize: 13, lineHeight: 18 },
  /** Field and section labels — sentence case, never all caps. */
  label: { fontFamily: fontFamily.bodySemiBold, fontWeight: '600', fontSize: 13, lineHeight: 18 },
  badge: { fontFamily: fontFamily.bodyBold, fontWeight: '600', fontSize: 12, lineHeight: 16 },
  badgeValue: { fontFamily: fontFamily.bodySemiBold, fontWeight: '600', fontSize: 12, lineHeight: 16 },
  number: { fontFamily: fontFamily.heading, fontWeight: '600', fontSize: 17, lineHeight: 22 },
  button: { fontFamily: fontFamily.heading, fontWeight: '600', fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
} as const;

export type TypographyVariant = keyof typeof typography;

/** Flat, Instagram-like surfaces: cards use a hairline, not a shadow. Floating = sheets and menus only. */
export const shadow = {
  card: {},
  floating: {
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
} as const;

/** Interaction tokens: immediate, subtle feedback (no layout shift). */
export const motion = {
  pressedOpacity: 0.55,
  /** Image fade-in, ms (expo-image `transition`). */
  imageFade: 180,
} as const;

/** Icon sizes: one scale for the whole app. */
export const iconSize = { sm: 16, md: 20, lg: 24, xl: 28 } as const;

export const layout = {
  screenPadding: 16,
  /** Vertical rhythm between blocks of a screen (generous spacing). */
  sectionGap: 20,
  maxContentWidth: 560,
  galleryColumns: 3,
  galleryGap: 2,
  /** Two-column grid gap for card grids (pets). */
  gridGap: 12,
  hitSlop: 8,
  /** Floating tab bar ("island"): height, and its gap to the screen edges. */
  tabBarHeight: 64,
  tabBarInset: 16,
} as const;
