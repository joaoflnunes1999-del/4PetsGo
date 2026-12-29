/**
 * 4PetsGo design tokens — the single source of truth for the visual identity.
 * Never hard-code a colour, font size, spacing or radius in a screen: import from `@/theme`.
 */

/**
 * Brand palette — v6 (02/12/2026): premium redesign around the new official logo (founder's request):
 * a mint-to-leaf gradient tile, a cream house and paw, "4Pets" in deep forest, "Go" in cream and a
 * small orange spark. The app follows it:
 * - Deep forest green replaces black for the ONE primary action, the selected filter and the active tab,
 *   drawn as a forest gradient (`gradients.action`).
 * - Mint gradients for brand grounds (entry screen, sign-up, banners), cream for warm surfaces.
 * - Warm gold from the logo's spark for rewards, stars and favourites.
 *
 * Contrast on white: ink 900 16.3:1 · ink 500 (secondary text) 5.6:1 · forest 700 8.4:1 · red 500 5.6:1.
 * Cream on forest 700 7.9:1. Ink 400 (3.3:1) is for placeholders and icons only.
 */
export const palette = {
  ink: {
    900: '#14231A', // text (green-tinted near black)
    700: '#2A3A30',
    500: '#5E6B62', // secondary text
    400: '#8E978F', // placeholders, inactive icons
    300: '#C5CCC4',
    200: '#E3E8E1', // separators, borders
    100: '#F1F4EF', // grouped background, fields, idle chips
    50: '#F8FAF6',
    25: '#F2F7EE', // app ground: a breath of sage instead of plain white (02/12/2026)
  },
  white: '#FFFFFF',
  green: {
    50: '#EAF4E6', // soft brand surfaces
    100: '#D5EBCF',
    200: '#BFE0B7', // mint, top of the logo tile
    400: '#8DBF87', // leaf, bottom of the logo tile
    500: '#3E7A50',
    700: '#24573A', // forest: primary actions, links, verified, success, send
    800: '#1A4029', // pressed / deepest stop of the action gradient
    900: '#12301F',
  },
  cream: '#FEF7EA', // the house, paw and "Go" of the logo
  gold: {
    100: '#FFF1DA',
    500: '#EFA43A', // stars, Paw Points, favourites (the logo's spark)
    700: '#8A5A00', // text on gold surfaces
  },
  red: { 50: '#FDECEC', 500: '#C8102E' },
  /** Showcase "pain" page: a quieter, slightly greyed warm ground before the brand colours arrive. */
  mist: '#E9E7E1',
  chat: {
    wallpaper: '#EEEBE2', // warm chat background, WhatsApp-style
    own: '#D9F0CF', // my bubbles
    readBlue: '#34B7F1', // read receipts, like WhatsApp (founder's request, 02/12/2026)
    sentGrey: '#8A9590', // sent, not read yet
  },
} as const;

/** Shared gradient stops. */
const gradientStops = { leaf: '#4C8A58' } as const;

/** Gradients (expo-linear-gradient), top-left → bottom-right unless stated. Day values; night in `NIGHT_GRADIENTS`. */
const LIGHT_GRADIENTS = {
  /** The one primary action per screen: deep forest. */
  action: ['#3A7A52', palette.green[700], palette.green[800]] as const,
  /** Mint → leaf, as the logo tile: hero banners, brand badges. */
  brand: ['#A9D7A1', '#6FAA6E', gradientStops.leaf] as const,
  /** Entry screen and sign-up ground (top → bottom). */
  welcome: ['#E4F3DE', '#CFE7C7', '#AFD6A7'] as const,
  /** Progress bar of the Owner sign-up slides (left → right): the leaf of the sky into forest. */
  stageBar: ['#9CC994', palette.green[700]] as const,
  /** Sign-up slides (founder's choice D of 17/12/2026): forest head behind the question, gold progress. */
  onboardingHead: [palette.green[500], palette.green[700], palette.green[900]] as const,
  /**
   * Entry screen ground (top → bottom), the green of the logo's own ground so its cream house and "Go" read
   * as on the founder's file (03/12/2026). The showcase pages hand over to it.
   */
  logoGround: ['#CFE7C6', '#A9D2A1', '#8CBE86'] as const,
  /**
   * Sky behind the tabs (founder's request of 16/12/2026): one wide sky runs behind every tab, each tab with its own
   * colour at the top (`colors.sky*`), melting through mint into the logo's cream at the bottom, shared by all, so the
   * floating tab bar always sits on the same colour. Leaf green at the top of the homes, so the logo's cream reads.
   * This is the vertical fade laid over the colours (top → bottom), with `tabSkyStops`.
   */
  tabSkyFade: ['rgba(220,238,213,0)', 'rgba(220,238,213,0.82)', palette.cream] as const,
  tabSkyStops: [0, 0.35, 1] as const,
  /**
   * Advice banners (founder's request, 05/12/2026): the photo fills the whole banner and a forest veil, solid under
   * the text, melts away towards the right (left → right), like a magazine cover.
   */
  tipVeil: ['rgba(24,61,40,0.96)', 'rgba(31,74,49,0.84)', 'rgba(36,87,58,0.3)', 'rgba(36,87,58,0)'] as const,
  tipVeilStops: [0, 0.34, 0.62, 1] as const,
  /** Soft shade at the bottom of the advice photo, so the dots and the edge stay calm. */
  tipShade: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.18)'] as const,
  /** Transparent end of the fade over the left edge of the Owner Club photo (forest 800 at 0). */
  clubEdgeClear: 'rgba(26,64,41,0)',
  /** Rewards: Paw Points, levels. */
  gold: ['#F8C46C', palette.gold[500]] as const,
  /** Pricing pages (Pro, Owner Club; founder's request of 17/12/2026): leaf → mint → cream ground behind the glass. */
  pricingGround: ['#9CC994', '#C9E3C0', '#EEF3E4', '#F6F1E3'] as const,
  pricingGroundStops: [0, 0.3, 0.7, 1] as const,
  /**
   * The highlighted plan (founder's requests of 17/12/2026): the brand's own greens, lighter (the leaf of the brand
   * gradient `#4C8A58` → 500 → forest 700), as translucent glass over a blur (« plus vert transparent »).
   */
  pricingHotGlass: ['rgba(76, 138, 88, 0.72)', 'rgba(62, 122, 80, 0.78)', 'rgba(36, 87, 58, 0.86)'] as const,
} as const;

/** The gradients in use: day values, replaced in place by `applyThemeTokens` (theme/mode.ts) at night. */
export const gradients: typeof LIGHT_GRADIENTS = { ...LIGHT_GRADIENTS };

/** Day colours; night in `NIGHT_COLORS`. */
const LIGHT_COLORS = {
  /** App ground (founder's request, 02/12/2026): soft sage rather than white; cards stay white on it. */
  background: palette.ink[25],
  /** iOS grouped background: behind inset cards and lists. */
  groupedBackground: palette.ink[100],
  surface: palette.white,
  surfaceMuted: palette.ink[100],
  /** Fields are white with a light outline, readable on the sage ground and on white panels alike. */
  field: palette.white,
  fieldBorder: palette.ink[200],
  border: palette.ink[200],
  text: palette.ink[900],
  textMuted: palette.ink[500],
  textSubtle: palette.ink[400],
  textInverse: palette.white,
  /** The one primary action per screen (solid fallback of `gradients.action`). */
  action: palette.green[700],
  actionPressed: palette.green[800],
  /** Brand green: links, icons that carry meaning, positive states. */
  primary: palette.green[700],
  primaryPressed: palette.green[800],
  primarySoft: palette.green[50],
  secondary: palette.green[700],
  brand: palette.green[700],
  brandText: palette.green[700],
  brandTint: palette.green[50],
  brandSurface: palette.green[50],
  cream: palette.cream,
  /** Soft cream text on the forest Pro card. */
  creamSoft: 'rgba(254, 247, 234, 0.82)',
  /** Glass ring of the gold seal on the forest Pro card. */
  creamGlass: 'rgba(254, 247, 234, 0.14)',
  /** Welcome / sign-in screen (solid fallback of `gradients.welcome`). */
  welcomeBackground: palette.green[100],
  wordmark: palette.green[700],
  /** Selected filter chip and segmented pill: forest, white label. */
  selected: palette.green[700],
  selectedBorder: palette.green[700],
  selectedText: palette.white,
  accent: palette.gold[500],
  accentStrong: palette.gold[700],
  accentSoft: palette.gold[100],
  /** Text on the gold accent and gold buttons: the same by day and at night. */
  onAccent: palette.ink[900],
  onGold: palette.gold[700],
  /** Forest text and the white seal on gold surfaces (pills, buttons, Club cards): the same by day and at night. */
  onGoldDeep: palette.green[800],
  goldSeal: palette.white,
  success: palette.green[700],
  successSoft: palette.green[50],
  warning: palette.gold[700],
  warningSoft: palette.gold[100],
  danger: palette.red[500],
  dangerSoft: palette.red[50],
  info: palette.green[700],
  infoSoft: palette.green[50],
  /** Home screen: mint-to-cream ground, white cards, leaf banner, forest active tab, gold favourites. */
  /** Top colours of the tab sky (see `gradients.tabSkyFade`): homes, search and agenda, missions and requests, statistics, profile. */
  skyLeaf: '#9CC994',
  /** Empty part of the sign-up progress bar. */
  stageTrack: '#D6E2D1',
  skyWaterMint: '#A6D4C6',
  skyHoney: '#E2D59C',
  skyBlueSage: '#AFC9BE',
  skySage: '#B7CBA9',
  /**
   * Owner home surfaces (founder's request of 16/12/2026: « too white »): a cream glass that takes the tone of the
   * green-to-cream ground, with a faint forest edge. Search, service tiles, header buttons and Pet Sitter cards.
   */
  homeCard: 'rgba(255, 251, 243, 0.85)',
  homeCardBorder: 'rgba(36, 87, 58, 0.12)',
  /** Ball-and-dog game of the sign-in screen: the ground line, and the shadows under the dog and the ball. */
  fetchFloor: 'rgba(31, 64, 41, 0.12)',
  fetchShadow: '#000000',
  homeBanner: palette.green[500],
  homeBannerAccent: palette.green[200],
  /** Owner Club planner: a day with few, some, many Pet Sitters free. */
  plannerFree1: palette.green[50],
  plannerFree2: palette.green[200],
  plannerFree3: palette.green[400],
  /** Pricing table cards: frosted glass, the highlighted plan more opaque with a gold edge. */
  pricingGlass: 'rgba(255, 255, 255, 0.48)',
  pricingGlassBorder: 'rgba(255, 255, 255, 0.75)',
  pricingHotBorder: 'rgba(236, 176, 74, 0.85)',
  /** Phone deck: the cards stand on one another, so they are solid (the one behind never shows through). */
  pricingDeck: '#FAFCF7',
  /** Crossed reference price: grey text, red line. */
  pricingWas: '#8B998F',
  /** « Prix de lancement » pill: mint glass with a forest hairline. */
  pricingLaunch: 'rgba(156, 201, 148, 0.45)',
  pricingLaunchBorder: 'rgba(26, 64, 41, 0.18)',
  /** Current-plan button: light glass. */
  pricingGlassButton: 'rgba(255, 255, 255, 0.6)',
  pricingGlassButtonBorder: 'rgba(23, 48, 31, 0.18)',
  /** Owner Club banner: gold label text and its glass pill on the forest veil. */
  goldLight: '#F8C46C',
  goldGlass: 'rgba(239, 164, 58, 0.24)',
  /** A light glass pill on a dark photo veil (advice banners). */
  glassOnDark: 'rgba(255,255,255,0.16)',
  tabActive: palette.green[700],
  /** Search map: leaf pins, gold selected pin, forest "Voir le profil". */
  mapPin: palette.green[500],
  mapPinSelected: palette.gold[500],
  mapAction: palette.green[700],
  /** Schematic web map: land, blocks and roads. */
  mapLand: '#EEF1E8',
  mapBlock: '#E2E7DB',
  mapRoad: '#FFFFFF',
  mapPark: '#D3E8CB',
  mapWater: '#BFD9EA',
  meDot: '#2F80ED',
  /** Halo of the selected pin (gold glow under the paw). */
  mapPinHalo: 'rgba(239, 164, 58, 0.35)',
  /**
   * Showcase pages before sign-in, felt illustrations (mockups approved on 21/12/2026): pale green disc behind the
   * header, mint highlighter under the end of the titles, cards, track of the chapter ring, « Identité vérifiée ».
   */
  introGround: '#CDEBC4',
  introMark: '#8FE0A6',
  introCard: '#FFFFFF',
  introChipText: '#24573A',
  introTrack: 'rgba(36, 87, 58, 0.15)',
  introVerified: '#1F8F55',
  /** Dark glass circle of the house logo (same by day and by night). */
  introGlass: 'rgba(18, 48, 31, 0.55)',
  introGlassBorder: 'rgba(255, 255, 255, 0.2)',
  favorite: palette.gold[500],
  /** Chat (WhatsApp-like) */
  chatBackground: palette.chat.wallpaper,
  bubbleOwn: palette.chat.own,
  bubbleOther: palette.white,
  readTicks: palette.chat.readBlue,
  sentTicks: palette.chat.sentGrey,
  sendButton: palette.green[700],
  overlay: 'rgba(0, 0, 0, 0.92)',
  /** The unfilled part of the progress bars of the story viewer (08/12/2026). */
  storyTrack: 'rgba(255, 255, 255, 0.35)',
  scrim: 'rgba(10, 30, 18, 0.38)',
  /** QR code scanner (09/12/2026): the frame's corners and the hint pill over the camera. */
  scanFrame: palette.white,
  scanPill: 'rgba(255, 255, 255, 0.18)',
  /** Dark modules of a mission QR code, on white. */
  qrInk: palette.ink[900],
  /** Veil over the blurred background behind sheets and dialogs (UX law 6): lighter, the blur does the rest. */
  scrimBlur: 'rgba(16, 42, 26, 0.2)',
  // Loading placeholders (UX law 9): soft green ground with a light sweep.
  skeleton: 'rgba(36, 87, 58, 0.08)',
  /** The site's floating header (island), also over the visitors' search: frosted white. */
  islandGlass: 'rgba(255, 255, 255, 0.86)',
  islandOutline: 'rgba(36, 87, 58, 0.22)',
  skeletonShine: 'rgba(255, 255, 255, 0.55)',
  skeletonClear: 'rgba(255, 255, 255, 0)',
  photoBackdrop: palette.white,
  /** Ground of the sign-up slides under the white form card (cream by day). */
  onboardingGround: palette.cream,
  /** Ring around the happy pets' photos (entry screen): white by day, mid green at night (a mid brand green, between the dark ground and the day's white). */
  petRing: palette.white,
} as const;

/** The colours in use: day values, replaced in place by `applyThemeTokens` (theme/mode.ts) at night. */
export const colors: typeof LIGHT_COLORS = { ...LIGHT_COLORS };

/** 4-pt spacing scale. */
/** Web search map (MapLibre): the OpenFreeMap tiles tinted to the app's sage, not plain grey (02/12/2026). */
const LIGHT_MAP_TINT = { background: '#EDF3E8', residential: '#E6EEE0', building: '#E1E9DB', park: '#D8E9CF', wood: '#D2E4C9', water: '#C6DDE6', road: '#FFFFFF', roadMinor: '#E0E0E0', roadCasing: '#D5D5D5', label: '#000000', labelHalo: '#FFFFFF' } as const;
export const mapTint: typeof LIGHT_MAP_TINT = { ...LIGHT_MAP_TINT };

type Widen<T> = { -readonly [K in keyof T]?: T[K] extends readonly unknown[] ? readonly [string, string, ...string[]] : string };

/**
 * Night mode (founder's request of 17/12/2026, plan approved on 18/12/2026): the same app after dark, as faithful as
 * possible. Forest grounds instead of sage and white, cream-green text, leaf green for links and the active tab, the
 * same gold. Only what differs from the day is listed; the forest actions, gold and photo veils stay as they are.
 */
const NIGHT_COLORS: Widen<typeof LIGHT_COLORS> = {
  background: '#0E1712', groupedBackground: '#0A120D', surface: '#16231B', surfaceMuted: '#1D2C23', field: '#18261E', fieldBorder: '#2B3D31', border: '#26362C',
  text: '#E9F1E6', textMuted: '#A5B4A8', textSubtle: '#728277',
  primary: '#8DBF87', primaryPressed: '#A9D7A1', primarySoft: '#1B3324', secondary: '#8DBF87', brand: '#8DBF87', brandText: '#9FCF98', brandTint: '#1B3324', brandSurface: '#1B3324',
  welcomeBackground: '#12301F', wordmark: '#BFE0B7', selected: '#2F6B45', selectedBorder: '#2F6B45',
  accentStrong: '#F8C46C', accentSoft: '#3A2C12', success: '#8DBF87', successSoft: '#1B3324', warning: '#F8C46C', warningSoft: '#3A2C12',
  danger: '#FF6B7A', dangerSoft: '#3A1D22', info: '#8DBF87', infoSoft: '#1B3324',
  skyLeaf: '#1F3A28', stageTrack: '#2A3D30', skyWaterMint: '#183630', skyHoney: '#3A3418', skyBlueSage: '#1E3230', skySage: '#253323',
  homeCard: 'rgba(28, 44, 34, 0.86)', homeCardBorder: 'rgba(191, 224, 183, 0.12)', fetchFloor: 'rgba(255, 255, 255, 0.06)', fetchShadow: '#000000',
  plannerFree1: '#1B3324', plannerFree2: '#2E5A3A', plannerFree3: '#4C8A58',
  pricingGlass: 'rgba(28, 44, 34, 0.6)', pricingGlassBorder: 'rgba(191, 224, 183, 0.18)', pricingDeck: '#16231B', pricingWas: '#7D8C82',
  pricingLaunch: 'rgba(76, 138, 88, 0.35)', pricingLaunchBorder: 'rgba(191, 224, 183, 0.2)',
  pricingGlassButton: 'rgba(28, 44, 34, 0.7)', pricingGlassButtonBorder: 'rgba(191, 224, 183, 0.2)',
  tabActive: '#A9D7A1', mapAction: '#2F6B45',
  mapLand: '#18241C', mapBlock: '#1E2C23', mapRoad: '#2A3A30', mapPark: '#1D3424', mapWater: '#173040',
  introGround: '#12301F', introMark: '#2F6B45', introCard: '#21382A', introChipText: '#BFE0B7',
  introTrack: 'rgba(191, 224, 183, 0.18)', introVerified: '#7BE0A6',
  chatBackground: '#0F1813', bubbleOwn: '#1F4A30', bubbleOther: '#1D2C23', sentTicks: '#7D8C82',
  scrim: 'rgba(0, 0, 0, 0.55)', scrimBlur: 'rgba(0, 0, 0, 0.45)', skeleton: 'rgba(191, 224, 183, 0.07)', skeletonShine: 'rgba(255, 255, 255, 0.08)',
  islandGlass: 'rgba(22, 35, 27, 0.88)', islandOutline: 'rgba(191, 224, 183, 0.18)', photoBackdrop: '#16231B', onboardingGround: '#0E1712', petRing: palette.green[500],
};

const NIGHT_GRADIENTS: Widen<typeof LIGHT_GRADIENTS> = {
  welcome: ['#12301F', '#0F2519', '#0A1A11'],
  logoGround: ['#1A4029', '#12301F', '#0B1D13'],
  stageBar: ['#4C8A58', '#8DBF87'],
  tabSkyFade: ['rgba(14,23,18,0)', 'rgba(14,23,18,0.82)', '#0E1712'],
  pricingGround: ['#1A4029', '#12301F', '#0F1E15', '#0E1712'],
};

const NIGHT_MAP_TINT: Widen<typeof LIGHT_MAP_TINT> = { background: '#16211A', residential: '#1A261E', building: '#1E2B22', park: '#1C3122', wood: '#1A2E20', water: '#15283A', road: '#3B4C40', roadMinor: '#2C3B31', roadCasing: '#243128', label: '#FFFFFF', labelHalo: '#0E1712' };

/**
 * Liquid glass of the controls (founder's request of 22/12/2026). `fill`: floating controls over content (with a blur,
 * `Glass`); `bar`: the tab bar, denser so its labels always read; `quiet`: controls on a flat ground (a green tint,
 * clear glass would look grey there). Only bars and buttons are glass. Rims: light from the top left.
 */
const LIGHT_GLASS = {
  fill: 'rgba(255, 255, 255, 0.55)',
  bar: 'rgba(255, 255, 255, 0.72)',
  /** The travelling lens of a tab bar: clearer, brighter glass. */
  lens: 'rgba(255, 255, 255, 0.78)',
  quiet: 'rgba(36, 87, 58, 0.08)',
  quietPressed: 'rgba(36, 87, 58, 0.16)',
  rim: 'inset 1px 1px 1px rgba(255, 255, 255, 0.95), inset -1px -1px 1px rgba(255, 255, 255, 0.5), inset 0px 0px 0px 0.5px rgba(23, 48, 31, 0.12)',
  tintedRim: 'inset 0px 1.5px 1px rgba(255, 255, 255, 0.42), inset 0px -1px 1px rgba(255, 255, 255, 0.16), inset 0px 0px 0px 0.5px rgba(0, 0, 0, 0.14)',
};
const NIGHT_GLASS: typeof LIGHT_GLASS = {
  fill: 'rgba(38, 56, 45, 0.55)',
  bar: 'rgba(22, 35, 27, 0.74)',
  lens: 'rgba(255, 255, 255, 0.14)',
  quiet: 'rgba(191, 224, 183, 0.1)',
  quietPressed: 'rgba(191, 224, 183, 0.18)',
  rim: 'inset 1px 1px 1px rgba(255, 255, 255, 0.22), inset -1px -1px 1px rgba(255, 255, 255, 0.08), inset 0px 0px 0px 0.5px rgba(191, 224, 183, 0.18)',
  tintedRim: 'inset 0px 1.5px 1px rgba(255, 255, 255, 0.26), inset 0px -1px 1px rgba(255, 255, 255, 0.1), inset 0px 0px 0px 0.5px rgba(0, 0, 0, 0.3)',
};
export const glass = { ...LIGHT_GLASS };

export type ThemeMode = 'light' | 'dark';

/** Puts the day or night values in the live `colors`, `gradients` and `mapTint` and `glass` (in place: every import sees them). */
export function applyThemeTokens(mode: ThemeMode): void {
  Object.assign(colors, LIGHT_COLORS, mode === 'dark' ? NIGHT_COLORS : {});
  Object.assign(gradients, LIGHT_GRADIENTS, mode === 'dark' ? NIGHT_GRADIENTS : {});
  Object.assign(glass, mode === 'dark' ? NIGHT_GLASS : LIGHT_GLASS);
  Object.assign(mapTint, LIGHT_MAP_TINT, mode === 'dark' ? NIGHT_MAP_TINT : {});
}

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
 * Concentric corners (Apple HIG, iOS 26 « corner concentricity », founder's request of 12/12/2026): a rounded element
 * inside another one curves around the same centre, so its radius is the outer radius minus the space between them.
 * Never under `radius.sm` (8, founder's choice, like SwiftUI's ConcentricRectangle with a minimum): a button 16 pt
 * inside a 16 pt card would otherwise get square corners. React Native has no ConcentricRectangle: Card, Sheet,
 * Button, Input and SearchField apply this through `components/ui/Concentric.tsx`.
 */
export function concentricRadius(outer: number, gap: number, min: number = radius.sm): number {
  return Math.max(outer - gap, min, 0);
}

/**
 * System font (San Francisco on iOS, system-ui on the web): Apple recommends it over embedded fonts.
 * One family; weights carry the hierarchy.
 */
export const fontFamily = { system: 'System' } as const;

/** Apple's iOS type ramp at the default Dynamic Type size (body 17 pt). */
export const typography = {
  displayXL: { fontFamily: fontFamily.system, fontWeight: '800', fontSize: 40, lineHeight: 46, letterSpacing: -0.8 },
  /** Large Title. */
  displayL: { fontFamily: fontFamily.system, fontWeight: '700', fontSize: 34, lineHeight: 41, letterSpacing: -0.5 },
  /** Title 2. */
  displayM: { fontFamily: fontFamily.system, fontWeight: '700', fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  /** Title 3. */
  displayS: { fontFamily: fontFamily.system, fontWeight: '600', fontSize: 20, lineHeight: 25, letterSpacing: -0.2 },
  /** Headline. */
  title: { fontFamily: fontFamily.system, fontWeight: '600', fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  body: { fontFamily: fontFamily.system, fontWeight: '400', fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  bodyStrong: { fontFamily: fontFamily.system, fontWeight: '600', fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
  /** Subheadline. */
  callout: { fontFamily: fontFamily.system, fontWeight: '400', fontSize: 15, lineHeight: 20, letterSpacing: -0.1 },
  /** Footnote. */
  caption: { fontFamily: fontFamily.system, fontWeight: '400', fontSize: 13, lineHeight: 18 },
  /** Field and section labels — sentence case, never all caps. */
  label: { fontFamily: fontFamily.system, fontWeight: '600', fontSize: 13, lineHeight: 18 },
  badge: { fontFamily: fontFamily.system, fontWeight: '600', fontSize: 12, lineHeight: 16 },
  badgeValue: { fontFamily: fontFamily.system, fontWeight: '600', fontSize: 12, lineHeight: 16 },
  number: { fontFamily: fontFamily.system, fontWeight: '600', fontSize: 17, lineHeight: 22 },
  button: { fontFamily: fontFamily.system, fontWeight: '600', fontSize: 17, lineHeight: 22, letterSpacing: -0.2 },
} as const;

export type TypographyVariant = keyof typeof typography;

/** v6 premium: cards float on a soft forest-tinted shadow (plus their hairline); floating = sheets, menus, map card. */
export const shadow = {
  card: {
    shadowColor: '#12301F',
    shadowOpacity: 0.07,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  floating: {
    shadowColor: '#12301F',
    shadowOpacity: 0.14,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  /** Glow under the forest-gradient primary button. */
  action: {
    shadowColor: '#1A4029',
    shadowOpacity: 0.28,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
} as const;

/** Interaction tokens: immediate, subtle feedback (no layout shift). */
export const motion = {
  /** With the press spring (UX law 1), a gentler dimming than before. */
  pressedOpacity: 0.78,
  /** Web app: pointer over a tappable element. */
  hoverOpacity: 0.82,
  /** Image fade-in, ms (expo-image `transition`). */
  imageFade: 180,
  shimmer: 1300,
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
  /** The floating island stays a centred pill of at most this width on a tablet or computer (07/12/2026). */
  tabBarMaxWidth: 560,
  /** The site's floating island (header of 4petsgo.com and the visitors' pages). */
  siteIslandMaxWidth: 1160,
} as const;
