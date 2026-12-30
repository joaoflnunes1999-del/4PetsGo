/**
 * 4PetsGo design tokens — the single source of truth for the visual identity.
 * Never hard-code a colour, font size, spacing or radius in a screen: import from `@/theme`.
 */

/**
 * Brand palette — v7 (30/12/2026): the founder's own palette, with the logo T3 (brown paw in a cream square).
 * - Forest `#193F35`: identity, titles, links, the selected filter and the active tab.
 * - Sage `#A8BCAA`: secondary elements, soft grounds (never text on ivory: 1.8:1).
 * - Ivory `#F7F4ED`: the app ground; cards stay white on it.
 * - Charcoal `#26332E`: text.
 * - Terracotta `#B94C2E`: the ONE main action of each screen, nothing else (white on it 5.08:1, the same at night).
 * Gold stays for rewards only: stars, Paw Points, favourites, the Pro and Club seals.
 *
 * Contrast on ivory: charcoal 11.98:1 · text2 `#5E6E66` 4.9:1 · forest 10.6:1 · terracotta 4.62:1.
 * Ink 400 is for placeholders and icons only.
 */
export const palette = {
  ink: {
    900: '#26332E', // charcoal: text
    700: '#3A4842',
    500: '#5E6E66', // secondary text
    400: '#8A968F', // placeholders, inactive icons
    300: '#C6CCC6',
    200: '#E3E2DA', // separators, borders
    100: '#EFEDE6', // grouped background, fields, idle chips
    50: '#FAF8F3',
    25: '#F7F4ED', // ivory: the app ground
  },
  white: '#FFFFFF',
  /** Forest and sage (the founder's greens), from the softest surface to the deepest forest. */
  green: {
    50: '#E3EBE3', // soft brand surfaces
    100: '#D3DFD5',
    200: '#A8BCAA', // sage
    400: '#7E978A', // deep sage (icons, « Go » on light photos)
    500: '#4F6B5D', // sage text on ivory (5.4:1)
    700: '#193F35', // forest: identity, titles, links, verified, success
    800: '#12302A', // pressed / deepest stop
    900: '#0C221D',
  },
  /** The exclusive main action, and its light glass for secondary buttons (tone E, 30/12/2026). */
  terracotta: {
    50: '#F8DED2', // light terracotta glass
    500: '#B94C2E', // main action
    600: '#A2401F', // terracotta text on white (« Mot de passe oublié ? »)
    700: '#8F3A22', // text on the light glass (6.1:1)
  },
  cream: '#F8EEDD', // the logo's warm cream square
  gold: {
    100: '#FFF1DA',
    500: '#EFA43A', // stars, Paw Points, favourites
    700: '#8A5A00', // text on gold surfaces
  },
  red: { 50: '#FDECEC', 500: '#C8102E' },
  /** Showcase "pain" page: a quieter, slightly greyed warm ground before the brand colours arrive. */
  mist: '#E9E7E1',
  chat: {
    wallpaper: '#EFECE3', // warm chat background, WhatsApp-style
    own: '#DCE7DC', // my bubbles: pale sage
    readBlue: '#34B7F1', // read receipts, like WhatsApp (founder's request, 02/12/2026)
    sentGrey: '#8A968F', // sent, not read yet
  },
} as const;

/** Shared gradient stops. */
const gradientStops = { leaf: palette.green[500] } as const;

/** Gradients (expo-linear-gradient), top-left → bottom-right unless stated. Day values; night in `NIGHT_GRADIENTS`. */
const LIGHT_GRADIENTS = {
  /** The one main action per screen: terracotta, barely shaded so the white label stays at 5:1 everywhere. */
  action: ['#BE5131', palette.terracotta[500], '#AE4629'] as const,
  /** Forest identity cards (Plus, Agenda Plus, contract): the same by day and at night. */
  forest: ['#2A5547', palette.green[700], palette.green[800]] as const,
  /** Sage → forest: hero banners, brand badges. */
  brand: [palette.green[400], gradientStops.leaf, palette.green[700]] as const,
  /** Entry screen and sign-up ground (top → bottom): ivory into a breath of sage. */
  welcome: [palette.ink[25], '#EEF0E8', palette.green[50]] as const,
  /** Progress bar of the sign-up slides (left → right): sage into forest. */
  stageBar: [palette.green[200], palette.green[700]] as const,
  /** Progress bar of the sign-up slides over their forest head (left → right): sage into ivory. */
  onboardingProgress: [palette.green[200], palette.ink[25]] as const,
  /** Sign-up slides (founder's choice D of 17/12/2026): forest head behind the question, gold progress. */
  onboardingHead: [palette.green[500], palette.green[700], palette.green[900]] as const,
  /**
   * Entry screen ground (top → bottom): ivory into a breath of sage, under the logo T3. The showcase pages hand
   * over to it.
   */
  logoGround: [palette.ink[25], '#EEF0E8', palette.green[50]] as const,
  /**
   * Sky behind the tabs (founder's request of 16/12/2026): one wide sky runs behind every tab, each tab with its own
   * colour at the top (`colors.sky*`), melting into the ivory ground at the bottom, shared by all, so the
   * floating tab bar always sits on the same colour.
   * This is the vertical fade laid over the colours (top → bottom), with `tabSkyStops`.
   */
  tabSkyFade: ['rgba(247,244,237,0)', 'rgba(247,244,237,0.82)', palette.ink[25]] as const,
  tabSkyStops: [0, 0.35, 1] as const,
  /**
   * Advice banners (founder's request, 05/12/2026): the photo fills the whole banner and a forest veil, solid under
   * the text, melts away towards the right (left → right), like a magazine cover.
   */
  tipVeil: ['rgba(18,48,42,0.96)', 'rgba(25,63,53,0.84)', 'rgba(25,63,53,0.3)', 'rgba(25,63,53,0)'] as const,
  tipVeilStops: [0, 0.34, 0.62, 1] as const,
  /** Soft shade at the bottom of the advice photo, so the dots and the edge stay calm. */
  tipShade: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.18)'] as const,
  /** Transparent end of the fade over the left edge of the Owner Club photo (forest 800 at 0). */
  clubEdgeClear: 'rgba(18,48,42,0)',
  /** Entry screen: the veil over the top of the street photo, so the logo and the tagline read (top → bottom). */
  welcomeVeil: ['rgba(247,244,237,0.86)', 'rgba(247,244,237,0.7)', 'rgba(247,244,237,0)'] as const,
  welcomeVeilStops: [0, 0.55, 0.85] as const,
  /** Rewards: Paw Points, levels. */
  gold: ['#F8C46C', palette.gold[500]] as const,
  /** Pricing pages (Pro, Owner Club): sage → ivory ground behind the glass. */
  pricingGround: [palette.green[200], palette.green[100], '#EFEEE6', palette.ink[25]] as const,
  pricingGroundStops: [0, 0.3, 0.7, 1] as const,
  /**
   * The highlighted plan: the brand's own greens (sage 500 → forest 700), as translucent glass over a blur.
   */
  pricingHotGlass: ['rgba(79, 107, 93, 0.74)', 'rgba(41, 80, 68, 0.8)', 'rgba(25, 63, 53, 0.88)'] as const,
} as const;

/** The gradients in use: day values, replaced in place by `applyThemeTokens` (theme/mode.ts) at night. */
export const gradients: typeof LIGHT_GRADIENTS = { ...LIGHT_GRADIENTS };

/** Day colours; night in `NIGHT_COLORS`. */
const LIGHT_COLORS = {
  /** App ground: ivory; cards stay white on it. */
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
  /** The one main action per screen: terracotta (solid fallback of `gradients.action`). */
  action: palette.terracotta[500],
  actionPressed: palette.terracotta[600],
  /** Entry screen: a shade over the whole street photo (none by day). */
  welcomeShade: 'rgba(17, 25, 22, 0)',
  /** Forest surfaces that stay forest at night (identity cards, the Club slide, the monthly plan button). */
  forest: palette.green[700],
  forestDeep: palette.green[800],
  /** Secondary buttons (tone E): light terracotta glass, dark terracotta label, a hairline. */
  actionSoft: 'rgba(248, 222, 210, 0.9)',
  actionSoftText: palette.terracotta[700],
  actionSoftBorder: 'rgba(185, 76, 46, 0.18)',
  /** Terracotta text links on white (« Mot de passe oublié ? »). */
  actionText: palette.terracotta[600],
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
  creamSoft: 'rgba(247, 244, 237, 0.82)',
  /** Glass ring of the gold seal on the forest Pro card. */
  creamGlass: 'rgba(247, 244, 237, 0.14)',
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
  /** Top colours of the tab sky (see `gradients.tabSkyFade`): homes, search and agenda, missions and requests, statistics, profile. */
  skyLeaf: palette.green[200],
  /** Empty part of the sign-up progress bar. */
  stageTrack: '#DCE3DB',
  skyWaterMint: '#B3C7C0',
  skyHoney: '#E3D6B8',
  skyBlueSage: '#B6C5C3',
  skySage: '#C4CEBA',
  /** Ring, step label and empty bar over the forest head of the sign-up slides. */
  onboardingAccent: palette.green[200],
  onboardingTrack: 'rgba(247, 244, 237, 0.22)',
  /**
   * Owner home surfaces (founder's request of 16/12/2026: « too white »): a warm white glass over the sky, with a
   * faint forest edge. Search, service tiles, header buttons and Pet Sitter cards.
   */
  homeCard: 'rgba(255, 253, 248, 0.86)',
  homeCardBorder: 'rgba(25, 63, 53, 0.12)',
  /** Ball-and-dog game of the sign-in screen: the ground line, and the shadows under the dog and the ball. */
  fetchFloor: 'rgba(25, 63, 53, 0.12)',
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
  pricingDeck: '#FBFAF6',
  /** Crossed reference price: grey text, red line. */
  pricingWas: palette.ink[400],
  /** « Prix de lancement » pill: sage glass with a forest hairline. */
  pricingLaunch: 'rgba(168, 188, 170, 0.45)',
  pricingLaunchBorder: 'rgba(25, 63, 53, 0.18)',
  /** Current-plan button: light glass. */
  pricingGlassButton: 'rgba(255, 255, 255, 0.6)',
  pricingGlassButtonBorder: 'rgba(25, 63, 53, 0.18)',
  /** Owner Club banner: gold label text and its glass pill on the forest veil. */
  goldLight: '#F8C46C',
  goldGlass: 'rgba(239, 164, 58, 0.24)',
  /** A light glass pill on a dark photo veil (advice banners). */
  glassOnDark: 'rgba(255,255,255,0.16)',
  tabActive: palette.green[700],
  /** Search map: sage pins, gold selected pin, forest "Voir le profil". */
  mapPin: palette.green[500],
  mapPinSelected: palette.gold[500],
  mapAction: palette.green[700],
  /** Schematic web map: land, blocks and roads. */
  mapLand: '#F0EEE7',
  mapBlock: '#E4E3DA',
  mapRoad: '#FFFFFF',
  mapPark: '#D7E1D4',
  mapWater: '#C6D8DE',
  meDot: '#2F80ED',
  /** Halo of the selected pin (gold glow under the paw). */
  mapPinHalo: 'rgba(239, 164, 58, 0.35)',
  /**
   * Showcase pages before sign-in: pale sage disc behind the header, sage highlighter under the end of the titles,
   * cards, track of the chapter ring, « Identité vérifiée ».
   */
  introGround: palette.green[50],
  introMark: '#C9D8CB',
  introCard: '#FFFFFF',
  introChipText: palette.green[700],
  introTrack: 'rgba(25, 63, 53, 0.15)',
  introVerified: palette.green[700],
  favorite: palette.gold[500],
  /** Chat (WhatsApp-like) */
  chatBackground: palette.chat.wallpaper,
  bubbleOwn: palette.chat.own,
  bubbleOther: palette.white,
  readTicks: palette.chat.readBlue,
  sentTicks: palette.chat.sentGrey,
  sendButton: palette.terracotta[500],
  overlay: 'rgba(0, 0, 0, 0.92)',
  /** The unfilled part of the progress bars of the story viewer (08/12/2026). */
  storyTrack: 'rgba(255, 255, 255, 0.35)',
  scrim: 'rgba(12, 34, 29, 0.38)',
  /** QR code scanner (09/12/2026): the frame's corners and the hint pill over the camera. */
  scanFrame: palette.white,
  scanPill: 'rgba(255, 255, 255, 0.18)',
  /** Dark modules of a mission QR code, on white. */
  qrInk: palette.ink[900],
  /** Veil over the blurred background behind sheets and dialogs (UX law 6): lighter, the blur does the rest. */
  scrimBlur: 'rgba(12, 34, 29, 0.2)',
  // Loading placeholders (UX law 9): soft forest ground with a light sweep.
  skeleton: 'rgba(25, 63, 53, 0.08)',
  /** The site's floating header (island), also over the visitors' search: frosted white. */
  islandGlass: 'rgba(255, 255, 255, 0.86)',
  islandOutline: 'rgba(25, 63, 53, 0.22)',
  skeletonShine: 'rgba(255, 255, 255, 0.55)',
  skeletonClear: 'rgba(255, 255, 255, 0)',
  photoBackdrop: palette.white,
  /** Ground of the sign-up slides under the white form card (ivory by day). */
  onboardingGround: palette.ink[25],
} as const;

/** The colours in use: day values, replaced in place by `applyThemeTokens` (theme/mode.ts) at night. */
export const colors: typeof LIGHT_COLORS = { ...LIGHT_COLORS };

/** 4-pt spacing scale. */
/** Web search map (MapLibre): the OpenFreeMap tiles tinted to the app's ivory and sage, not plain grey. */
const LIGHT_MAP_TINT = { background: '#F0EEE7', residential: '#EAE8E0', building: '#E3E2D9', park: '#DCE4D6', wood: '#D3DDCE', water: '#C9D9DE', road: '#FFFFFF', roadMinor: '#E0E0E0', roadCasing: '#D5D5D5', label: '#000000', labelHalo: '#FFFFFF' } as const;
export const mapTint: typeof LIGHT_MAP_TINT = { ...LIGHT_MAP_TINT };

type Widen<T> = { -readonly [K in keyof T]?: T[K] extends readonly unknown[] ? readonly [string, string, ...string[]] : string };

/**
 * Night mode: the same app after dark. Deep forest grounds instead of ivory and white, warm light text, sage for links,
 * pale sage for titles and the active tab, a lighter terracotta for text on dark. The terracotta main action stays
 * `#B94C2E` (white on a lighter one fell to 4.2:1). Only what differs from the day is listed.
 */
const NIGHT_COLORS: Widen<typeof LIGHT_COLORS> = {
  background: '#111916', groupedBackground: '#0C1210', surface: '#1A2420', surfaceMuted: '#22302A', field: '#1C2722', fieldBorder: '#2E3D36', border: '#26332E',
  text: '#EEEBE3', textMuted: '#A3B2A8', textSubtle: '#76857C',
  primary: palette.green[200], primaryPressed: '#CFE0D3', primarySoft: '#22302A', secondary: palette.green[200], brand: palette.green[200], brandText: '#CFE0D3', brandTint: '#22302A', brandSurface: '#22302A',
  actionSoft: 'rgba(232, 137, 106, 0.16)', actionSoftText: '#F2A88C', actionSoftBorder: 'rgba(232, 137, 106, 0.22)', actionText: '#F2A88C',
  welcomeBackground: '#111916', welcomeShade: 'rgba(17, 25, 22, 0.45)', wordmark: '#CFE0D3', selected: '#2D5446', selectedBorder: '#2D5446',
  accentStrong: '#F8C46C', accentSoft: '#3A2C12', success: palette.green[200], successSoft: '#22302A', warning: '#F8C46C', warningSoft: '#3A2C12',
  danger: '#FF6B7A', dangerSoft: '#3A1D22', info: palette.green[200], infoSoft: '#22302A',
  skyLeaf: '#1F2E28', stageTrack: '#2B3833', skyWaterMint: '#1A2E2B', skyHoney: '#2F2A1C', skyBlueSage: '#1D2C2B', skySage: '#222D24',
  onboardingAccent: palette.green[200], onboardingTrack: 'rgba(247, 244, 237, 0.18)',
  homeCard: 'rgba(26, 36, 32, 0.86)', homeCardBorder: 'rgba(207, 224, 211, 0.12)', fetchFloor: 'rgba(255, 255, 255, 0.06)', fetchShadow: '#000000',
  plannerFree1: '#22302A', plannerFree2: '#3A5A4C', plannerFree3: palette.green[400],
  pricingGlass: 'rgba(26, 36, 32, 0.6)', pricingGlassBorder: 'rgba(207, 224, 211, 0.18)', pricingDeck: '#1A2420', pricingWas: '#7D8A83',
  pricingLaunch: 'rgba(79, 107, 93, 0.35)', pricingLaunchBorder: 'rgba(207, 224, 211, 0.2)',
  pricingGlassButton: 'rgba(26, 36, 32, 0.7)', pricingGlassButtonBorder: 'rgba(207, 224, 211, 0.2)',
  tabActive: '#CFE0D3', mapAction: '#2D5446',
  mapLand: '#17201C', mapBlock: '#1D2823', mapRoad: '#2B3833', mapPark: '#1B2A22', mapWater: '#152634',
  introGround: '#1A2420', introMark: '#2D5446', introCard: '#22302A', introChipText: '#CFE0D3',
  introTrack: 'rgba(207, 224, 211, 0.18)', introVerified: palette.green[200],
  chatBackground: '#0F1613', bubbleOwn: '#24453A', bubbleOther: '#22302A', sentTicks: '#7D8A83',
  scrim: 'rgba(0, 0, 0, 0.55)', scrimBlur: 'rgba(0, 0, 0, 0.45)', skeleton: 'rgba(207, 224, 211, 0.07)', skeletonShine: 'rgba(255, 255, 255, 0.08)',
  islandGlass: 'rgba(26, 36, 32, 0.88)', islandOutline: 'rgba(207, 224, 211, 0.18)', photoBackdrop: '#1A2420', onboardingGround: '#111916',
};

const NIGHT_GRADIENTS: Widen<typeof LIGHT_GRADIENTS> = {
  welcome: ['#16211D', '#131C18', '#0F1613'],
  welcomeVeil: ['rgba(17,25,22,0.82)', 'rgba(17,25,22,0.6)', 'rgba(17,25,22,0)'],
  logoGround: ['#1A2621', '#151F1B', '#111916'],
  stageBar: [palette.green[500], palette.green[200]],
  tabSkyFade: ['rgba(17,25,22,0)', 'rgba(17,25,22,0.82)', '#111916'],
  pricingGround: ['#1F332B', '#18251F', '#141D19', '#111916'],
};

const NIGHT_MAP_TINT: Widen<typeof LIGHT_MAP_TINT> = { background: '#151E1A', residential: '#19231F', building: '#1D2823', park: '#1B2A22', wood: '#192720', water: '#152634', road: '#3A4842', roadMinor: '#2B3833', roadCasing: '#222E29', label: '#FFFFFF', labelHalo: '#111916' };

/**
 * Liquid glass of the controls (founder's request of 22/12/2026). `fill`: floating controls over content (with a blur,
 * `Glass`); `bar`: the tab bar, denser so its labels always read; `quiet`: controls on a flat ground (a forest tint,
 * clear glass would look grey there). Only bars and buttons are glass. Rims: light from the top left.
 */
const LIGHT_GLASS = {
  fill: 'rgba(255, 255, 255, 0.55)',
  bar: 'rgba(255, 255, 255, 0.72)',
  /** The travelling lens of a tab bar: clearer, brighter glass. */
  lens: 'rgba(255, 255, 255, 0.78)',
  quiet: 'rgba(25, 63, 53, 0.08)',
  quietPressed: 'rgba(25, 63, 53, 0.16)',
  rim: 'inset 1px 1px 1px rgba(255, 255, 255, 0.95), inset -1px -1px 1px rgba(255, 255, 255, 0.5), inset 0px 0px 0px 0.5px rgba(25, 63, 53, 0.12)',
  tintedRim: 'inset 0px 1.5px 1px rgba(255, 255, 255, 0.42), inset 0px -1px 1px rgba(255, 255, 255, 0.16), inset 0px 0px 0px 0.5px rgba(0, 0, 0, 0.14)',
};
const NIGHT_GLASS: typeof LIGHT_GLASS = {
  fill: 'rgba(34, 48, 42, 0.55)',
  bar: 'rgba(26, 36, 32, 0.74)',
  lens: 'rgba(255, 255, 255, 0.14)',
  quiet: 'rgba(207, 224, 211, 0.1)',
  quietPressed: 'rgba(207, 224, 211, 0.18)',
  rim: 'inset 1px 1px 1px rgba(255, 255, 255, 0.22), inset -1px -1px 1px rgba(255, 255, 255, 0.08), inset 0px 0px 0px 0.5px rgba(207, 224, 211, 0.18)',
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

/** Cards float on a soft forest-tinted shadow (plus their hairline); floating = sheets, menus, map card. */
export const shadow = {
  card: {
    shadowColor: '#0C221D',
    shadowOpacity: 0.07,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  floating: {
    shadowColor: '#0C221D',
    shadowOpacity: 0.14,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  /** Soft forest glow under the identity cards. */
  forest: {
    shadowColor: '#0C221D',
    shadowOpacity: 0.24,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  /** Glow under the terracotta main button. */
  action: {
    shadowColor: '#8F3A22',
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
