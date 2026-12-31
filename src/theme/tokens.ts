/**
 * 4PetsGo design tokens — the single source of truth for the visual identity.
 * Never hard-code a colour, font size, spacing or radius in a screen: import from `@/theme`.
 */

/**
 * Brand palette — v8 (30/12/2026): the founder's palette « Heure dorée » (choice B), with the logo T3 (brown paw in a
 * cream square). No brand green any more: the app takes the warm light of the entry screen's street photo.
 * - Cocoa `#6B3A1E`: identity, titles, links, the selected filter and the active tab.
 * - Sand `#F0C89A`: rings, soft grounds and accents (never text on ivory).
 * - Ivory `#F7F4ED`: the app ground; cards stay white on it.
 * - Warm charcoal `#2B211B`: text.
 * - Terracotta `#B94C2E`: the ONE main action of each screen, nothing else (white on it 5.08:1, the same at night).
 * Gold stays for rewards only: stars, Paw Points, favourites, the Plus and Club seals.
 * Night: the brown gradient of the sign-up head (`#4A2E1C` → `#17110D`), sand titles, the same terracotta.
 *
 * Contrast on ivory: charcoal 14.3:1 · text2 `#76655A` 5.1:1 · cocoa 8.5:1 · terracotta 4.62:1. Night: text 15.2:1, text2 7.1:1, sand 12.2:1.
 * Ink 400 is for placeholders and icons only.
 */
export const palette = {
  ink: {
    900: '#2B211B', // warm charcoal: text
    700: '#46382F',
    500: '#76655A', // secondary text
    400: '#A39385', // placeholders, inactive icons
    300: '#D3C6B8',
    200: '#E9DFD2', // separators, borders
    100: '#F2EBE1', // grouped background, fields, idle chips
    50: '#FBF8F3',
    25: '#F7F4ED', // ivory: the app ground
  },
  white: '#FFFFFF',
  /** Cocoa and sand (« Heure dorée »), from the softest surface to the deepest cocoa. */
  cocoa: {
    50: '#F6EBDB', // soft brand surfaces
    100: '#F1DFC7',
    200: '#F0C89A', // sand
    400: '#C68B5E', // deep sand (icons)
    500: '#8A5A3A', // sand text on ivory (5.3:1)
    700: '#6B3A1E', // cocoa: identity, titles, links, verified, success
    800: '#55301A', // pressed / deepest stop
    900: '#3A1F10',
  },
  /** Night grounds: the sign-up head's brown gradient, from its top to the app ground. */
  night: {
    head: '#4A2E1C',
    mid: '#2A1C13',
    ground: '#17110D',
    card: '#221A14',
    soft: '#2E231A',
    line: '#3A2C21',
    text: '#F1E6DA',
    muted: '#B09C8A',
    subtle: '#85735F',
    sand: '#F2C9A0',
    sandLight: '#F7DABA',
  },
  /** The exclusive main action, and its light glass for secondary buttons (tone E, 30/12/2026). */
  terracotta: {
    50: '#F8DED2', // light terracotta glass
    200: '#F2A88C', // apricot: terracotta text and the progress bar at night
    300: '#E8896A', // start of the sign-up progress bar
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
    own: '#F6EBDB', // my bubbles: pale sand
    readBlue: '#34B7F1', // read receipts, like WhatsApp (founder's request, 02/12/2026)
    sentGrey: '#A39385', // sent, not read yet
  },
} as const;

/** Shared gradient stops. */
const gradientStops = { leaf: palette.cocoa[500] } as const;

/** Gradients (expo-linear-gradient), top-left → bottom-right unless stated. Day values; night in `NIGHT_GRADIENTS`. */
const LIGHT_GRADIENTS = {
  /** The one main action per screen: terracotta, barely shaded so the white label stays at 5:1 everywhere. */
  action: ['#BE5131', palette.terracotta[500], '#AE4629'] as const,
  /** Forest identity cards (Plus, Agenda Plus, contract): the same by day and at night. */
  forest: ['#7A4526', palette.cocoa[700], palette.cocoa[800]] as const,
  /** Sage → forest: hero banners, brand badges. */
  brand: [palette.cocoa[400], gradientStops.leaf, palette.cocoa[700]] as const,
  /** Entry screen and sign-up ground (top → bottom): ivory into a breath of sage. */
  welcome: [palette.ink[25], '#F5ECDF', palette.cocoa[50]] as const,
  /** Progress bar of the sign-up slides (left → right): sage into forest. */
  stageBar: [palette.terracotta[300], palette.terracotta[500]] as const,
  /** Progress bar of the sign-up slides over their forest head (left → right): sage into ivory. */
  onboardingProgress: [palette.terracotta[300], palette.terracotta[500]] as const,
  /** Sign-up slides (founder's choice D of 17/12/2026): forest head behind the question, gold progress. */
  onboardingHead: ['#F1CFA4', '#F6E4CB', palette.ink[25]] as const,
  /**
   * Entry screen ground (top → bottom): ivory into a breath of sage, under the logo T3. The showcase pages hand
   * over to it.
   */
  logoGround: [palette.ink[25], '#F5ECDF', palette.cocoa[50]] as const,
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
  tipVeil: ['rgba(58,31,16,0.96)', 'rgba(85,48,26,0.84)', 'rgba(85,48,26,0.3)', 'rgba(85,48,26,0)'] as const,
  tipVeilStops: [0, 0.34, 0.62, 1] as const,
  /** Soft shade at the bottom of the advice photo, so the dots and the edge stay calm. */
  tipShade: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.18)'] as const,
  /** Transparent end of the fade over the left edge of the Owner Club photo (forest 800 at 0). */
  clubEdgeClear: 'rgba(58,31,16,0)',
  /** Entry screen: the veil over the top of the street photo, so the logo and the tagline read (top → bottom). */
  welcomeVeil: ['rgba(247,244,237,0.86)', 'rgba(247,244,237,0.7)', 'rgba(247,244,237,0)'] as const,
  welcomeVeilStops: [0, 0.55, 0.85] as const,
  /** Rewards: Paw Points, levels. */
  gold: ['#F8C46C', palette.gold[500]] as const,
  /** Pricing pages (Pro, Owner Club): sage → ivory ground behind the glass. */
  pricingGround: [palette.cocoa[200], palette.cocoa[100], '#F4ECE1', palette.ink[25]] as const,
  /** Offer at the end of sign-up: the photo darkens under its white title, then melts into the ground. */
  offerShade: ['rgba(43, 33, 27, 0)', 'rgba(43, 33, 27, 0.55)', palette.ink[25]] as const,
  /** Owner Club card of the Profile (version A, 31/12/2026): a charcoal veil under « Partez l'esprit léger », the same by day and at night. */
  clubCardShade: ['rgba(43, 33, 27, 0)', 'rgba(43, 33, 27, 0.78)'] as const,
  pricingGroundStops: [0, 0.3, 0.7, 1] as const,
  /**
   * The highlighted plan: the brand's own cocoa (sand 500 → cocoa 700), as translucent glass over a blur.
   */
  pricingHotGlass: ['rgba(138, 90, 58, 0.74)', 'rgba(107, 58, 30, 0.8)', 'rgba(85, 48, 26, 0.88)'] as const,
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
  welcomeShade: 'rgba(23, 17, 13, 0)',
  /** Forest surfaces that stay forest at night (identity cards, the Club slide, the monthly plan button). */
  forest: palette.cocoa[700],
  forestDeep: palette.cocoa[800],
  /** Secondary buttons (tone E): light terracotta glass, dark terracotta label, a hairline. */
  actionSoft: 'rgba(248, 222, 210, 0.9)',
  actionSoftText: palette.terracotta[700],
  actionSoftBorder: 'rgba(185, 76, 46, 0.18)',
  /** Terracotta text links on white (« Mot de passe oublié ? »). */
  actionText: palette.terracotta[600],
  /** Brand cocoa: links, icons that carry meaning, positive states. */
  primary: palette.cocoa[700],
  primaryPressed: palette.cocoa[800],
  primarySoft: palette.cocoa[50],
  secondary: palette.cocoa[700],
  brand: palette.cocoa[700],
  brandText: palette.cocoa[700],
  brandTint: palette.cocoa[50],
  brandSurface: palette.cocoa[50],
  cream: palette.cream,
  /** Soft cream text on the forest Pro card. */
  creamSoft: 'rgba(247, 244, 237, 0.82)',
  /** Glass ring of the gold seal on the forest Pro card. */
  creamGlass: 'rgba(247, 244, 237, 0.14)',
  /** Welcome / sign-in screen (solid fallback of `gradients.welcome`). */
  welcomeBackground: palette.cocoa[100],
  wordmark: palette.cocoa[700],
  /** Selected filter chip and segmented pill: forest, white label. */
  selected: palette.cocoa[700],
  selectedBorder: palette.cocoa[700],
  selectedText: palette.white,
  accent: palette.gold[500],
  accentStrong: palette.gold[700],
  accentSoft: palette.gold[100],
  /** Text on the gold accent and gold buttons: the same by day and at night. */
  onAccent: palette.ink[900],
  onGold: palette.gold[700],
  /** Forest text and the white seal on gold surfaces (pills, buttons, Club cards): the same by day and at night. */
  onGoldDeep: palette.cocoa[800],
  goldSeal: palette.white,
  /** Round bubble of the level paw, like the Paw Points coin beside it: cream face, terracotta rim, by day and at night. */
  levelBubble: palette.cream,
  levelBubbleRim: palette.terracotta[500],
  success: palette.cocoa[700],
  successSoft: palette.cocoa[50],
  warning: palette.gold[700],
  warningSoft: palette.gold[100],
  danger: palette.red[500],
  dangerSoft: palette.red[50],
  info: palette.cocoa[700],
  infoSoft: palette.cocoa[50],
  /** Top colours of the tab sky (see `gradients.tabSkyFade`): homes, search and agenda, missions and requests, statistics, profile. */
  skyLeaf: '#F3D3A9',
  /** Empty part of the sign-up progress bar. */
  stageTrack: '#EEDFCB',
  skyWaterMint: '#F1DCC4',
  skyHoney: '#EFD3B0',
  skyBlueSage: '#EAD8C8',
  skySage: '#EBDCC6',
  /** Ring, step label and empty bar over the forest head of the sign-up slides. */
  onboardingAccent: palette.cocoa[200],
  onboardingTrack: 'rgba(107, 58, 30, 0.14)',
  /** Question, subtitle, step label and glass buttons over the sign-up head (sand by day, brown at night). */
  onboardingTitle: palette.cocoa[900],
  onboardingSubtitle: '#6A4C36',
  onboardingKicker: palette.terracotta[700],
  onboardingGlass: 'rgba(255, 255, 255, 0.55)',
  /**
   * Owner home surfaces (founder's request of 16/12/2026: « too white »): a warm white glass over the sky, with a
   * faint forest edge. Search, service tiles, header buttons and Pet Sitter cards.
   */
  homeCard: 'rgba(255, 252, 246, 0.86)',
  homeCardBorder: 'rgba(107, 58, 30, 0.12)',
  /** Ball-and-dog game of the sign-in screen: the ground line, and the shadows under the dog and the ball. */
  fetchFloor: 'rgba(107, 58, 30, 0.12)',
  fetchShadow: '#000000',
  homeBanner: palette.cocoa[500],
  homeBannerAccent: palette.cocoa[200],
  /** Owner Club planner: a day with few, some, many Pet Sitters free. */
  plannerFree1: palette.cocoa[50],
  plannerFree2: palette.cocoa[200],
  plannerFree3: palette.cocoa[400],
  /** Pricing table cards: frosted glass, the highlighted plan more opaque with a gold edge. */
  pricingGlass: 'rgba(255, 255, 255, 0.48)',
  pricingGlassBorder: 'rgba(255, 255, 255, 0.75)',
  pricingHotBorder: 'rgba(236, 176, 74, 0.85)',
  /** Phone deck: the cards stand on one another, so they are solid (the one behind never shows through). */
  pricingDeck: '#FBFAF6',
  /** Crossed reference price: grey text, red line. */
  pricingWas: palette.ink[400],
  /** « Prix de lancement » pill: sage glass with a forest hairline. */
  pricingLaunch: 'rgba(240, 200, 154, 0.45)',
  pricingLaunchBorder: 'rgba(107, 58, 30, 0.18)',
  /** Current-plan button: light glass. */
  pricingGlassButton: 'rgba(255, 255, 255, 0.6)',
  pricingGlassButtonBorder: 'rgba(107, 58, 30, 0.18)',
  /** Owner Club banner: gold label text and its glass pill on the forest veil. */
  goldLight: '#F8C46C',
  goldGlass: 'rgba(239, 164, 58, 0.24)',
  /** A light glass pill on a dark photo veil (advice banners). */
  glassOnDark: 'rgba(255,255,255,0.16)',
  /** The « Owner Club » label on the Profile card's photo: a dark glass pill under the gold text. */
  clubTagGlass: 'rgba(43, 33, 27, 0.45)',
  tabActive: palette.cocoa[700],
  /** Search map: sand pins, gold selected pin, cocoa "Voir le profil". */
  mapPin: palette.cocoa[500],
  mapPinSelected: palette.gold[500],
  mapAction: palette.cocoa[700],
  /** Schematic web map: land, blocks and roads. */
  mapLand: '#F2EDE4',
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
  introGround: palette.cocoa[50],
  introMark: '#EFD3B0',
  introCard: '#FFFFFF',
  introChipText: palette.cocoa[700],
  introTrack: 'rgba(107, 58, 30, 0.15)',
  introVerified: palette.cocoa[700],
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
  scrim: 'rgba(42, 22, 8, 0.38)',
  /** QR code scanner (09/12/2026): the frame's corners and the hint pill over the camera. */
  scanFrame: palette.white,
  scanPill: 'rgba(255, 255, 255, 0.18)',
  /** Dark modules of a mission QR code, on white. */
  qrInk: palette.ink[900],
  /** Veil over the blurred background behind sheets and dialogs (UX law 6): lighter, the blur does the rest. */
  scrimBlur: 'rgba(42, 22, 8, 0.2)',
  // Loading placeholders (UX law 9): soft forest ground with a light sweep.
  skeleton: 'rgba(107, 58, 30, 0.08)',
  /** The site's floating header (island), also over the visitors' search: frosted white. */
  islandGlass: 'rgba(255, 255, 255, 0.86)',
  islandOutline: 'rgba(107, 58, 30, 0.22)',
  skeletonShine: 'rgba(255, 255, 255, 0.55)',
  skeletonClear: 'rgba(255, 255, 255, 0)',
  photoBackdrop: palette.white,
  /** Ground of the sign-up slides under the white form card (ivory by day). */
  onboardingGround: palette.ink[25],
  /** Elastic switch (30/12/2026): white thumb, light track when off; on uses `primary`. */
  switchThumb: palette.white,
  switchTrackOff: palette.ink[200],
  /** Text on a solid danger fill (« Supprimer » held to the end). */
  onDanger: palette.white,
} as const;

/** The colours in use: day values, replaced in place by `applyThemeTokens` (theme/mode.ts) at night. */
export const colors: typeof LIGHT_COLORS = { ...LIGHT_COLORS };

/** 4-pt spacing scale. */
/** Web search map (MapLibre): the OpenFreeMap tiles tinted to the app's ivory and sage, not plain grey. */
const LIGHT_MAP_TINT = { background: '#F2EDE4', residential: '#ECE5DA', building: '#E5DCCF', park: '#DCE4D6', wood: '#D3DDCE', water: '#C9D9DE', road: '#FFFFFF', roadMinor: '#E0E0E0', roadCasing: '#D5D5D5', label: '#000000', labelHalo: '#FFFFFF' } as const;
export const mapTint: typeof LIGHT_MAP_TINT = { ...LIGHT_MAP_TINT };

type Widen<T> = { -readonly [K in keyof T]?: T[K] extends readonly unknown[] ? readonly [string, string, ...string[]] : string };

/**
 * Night mode: the same app after dark. Deep forest grounds instead of ivory and white, warm light text, sage for links,
 * pale sage for titles and the active tab, a lighter terracotta for text on dark. The terracotta main action stays
 * `#B94C2E` (white on a lighter one fell to 4.2:1). Only what differs from the day is listed.
 */
const NIGHT_COLORS: Widen<typeof LIGHT_COLORS> = {
  background: palette.night.ground, groupedBackground: '#120D0A', surface: palette.night.card, surfaceMuted: palette.night.soft, field: '#241B15', fieldBorder: palette.night.line, border: '#33271E',
  text: palette.night.text, textMuted: palette.night.muted, textSubtle: palette.night.subtle,
  primary: palette.night.sand, primaryPressed: palette.night.sandLight, primarySoft: palette.night.soft, secondary: palette.night.sand, brand: palette.night.sand, brandText: palette.night.sandLight, brandTint: palette.night.soft, brandSurface: palette.night.soft,
  actionSoft: 'rgba(232, 137, 106, 0.16)', actionSoftText: palette.terracotta[200], actionSoftBorder: 'rgba(232, 137, 106, 0.22)', actionText: palette.terracotta[200],
  welcomeBackground: palette.night.ground, welcomeShade: 'rgba(23, 17, 13, 0.45)', wordmark: palette.night.sandLight, selected: palette.night.sand, selectedBorder: palette.night.sand, selectedText: palette.cocoa[900],
  accentStrong: '#F8C46C', accentSoft: '#3A2C12', success: palette.night.sand, successSoft: palette.night.soft, warning: '#F8C46C', warningSoft: '#3A2C12',
  danger: '#FF6B7A', dangerSoft: '#3A1D22', info: palette.night.sand, infoSoft: palette.night.soft,
  skyLeaf: palette.night.head, stageTrack: palette.night.line, skyWaterMint: '#3E2A1D', skyHoney: '#46301C', skyBlueSage: '#3A2A20', skySage: '#40301F',
  onboardingAccent: '#5A3E2A', onboardingTrack: 'rgba(242, 201, 160, 0.16)',
  onboardingTitle: '#FBE8D2', onboardingSubtitle: '#C9AC92', onboardingKicker: palette.terracotta[200], onboardingGlass: 'rgba(255, 255, 255, 0.12)',
  homeCard: 'rgba(34, 26, 20, 0.86)', homeCardBorder: 'rgba(242, 201, 160, 0.12)', fetchFloor: 'rgba(255, 255, 255, 0.06)', fetchShadow: '#000000',
  plannerFree1: palette.night.soft, plannerFree2: '#5A3E2A', plannerFree3: palette.cocoa[400],
  pricingGlass: 'rgba(34, 26, 20, 0.6)', pricingGlassBorder: 'rgba(242, 201, 160, 0.18)', pricingDeck: palette.night.card, pricingWas: palette.night.subtle,
  pricingLaunch: 'rgba(138, 90, 58, 0.35)', pricingLaunchBorder: 'rgba(242, 201, 160, 0.2)',
  pricingGlassButton: 'rgba(34, 26, 20, 0.7)', pricingGlassButtonBorder: 'rgba(242, 201, 160, 0.2)',
  tabActive: palette.night.sand, mapAction: palette.cocoa[700],
  switchTrackOff: '#3A2C21', onDanger: '#2A0D12',
  mapLand: '#1C1511', mapBlock: '#241B15', mapRoad: palette.night.line, mapPark: '#22211A', mapWater: '#152634',
  introGround: palette.night.card, introMark: '#5A3E2A', introCard: palette.night.soft, introChipText: palette.night.sandLight,
  introTrack: 'rgba(242, 201, 160, 0.18)', introVerified: palette.night.sand,
  chatBackground: '#140F0C', bubbleOwn: palette.night.head, bubbleOther: palette.night.soft, sentTicks: palette.night.subtle,
  scrim: 'rgba(0, 0, 0, 0.55)', scrimBlur: 'rgba(0, 0, 0, 0.45)', skeleton: 'rgba(242, 201, 160, 0.07)', skeletonShine: 'rgba(255, 255, 255, 0.08)',
  islandGlass: 'rgba(34, 26, 20, 0.88)', islandOutline: 'rgba(242, 201, 160, 0.18)', photoBackdrop: palette.night.card, onboardingGround: palette.night.ground,
};

const NIGHT_GRADIENTS: Widen<typeof LIGHT_GRADIENTS> = {
  welcome: [palette.night.card, '#1C1511', palette.night.ground],
  welcomeVeil: ['rgba(23,17,13,0.82)', 'rgba(23,17,13,0.6)', 'rgba(23,17,13,0)'],
  logoGround: [palette.night.card, '#1C1511', palette.night.ground],
  stageBar: [palette.terracotta[200], palette.terracotta[300]],
  onboardingProgress: [palette.terracotta[200], palette.terracotta[300]],
  onboardingHead: [palette.night.head, palette.night.mid, palette.night.ground],
  tabSkyFade: ['rgba(23,17,13,0)', 'rgba(23,17,13,0.82)', palette.night.ground],
  pricingGround: ['#3A2618', palette.night.mid, '#1D1510', palette.night.ground],
  offerShade: ['rgba(23, 17, 13, 0)', 'rgba(23, 17, 13, 0.6)', palette.night.ground],
};

const NIGHT_MAP_TINT: Widen<typeof LIGHT_MAP_TINT> = { background: '#1A1410', residential: '#201813', building: '#261D17', park: '#22211A', wood: '#1F1F18', water: '#152634', road: palette.night.line, roadMinor: palette.night.soft, roadCasing: '#241B15', label: '#FFFFFF', labelHalo: palette.night.ground };

/**
 * Liquid glass of the controls (founder's request of 22/12/2026). `fill`: floating controls over content (with a blur,
 * `Glass`); `bar`: the tab bar, denser so its labels always read; `quiet`: controls on a flat ground (a forest tint,
 * clear glass would look grey there). Only bars and buttons are glass. Rims: light from the top left.
 */
const LIGHT_GLASS = {
  fill: 'rgba(255, 255, 255, 0.55)',
  bar: 'rgba(255, 255, 255, 0.72)',
  quiet: 'rgba(107, 58, 30, 0.08)',
  quietPressed: 'rgba(107, 58, 30, 0.16)',
  rim: 'inset 1px 1px 1px rgba(255, 255, 255, 0.95), inset -1px -1px 1px rgba(255, 255, 255, 0.5), inset 0px 0px 0px 0.5px rgba(107, 58, 30, 0.12)',
  tintedRim: 'inset 0px 1.5px 1px rgba(255, 255, 255, 0.42), inset 0px -1px 1px rgba(255, 255, 255, 0.16), inset 0px 0px 0px 0.5px rgba(0, 0, 0, 0.14)',
};
const NIGHT_GLASS: typeof LIGHT_GLASS = {
  fill: 'rgba(46, 35, 26, 0.55)',
  bar: 'rgba(34, 26, 20, 0.74)',
  quiet: 'rgba(242, 201, 160, 0.1)',
  quietPressed: 'rgba(242, 201, 160, 0.18)',
  rim: 'inset 1px 1px 1px rgba(255, 255, 255, 0.22), inset -1px -1px 1px rgba(255, 255, 255, 0.08), inset 0px 0px 0px 0.5px rgba(242, 201, 160, 0.18)',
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
    shadowColor: '#2A1608',
    shadowOpacity: 0.07,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  floating: {
    shadowColor: '#2A1608',
    shadowOpacity: 0.14,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  /** Soft forest glow under the identity cards. */
  forest: {
    shadowColor: '#2A1608',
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
