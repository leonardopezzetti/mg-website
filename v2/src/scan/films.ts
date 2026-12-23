/*
  The six films on the light panel. Stills are developed once, in the browser. The film
  under the cursor comes alive: on the scans false colour spreads from the point where you
  enter, the two drawn ones start to move and turn with the cursor.
*/
import { blankView, ScanRenderer, TRAIL, type Vec3 } from './renderer';

type Film = { scan: 'sag' | 'ax'; u: number; v: number; x: number; y: number; z: number };

/** drawn in 3D: the slice of the scan piled up in sheets, the nerve fibres */
type Drawn = 'fogli' | 'fibre';

/** u, v: detail of the scan. x, y: where it sits on the film. z: enlargement. */
export const FILMS: Record<string, Film | Drawn> = {
  quadrante: { scan: 'ax', u: 0.5, v: 0.5, x: 0.5, y: 0.41, z: 0.82 },
  assone: 'fibre',
  orizzonte: { scan: 'sag', u: 0.475, v: 0.36, x: 0.5, y: 0.4, z: 0.98 },
  spirale: 'fogli',
  sfumature: { scan: 'sag', u: 0.56, v: 0.36, x: 0.5, y: 0.38, z: 2.3 },
  segnale: { scan: 'sag', u: 0.43, v: 0.62, x: 0.52, y: 0.42, z: 1.9 },
};

const RATIO = { sag: 1.313, ax: 0.9342 };
const REST: Record<'sag' | 'ax', Vec3> = { sag: [0, 1, 0], ax: [1, 0, 0] };

/** on: 0 at rest, 1 awake. clock: seconds awake. x, y: cursor, from -0.5 to 0.5 */
function drawn(kind: Drawn, w: number, h: number, on: number, clock: number, x: number, y: number) {
  const v = blankView();
  v.dim = 0;
  if (kind === 'fibre')
    v.fibres = {
      at: [w * 0.5, h * 0.385, h * 1.09],
      yaw: 2.2 + on * (0.34 * Math.sin(clock * 0.42) + x * 0.7),
      pitch: 0.2 + on * y * 0.4,
      time: 3.2 + clock,
      pulse: 0.55 + 0.45 * on,
    };
  else
    v.sheets = {
      at: [w * 0.5, h * 0.4, h * 0.665],
      yaw: 0.5 + on * (0.22 * Math.sin(clock * 0.45) + x * 0.8),
      pitch: 0.56 + on * y * 0.4,
      step: 0.142 + on * (0.016 - 0.016 * Math.cos(clock * 0.8)),
      twist: 0.15 + on * 0.17 * Math.sin(clock * 0.55),
      lit: on > 0.01 ? ((clock * 1.5) % 9) - 1.5 : -1,
    };
  return v;
}

function frame(id: string, w: number, h: number) {
  const f = FILMS[id] as Film;
  const v = blankView();
  const size = f.z * h;
  const at: Vec3 = [f.x * w - (f.u - 0.5) * RATIO[f.scan] * size, f.y * h - (f.v - 0.5) * size, size];
  if (f.scan === 'sag') v.sag = at;
  else v.ax = at;
  v.mix = f.scan === 'ax' ? 1 : 0;
  v.from = v.to = REST[f.scan];
  return v;
}

export type Still = { rest: string; colour: string };

export async function develop(ids: string[]): Promise<Record<string, Still>> {
  const canvas = document.createElement('canvas');
  const lab = await new ScanRenderer(canvas, true).load();
  const out: Record<string, Still> = {};
  const snap = () => new Promise<string>((ok) => canvas.toBlob((b) => ok(b ? URL.createObjectURL(b) : ''), 'image/webp', 0.92));
  for (const id of ids) {
    const kind = FILMS[id];
    if (typeof kind === 'string') {
      lab.draw(drawn(kind, 480, 600, 0, 0, 0, 0), 480, 600, 2);
      const rest = await snap();
      lab.draw(drawn(kind, 480, 600, 1, 2.2, 0, 0), 480, 600, 2);
      out[id] = { rest, colour: await snap() };
      continue;
    }
    const v = frame(id, 480, 600);
    lab.draw(v, 480, 600, 2);
    const rest = await snap();
    v.from = v.to = [0, 0, 1];
    lab.draw(v, 480, 600, 2);
    out[id] = { rest, colour: await snap() };
  }
  canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  return out;
}

/** One live canvas, moved into whichever film is being looked at. */
class Live {
  private canvas = document.createElement('canvas');
  private gl: ScanRenderer | null = null;
  private host: HTMLElement | null = null;
  private id = '';
  private r = 0;
  private on = 0;
  private clock = 0;
  private want = 0;
  private look = { x: 0, y: 0 };
  /** set by the pause button: the films still answer the cursor, but nothing moves by itself */
  paused = false;
  private x = 0;
  private y = 0;
  private raf = 0;
  private last = 0;
  private points: { x: number; y: number; t: number }[] = [];
  private booting: Promise<unknown> | null = null;
  // a film that scrolls out of sight goes back to rest at once
  private watch = new IntersectionObserver((seen) => {
    if (this.host && seen.some((e) => e.target === this.host && !e.isIntersecting)) this.rest();
  });

  constructor() {
    this.canvas.className = 'film-live';
    this.canvas.setAttribute('aria-hidden', 'true');
  }

  async enter(host: HTMLElement, id: string, x?: number, y?: number) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (this.host !== host) {
      this.host = host;
      this.watch.disconnect();
      this.watch.observe(host);
      this.id = id;
      this.r = this.on = this.clock = 0;
      this.points = [];
    }
    this.want = 1;
    const b = host.getBoundingClientRect();
    this.x = x === undefined ? b.width / 2 : x - b.left;
    this.y = y === undefined ? b.height * 0.4 : y - b.top;
    try {
      if (!this.gl) {
        this.gl = new ScanRenderer(this.canvas);
        this.booting = this.gl.load();
      }
      await this.booting;
    } catch {
      return; // no WebGL2: the film simply stays still
    }
    if (this.host !== host) return;
    host.appendChild(this.canvas);
    this.wake();
  }

  move(host: HTMLElement, x: number, y: number) {
    if (this.host !== host) return;
    const b = host.getBoundingClientRect();
    this.x = x - b.left;
    this.y = y - b.top;
    const p = this.points[0];
    if (!p || Math.hypot(p.x - this.x, p.y - this.y) > 18) {
      this.points.unshift({ x: this.x, y: this.y, t: performance.now() });
      if (this.points.length > TRAIL) this.points.pop();
    }
    this.wake();
  }

  leave(host: HTMLElement) {
    if (this.host === host) this.want = 0;
    this.wake();
  }

  private rest() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.r = this.want = 0;
    this.canvas.remove();
    this.watch.disconnect();
    this.host = null;
  }

  private wake() {
    if (!this.raf && this.gl?.ready) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  private frame = (now: number) => {
    this.raf = 0;
    const host = this.host;
    if (!host || !this.gl) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const w = host.clientWidth, h = host.clientHeight;
    const kind = FILMS[this.id];
    if (typeof kind === 'string') {
      this.on += (this.want - this.on) * (1 - Math.exp(-dt * (this.want ? 3 : 5)));
      if (!this.want && this.on < 0.004) return this.rest();
      if (!this.paused) this.clock += dt;
      // the drawing turns towards the cursor without ever jumping
      this.look.x += (this.x / w - 0.5 - this.look.x) * (1 - Math.exp(-dt * 4));
      this.look.y += (this.y / h - 0.5 - this.look.y) * (1 - Math.exp(-dt * 4));
      this.gl.draw(drawn(kind, w, h, this.on, this.clock, this.look.x, this.look.y), w, h, Math.min(devicePixelRatio || 1, 2));
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    const full = Math.hypot(w, h) * 1.02;
    this.r += ((this.want ? full : 0) - this.r) * (1 - Math.exp(-dt * (this.want ? 4.2 : 8)));
    if (!this.want && this.r < 3) {
      this.rest();
      return;
    }
    const v = frame(this.id, w, h);
    v.lens = [this.x, this.y, this.r, 1];
    v.lensMode = [0, 0, 1];
    v.ring = Math.max(0, 0.9 - (this.r / full) * 1.1);
    this.points = this.points.filter((p) => now - p.t < 2600);
    this.points.forEach((p, i) => {
      const s = (now - p.t) / 1000, s2 = 620 + 2300 * s;
      v.trail.set([p.x, p.y, Math.sqrt(s2), 0.62 * (620 / s2) ** 0.55 * Math.exp(-s * 1.5)], i * 4);
    });
    this.gl.draw(v, w, h, Math.min(devicePixelRatio || 1, 2));
    if (this.points.length || (this.want ? this.r < full * 0.985 : true)) this.raf = requestAnimationFrame(this.frame);
  };
}

let live: Live | null = null;
export const liveFilm = () => (live ??= new Live());
