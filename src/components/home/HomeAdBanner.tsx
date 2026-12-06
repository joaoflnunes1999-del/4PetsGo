import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { Icon, Tappable, Text, type IconName } from '@/components/ui';
import { DEMO_MODE } from '@/config/demo';
import { isClubActive } from '@/features/club/club';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { useAppStore } from '@/store/useAppStore';
import { colors, gradients, motion, radius, shadow, spacing } from '@/theme';

export type AdSlide = {
  id: string;
  /** club: gold (Owner Club), pro: forest green (4PetsGo Pro), tip: green with the golden retriever. */
  kind: 'club' | 'pro' | 'tip';
  icon: IconName;
  title: string;
  body: string;
  cta: string;
  onPress: () => void;
  /** Advice: its own photo (founder's request, 04/12/2026), else the golden retriever. */
  photo?: number;
  photoAlt?: string;
};

const ROTATE_MS = 6000;

/**
 * The Home banner as an advertising carousel (founder's request, 03/12/2026): the Owner Club for Owners who are
 * not members yet, then short advice for a good stay. It turns every 6 s (still with « Réduire les animations »),
 * can be swiped, and every slide leads somewhere real.
 */
export function HomeAdBanner() {
  const owner = useAppStore((s) => s.owner);
  const pets = useAppStore((s) => s.pets);
  const bp = useBreakpoint();
  const member = isClubActive(owner);
  const firstPet = pets[0];
  const careOf = () =>
    firstPet ? router.push({ pathname: '/pet/[id]/edit', params: { id: firstPet.id, section: 'care' } }) : router.push('/pet/new');

  const slides: AdSlide[] = [
    // The Club can be bought on the web for now (Apple In-App Purchase on the iPhone comes later).
    ...(!member && (Platform.OS === 'web' || DEMO_MODE)
      ? [{ id: 'club', kind: 'club' as const, icon: 'mci:crown' as IconName, title: 'Vos vacances, au bon moment', body: 'L’agenda de tous les Pet Sitters, 1 % de frais au lieu de 5 % et vos demandes en priorité.', cta: 'Découvrir', onPress: () => router.push('/owner-club') }]
      : []),
    ...(member
      ? [{ id: 'member', kind: 'club' as const, icon: 'mci:crown' as IconName, title: 'Merci d’être membre', body: 'Planifiez vos vacances avec l’agenda de tous les Pet Sitters.', cta: 'Planifier mes vacances', onPress: () => router.push(bp === 'phone' ? '/my-planner' : '/planner') }]
      : []),
    { id: 'bag', kind: 'tip', icon: 'briefcase', title: 'Préparez sa valise', body: 'Croquettes habituelles, laisse et jouet préféré : il se sentira chez lui.', cta: 'Sa fiche de soins', onPress: careOf, photo: require('@/assets/images/tips/bowl.jpg'), photoAlt: 'Un chiot devant sa gamelle' },
    { id: 'vaccines', kind: 'tip', icon: 'shield', title: 'Vaccins à jour', body: 'Notez-les dans la fiche Santé avant une garde.', cta: 'Compléter', onPress: careOf, photo: require('@/assets/images/tips/care-cat.jpg'), photoAlt: 'Des mains qui prennent soin d’un chat' },
    { id: 'meet', kind: 'tip', icon: 'users', title: 'Une rencontre avant la garde', body: 'Votre animal sera plus serein s’il connaît déjà son Pet Sitter.', cta: 'Trouver un Pet Sitter', onPress: () => router.push('/search'), photo: require('@/assets/images/tips/meet.jpg'), photoAlt: 'Un couple souriant avec son chien' },
    { id: 'news', kind: 'tip', icon: 'moon', title: 'Des nouvelles dès le premier soir', body: 'Le Pet Sitter vous envoie la First Night Update après la remise.', cta: 'Mes missions', onPress: () => router.push('/missions'), photo: require('@/assets/images/tips/sleeping-cat.jpg'), photoAlt: 'Un chat endormi' },
  ];
  return <AdCarousel slides={slides} testID="home-banner" />;
}

/** The turning banner itself (Owners' Home, Pet Sitters' Profile): 6 s per slide, swipe or dots. */
export function AdCarousel({ slides, testID }: { slides: AdSlide[]; testID: string }) {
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
    const t = setTimeout(() => go(index + 1), ROTATE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, width, count]);

  return (
    <View style={styles.wrap} testID={testID}>
      <View style={[styles.frame, wide && styles.frameWide]} onLayout={(e) => setWidth(Math.round(e.nativeEvent.layout.width))}>
        <ScrollView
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
          {slides.map((s) => (
            <Tappable
              key={s.id}
              accessibilityRole="button"
              accessibilityLabel={`${s.title}. ${s.body}`}
              onPress={s.onPress}
              noSpring
              style={[styles.slide, wide && styles.slideWide, { width: width || undefined }]}
              testID={`home-ad-${s.id}`}>
              {s.kind === 'tip' ? (
                <>
                  {/* Advice: the photo is the whole banner, under a forest veil that clears towards the right. */}
                  <Image
                    source={s.photo ?? require('@/assets/images/home-golden.png')}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    contentPosition={wide ? { right: 0, top: '35%' } : { right: '20%', top: '35%' }}
                    transition={motion.imageFade}
                    accessibilityLabel={s.photoAlt ?? 'Un golden retriever souriant'}
                  />
                  <LinearGradient colors={gradients.tipShade} start={{ x: 0.5, y: 0.4 }} end={{ x: 0.5, y: 1 }} style={StyleSheet.absoluteFill} />
                  <LinearGradient colors={gradients.tipVeil} locations={gradients.tipVeilStops} start={{ x: 0, y: 0.5 }} end={{ x: wide ? 0.72 : 1.1, y: 0.5 }} style={StyleSheet.absoluteFill} />
                </>
              ) : (
                <>
                  <LinearGradient
                    colors={s.kind === 'club' ? gradients.gold : gradients.action}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <View style={styles.crownWrap}>
                    <Icon name={s.kind === 'pro' ? 'mci:check-decagram' : 'mci:crown'} size={72} color={s.kind === 'pro' ? 'accent' : 'surface'} />
                  </View>
                </>
              )}
              <View style={[styles.text, wide && styles.textWide]}>
                <View style={[styles.titleRow, s.kind === 'tip' && styles.tipLabel]}>
                  <Icon name={s.icon} size={18} color={s.kind === 'club' ? 'accentStrong' : s.kind === 'pro' ? 'accent' : 'textInverse'} />
                  <Text variant="label" color={s.kind === 'club' ? 'accentStrong' : s.kind === 'pro' ? 'accent' : 'textInverse'}>
                    {s.kind === 'club' ? 'Owner Club' : s.kind === 'pro' ? '4PetsGo Pro' : 'Conseil'}
                  </Text>
                </View>
                <Text variant={wide ? 'displayS' : 'title'} color={s.kind === 'club' ? 'text' : s.kind === 'pro' ? 'cream' : 'textInverse'} numberOfLines={2}>
                  {s.title}
                </Text>
                <Text variant={wide ? 'callout' : 'caption'} color={s.kind === 'club' ? 'text' : s.kind === 'pro' ? 'creamSoft' : 'textInverse'} numberOfLines={3}>
                  {s.body}
                </Text>
                <View style={[styles.cta, s.kind === 'club' ? styles.ctaClub : s.kind === 'pro' ? styles.ctaPro : styles.ctaTip]}>
                  <Text variant="label" color={s.kind === 'club' ? 'textInverse' : 'text'}>
                    {s.cta}
                  </Text>
                  <Icon name="chevron-right" size={14} color={s.kind === 'club' ? 'textInverse' : 'text'} />
                </View>
              </View>
            </Tappable>
          ))}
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
  tipLabel: { alignSelf: 'flex-start', paddingVertical: 4, paddingHorizontal: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.glassOnDark, marginBottom: spacing.xxs },
  crownWrap: { position: 'absolute', right: spacing.xl, top: 0, bottom: 0, justifyContent: 'center', opacity: 0.9 },
  text: { flex: 1, justifyContent: 'center', width: '64%', maxWidth: 360, gap: spacing.xxs, padding: spacing.lg, zIndex: 1 },
  textWide: { flex: 1, width: '50%', maxWidth: 520, justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.xl },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  cta: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.xxs, marginTop: spacing.xs, paddingVertical: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.pill },
  ctaClub: { backgroundColor: colors.action },
  ctaTip: { backgroundColor: colors.surface },
  ctaPro: { backgroundColor: colors.accent },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.border },
  dotOn: { width: 20, backgroundColor: colors.action },
});
