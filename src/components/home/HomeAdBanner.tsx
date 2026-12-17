import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { Icon, Tappable, Text, type IconName } from '@/components/ui';
import { DEMO_MODE } from '@/config/demo';
import { CLUB_PRICE_CENTS, isClubActive } from '@/features/club/club';
import { currencyFor, formatMoney } from '@/features/pricing/pricing';
import { getCity } from '@/features/sitters/cities';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, motion, radius, shadow, spacing } from '@/theme';
import { useT } from '@/i18n';
import { blockTabSwipe } from '@/components/navigation/TabSwipe';

export type AdSlide = {
  id: string;
  /** club: holiday photo under the forest veil, gold label (Owner Club), pro: forest green (4PetsGo Pro), tip: photo under the forest veil. */
  kind: 'club' | 'pro' | 'tip';
  icon: IconName;
  title: string;
  body: string;
  cta: string;
  onPress: () => void;
  /** Advice and Owner Club: its own photo (founder's request, 04/12/2026), else the golden retriever. */
  photo?: number;
  /** Owner Club and 4PetsGo Pro: the advantages as short lines with a gold tick, in place of the body. */
  chips?: string[];
  /** Where the photo is anchored (Owner Club and 4PetsGo Pro: the subject on the right of the text). */
  photoTop?: { phone: string; wide: string };
  photoAlt?: string;
};

const ROTATE_MS = 6000;

/**
 * The Home banner as an advertising carousel (founder's request, 03/12/2026): the Owner Club for Owners who are
 * not members yet (nothing about the Club once a member, 07/12/2026), then short advice for a good stay. It turns
 * every 6 s (still with « Réduire les animations »), can be swiped, and every slide leads somewhere real.
 */
export function HomeAdBanner() {
  const owner = useAppStore((s) => s.owner);
  const pets = useAppStore((s) => s.pets);
  const member = isClubActive(owner);
  const firstPet = pets[0];
  const careOf = () =>
    firstPet ? router.push({ pathname: '/pet/[id]/edit', params: { id: firstPet.id, section: 'care' } }) : router.push('/pet/new');

  const slides: AdSlide[] = [
    // The Club can be bought on the web for now (Apple In-App Purchase on the iPhone comes later).
    ...(owner && !member && (Platform.OS === 'web' || DEMO_MODE)
      ? [
          {
            // A + C of 16/12/2026: a man hugging his dog under the forest veil, gold label, advantages as plain text with gold
            // ticks (no pills, founder's request), the price on a gold button.
            id: 'club',
            kind: 'club' as const,
            icon: 'mci:crown' as IconName,
            title: 'Partez l’esprit léger',
            body: '1 % de frais au lieu de 5 %, annulation remboursée et vos demandes en priorité.',
            chips: ['1 % de frais', 'Annulation remboursée', 'Priorité'],
            cta: `Rejoindre · ${formatMoney(CLUB_PRICE_CENTS, currencyFor(getCity(owner.cityId).country))} / an`,
            onPress: () => router.push('/owner-club'),
            photo: require('@/assets/images/tips/club-walk.jpg'),
            photoTop: { phone: '55%', wide: '28%' },
            photoAlt: 'Deux chiens qui courent sur un chemin au coucher du soleil',
          },
        ]
      : []),
    // An Owner Club member sees no Club slide at all (founder's request, 07/12/2026): only the advice.
    { id: 'bag', kind: 'tip', icon: 'briefcase', title: 'Préparez sa valise', body: 'Croquettes habituelles, laisse et jouet préféré : il se sentira chez lui.', cta: 'Sa fiche de soins', onPress: careOf, photo: require('@/assets/images/tips/bowl.jpg'), photoAlt: 'Un chiot devant sa gamelle' },
    { id: 'vaccines', kind: 'tip', icon: 'shield', title: 'Vaccins à jour', body: 'Notez-les dans la fiche Santé avant une garde.', cta: 'Compléter', onPress: careOf, photo: require('@/assets/images/tips/care-cat.jpg'), photoAlt: 'Des mains qui prennent soin d’un chat' },
    { id: 'meet', kind: 'tip', icon: 'users', title: 'Une rencontre avant la garde', body: 'Votre animal sera plus serein s’il connaît déjà son Pet Sitter.', cta: 'Trouver un Pet Sitter', onPress: () => router.push('/search'), photo: require('@/assets/images/tips/meet.jpg'), photoAlt: 'Un couple souriant avec son chien' },
    { id: 'news', kind: 'tip', icon: 'moon', title: 'Des nouvelles dès le premier soir', body: 'Le Pet Sitter vous envoie la First Night Update après la remise.', cta: 'Mes missions', onPress: () => router.push('/missions'), photo: require('@/assets/images/tips/sleeping-cat.jpg'), photoAlt: 'Un chat endormi' },
  ];
  return <AdCarousel slides={slides} testID="home-banner" />;
}

/** The turning banner itself (Owners' Home, Pet Sitters' Profile): 6 s per slide, swipe or dots. */
export function AdCarousel({ slides, testID }: { slides: AdSlide[]; testID: string }) {
  const t = useT();
  const reduced = useReducedMotion();

  // Tablet and computer: a taller banner, a wider photo and larger text (founder's request, 05/12/2026).
  const wide = useBreakpoint() !== 'phone';
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const count = slides.length;
  const go = (i: number) => {
    const next = ((i % count) + count) % count;
    setIndex(next);
    if (width) scroller.current?.scrollTo({ x: next * width, animated: !reduced });
  };
  // Turns by itself; a swipe or a dot restarts the timer.
  useEffect(() => {
    if (!width || count < 2) return;
    const timer = setTimeout(() => go(index + 1), ROTATE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, width, count]);

  return (
    <View style={styles.wrap} testID={testID}>
      <View style={[styles.frame, wide && styles.frameWide]} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
        <ScrollView
          onTouchStart={blockTabSwipe} // the banner keeps its own swipe
          ref={scroller}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          onMomentumScrollEnd={(e) => width && setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          onScroll={(e) => {
            // The web has no momentum event: follow the snapped position.
            if (Platform.OS === 'web' && width) {
              const i = Math.round(e.nativeEvent.contentOffset.x / width);
              if (i !== index && Math.abs(e.nativeEvent.contentOffset.x - i * width) < 2) setIndex(i);
            }
          }}>
          {slides.map((s) => {
            // Owner Club and the 4PetsGo Pro offer share one premium look (founder's request, 16/12/2026): unedited photo on the right,
            // gold label on glass, advantages with gold ticks, a full-width gold button with the price.
            const premium = !!s.chips && s.kind !== 'tip';
            return (
            <Tappable
              key={s.id}
              accessibilityRole="button"
              accessibilityLabel={`${t(s.title)}. ${t(s.body)}`}
              onPress={s.onPress}
              noSpring
              style={[styles.slide, wide && styles.slideWide, premium && styles.clubSlide, { width: width || undefined }]}
              testID={`home-ad-${s.id}`}>
              {s.kind === 'tip' || premium ? (
                <>
                  {/* Advice: the photo is the whole banner, under a forest veil that clears towards the right. */}
                  <Image
                    source={s.photo ?? require('@/assets/images/home-golden.png')}
                    style={[StyleSheet.absoluteFill, premium && (wide ? styles.clubPhotoWide : styles.clubPhoto)]}
                    contentFit="cover"
                    contentPosition={premium ? { right: 0, top: (wide ? s.photoTop?.wide : s.photoTop?.phone) ?? '50%' } : wide ? { right: 0, top: '35%' } : { right: '20%', top: '35%' }}
                    transition={motion.imageFade}
                    accessibilityLabel={t(s.photoAlt ?? 'Un golden retriever souriant')}
                  />
                  {premium && (
                    // Blends the left edge of the unedited photo into the forest background.
                    <LinearGradient
                      colors={[colors.actionPressed, gradients.clubEdgeClear]}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={[styles.clubEdge, wide ? styles.clubEdgeWide : styles.clubEdgePhone]}
                    />
                  )}
                  <LinearGradient colors={gradients.tipShade} start={{ x: 0.5, y: 0.4 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />
                  <LinearGradient colors={gradients.tipVeil} locations={gradients.tipVeilStops} start={{ x: 0, y: 0.5 }} end={{ x: wide ? 0.72 : 1.1, y: 0.5 }} style={StyleSheet.absoluteFill} />
                </>
              ) : (
                <>
                  <LinearGradient
                    colors={gradients.action}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <View style={styles.crownWrap}>
                    <Icon name="mci:check-decagram" size={72} color="accent" />
                  </View>
                </>
              )}
              <View style={[styles.text, wide && styles.textWide, !wide && premium && styles.textClub]}>
                <View style={[styles.titleRow, s.kind === 'tip' && styles.tipLabel, premium && styles.clubLabel]}>
                  <Icon name={s.icon} size={18} color={premium ? 'goldLight' : s.kind === 'pro' ? 'accent' : 'textInverse'} />
                  <Text variant="label" color={premium ? 'goldLight' : s.kind === 'pro' ? 'accent' : 'textInverse'}>
                    {s.kind === 'club' ? 'Owner Club' : s.kind === 'pro' ? '4PetsGo Pro' : 'Conseil'}
                  </Text>
                </View>
                <Text variant={wide ? 'displayS' : 'title'} color={s.kind === 'club' || s.kind === 'pro' ? 'cream' : 'textInverse'} numberOfLines={2}>
                  {s.title}
                </Text>
                {s.chips ? (
                  <View style={styles.chips}>
                    {s.chips.map((c) => (
                      <View key={c} style={styles.chip}>
                        <Icon name="check" size={13} color="goldLight" />
                        <Text variant="caption" color="cream">
                          {c}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text variant={wide ? 'callout' : 'caption'} color={s.kind === 'pro' ? 'creamSoft' : 'textInverse'} numberOfLines={3}>
                    {s.body}
                  </Text>
                )}
                {premium ? (
                  <LinearGradient colors={gradients.gold} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={[styles.cta, styles.ctaClub]}>
                    <Text variant="label" color="actionPressed">
                      {s.cta}
                    </Text>
                    <Icon name="chevron-right" size={14} color="actionPressed" />
                  </LinearGradient>
                ) : (
                  <View style={[styles.cta, s.kind === 'pro' ? styles.ctaPro : styles.ctaTip]}>
                    <Text variant="label" color="text">
                      {s.cta}
                    </Text>
                    <Icon name="chevron-right" size={14} color="text" />
                  </View>
                )}
              </View>
            </Tappable>
            );
          })}
        </ScrollView>
      </View>
      {count > 1 ? (
        <View style={styles.dots} accessibilityRole="tablist">
          {slides.map((s, i) => (
            <Tappable
              key={s.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: i === index }}
              accessibilityLabel={s.title}
              onPress={() => go(i)}
              hitSlop={8}
              testID={`home-ad-dot-${s.id}`}>
              <View style={[styles.dot, i === index ? styles.dotOn : null]} />
            </Tappable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  frame: { height: 184, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.homeBanner, ...shadow.card },
  slide: { height: 184, overflow: 'hidden' },
  frameWide: { height: 224 },
  slideWide: { height: 224 },
  /** Owner Club: the photo (unedited) starts further right, so the two dogs sit beside the text; the veil hides its left edge. */
  clubSlide: { backgroundColor: colors.actionPressed },
  clubPhoto: { left: '26%' },
  clubPhotoWide: { left: '48%' },
  clubEdge: { position: 'absolute', top: 0, bottom: 0 },
  clubEdgePhone: { left: '26%', width: '22%' },
  clubEdgeWide: { left: '48%', width: '16%' },
  tipLabel: { alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.glassOnDark, marginBottom: spacing.xxs },
  crownWrap: { position: 'absolute', right: spacing.xl, top: 0, bottom: 0, justifyContent: 'center', opacity: 0.9 },
  text: { flex: 1, justifyContent: 'center', width: '64%', maxWidth: 360, gap: spacing.xxs, padding: spacing.lg, zIndex: 1 },
  textWide: { flex: 1, width: '50%', maxWidth: 520, justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.xl },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  // Owner Club on a phone: room for the pills on two lines at most.
  textClub: { width: '86%' },
  cta: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.xxs, marginTop: spacing.xs, paddingVertical: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.pill },
  // Owner Club: gold glass label, advantages as text with a gold tick.
  clubLabel: { alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.goldGlass, marginBottom: spacing.xxs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: 2, marginTop: spacing.xxs },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ctaTip: { backgroundColor: colors.surface },
  /** Owner Club: a full-width pill under the benefits (founder's mock-up of 16/12/2026). */
  ctaClub: { alignSelf: 'stretch', paddingVertical: spacing.sm, paddingHorizontal: spacing.lg },
  ctaPro: { backgroundColor: colors.accent },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.border },
  dotOn: { width: 20, backgroundColor: colors.action },
});
