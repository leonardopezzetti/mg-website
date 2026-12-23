/*
  The white matter as nerve fibres, the cables that multiple sclerosis strips of their sheath.
  Not a measurement: the bundles follow the main routes of the brain (across the corpus
  callosum, down to the brainstem, front to back) in the same space as the 3D brain.
*/

type P = [number, number, number];

/** the same handful of random numbers every time, so the drawing never changes */
function dice(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** a point of the cortex: side -1 or 1, front (-1) to back (1), height angle in degrees */
function cortex(side: number, y: number, up: number, r = 1): P {
  const a = (up * Math.PI) / 180;
  const ring = Math.sqrt(Math.max(0, 1 - y * y));
  const low = up < 0 ? 0.78 : 1;
  return [side * (0.018 + 0.262 * ring * Math.cos(a)) * r, 0.012 + 0.335 * y * r, -0.02 + 0.222 * Math.sin(a) * (0.45 + 0.55 * ring) * low * r];
}
const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function build() {
  const r = dice(7);
  const near = (v: number) => (r() + r() + r() - 1.5) * v;
  const wob = (p: P, v: number): P => [p[0] + near(v), p[1] + near(v), p[2] + near(v)];
  const lines: { p: P[]; tone: (t: number) => number; n: number; w: number }[] = [];

  // across: from one half to the other, through the corpus callosum
  for (let i = 0; i < 420; i++) {
    const y = -0.86 + 1.74 * r();
    const m = y * 0.5;
    const top = 0.05 - 0.34 * m * m * (m < 0 ? 1.5 : 1.1);
    const mid: P = [0, 0.012 + 0.335 * m, top + near(0.014)];
    const half = (side: number): P[] => {
      const end = cortex(side, Math.max(-0.95, Math.min(0.95, y + near(0.16))), 4 + 80 * r() ** 0.8, 0.9 + 0.12 * r());
      const out: P = [side * (0.05 + 0.02 * r()), mid[1], mid[2] + 0.012];
      const knee = mix(out, end, 0.5);
      return [out, wob([knee[0] + side * 0.02, knee[1], knee[2] - 0.02], 0.012), end];
    };
    const l = half(-1), q = half(1);
    lines.push({ p: [l[2], l[1], l[0], mid, q[0], q[1], q[2]], tone: (t) => 0.33 + 0.37 * Math.abs(2 * t - 1) ** 1.15, n: 34, w: 1 });
  }
  // up: from the brainstem through the internal capsule, opening like a crown
  for (let i = 0; i < 330; i++) {
    const side = i % 2 ? 1 : -1;
    const y = -0.62 + 1.2 * r();
    const end = cortex(side, y, 34 + 54 * r(), 0.92 + 0.1 * r());
    const inner: P = [side * (0.082 + 0.02 * r()), 0.03 + y * 0.12, -0.055 + near(0.02)];
    lines.push({
      p: [[side * (0.006 + 0.022 * r()), 0.098 + near(0.018), -0.4], [side * (0.01 + 0.022 * r()), 0.075 + near(0.02), -0.27], [side * (0.035 + 0.016 * r()), 0.05 + near(0.014), -0.15], inner, wob(mix(inner, end, 0.52), 0.012), end],
      tone: (t) => 0.25 + 0.62 * t ** 1.1,
      n: 34,
      w: 1.05,
    });
  }
  // along: front to back, and round to the temple
  for (let i = 0; i < 230; i++) {
    const side = i % 2 ? 1 : -1;
    const k = i % 3;
    const p: P[] =
      k === 0
        ? [[side * 0.175, -0.25, 0.0], [side * 0.205, -0.1, 0.068], [side * 0.212, 0.07, 0.076], [side * 0.212, 0.2, 0.022], [side * 0.22, 0.13, -0.07], [side * 0.222, -0.01, -0.112]]
        : k === 1
          ? [[side * 0.028, -0.2, -0.02], [side * 0.03, -0.225, 0.05], [side * 0.03, -0.1, 0.105], [side * 0.03, 0.06, 0.11], [side * 0.034, 0.2, 0.055], [side * 0.06, 0.2, -0.04]]
          : [[side * 0.13, -0.28, -0.05], [side * 0.15, -0.1, -0.072], [side * 0.165, 0.08, -0.062], [side * 0.12, 0.24, -0.03], [side * 0.05, 0.325, -0.01]];
    const shift: P = [near(0.022), near(0.03), near(0.03)];
    lines.push({ p: p.map((q) => wob([q[0] + shift[0], q[1] + shift[1], q[2] + shift[2]], 0.006)), tone: () => 0.56, n: 30, w: 0.8 });
  }
  // around: short loops between neighbouring folds, the warm rim of the picture
  for (let i = 0; i < 520; i++) {
    const side = i % 2 ? 1 : -1;
    const y = -0.92 + 1.84 * r(), up = -28 + 116 * r();
    const a = cortex(side, y, up, 1.03), b = cortex(side, Math.max(-0.97, Math.min(0.97, y + near(0.2))), up + near(26), 1.03);
    const deep = mix(mix(a, b, 0.5), [0, 0.012, -0.02], 0.15 + 0.1 * r());
    lines.push({ p: [a, mix(a, deep, 0.75), mix(b, deep, 0.75), b], tone: () => 0.82, n: 10, w: 0.62 });
  }

  const out: number[] = [];
  for (const { p, tone, n, w } of lines) {
    const seed = r();
    const point = (t: number): P => {
      const f = Math.min(0.99999, t) * (p.length - 1), i = Math.floor(f), k = f - i;
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
      return [0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k * k + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * k ** 3)) as P;
    };
    for (let i = 0; i < n; i++) {
      const t = i / n, u = (i + 1) / n;
      out.push(...point(t), t, ...point(u), u, tone(t), tone(u), seed, w);
    }
  }
  return new Float32Array(out);
}

let drawing: Float32Array | null = null;

const VERT = `#version 300 es
precision highp float;
in vec2 aEnd; in vec4 aA, aB, aTag;
uniform vec2 uRes; uniform float uWidth, uYaw, uPitch, uTime, uPulse; uniform vec3 uAt; uniform sampler2D tLut;
out vec3 vCol; out float vSide;
vec4 project(vec3 q){
  float c=cos(uYaw), s=sin(uYaw), x=q.x*c-q.y*s, y=q.x*s+q.y*c, cp=cos(uPitch), sp=sin(uPitch);
  float near=y*cp+q.z*sp, f=2.3/(2.3-near);
  return vec4(uAt.xy+vec2(x,y*sp-q.z*cp)*f*uAt.z, near, f);
}
void main(){
  vec4 a=project(aA.xyz), b=project(aB.xyz); bool first=aEnd.x<.5;
  vec4 me=first?a:b; float t=first?aA.w:aB.w;
  vec2 d=b.xy-a.xy; d/=max(length(d),1e-4); vec2 n=vec2(-d.y,d.x);
  float front=smoothstep(-.30,.30,me.z), w=uWidth*(.72+.5*front);
  vec2 px=me.xy+n*aEnd.y*(w*.5+.6);
  gl_Position=vec4(px.x/uRes.x*2.-1., 1.-px.y/uRes.y*2., 0., 1.);
  vSide=aEnd.y*(w*.5+.6);
  vec3 col=min(textureLod(tLut,vec2(first?aTag.x:aTag.y,.5),0.).rgb*1.5+.03,1.);
  float light=mix(.07,.60,front*front)*mix(.5,1.,smoothstep(.33,.44,first?aTag.x:aTag.y))*aTag.w*smoothstep(0.,.10,t)*smoothstep(0.,.05,1.-t);
  float at=fract(uTime*(.13+.07*aTag.z)+aTag.z*17.31)*1.3-.15;
  float run=(exp(-pow((t-at)/.022,2.))+.35*exp(-pow((t-at+.05)/.05,2.)))*step(aTag.z,.42)*step(.7,aTag.w)*uPulse;
  vCol=mix(col,vec3(.88,.96,1.),clamp(run,0.,.9))*(light+run*(.25+.75*front));
}`;
const FRAG = `#version 300 es
precision highp float;
in vec3 vCol; in float vSide; uniform float uWidth; out vec4 o;
void main(){ float a=1.-smoothstep(uWidth*.5-.35,uWidth*.5+.6,abs(vSide)); o=vec4(vCol*a,1.); }`;

export type FibreView = { at: [number, number, number]; yaw: number; pitch: number; time: number; pulse: number };

export class Fibres {
  private prog: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private vao: WebGLVertexArrayObject;
  private count: number;

  constructor(private gl: WebGL2RenderingContext, private lutUnit: number) {
    const make = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || 'fibres');
      return s;
    };
    const p = (this.prog = gl.createProgram()!);
    gl.attachShader(p, make(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(p);
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number; i < n; i++) {
      const name = gl.getActiveUniform(p, i)!.name;
      this.u[name] = gl.getUniformLocation(p, name);
    }
    const data = (drawing ??= build());
    this.count = data.length / 12;
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const put = (d: Float32Array, stride: number, fields: [string, number, number][], per: number) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      for (const [name, size, off] of fields) {
        const loc = gl.getAttribLocation(p, name);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4);
        gl.vertexAttribDivisor(loc, per);
      }
    };
    put(new Float32Array([0, -1, 1, -1, 1, 1, 0, -1, 1, 1, 0, 1]), 2, [['aEnd', 2, 0]], 0);
    put(data, 12, [['aA', 4, 0], ['aB', 4, 4], ['aTag', 4, 8]], 1);
    gl.bindVertexArray(null);
  }

  draw(v: FibreView, w: number, h: number, dpr: number) {
    const { gl, u } = this;
    gl.useProgram(this.prog);
    gl.uniform2f(u.uRes, w * dpr, h * dpr);
    gl.uniform1f(u.uWidth, 1.05 * dpr);
    gl.uniform3f(u.uAt, v.at[0] * dpr, v.at[1] * dpr, v.at[2] * dpr);
    gl.uniform1f(u.uYaw, v.yaw);
    gl.uniform1f(u.uPitch, v.pitch);
    gl.uniform1f(u.uTime, v.time);
    gl.uniform1f(u.uPulse, v.pulse);
    gl.uniform1i(u.tLut, this.lutUnit);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.count);
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }
}
