/**
 * The ball-and-dog game of the sign-in waiting screen (founder's mock-up approved on 29/12/2026, « Connexion en
 * cours… » only): tap an empty spot, the ball flies there, bounces off the screen's edges, rolls and stops; the beagle
 * runs for it, catches it (in the air, on its hind legs, with a hop, or picks it up from the ground), brings it back to
 * its place, sits facing right and drops it after 1.5 s. Pure and framework-free: the screen calls `tick(dt)` from one
 * animation-frame loop that stops as soon as `tick` returns false (nothing moves), and draws `view()`.
 *
 * Coordinates are in points: x from the left edge, y from the top; the dog's photos are 112 × 84 with the feet at y 81.
 */

type Pose = 'stand' | 'gallop' | 'walk' | 'sit' | 'sitdown' | 'rear' | 'wall' | 'pick' | 'brake' | 'jump';
type Frame = Exclude<Pose, 'gallop' | 'walk'> | 'run1' | 'run2' | 'run3' | 'run4' | 'walk1' | 'walk2' | 'walkS';
type MouthKey = Frame | 'front' | 'q';
type TurnKind = 'run' | 'held' | 'push' | 'home';
type Point = [number, number];

const R = 4.5;
const G = 1900;
const BOX = 112;
const FEET = 81;
const C = BOX / 2;
// Where the ball sits in its mouth in each photo, facing right, in the 112 × 84 box (feet at y 81). The rear photo is
// shown 15 % larger and the jump photo 35 % larger, from the feet, so their mouth points are scaled too.
const MOUTH: Record<MouthKey, Point> = {
  stand: [98, 27], run1: [99, 46], run2: [97, 40], run3: [97, 38], run4: [102, 40], front: [58, 29], sit: [84, 22], rear: [68, -5],
  wall: [80, 13], pick: [92, 77], q: [84, 28], sitdown: [86, 44], brake: [97, 32], jump: [80, -20], walk1: [96, 33], walk2: [96, 35], walkS: [98, 27],
};
/** Walk (ball close by): step, legs together, other step, legs together. */
const WALK: Frame[] = ['walk1', 'walkS', 'walk2', 'walkS'];
/** Gallop: push off → stretched in the air → front feet land → legs gathered. */
const GALLOP: Frame[] = ['run4', 'run1', 'run3', 'run2'];
const LIFT: Partial<Record<Frame, number>> = { run4: -3, run1: -6, run3: -1, run2: 0 };
/** Jump to catch (facing right only): time in the air, height, and how little it moves forwards meanwhile. */
const JT = 0.42;
const JH = 26;
const JDRIFT = 0.15;
const SKID = 900;
/** Turn photos: mouth x, mouth y (photographed turning from facing right to facing left), lift. */
export const TURN: Record<number, [number, number, number]> = {
  1: [68, 37, 0], 2: [16, 32, 0], 3: [24, 36, 0], 4: [47, 34, 0], 5: [28, 51, 0], 6: [53, 28, -4], 7: [12, 51, -6], 9: [30, 26, 0], 10: [25, 24, 0], 11: [82, 26, 0],
  12: [20, 35, 0], 13: [25, 35, 0], 14: [18, 46, 0], 15: [14, 47, -5], 16: [91, 31, 0], 17: [89, 27, 0], 18: [87, 24, 0], 19: [61, 27, 0], 20: [23, 27, 0], 21: [21, 31, 0],
};
const POSES: Pose[] = ['stand', 'gallop', 'walk', 'sit', 'sitdown', 'rear', 'wall', 'pick', 'brake', 'jump'];
/** Head down, bite, head up (seconds). */
const PICK = 0.55;
const HELD_TURN = [12, 2, 3, 5, 15, 7];

export type FetchView = {
  ball: { x: number; y: number; rot: number; visible: boolean };
  ballShadow: { x: number; width: number; alpha: number };
  dog: { x: number; y: number; dir: number; tilt: number; turnFrame: number; turnDir: number; held: boolean };
  dogShadow: { x: number; width: number; lift: number };
  /** Opacity of each side photo: `<pose>0` mouth empty, `<pose>1` with the ball. */
  poses: Record<string, number>;
  floor: number;
};

export class FetchGame {
  width: number;
  floor: number;
  private home = 8;
  private readonly reduced: () => boolean;
  private s = {
    bx: 0, by: 0, vx: 0, vy: 0, rot: 0, mode: 'rest' as 'rest' | 'flying' | 'rolling' | 'held', peak: 0,
    dogX: 0, v: 0, dir: 1, from: 1, turn: 1, turnKind: 'run' as TurnKind, dog: 'sit' as 'sit' | 'run' | 'back', dist: 0, wait: 0,
    hold: 0, lower: 0, push: 0, kick: 0, rear: false, rearOff: 0, pick: 0, px: 0, room: 0, walk: false, calm: false,
    brake: 0, brakeA: 0, stopped: false, jump: 0, skid: 0, since: 9,
    op: { stand: 0, gallop: 0, walk: 0, sit: 1, sitdown: 0, rear: 0, wall: 0, pick: 0, brake: 0, jump: 0 } as Record<Pose, number>,
  };

  constructor(width: number, floor: number, reduced: () => boolean = () => false) {
    this.width = width;
    this.floor = floor;
    this.reduced = reduced;
    const s = this.s;
    s.dogX = this.home;
    s.bx = this.home + 98;
    s.by = floor - R;
    s.peak = s.by;
  }

  /**
   * The screen changed size (Safari's toolbars hide on the first touch, the iPad turns): the game keeps going, with
   * the ground moved and everything kept inside the new width, instead of starting again and losing the throw.
   */
  resize(width: number, floor: number) {
    const s = this.s, dy = floor - this.floor;
    this.width = width;
    this.floor = floor;
    s.by = Math.min(floor - R, s.by + dy);
    s.peak += dy;
    s.bx = Math.max(R, Math.min(width - R, s.bx));
    s.dogX = Math.max(-(BOX - 100), Math.min(width - 100, s.dogX));
    this.home = Math.max(0, Math.min(width - BOX, this.home));
  }

  held() {
    return this.s.mode === 'held';
  }
  get state(): Readonly<typeof this.s> {
    return this.s;
  }

  group(): Pose {
    const s = this.s;
    if (s.jump > 0) return 'jump';
    if (s.push > 0) return 'wall';
    if (s.rear) return 'rear';
    if (s.pick > 0) return 'pick';
    if (s.brake > 0) return 'brake';
    // Its last moment with the ball, and a moment after: head lowered towards the ball.
    if (s.dog === 'sit') return (this.held() && s.hold <= 0.4) || s.lower > 0 ? 'sitdown' : 'sit';
    if (s.walk && Math.abs(s.v) > 3) return 'walk';
    return Math.abs(s.v) > 40 ? 'gallop' : 'stand';
  }
  frame(): Frame {
    const g = this.group();
    if (g === 'gallop') return GALLOP[Math.floor(this.s.dist / 13) % 4];
    if (g === 'walk') return WALK[Math.floor(this.s.dist / 9) % 4];
    return g;
  }
  private lift() {
    return this.frame() === 'jump' ? -this.jumpH(1 - this.s.jump / JT) : (LIFT[this.frame()] ?? 0);
  }
  private jumpH(p: number) {
    return 4 * JH * p * (1 - p);
  }
  private side(name: MouthKey): Point {
    const s = this.s, m = MOUTH[name];
    return [s.dogX + C + (m[0] - C) * s.dir, this.floor - FEET + m[1]];
  }
  /**
   * The turn, photo by photo: it brakes with its eyes on the ball, swings its chest round, curves, crouches on the new
   * side, stretches low and sprints. With the ball it just curves round for home. At its place it turns calmly on the
   * spot to face right, then sits. After a wall push it skips the braking.
   */
  private turnSeq() {
    const k = this.s.turnKind;
    if (k === 'home') return [16, 11, 19, 9, 21];
    return k === 'run' ? [1, 12, 2, 3, 5, 15, 7] : HELD_TURN;
  }
  turnFrame() {
    const q = this.turnSeq();
    return this.s.turn >= 1 ? 0 : q[Math.min(q.length - 1, Math.floor(this.s.turn * q.length))];
  }
  mouth(): Point {
    const s = this.s, cx = s.dogX + C, top = this.floor - FEET;
    const f = this.turnFrame();
    if (!f) {
      const m = MOUTH[this.frame()];
      return [cx + (m[0] - C) * s.dir, top + this.lift() + m[1]];
    }
    const m = TURN[f];
    return [cx + (m[0] - C) * s.from, top + m[2] + m[1]];
  }
  /** Coming down almost straight. */
  private steep() {
    const s = this.s;
    return s.mode === 'flying' && s.vy > 0 && Math.abs(s.vx) < 0.4 * s.vy;
  }
  /** …from at least twice the dog's height: it stands up on its hind legs for that one. */
  dropping() {
    return this.steep() && this.floor - this.s.peak >= 2 * FEET;
  }
  /** …from lower: it waits for it to hit the ground. */
  lowDrop() {
    return this.steep() && this.floor - this.s.peak < 2 * FEET;
  }
  /** Standing up now, would the falling ball cross its face? */
  private faceHit(rx: number) {
    const s = this.s, my = this.floor - FEET + MOUTH.rear[1], dy = my - s.by;
    if (dy < -10) return false;
    const t = (-s.vy + Math.sqrt(Math.max(0, s.vy * s.vy + 2 * G * Math.max(0, dy)))) / G;
    return t < 0.4 && Math.abs(s.bx + s.vx * t - (s.dogX + C + rx * s.dir)) < 16;
  }
  private atWall(dir: number) {
    return dir > 0 ? this.s.dogX >= this.width - BOX - 6 : this.s.dogX <= 6 - (BOX - 97);
  }
  /** Turn round. Chasing the ball against a wall, it first puts both front paws on it and pushes off (never with the ball). */
  private setDir(d: number, home = false) {
    const s = this.s;
    if (d === s.dir || s.push > 0) return;
    if (!home && this.atWall(s.dir) && s.dog === 'run' && !this.held() && !this.reduced()) {
      s.push = 0.42;
      s.v = 0;
      return;
    }
    s.from = s.turn >= 1 ? s.dir : s.from;
    s.dir = d;
    s.turn = 0;
    s.kick = 0;
    s.v = 0;
    s.turnKind = home ? 'home' : this.held() ? 'held' : 'run';
    s.brake = 0;
    s.skid = 0;
    s.since = 0;
    if (!home) s.stopped = false;
  }
  private ball(dt: number) {
    const s = this.s, F = this.floor;
    if (s.mode !== 'flying' && s.mode !== 'rolling') return;
    if (s.mode === 'flying') s.vy += G * dt;
    s.peak = Math.min(s.peak, s.by);
    s.bx += s.vx * dt;
    s.by += s.vy * dt;
    s.rot += ((s.vx * dt) / R) * 57.3;
    if (s.bx < R) { s.bx = R; s.vx = -s.vx * 0.78; }
    if (s.bx > this.width - R) { s.bx = this.width - R; s.vx = -s.vx * 0.78; }
    if (s.by < R) { s.by = R; s.vy = -s.vy * 0.7; }
    if (s.by > F - R) {
      s.by = F - R;
      if (Math.abs(s.vy) > 110) { s.vy = -s.vy * 0.58; s.vx *= 0.88; s.peak = s.by; }
      else { s.vy = 0; s.mode = 'rolling'; }
    }
    if (s.mode === 'rolling') {
      s.vx *= Math.max(0, 1 - 2.6 * dt);
      if (Math.abs(s.vx) < 5) { s.vx = 0; s.mode = 'rest'; }
    }
  }
  /** Distance from point p to the ball's path during this frame (a fast ball can't slip through). */
  private near(p: Point, x0: number, y0: number, x1: number, y1: number) {
    const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((p[0] - x0) * dx + (p[1] - y0) * dy) / l)) : 0;
    return Math.hypot(x0 + dx * t - p[0], y0 + dy * t - p[1]);
  }
  private bite() {
    const s = this.s;
    s.mode = 'held';
    s.dog = 'back';
    s.vx = s.vy = 0;
    // Caught mid-turn: it stops looking back and carries on round from where its body is.
    if (s.turn < 1 && s.turnKind !== 'held') {
      const f = this.turnFrame();
      s.turnKind = 'held';
      s.turn = Math.max(0, HELD_TURN.indexOf(f)) / HELD_TURN.length;
    }
  }

  /** Throw the ball to (x, y). Ignored while the ball is already flying, rolling or being picked up. */
  throwAt(x: number, y: number) {
    const s = this.s, F = this.floor, W = this.width;
    if (s.mode === 'flying' || s.mode === 'rolling' || s.pick > 0) return;
    const tx = Math.max(R, Math.min(W - R, x)), ty = Math.min(F - R, y);
    if (this.reduced()) {
      // Reduce motion: no flight, the ball is put down there and the dog sits beside it.
      s.dogX = Math.max(0, Math.min(W - BOX, tx - 98));
      this.home = s.dogX;
      s.bx = s.dogX + 98; s.by = F - R; s.vx = s.vy = 0; s.mode = 'rest'; s.dog = 'sit';
      s.dir = s.from = 1; s.turn = 1; s.push = 0; s.kick = 0; s.v = 0; s.rear = false; s.jump = 0; s.skid = 0;
      this.fade(1);
      return;
    }
    const m = this.mouth(), sx = this.held() ? m[0] : s.bx, sy = this.held() ? m[1] : s.by;
    const T = Math.max(0.35, Math.min(0.9, Math.hypot(tx - sx, ty - sy) / 900));
    s.bx = sx; s.by = sy; s.peak = sy; s.vx = (tx - sx) / T; s.vy = (ty - sy) / T - 0.5 * G * T;
    // Only a dog that was sitting when the ball was thrown may walk to it (founder's request of 29/12/2026).
    s.calm = s.dog === 'sit';
    s.mode = 'flying'; s.dog = 'run'; s.walk = false; s.wait = 0.25; s.hold = 0; s.lower = 0; s.brake = 0; s.stopped = false;
  }

  /** Advance by dt seconds. Returns false once nothing moves any more: the caller stops its loop. */
  tick(dt: number): boolean {
    const s = this.s, F = this.floor, W = this.width;
    const pbx = s.bx, pby = s.by, wasFree = s.mode === 'flying' || s.mode === 'rolling', m0 = this.mouth();
    this.ball(dt);
    // Paws on the wall, then the push-off and the turn.
    if (s.push > 0) {
      const wallX = s.dir > 0 ? W - 98 : -(BOX - 98);
      s.dogX += (wallX - s.dogX) * Math.min(1, dt * 18);
      s.push -= dt;
      if (s.push <= 0) { s.push = 0; s.from = s.dir; s.dir = -s.dir; s.turn = 0; s.turnKind = this.held() ? 'held' : 'push'; s.kick = 0; s.since = 0; }
    }
    if (s.turn < 1) {
      const n = this.turnSeq().length, T = n * (s.turnKind === 'home' ? 0.04 : 0.034);
      s.turn = Math.min(1, s.turn + dt / T);
      // Turned at speed: it skids on in the old direction first (inertia), eyes on the ball, then swings round.
      if (s.skid) {
        s.skid -= Math.sign(s.skid) * Math.min(Math.abs(s.skid), SKID * dt);
        if (!this.reduced()) s.dogX = Math.max(-(BOX - 100), Math.min(W - 100, s.dogX + s.skid * dt));
        if (Math.abs(s.skid) > 30) s.turn = Math.min(s.turn, (s.turnKind === 'run' ? 1.99 : 0.99) / n);
        else s.skid = 0;
      }
      // The spring only goes as far as the ball (or its place) is: close by, it just steps round.
      const room = Math.max(0, s.room), k = Math.min(1, room / 90);
      const f = this.turnFrame();
      const steps: Record<number, number> = { 1: -40, 12: -20, 2: -8, 13: 6, 3: 14, 14: 40 * k, 5: 80 * k, 15: 130 * k, 7: 170 * k };
      const go = s.skid && (f === 1 || f === 12) ? 0 : (steps[f] ?? 0);
      if (!this.reduced()) { s.dogX += s.dir * go * dt; s.room = room - Math.max(0, go) * dt; }
      if (s.turn >= 1 && s.turnKind !== 'home' && (s.dog === 'run' || s.dog === 'back')) {
        s.walk = s.calm && s.room < 45;
        s.v = s.dir * Math.min(s.walk ? 70 : 170, Math.sqrt(2 * 650 * Math.max(0, s.room)));
      }
    }
    if (s.kick) { s.dogX += s.kick * dt; s.kick *= Math.max(0, 1 - 5 * dt); if (Math.abs(s.kick) < 20) s.kick = 0; }
    const turning = s.turn < 1 || s.push > 0;
    s.since += dt;
    if (s.dog === 'run' || s.dog === 'back') {
      if (s.wait > 0) { s.wait -= dt; this.fade(dt); return true; }
      // Ball on the ground: neck down, the nose nudges it into place, it bites it, head back up.
      if (s.pick > 0) {
        const was = s.pick;
        s.pick = Math.max(0, s.pick - dt);
        if (!this.held()) s.bx += (s.px - s.bx) * Math.min(1, dt * 14);
        if (was > PICK * 0.45 && s.pick <= PICK * 0.45) this.bite();
        if (s.pick === 0 && !this.held()) this.bite();
        this.fade(dt);
        return true;
      }
      // Facing right, the ball about to pass above its head: it hops up and catches it in the air.
      if (s.jump > 0) {
        s.jump = Math.max(0, s.jump - dt);
        s.dogX = Math.max(-(BOX - 100), Math.min(W - 100, s.dogX + s.v * dt));
        if (s.dog === 'run' && wasFree && Math.min(this.near(this.mouth(), pbx, pby, s.bx, s.by), this.near(m0, pbx, pby, s.bx, s.by)) < 11) this.bite();
        this.fade(dt);
        return true;
      }
      if (s.dog === 'run' && s.mode === 'flying' && s.dir === 1 && !turning && !s.rear && !this.dropping() && !this.lowDrop() && !this.reduced()) {
        const jm = MOUTH.jump, top = F - FEET, standY = top + MOUTH.stand[1];
        for (let t = 0.04; t <= JT * 0.9; t += 0.02) {
          const x = s.bx + s.vx * t, y = s.by + s.vy * t + 0.5 * G * t * t;
          if (y > F - R) break;
          const mx = s.dogX + s.v * JDRIFT * t + jm[0], my = top + jm[1] - this.jumpH(t / JT);
          if (y < standY - 14 && Math.hypot(x - mx, y - my) < 9) { s.jump = JT; s.v *= JDRIFT; s.rear = false; this.fade(dt); return true; }
        }
      }
      // The ball is right above it: it stands up on its hind legs, front paws up.
      const rx = MOUTH.rear[0] - C, over = s.dog === 'run' && this.dropping() && this.faceHit(rx);
      if (over && !turning) { s.rear = true; s.rearOff = 0.14; s.v = 0; }
      else if (s.rear) { s.rearOff -= dt; if (s.rearOff <= 0) s.rear = false; }
      if (s.rear && s.dog === 'back') { this.fade(dt); return true; }
      if (s.dog === 'run' && wasFree && s.mode !== 'rest' && !this.lowDrop()) {
        // The ball goes past its mouth: it bites it. On its hind legs: anywhere across its face.
        if (Math.min(this.near(this.mouth(), pbx, pby, s.bx, s.by), this.near(m0, pbx, pby, s.bx, s.by)) < (s.rear ? 16 : 9)) this.bite();
        else if (s.turn >= 1 && s.push <= 0 && this.dropping() && this.near(this.side('rear'), pbx, pby, s.bx, s.by) < 16) { this.bite(); s.rear = true; s.rearOff = 0.35; s.v = 0; }
      }
      const onFloor = s.mode === 'rest' || (s.mode === 'rolling' && Math.abs(s.vx) < 70);
      if (s.dog === 'run' && onFloor && !turning && Math.abs(s.v) < 60) {
        // In front of its chest, within reach of its lowered head: it picks it up.
        const front = (s.bx - (s.dogX + C)) * s.dir;
        if (front > -4 && front < MOUTH.pick[0] - C + 8) {
          s.pick = this.reduced() ? 0.001 : PICK; s.v = 0; s.mode = 'rest'; s.vx = 0; s.px = this.side('pick')[0];
          this.fade(dt);
          return true;
        }
      }
      // It runs to where the ball is going, and doesn't spin back and forth: a moving ball just behind it must be
      // clearly behind before it turns, and never twice within 0.6 s.
      let goal = this.home + C, thr = 22;
      const slow = s.mode === 'rest' || (s.mode === 'rolling' && Math.abs(s.vx) < 40);
      if (s.dog === 'run') {
        let tp = 0.35;
        if (s.mode === 'flying') { const dy = F - R - s.by; tp = Math.min(0.45, (-s.vy + Math.sqrt(Math.max(0, s.vy * s.vy + 2 * G * dy))) / G); }
        goal = slow ? s.bx : Math.max(R, Math.min(W - R, s.bx + s.vx * tp));
        if ((goal - (s.dogX + C)) * s.dir < 0 && !slow) thr = 45;
        if (s.since < 0.6) thr = Math.max(thr, 70);
      }
      const off = goal - (s.dogX + C);
      const wantDir = Math.abs(off) > thr ? Math.sign(off) : s.dir, mustTurn = !s.rear && wantDir !== s.dir;
      const reach = (onFloor ? MOUTH.pick[0] : MOUTH.stand[0]) - C;
      const target = s.dog === 'run'
        ? Math.max(-(BOX - 100), Math.min(W - 100, (this.dropping() ? goal : s.bx) - C - (this.dropping() ? rx : reach) * s.dir))
        : this.home;
      const d = target - s.dogX;
      if (turning) s.room = d * s.dir;
      if (s.brake > 0) s.brake = Math.max(0, s.brake - dt);
      if (!turning && !s.rear) {
        // Only ever forwards, the way it faces. Something behind it: it brakes, stops, then turns round.
        const waitDrop = s.dog === 'run' && this.lowDrop() && Math.abs(s.bx - (s.dogX + C)) < 80;
        const ahead = mustTurn || waitDrop ? 0 : d * s.dir;
        // A step or two away, after sitting: it walks there instead of breaking into a gallop. Once it runs, it never walks.
        if (Math.abs(s.v) > 75) s.calm = false;
        if (s.calm && Math.abs(s.v) < 15 && ahead > 0 && ahead < 45) s.walk = true;
        if (ahead > 75 || mustTurn) s.walk = false;
        const max = s.walk ? 70 : s.dog === 'run' ? 255 : 190;
        const want = s.dir * (ahead > 0 ? Math.min(max, Math.sqrt(2 * 650 * ahead)) : 0);
        // Coming home with the ball: the last stretch it plants all four paws and skids to a stop at its place.
        if (s.dog === 'back' && this.held() && !s.walk && !mustTurn && !s.brake && !s.stopped && Math.abs(s.v) > 60 && !this.reduced() && ahead > 0 && ahead <= (s.v * s.v) / 1040 + 2) {
          s.brake = 0.3;
          s.brakeA = (s.v * s.v) / (2 * Math.max(2, ahead));
        }
        if (s.brake > 0 && s.dog === 'back') {
          const st = Math.min(Math.abs(s.v), s.brakeA * dt);
          s.v -= Math.sign(s.v) * st;
          if (Math.abs(s.v) > 1) s.brake = 0.3;
          else s.stopped = true;
        } else if (!s.stopped) s.v += Math.max(-1000 * dt, Math.min(1000 * dt, want - s.v));
        if (s.v * s.dir < 0) s.v = 0;
        // Something behind it while running fast: it turns at once and skids on a little, unless the wall is that
        // close: then it runs into it and pushes off with both front paws.
        if (mustTurn && !this.reduced() && Math.abs(s.v) > 60) {
          const gap = s.dir > 0 ? W - BOX - 6 - s.dogX : s.dogX - (6 - (BOX - 97));
          if (s.dog === 'run' && !this.held() && gap <= (s.v * s.v) / (2 * SKID) + 25) {
            s.v = s.dir * Math.max(Math.abs(s.v), 120);
            s.dogX = Math.max(-(BOX - 98), Math.min(W - 98, s.dogX + s.v * dt));
            s.dist += Math.abs(s.v) * dt;
            if (this.atWall(s.dir)) this.setDir(wantDir);
          } else {
            const v0 = s.v;
            this.setDir(wantDir);
            s.skid = v0;
          }
          this.fade(dt);
          return true;
        }
        s.dogX += s.v * dt;
        s.dist += Math.abs(s.v) * dt;
        if (Math.abs(s.v) < 1 && s.brake <= 0 && s.dog === 'back' && (s.stopped || mustTurn || ahead <= 2 || s.dir !== 1) && Math.abs(this.home - s.dogX) < 50) {
          // Back at its place: it turns round to face right, then sits.
          if (s.dir !== 1) { this.setDir(1, true); this.fade(dt); return true; }
          s.dog = 'sit'; s.hold = 1.5; s.stopped = false;
          this.fade(dt);
          return true;
        }
        if (Math.abs(s.v) < 1 && (mustTurn || (ahead < -6 && (s.dog !== 'run' || (slow && s.since >= 0.6))))) this.setDir(mustTurn ? wantDir : -s.dir);
      } else if (!s.kick) s.v = 0;
      this.fade(dt);
      return true;
    }
    if (s.lower > 0 && !this.held()) s.lower = Math.max(0, s.lower - dt);
    if (this.held() && s.dog === 'sit') {
      // Sitting with the ball in its mouth; after 1.5 s (founder's request of 29/12/2026) it lowers its head and drops it.
      s.hold -= dt;
      if (s.hold <= 0) {
        s.lower = 0.7;
        this.fade(1);
        const m = this.mouth();
        s.bx = m[0] + 2 * s.dir; s.by = m[1] + 3; s.vx = 22 * s.dir; s.vy = -20; s.mode = 'flying';
        if (this.reduced()) { s.bx = s.dogX + C + 42 * s.dir; s.by = F - R; s.vx = s.vy = 0; s.mode = 'rest'; }
      }
    }
    const fading = this.fade(dt);
    return turning || fading || s.lower > 0 || s.kick !== 0 || s.mode === 'flying' || s.mode === 'rolling' || this.held();
  }

  /** Soft change between poses (sit, stand, gallop, paws up, paws on the wall, head down); none with reduce motion. */
  private fade(dt: number) {
    const s = this.s, g = this.group();
    let moving = false;
    const k = this.reduced() ? 1 : Math.min(1, dt / 0.09);
    for (const n of POSES) {
      const t = n === g ? 1 : 0, v = s.op[n] + (t - s.op[n]) * k;
      s.op[n] = Math.abs(v - t) < 0.02 ? t : v;
      if (s.op[n] !== t) moving = true;
    }
    return moving;
  }

  view(): FetchView {
    const s = this.s, F = this.floor;
    const held = this.held(), height = Math.max(0, F - R - s.by), k = Math.max(0.35, 1 - height / 500);
    const fr = this.frame(), op = s.op, tf = this.turnFrame(), g = this.group();
    const lift = tf ? TURN[tf][2] : this.lift();
    const narrow = g === 'rear' || tf === 2 || tf === 3;
    const shW = narrow ? 40 : g === 'sit' ? 64 : g === 'wall' ? 70 : 88 + lift * 2;
    const shX = s.dogX + C - shW / 2 + (narrow ? 0 : (g === 'sit' ? 4 : -2) * s.dir);
    const tilt = g === 'gallop' ? (fr === 'run4' ? -2 : fr === 'run3' ? 2 : 0) : 0;
    const poses: Record<string, number> = {};
    const put = (name: string, v: number) => { poses[name + '0'] = held ? 0 : v; poses[name + '1'] = held ? v : 0; };
    for (const n of ['stand', 'sit', 'sitdown', 'rear', 'wall', 'pick', 'brake', 'jump'] as const) put(n, op[n]);
    for (const n of ['run1', 'run2', 'run3', 'run4'] as const) put(n, fr === n ? op.gallop : 0);
    for (const n of ['walk1', 'walk2', 'walkS'] as const) put(n, fr === n ? op.walk : 0);
    return {
      ball: { x: s.bx, y: s.by, rot: s.rot, visible: !held },
      ballShadow: { x: s.bx, width: 10 * k, alpha: held ? 0 : 0.28 * k },
      dog: { x: s.dogX, y: F - FEET + lift, dir: s.dir, tilt, turnFrame: tf, turnDir: s.from, held },
      dogShadow: { x: shX, width: shW, lift },
      poses,
      floor: F,
    };
  }
}

export const FETCH_BALL_RADIUS = R;
export const FETCH_DOG_BOX = { width: BOX, height: 84, feet: FEET };
