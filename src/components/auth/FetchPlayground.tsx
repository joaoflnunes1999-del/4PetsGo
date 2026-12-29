import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Image, StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { FETCH_BALL_RADIUS, FETCH_DOG_BOX, FetchGame, type FetchView } from '@/features/fetch/engine';
import { colors, themeMode, themedStyles } from '@/theme';
import { BALL, SIDE, SIDE_SCALE, TURN_PHOTOS } from './fetchSprites';

/** Space kept under the ground line (home indicator, breathing room). */
const FLOOR_GAP = 44;
const { width: BOX_W, height: BOX_H, feet: FEET } = FETCH_DOG_BOX;
const D = FETCH_BALL_RADIUS * 2;

/**
 * The ball-and-dog game behind the sign-in waiting card (founder's decision of 29/12/2026: only on « Connexion en
 * cours… »). Touching an empty spot throws the ball there; the card and the logo above it keep their own touches.
 * One animation-frame loop runs only while something moves and stops by itself (no timer, no polling); leaving the
 * screen cancels it, so it never holds up the sign-in. Reduce motion: no flight, the ball is put down and the dog sits
 * beside it. Decorative: hidden from VoiceOver.
 */
export function FetchPlayground({ bottomInset }: { bottomInset: number }) {
  const reduced = useReducedMotion();
  const reducedRef = useRef(reduced);
  const gameRef = useRef<FetchGame | null>(null);
  const raf = useRef(0);
  const boxRef = useRef<ComponentRef<typeof View>>(null);
  const [view, setView] = useState<FetchView | null>(null);

  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    const floor = Math.round(height - Math.max(bottomInset, 0) - FLOOR_GAP);
    const game = gameRef.current ?? new FetchGame(Math.round(width), floor, () => reducedRef.current);
    gameRef.current = game;
    game.resize(Math.round(width), floor);
    setView(game.view());
  };

  const run = () => {
    const game = gameRef.current;
    if (raf.current || !game) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.033, (now - last) / 1000);
      last = now;
      const busy = game.tick(dt);
      setView(game.view());
      raf.current = busy ? requestAnimationFrame(step) : 0;
    };
    raf.current = requestAnimationFrame(step);
  };

  const throwBall = (e: GestureResponderEvent) => {
    const game = gameRef.current;
    if (!game) return;
    // Where the finger is on the screen, minus where the game starts on it: never relative to whatever photo or line
    // happens to be under the finger (founder's report of 29/12/2026: the first ball always went the same way).
    const at = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
    const box = boxRef.current;
    if (!box) return;
    box.measureInWindow((left, top) => {
      game.throwAt(at.x - left, at.y - top);
      setView(game.view());
      run();
    });
  };

  return (
    <View
      ref={boxRef}
      style={StyleSheet.absoluteFill}
      onStartShouldSetResponder={() => true}
      onResponderGrant={throwBall}
      onLayout={onLayout}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      testID="fetch-playground">
      {view ? <Scene view={view} /> : null}
    </View>
  );
}

function Scene({ view }: { view: FetchView }) {
  const dark = themeMode() === 'dark';
  const { dog, ball, ballShadow, dogShadow, poses, floor } = view;
  const turn = dog.turnFrame ? TURN_PHOTOS[dog.turnFrame] : null;
  const turnPhoto = turn ? (dog.held ? turn[1] : (turn[0] ?? turn[1])) : null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[styles.floor, { top: floor }]} />
      <View
        style={[styles.shadow, { left: ballShadow.x - ballShadow.width / 2, top: floor - 2, width: ballShadow.width, height: 4, opacity: ballShadow.alpha }]}
      />
      <View
        style={[
          styles.shadow,
          { left: dogShadow.x, top: floor - 6, width: dogShadow.width, height: 10, opacity: (dark ? 0.32 : 0.2) + dogShadow.lift * 0.01 },
        ]}
      />
      <View style={[styles.dog, { left: dog.x, top: dog.y }]}>
        <View style={[StyleSheet.absoluteFill, styles.bottomOrigin, { opacity: turn ? 0 : 1, transform: [{ scaleX: dog.dir }, { rotate: `${dog.tilt}deg` }] }]}>
          {Object.entries(SIDE).map(([name, source]) => {
            const scale = SIDE_SCALE[name.slice(0, -1)];
            return <Image key={name} source={source} style={[styles.photo, { opacity: poses[name] ?? 0 }, scale ? [styles.feetOrigin, { transform: [{ scale }] }] : null]} />;
          })}
        </View>
        {turnPhoto ? (
          <View style={[StyleSheet.absoluteFill, { transform: [{ scaleX: dog.turnDir * (turnPhoto.mirror ? -1 : 1) }] }]}>
            <Image source={turnPhoto.source} style={styles.photo} />
          </View>
        ) : null}
      </View>
      {ball.visible ? (
        <Image
          source={BALL}
          style={[styles.ball, { left: ball.x - D / 2, top: ball.y - D / 2, transform: [{ rotate: `${ball.rot}deg` }] }]}
        />
      ) : null}
    </View>
  );
}

const styles = themedStyles(() => ({
  floor: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth * 2, backgroundColor: colors.fetchFloor },
  shadow: { position: 'absolute', borderRadius: 999, backgroundColor: colors.fetchShadow },
  dog: { position: 'absolute', width: BOX_W, height: BOX_H },
  photo: { position: 'absolute', left: 0, top: 0, width: BOX_W, height: BOX_H },
  bottomOrigin: { transformOrigin: '50% 100%' },
  feetOrigin: { transformOrigin: `${BOX_W / 2}px ${FEET}px` },
  ball: { position: 'absolute', width: D, height: D },
}));
