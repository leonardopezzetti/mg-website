/*
  The brain as a stack of slices. The outlines come from the axial scan, the heights and
  proportions from the sagittal one. The middle slice is the real one: seen from above,
  it falls exactly on the picture of the scan.
*/
import outlines from './volume.json';

const AX = 0.9342; // width of the axial scan for a height of 1
const UNIT = 0.000956; // one pixel of the sagittal scan, measured on the axial one
const MIDDLE = 335; // height at which the axial slice was taken

/** height in the sagittal scan, front-to-back length, its centre, side-to-side share */
const PROFILE = [
  [118, 200, 640, 0.3], [130, 300, 640, 0.45], [150, 400, 640, 0.59], [200, 549, 640, 0.8], [250, 612, 643, 0.905], [300, 662, 638, 0.965],
  [335, 690, 628, 1], [400, 702, 619, 1.02], [450, 677, 608, 1], [500, 625, 589, 0.94], [530, 560, 562, 0.86],
];
function at(y: number) {
  let i = 1;
  while (i < PROFILE.length - 1 && PROFILE[i][0] < y) i++;
  const a = PROFILE[i - 1], b = PROFILE[i];
  const t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
  return a.map((v, k) => v + (b[k] - v) * t);
}

type Group = { seg: Float32Array; layers: Float32Array; verts: number; count: number };

/** one quad per segment: ends, which end, which side, what kind of tissue */
function segments(lines: { p: number[][]; kind: number }[]) {
  const out: number[] = [];
  for (const { p, kind } of lines)
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      for (const [e, s] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) out.push(a[0], a[1], b[0], b[1], e, s, kind);
    }
  return new Float32Array(out);
}
const unpack = (l: number[][][], kind: number) => l.map((line) => ({ kind, p: line.map(([x, y]) => [(x / 4096) * AX, y / 4096]) }));

const LOW = (MIDDLE - 700) * UNIT;
const HIGH = (MIDDLE - 118) * UNIT;
/** when each height joins the stack, 0 first and 1 last */
const order = (z: number) => (z - LOW) / (HIGH - LOW);

function cerebrum(): Group {
  const seg = segments([...unpack(outlines.corteccia, 0), ...unpack(outlines.pieghe, 1), ...unpack(outlines.ventricoli, 2)]);
  const L: number[] = [];
  const mid = at(MIDDLE);
  const heights = [];
  for (let y = 121; y < 530; y += 12) heights.push(y);
  heights.push(MIDDLE);
  for (const y of heights.filter((y) => y === MIDDLE || Math.abs(y - MIDDLE) > 5)) {
    const [, len, centre, side] = at(y);
    const z = (MIDDLE - y) * UNIT;
    L.push(z, len / mid[1], side / mid[3], -(centre - mid[2]) * UNIT, order(z));
  }
  return { seg, layers: new Float32Array(L), verts: seg.length / 7, count: L.length / 5 };
}

function cerebellum(): Group {
  const p: number[][] = [];
  for (let i = 0; i < 150; i++) {
    const a = (i / 150) * Math.PI * 2;
    const notch = 1 - 0.2 * Math.exp(-(((a - Math.PI / 2) / 0.24) ** 2)); // the cleft between the two halves
    const r = notch * (1 + 0.022 * Math.cos(a * 34));
    p.push([Math.cos(a) * 0.205 * r, Math.sin(a) * 0.125 * r]);
  }
  const seg = segments([{ p, kind: 3 }, { p: p.map(([x, y]) => [x * 0.72, y * 0.7]), kind: 3 }]);
  const L: number[] = [];
  for (let i = 0; i < 15; i++) {
    const t = i / 14;
    const y = 512 + t * 172;
    const s = Math.sqrt(Math.max(0, 1 - ((t - 0.42) / 0.64) ** 2));
    const z = (MIDDLE - y) * UNIT;
    L.push(z, s, s, 0.175 + 0.01 * t, order(z));
  }
  return { seg, layers: new Float32Array(L), verts: seg.length / 7, count: 15 };
}

function stem(): Group {
  const p = Array.from({ length: 36 }, (_, i) => [Math.cos((i / 36) * 6.2832) * 0.05, Math.sin((i / 36) * 6.2832) * 0.047]);
  const seg = segments([{ p, kind: 4 }]);
  const L: number[] = [];
  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    const y = 470 + t * 330;
    const s = 0.62 + 0.62 * Math.exp(-(((t - 0.3) / 0.2) ** 2)) - 0.16 * t;
    const z = (MIDDLE - y) * UNIT;
    L.push(z, s, s, 0.035 + 0.075 * t, Math.max(0, order(z)));
  }
  return { seg, layers: new Float32Array(L), verts: seg.length / 7, count: 22 };
}

const VERT = `#version 300 es
precision highp float;
in vec4 aSeg; in vec3 aEnd; in vec4 aLayer; in float aOrder;
uniform vec2 uRes; uniform float uWidth, uYaw, uPitch, uGrow, uFocus, uGap, uAlpha, uScan, uWave, uWaveOn;
uniform vec3 uAt; uniform vec2 uLit; uniform sampler2D tLut;
out vec3 vCol; out float vSide;
float born;
vec3 place(vec2 p){
  float z=aLayer.x, k=smoothstep(0.,.1,abs(z))*step(aEnd.z,2.5);
  p += k*vec2(.017*sin(p.y*23.+z*41.)+.010*sin(p.x*41.-z*67.+1.), .017*sin(p.x*27.-z*37.+2.)+.010*sin(p.y*39.+z*59.));
  p = vec2(p.x*aLayer.z, p.y*aLayer.y+aLayer.w)*mix(1.35,1.,born);
  return vec3(p, z*uGap+(1.-born)*.22);
}
vec4 project(vec3 q){
  float c=cos(uYaw), s=sin(uYaw), x=q.x*c-q.y*s, y=q.x*s+q.y*c, cp=cos(uPitch), sp=sin(uPitch);
  float near=y*cp+q.z*sp, f=2.3/(2.3-near);
  return vec4(uAt.xy+vec2(x,y*sp-q.z*cp)*f*uAt.z, near, f);
}
void main(){
  float t=clamp((uGrow*1.16-aOrder)/.16,0.,1.); born=1.-pow(1.-t,3.);
  vec3 qa=place(aSeg.xy), qb=place(aSeg.zw);
  vec4 a=project(qa), b=project(qb); vec4 me=aEnd.x<.5?a:b; vec3 q=aEnd.x<.5?qa:qb;
  vec2 d=b.xy-a.xy; d/=max(length(d),1e-4); vec2 n=vec2(-d.y,d.x);
  float front=smoothstep(-.34,.30,me.z);
  float w=uWidth*(.75+.55*front);
  vec2 px=me.xy+n*aEnd.y*(w*.5+.6);
  gl_Position=vec4(px.x/uRes.x*2.-1., 1.-px.y/uRes.y*2., 0., 1.);
  vSide=aEnd.y*(w*.5+.6);

  float kind=aEnd.z, z=aLayer.x;
  float show = kind<.5 ? .42 : kind<1.5 ? .95 : kind<2.5 ? 1.-smoothstep(.05,.11,abs(z)) : kind<3.5 ? .8 : .9;
  vec3 col=textureLod(tLut,vec2(clamp(.21+.60*aOrder,0.,.99),.5),0.).rgb;
  col=min(col*1.55+.05,1.);
  if(kind>1.5&&kind<2.5) col=vec3(.55,.75,1.);
  float light=mix(.16,.78,front);
  float scan=exp(-pow((q.z-uScan)/.013,2.));
  float dist=length(vec3(q.xy-vec2(0.,.06),(q.z+.30)*1.05));
  float wave=exp(-pow((dist-uWave)/.034,2.))*uWaveOn;
  float lit=uLit.y*(1.-smoothstep(.07,.10,abs(aOrder-uLit.x)));
  light=mix(light, light*.45, uLit.y*(1.-lit/max(uLit.y,.001)));
  col=mix(col,vec3(.86,.94,1.),clamp(scan*.75+wave*.55+lit*.25,0.,1.));
  light+=scan*.55+wave*.75+lit*.35;
  float middle=step(abs(z),.0005)*step(kind,2.5);
  vCol=col*light*show*t*mix(1.,middle*1.25,uFocus)*uAlpha;
}`;
const FRAG = `#version 300 es
precision highp float;
in vec3 vCol; in float vSide; uniform float uWidth; out vec4 o;
void main(){ float a=1.-smoothstep(uWidth*.5-.35,uWidth*.5+.6,abs(vSide)); o=vec4(vCol*a,1.); }`;

export type VolumeView = {
  /** centre and size in CSS pixels: size is the height the full axial scan would have */
  at: [number, number, number];
  yaw: number;
  /** 0 from the side, PI/2 from above */
  pitch: number;
  /** 0 nothing, 1 every slice in place */
  grow: number;
  /** 1 only the middle slice is left */
  focus: number;
  gap: number;
  alpha: number;
  /** height of the travelling scan plane */
  scan: number;
  /** radius of the wave that spreads from the brainstem */
  wave: number;
  waveOn: number;
  /** highlighted height (0 to 1) and how much */
  lit: [number, number];
};
export const RANGE: [number, number] = [LOW, HIGH];

export class Volume {
  private prog: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private parts: { vao: WebGLVertexArrayObject; verts: number; count: number }[];

  constructor(private gl: WebGL2RenderingContext, private lutUnit: number) {
    const make = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || 'volume');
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
    this.parts = [cerebrum(), cerebellum(), stem()].map((g) => {
      const vao = gl.createVertexArray()!;
      gl.bindVertexArray(vao);
      const put = (data: Float32Array, stride: number, fields: [string, number, number][], per = 0) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
        for (const [name, size, off] of fields) {
          const loc = gl.getAttribLocation(p, name);
          gl.enableVertexAttribArray(loc);
          gl.vertexAttribPointer(loc, size, gl.FLOAT, false, stride * 4, off * 4);
          gl.vertexAttribDivisor(loc, per);
        }
      };
      put(g.seg, 7, [['aSeg', 4, 0], ['aEnd', 3, 4]]);
      put(g.layers, 5, [['aLayer', 4, 0], ['aOrder', 1, 4]], 1);
      gl.bindVertexArray(null);
      return { vao, verts: g.verts, count: g.count };
    });
  }

  draw(v: VolumeView, w: number, h: number, dpr: number) {
    const { gl, u } = this;
    gl.useProgram(this.prog);
    gl.uniform2f(u.uRes, w * dpr, h * dpr);
    gl.uniform1f(u.uWidth, 1.15 * dpr);
    gl.uniform3f(u.uAt, v.at[0] * dpr, v.at[1] * dpr, v.at[2] * dpr);
    gl.uniform1f(u.uYaw, v.yaw);
    gl.uniform1f(u.uPitch, v.pitch);
    gl.uniform1f(u.uGrow, v.grow);
    gl.uniform1f(u.uFocus, v.focus);
    gl.uniform1f(u.uGap, v.gap);
    gl.uniform1f(u.uAlpha, v.alpha);
    gl.uniform1f(u.uScan, v.scan);
    gl.uniform1f(u.uWave, v.wave);
    gl.uniform1f(u.uWaveOn, v.waveOn);
    gl.uniform2fv(u.uLit, v.lit);
    gl.uniform1i(u.tLut, this.lutUnit);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (const p of this.parts) {
      gl.bindVertexArray(p.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, p.verts, p.count);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }
}
