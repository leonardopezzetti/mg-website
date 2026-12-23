/*
  The stage behind the whole page. Impulses climb the spinal cord and light up the cortex,
  a brain made of slices grows with the timeline and then opens into a single slice,
  the cursor warms the tissue under it. Scrolling moves the camera.
  Every motion is slow and soft on purpose: no flashes, and a pause button in the header.
*/
import { blankView, RINGS, ScanRenderer, SPARKS, TRAIL, type Vec3 } from './renderer';
import { RANGE, type VolumeView } from './volume';

export type Mode = 'grigio' | 'contorni' | 'colore';
const WEIGHT: Record<Mode, Vec3> = { grigio: [1, 0, 0], contorni: [0, 1, 0], colore: [0, 0, 1] };

/** u, v: point of the scan to look at. x, y: where it lands on screen. h: height of the scan in screens. */
type Shot = [u: number, v: number, x: number, y: number, h: number];
type Key = {
  sag: Shot;
  ax: Shot;
  mix: number;
  w: Vec3;
  red: number;
  dim: number;
  shade: [number, number, number, number];
  read: number;
  heat: number;
  /** how lively the scan is by itself */
  live: number;
  /** presence of the 3D brain */
  vol: number;
};
export type SceneName = 'hero' | 'profilo' | 'percorso' | 'lettura' | 'progetti' | 'ricerca' | 'contatti';

const SAG = 1.313;
const AX = 0.9342;

/** free: on upright screens, the band above the reading text that the slice can fill, top and bottom.
    column: the text runs across the whole screen, so the scan behind it stays dim. */
function keys(ratio: number, free: [number, number] = [0.07, 0.46], column = false): Record<SceneName, Key> {
  const tall = ratio < 0.9;
  const k = (o: Partial<Key>): Key => ({
    sag: [0.47, 0.4, 0.585, 0.5, 1.15],
    ax: [0.5, 0.5, 0.66, 0.5, 0.95],
    mix: 0,
    w: [0, 0, 1],
    red: 1,
    dim: 1,
    shade: [0, 1, 0, 0],
    read: 0,
    heat: 1,
    live: 1,
    vol: 0,
    ...o,
  });
  if (tall) {
    const s = Math.min(ratio, 0.6); // sizes follow the width on a phone, the height on an upright tablet
    const slice: Shot = [0.5, 0.5, 0.5, (free[0] + free[1]) / 2, Math.min(1.02 * s, (free[1] - free[0]) / 0.89)];
    return {
      hero: k({ sag: [0.48, 0.4, 0.52, 0.36, 1.28 * s], ax: [0.5, 0.5, 0.5, 0.36, 0.95 * s] }),
      profilo: k({ sag: [0.53, 0.36, 0.6, 0.22, 3.1 * s], dim: 0.34, w: [0, 0.6, 0.4] }),
      percorso: k({ sag: [0.42, 0.6, 0.5, 0.4, 3.4 * s], ax: slice, mix: 1, read: 1, dim: 0, heat: 0, live: 0, vol: 1 }),
      lettura: k({ sag: [0.47, 0.4, 0.5, 0.3, 1.3 * s], ax: slice, mix: 1, read: 1, heat: 0, live: 0 }),
      progetti: k({ ax: slice, mix: 1, dim: 0, heat: 0, live: 0 }),
      ricerca: k({ ax: [0.5, 0.5, 0.75, 0.3, 2.2 * s], mix: 1, w: [0, 1, 0], dim: 0.26, heat: 0.5 }),
      contatti: k({ sag: [0.48, 0.4, 0.52, 0.3, 1.28 * s], dim: 0.3 }),
    };
  }
  return {
    hero: k({}),
    profilo: k({ sag: [0.445, 0.575, 0.775, 0.5, 2.5], shade: [0.4, 0.66, 1, 0], dim: column ? 0.32 : 1 }),
    percorso: k({ sag: [0.44, 0.6, 0.6, 0.46, 1.9], ax: [0.5, 0.5, 0.685, 0.5, 0.97], mix: 1, read: 1, dim: 0, heat: 0, live: 0, vol: 1 }),
    lettura: k({ sag: [0.47, 0.4, 0.68, 0.5, 1.3], ax: [0.5, 0.5, 0.685, 0.5, 0.97], mix: 1, read: 1, heat: 0, live: 0 }),
    progetti: k({ ax: [0.5, 0.5, 0.685, 0.5, 0.97], mix: 1, dim: 0.5, heat: 0, live: 0 }),
    ricerca: k({ ax: [0.66, 0.5, 0.86, 0.5, 1.75], mix: 1, w: [0, 1, 0], dim: column ? 0.28 : 0.95, shade: [0.52, 0.8, 1, 0], heat: 0.7 }),
    contatti: k({ sag: [0.47, 0.4, 0.2, 0.5, 1.08], shade: [0.62, 0.5, 0.75, 0], dim: column ? 0.3 : 1 }),
  };
}

const flat = (k: Key) => [
  ...k.sag.slice(0, 4), Math.log(k.sag[4]),
  ...k.ax.slice(0, 4), Math.log(k.ax[4]),
  k.mix, ...k.w, k.red, k.dim, ...k.shade, k.read, k.heat, k.live, k.vol,
];
const ease = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/* Where impulses travel, as points of each scan. In the profile they climb the spinal cord
   and the brainstem to the thalamus, then fan out to the cortex. */
type Path = [number, number][];
const TRUNK: Path = [[0.36, 1.03], [0.392, 0.91], [0.425, 0.8], [0.455, 0.68], [0.487, 0.55], [0.522, 0.42]];
const FAN: Path[] = [
  [[0.522, 0.42], [0.6, 0.34], [0.665, 0.275], [0.7, 0.225]],
  [[0.522, 0.42], [0.45, 0.35], [0.365, 0.28], [0.3, 0.24]],
  [[0.522, 0.42], [0.532, 0.31], [0.52, 0.21], [0.505, 0.145]],
  [[0.522, 0.42], [0.61, 0.41], [0.685, 0.385], [0.725, 0.36]],
  [[0.522, 0.42], [0.43, 0.4], [0.33, 0.39], [0.25, 0.4]],
  [[0.522, 0.42], [0.48, 0.31], [0.425, 0.22], [0.385, 0.16]],
];
const FAN_AX: Path[] = [
  [[0.455, 0.47], [0.385, 0.4], [0.33, 0.33], [0.285, 0.29]],
  [[0.545, 0.47], [0.615, 0.4], [0.67, 0.33], [0.72, 0.3]],
  [[0.455, 0.5], [0.37, 0.55], [0.29, 0.6], [0.225, 0.62]],
  [[0.545, 0.5], [0.63, 0.55], [0.71, 0.6], [0.77, 0.62]],
  [[0.47, 0.42], [0.45, 0.33], [0.42, 0.26], [0.4, 0.22]],
  [[0.53, 0.42], [0.55, 0.33], [0.58, 0.26], [0.6, 0.22]],
  [[0.46, 0.55], [0.43, 0.66], [0.4, 0.75], [0.385, 0.8]],
  [[0.54, 0.55], [0.57, 0.66], [0.6, 0.75], [0.615, 0.8]],
];
function along(p: Path, t: number): [number, number] {
  const n = p.length - 1;
  const f = Math.min(0.9999, Math.max(0, t)) * n;
  const i = Math.floor(f), k = f - i;
  const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)];
  const q = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k * k + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * k * k * k);
  return [q(0), q(1)];
}
type Pulse = { path: Path; t0: number; dur: number; trunk: boolean };
const POINTER = 14; // trail slots kept for the cursor, the rest belong to the impulses

export class Stage {
  private gl: ScanRenderer;
  private view = blankView();
  private table = keys(1.6);
  private cur: number[] = flat(this.table.hero);
  private scenes: { name: SceneName; el: Element }[] = [];
  private cover: Element | null = null;
  private text: Element | null = null;
  private points: { x: number; y: number; t: number; a: number }[] = [];
  private mouse = { x: -1e4, y: -1e4, t: -1e9, seen: false };
  private read = { from: WEIGHT.grigio, to: WEIGHT.grigio, t0: -1e9, mode: 'grigio' as Mode };
  private lens = { r: 0, x: 0, y: 0 };
  private band = { v: 0.4, on: 0, want: 0 };
  private started = -1;
  private playing = true;
  private pulses: Pulse[] = [];
  private blooms: { at: [number, number]; t0: number }[] = [];
  private nextPulse = 2300;
  private turn = 0;
  private onSag = true;
  private clock = 0;
  private yaw = 2.35;
  private lean = { x: 0, y: 0 };
  private walk = { p: 0, open: 0, wantP: 0, wantOpen: 0, seen: false };
  private lit = { at: 0.5, on: 0, want: 0 };
  private last = 0;
  private raf = 0;
  private quality = 1;
  private slow = 0;
  private calm: boolean;
  private off: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.gl = new ScanRenderer(canvas, false, true);
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.playing = !this.calm;
  }

  async start(scenes: { name: SceneName; el: Element }[], cover: Element | null, text: Element | null) {
    await this.gl.load();
    this.scenes = scenes;
    this.cover = cover;
    this.text = text;
    const on = (t: EventTarget, n: string, f: (e: any) => void) => {
      t.addEventListener(n, f, { passive: true });
      this.off.push(() => t.removeEventListener(n, f));
    };
    on(window, 'scroll', () => this.wake());
    on(window, 'resize', () => { this.quality = 1; this.wake(); });
    on(window, 'pointermove', (e: PointerEvent) => this.move(e.clientX, e.clientY, 1));
    on(window, 'touchmove', (e: TouchEvent) => this.move(e.touches[0].clientX, e.touches[0].clientY, 0.8));
    on(document.documentElement, 'pointerleave', () => { this.mouse.seen = false; this.wake(); });
    this.cur = this.target();
    this.started = this.calm ? -1e9 : performance.now();
    this.wake();
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.off.forEach((f) => f());
    this.off = [];
  }

  setMode(mode: Mode) {
    if (mode === this.read.mode) return;
    this.read = { from: this.read.to, to: WEIGHT[mode], t0: this.calm ? -1e9 : performance.now(), mode };
    this.wake();
  }

  /** Lights up the tissue with this signal strength, null to let go. */
  setBand(v: number | null) {
    if (v === null) this.band.want = 0;
    else {
      this.band.want = 1;
      if (this.band.on < 0.05) this.band.v = v;
      this.bandTo = v;
    }
    this.wake();
  }
  private bandTo = 0.4;

  /** Freezes or resumes everything that moves by itself. */
  setPlaying(on: boolean) {
    this.playing = on;
    if (on) this.nextPulse = Math.max(this.nextPulse, this.clock * 1000 + 300);
    this.wake();
  }

  /** Lights up one stretch of the 3D brain, 0 at the base and 1 at the top. */
  setLit(at: number | null) {
    this.lit.want = at === null ? 0 : 1;
    if (at !== null) this.lit.at = at;
    this.wake();
  }

  private move(x: number, y: number, a: number) {
    const m = this.mouse;
    const d = Math.hypot(x - m.x, y - m.y);
    const now = performance.now();
    if (d > 26 && m.seen && !this.calm) this.drop(x, y, now, 0.62 * a);
    if (d > 26 || !m.seen) { m.x = x; m.y = y; }
    m.t = now;
    m.seen = true;
    this.lens.x = x;
    this.lens.y = y;
    this.wake();
  }

  private drop(x: number, y: number, t: number, a: number) {
    this.points.unshift({ x, y, t, a });
    if (this.points.length > POINTER - 1) this.points.pop();
  }

  private target() {
    const W = innerWidth, H = innerHeight;
    const page = this.text?.closest('section')?.firstElementChild;
    const room = page ? this.text!.getBoundingClientRect().top - page.getBoundingClientRect().top - 10 : H * 0.46;
    this.table = keys(W / H, [66 / H, room / H], W < 1024);
    let s = flat(this.table.hero);
    let opened = 0;
    for (const { name, el } of this.scenes) {
      const top = el.getBoundingClientRect().top;
      let t = (H * 0.96 - top) / (H * 0.74);
      t = this.calm ? (t > 0.5 ? 1 : 0) : ease(t);
      if (t <= 0) continue;
      const n = flat(this.table[name]);
      s = t >= 1 ? n : s.map((a, i) => a + (n[i] - a) * t);
      if (name === 'percorso') {
        const run = el.clientHeight - H;
        this.walk.wantP = this.calm ? 1 : Math.min(1, Math.max(0, -top / run));
      }
      if (name === 'lettura') opened = t;
    }
    this.walk.wantOpen = opened;
    return s;
  }

  wake = () => {
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
  };

  /** Impulses leave, split at the thalamus, arrive in the cortex and spread there as rings.
      They run on the stage clock: pausing freezes them where they are. */
  private impulses(live: number) {
    const now = this.clock * 1000;
    const v = this.view;
    v.rings.fill(0);
    v.sparks.fill(0);
    const sag = v.mix < 0.5;
    if (sag !== this.onSag) {
      this.onSag = sag;
      this.pulses = [];
      this.blooms = [];
    }
    if (live < 0.02) return false;
    if (this.playing && live > 0.6 && now > this.nextPulse) {
      this.nextPulse = now + (sag ? 3300 : 2600);
      if (sag) this.pulses.push({ path: TRUNK, t0: now, dur: 2000, trunk: true });
      else {
        const pair = (this.turn++ % 4) * 2;
        for (const k of [pair, pair + 1]) this.pulses.push({ path: FAN_AX[k], t0: now, dur: 1500, trunk: false });
      }
    }
    if (!this.pulses.length && !this.blooms.length) return this.playing;

    const box = sag ? v.sag : v.ax;
    const size = box[2];
    const px = ([x, y]: [number, number]) => [box[0] + (x - 0.5) * (sag ? SAG : AX) * size, box[1] + (y - 0.5) * size];
    let slot = POINTER, ring = 0, spark = 0;
    const warm = (at: [number, number], sigma: number, a: number) => {
      if (slot >= TRAIL) return;
      const [x, y] = px(at);
      v.trail.set([x, y, sigma, a * live], slot++ * 4);
    };
    const born: Pulse[] = [];
    this.pulses = this.pulses.filter((p) => {
      const t = (now - p.t0) / p.dur;
      const e = p.trunk ? t : 1 - (1 - Math.min(1, t)) ** 1.6;
      const lamp = Math.min(1, t * 7) * Math.min(1, (1 - t) * 6);
      for (let k = 0; k < 4; k++) {
        const back = e - k * 0.075;
        if (back > 0) warm(along(p.path, back), size * (0.021 + k * 0.004), (0.95 - k * 0.2) * Math.max(0, lamp));
      }
      if (t < 1 && spark < SPARKS) {
        const [x, y] = px(along(p.path, e));
        v.sparks.set([x, y, Math.min(15, Math.max(5, size * 0.0082)), 0.95 * lamp * live], spark++ * 4);
      }
      if (t < 1) return true;
      if (p.trunk) {
        for (let k = 0; k < 3; k++) born.push({ path: FAN[(this.turn + k * 2) % FAN.length], t0: now, dur: 1250 + k * 160, trunk: false });
        this.turn++;
      } else this.blooms.push({ at: p.path[p.path.length - 1], t0: now });
      return false;
    });
    this.pulses.push(...born);
    this.blooms = this.blooms.filter((b) => now - b.t0 < 3400).slice(-RINGS);
    for (const b of this.blooms) {
      const s = (now - b.t0) / 1000;
      const [x, y] = px(b.at);
      warm(b.at, size * (0.03 + 0.012 * s), 0.95 * Math.exp(-s * 1.2) * Math.min(1, s * 6));
      if (ring < RINGS) v.rings.set([x, y, size * (0.015 + 0.17 * (1 - Math.exp(-s * 0.95))), 0.8 * Math.exp(-s * 1.05) * Math.min(1, s * 5) * live], ring++ * 4);
    }
    return this.playing;
  }

  private frame = (now: number) => {
    this.raf = 0;
    const raw = now - this.last;
    const dt = Math.min(0.05, Math.max(0.001, raw / 1000));
    this.last = now;

    // weak graphics card: draw fewer pixels rather than drop frames
    if (raw > 27 && raw < 120) this.slow++;
    else if (raw < 20) this.slow = Math.max(0, this.slow - 1);
    if (this.slow > 14 && this.quality > 0.5) { this.quality *= 0.8; this.slow = 0; }

    const W = innerWidth, H = innerHeight;
    const goal = this.target();
    const f = this.calm ? 1 : 1 - Math.exp(-dt * 9);
    let moving = 0;
    this.cur = this.cur.map((a, i) => { const d = goal[i] - a; if (Math.abs(d) > 4e-4) moving = 1; return a + d * f; });
    if (!moving) this.cur = goal;

    const c = this.cur, v = this.view;
    const shot = (o: number, aspect: number): Vec3 => {
      const h = Math.exp(c[o + 4]) * H;
      return [c[o + 2] * W - (c[o] - 0.5) * aspect * h, c[o + 3] * H - (c[o + 1] - 0.5) * h, h];
    };
    v.sag = shot(0, SAG);
    v.ax = shot(5, AX);
    v.mix = c[10];
    const w: Vec3 = [c[11], c[12], c[13]];
    v.red = c[14];
    v.dim = c[15];
    v.shade = [c[16], c[17], c[18], c[19]];
    const read = c[20], heat = c[21], live = c[22], vol = c[23];
    if (this.playing) this.clock += Math.min(0.1, raw / 1000);

    // the 3D brain: grows with the timeline, then turns to be seen from above and becomes one slice
    const wk = this.walk;
    if (!wk.seen) { wk.p = wk.wantP; wk.open = wk.wantOpen; wk.seen = true; }
    wk.p += (wk.wantP - wk.p) * (this.calm ? 1 : 1 - Math.exp(-dt * 6));
    wk.open += (wk.wantOpen - wk.open) * f;
    if (Math.abs(wk.wantP - wk.p) > 5e-4 || Math.abs(wk.wantOpen - wk.open) > 5e-4) moving = 1;
    const present = Math.max(vol, wk.wantOpen > 0 && wk.open < 1 ? 1 : 0);
    v.volume = null;
    if (present > 0.004 && wk.open < 0.998) {
      const flip = ease(wk.open / 0.6);
      const tall = W / H < 0.9;
      const base: Vec3 = tall ? [W * 0.5, H * 0.3, Math.min(W * 1.3, H * 0.8)] : H < 592 ? [W * 0.7, H * 0.46, H * 0.95] : [W * 0.5, H * 0.345, H * 0.96];
      const lx = this.mouse.seen && !tall ? (this.lens.x / W - 0.5) * 0.55 : 0;
      const ly = this.mouse.seen && !tall ? (this.lens.y / H - 0.5) * 0.3 : 0;
      this.lean.x += (lx - this.lean.x) * (1 - Math.exp(-dt * 4));
      this.lean.y += (ly - this.lean.y) * (1 - Math.exp(-dt * 4));
      if (Math.abs(lx - this.lean.x) + Math.abs(ly - this.lean.y) > 1e-3) moving = 1;
      if (this.playing && wk.open < 0.01) this.yaw = (this.yaw + dt * 0.3) % (Math.PI * 2);
      const wrapped = this.yaw > Math.PI ? this.yaw - Math.PI * 2 : this.yaw;
      this.lit.on += (this.lit.want - this.lit.on) * (1 - Math.exp(-dt * 8));
      if (Math.abs(this.lit.want - this.lit.on) > 0.004) moving = 1;
      const loop = (this.clock % 5.4) / 5.4;
      const whole = ease((wk.p - 0.55) / 0.3) * (1 - flip);
      v.volume = {
        at: lerp3(base, v.ax, flip),
        yaw: (wrapped + this.lean.x) * (1 - flip),
        pitch: (0.26 + this.lean.y) * (1 - flip) + (Math.PI / 2) * flip,
        grow: present * (0.3 + 0.7 * ease(wk.p * 1.12)),
        focus: ease((wk.open - 0.34) / 0.34),
        gap: 1,
        alpha: ease(present * 1.6) * (1 - ease((wk.open - 0.74) / 0.25)),
        scan: whole > 0.02 ? RANGE[0] + (RANGE[1] - RANGE[0]) * (0.5 - 0.5 * Math.cos(this.clock * 0.95)) : 9,
        wave: loop * 0.95,
        waveOn: (this.calm ? 0 : 1) * (1 - loop) ** 0.8 * Math.min(1, loop * 9) * 0.85 * (1 - flip),
        lit: [this.lit.at, this.lit.on],
      } satisfies VolumeView;
      if (this.playing) moving = 1;
      if (wk.wantOpen > 0) v.dim *= ease((wk.open - 0.52) / 0.4);
    }

    // reading section: the new view comes down behind a scan line
    const st = Math.min(1, (now - this.read.t0) / 1050);
    const se = st < 0.5 ? 2 * st * st : 1 - (2 - 2 * st) ** 2 / 2;
    v.from = lerp3(w, this.read.from, read);
    v.to = lerp3(w, this.read.to, read);
    v.sweep = -0.02 + se * 1.04;
    v.glow = st < 1 ? read * Math.min(1, st * 8, (1 - st) * 8) : 0;

    // lens: the other way of seeing the same slice
    const inside = this.mouse.seen && read > 0.55 &&
      ((this.lens.x - v.ax[0]) / (v.ax[2] * 0.375)) ** 2 + ((this.lens.y - v.ax[1]) / (v.ax[2] * 0.43)) ** 2 < 1;
    const R = inside && !this.band.want && wk.open > 0.97 ? Math.min(150, H * 0.165) : 0;
    this.lens.r += (R - this.lens.r) * (this.calm ? 1 : 1 - Math.exp(-dt * 13));
    if (Math.abs(R - this.lens.r) < 0.3) this.lens.r = R; else moving = 1;
    v.lens = [this.lens.x, this.lens.y, this.lens.r, 1];
    v.lensMode = this.read.mode === 'colore' ? WEIGHT.grigio : WEIGHT.colore;
    v.ring = this.lens.r > 1 ? 0.9 * Math.min(1, this.lens.r / 40) : 0;

    const bf = this.calm ? 1 : 1 - Math.exp(-dt * 11);
    this.band.on += (this.band.want - this.band.on) * bf;
    this.band.v += (this.bandTo - this.band.v) * bf;
    if (Math.abs(this.band.want - this.band.on) > 0.004 || (this.band.want && Math.abs(this.bandTo - this.band.v) > 0.001)) moving = 1;
    else this.band.on = this.band.want;
    v.band = [this.band.v, 0.052, this.band.on];

    // first look: the picture is acquired line by line
    const age = now - this.started;
    v.reveal = Math.min(2, (age / 2500) * 1.02);
    if (v.reveal < 1) moving = 1;

    // warmth: each touch spreads and fades like heat in a solid
    const still = Math.exp(-(now - this.mouse.t) / 900) * (this.mouse.seen && !this.calm ? 0.5 : 0);
    v.trail.fill(0);
    v.trail.set([this.lens.x, this.lens.y, 46, still * heat], 0);
    if (still > 0.004) moving = 1;
    this.points = this.points.filter((p) => now - p.t < 3600);
    this.points.forEach((p, i) => {
      const s = (now - p.t) / 1000, s2 = 1500 + 6200 * s;
      v.trail.set([p.x, p.y, Math.sqrt(s2), p.a * (1500 / s2) ** 0.55 * Math.exp(-s * 1.15) * heat], (i + 1) * 4);
    });
    if (this.points.length) moving = 1;
    if (this.impulses(live)) moving = 1;
    // the whole scan breathes, so little that you feel it more than see it
    v.phase = live * 0.011 * Math.sin(this.clock * 0.6);
    if (st < 1) moving = 1;

    const box = this.cover?.getBoundingClientRect();
    const hidden = box ? box.top <= 0 && box.bottom >= H : false;
    // while moving, a weak card may draw coarser; at rest the last frame is always full quality
    const lock = this.gl.canvas.dataset.qualita;
    const q = lock ? +lock : moving ? this.quality : 1;
    if (!hidden) this.gl.draw(v, W, H, Math.min(devicePixelRatio || 1, 2) * q);
    if (moving && !hidden) this.raf = requestAnimationFrame(this.frame);
  };
}
