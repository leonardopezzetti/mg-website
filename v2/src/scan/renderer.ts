/*
  Draws a brain scan the way a topographic map draws a mountain: bands of equal signal,
  each with its own colour, and thin lines where one band ends and the next begins.
  Nothing is pre-coloured. The bands are computed per pixel, so they stay sharp at any
  zoom and can move under the cursor.
*/
import maps from './maps.json';
import { Volume, type VolumeView } from './volume';
import { Fibres, type FibreView } from './fibres';
import { Sheets, type SheetView } from './sheets';

/** Signal strength (0 to 1) at which each colour starts. Taken from the reference scan. */
export const STOPS: [number, string][] = [
  [0, '#000000'],
  [0.055, '#070b30'],
  [0.115, '#0d1a63'],
  [0.175, '#122f97'],
  [0.235, '#1148b4'],
  [0.295, '#185fdc'],
  [0.35, '#1f86ea'],
  [0.395, '#1a7f9c'],
  [0.43, '#1c8468'],
  [0.47, '#125a0a'],
  [0.505, '#2f9e14'],
  [0.625, '#6b8f0c'],
  [0.685, '#96700a'],
  [0.735, '#a4560a'],
  [0.8, '#c8600c'],
  [0.86, '#8f3a08'],
  [0.93, '#d97a1a'],
];

export const TRAIL = 40;
export const RINGS = 6;
export const SPARKS = 10;
const LUT = 2048;
const SPAN = 0.08; // longest distance to a boundary that the line texture can hold

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`;

const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uDpr;
uniform sampler2D tSag, tRed, tAx, tRaw, tLut, tDist;
uniform vec3 uS, uA; uniform float uMix;
uniform vec3 uFrom, uTo; uniform float uSweep;
uniform float uPhase, uRed, uDim, uReveal, uGlow;
uniform vec4 uLens; uniform vec3 uLensMode; uniform float uRing;
uniform vec3 uBand; uniform vec4 uShade;
uniform vec4 uTrail[${TRAIL}]; uniform vec4 uRing2[${RINGS}]; uniform vec4 uSpark[${SPARKS}];
out vec4 o;

const float AS = 1.313, AX = 0.9342;

float cubic(sampler2D t, vec2 uv){
  vec2 s = vec2(textureSize(t,0)), x = uv*s-.5, i = floor(x), f = x-i;
  vec2 f2=f*f, f3=f2*f;
  vec2 w0=(1.-3.*f+3.*f2-f3)/6., w1=(4.-6.*f2+3.*f3)/6., w3=f3/6., w2=1.-w0-w1-w3;
  vec2 g0=w0+w1, g1=w2+w3, h0=(i-.5+w1/g0)/s, h1=(i+1.5+w3/g1)/s;
  return g0.y*(g0.x*texture(t,vec2(h0.x,h0.y)).r + g1.x*texture(t,vec2(h1.x,h0.y)).r)
       + g1.y*(g0.x*texture(t,vec2(h0.x,h1.y)).r + g1.x*texture(t,vec2(h1.x,h1.y)).r);
}
float inside(vec2 u){ vec2 e=step(vec2(0.),u)*step(u,vec2(1.)); return e.x*e.y; }

void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y*uDpr-gl_FragCoord.y)/uDpr;
  vec2 us=(p-uS.xy)/uS.z; us.x/=AS; us+=.5;
  vec2 ua=(p-uA.xy)/uA.z; ua.x/=AX; ua+=.5;

  float a=0., b=0., raw=0., red=0.;
  if(uMix<.999){
    a = cubic(tSag, clamp(us,0.,1.))*inside(us)*smoothstep(1.,.955,us.y);
    if(uRed>.001) red = cubic(tRed, clamp(us,0.,1.))*inside(us)*(1.-smoothstep(0.,.35,uMix));
  }
  if(uMix>.001){
    b = cubic(tAx, clamp(ua,0.,1.))*inside(ua);
    raw = texture(tRaw, clamp(ua,0.,1.)).r*inside(ua);
  }
  float m = smoothstep(0.,1.,uMix);
  float base = mix(a,b,m);

  float heat=0.;
  for(int k=0;k<${TRAIL};k++){ vec4 q=uTrail[k]; if(q.w>.002){ vec2 d=p-q.xy; float e=dot(d,d)/(2.*q.z*q.z); if(e<6.) heat+=q.w*exp(-e); } }
  // rings of activity, widening as they weaken
  for(int k=0;k<${RINGS};k++){ vec4 q=uRing2[k]; if(q.w>.004){ float r=distance(p,q.xy), s=14.+q.z*.17, e=(r-q.z)/s; heat+=q.w*exp(-e*e); } }
  heat = 1.-exp(-heat);
  float tissue = smoothstep(.02,.1,base);
  float i = clamp(base + tissue*(heat*.21+uPhase), 0., .999);

  float w = max(length(vec2(dFdx(i),dFdy(i))), 1./8192.);
  vec3 band = textureLod(tLut, vec2(i,.5), log2(w*${LUT}.)).rgb;
  float d = texture(tDist, vec2(i,.5)).r*${SPAN};
  float line = 1.-smoothstep(.15,1.2,d/w);

  if(uRed>.001){
    float rw=max(length(vec2(dFdx(red),dFdy(red))),1e-4), r=smoothstep(.5-rw*.7,.5+rw*.7,red)*uRed;
    band = mix(band, vec3(.70,.02,.115), r);
    line = max(line*(1.-r), (1.-smoothstep(.3,1.25,abs(red-.5)/rw))*uRed*.9);
  }

  float slice = 1.-smoothstep(uBand.y*.7, uBand.y, abs(i-uBand.x));
  vec3 cFill = band*(1.-.66*line);
  cFill = mix(cFill, mix(vec3(dot(cFill,vec3(.3,.59,.11)))*.22, cFill*1.25, slice), uBand.z);
  vec3 cLine = mix(vec3(.60,.70,.92), min(band*2.1,vec3(1.)), .62)*line;
  cLine += cFill*slice*uBand.z;
  float tone = mix(smoothstep(0.,.95,a)*.9, raw, m);
  vec3 cGray = vec3(tone);

  vec3 A = cGray*uFrom.x + cLine*uFrom.y + cFill*uFrom.z;
  vec3 B = cGray*uTo.x + cLine*uTo.y + cFill*uTo.z;
  float v = mix(us.y,ua.y,m), size = mix(uS.z,uA.z,m);
  vec3 c = mix(A,B,smoothstep(.7,-.7,(v-uSweep)*size));

  if(uLens.z>.5){
    float r = distance(p,uLens.xy)-uLens.z;
    vec3 L = cGray*uLensMode.x + cLine*uLensMode.y + cFill*uLensMode.z;
    c = mix(c, L, smoothstep(.7,-.7,r)*uLens.w);
    c += vec3(.92,.96,1.)*(1.-smoothstep(.4,1.5,abs(r)))*uRing;
  }

  // the picture is acquired line by line, grey first, colour right after
  float q = uReveal*1.5-v;
  c = mix(cGray*.85+cLine*.35, c, smoothstep(.03,.38,q))*step(0.,q);

  float on = tissue*.85+.15;
  c += vec3(.72,.84,1.)*uGlow*( (1.-smoothstep(.5,1.6,abs(v-uSweep)*size))*.9 + exp(-abs(v-uSweep)*size*.045)*.16 )*on;
  float ql = abs(q)*size;
  if(uReveal<1.) c += vec3(.72,.84,1.)*((1.-smoothstep(.5,1.6,ql))*.9 + exp(-ql*.04)*.2)*on;

  float px = p.x/uRes.x;
  float side = uShade.x<uShade.y ? smoothstep(uShade.x,uShade.y,px) : 1.-smoothstep(uShade.y,uShade.x,px);
  for(int k=0;k<${SPARKS};k++){ vec4 q=uSpark[k]; if(q.w>.004){ vec2 d=p-q.xy; float e=dot(d,d)/(q.z*q.z); if(e<30.) c+=q.w*(vec3(.95,.98,1.)*exp(-e*2.6)+vec3(.35,.62,1.)*.5*exp(-e*.32))*on; } }

  float sh = mix(1., side, uShade.z);
  sh *= mix(1., smoothstep(0.,.42,1.-p.y/uRes.y+.12), uShade.w);
  c *= uDim*sh;
  c += (fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  o = vec4(c,1.);
}`;

export type Vec3 = [number, number, number];
export type View = {
  /** centre x, centre y and height of each scan, in CSS pixels of the target */
  sag: Vec3;
  ax: Vec3;
  /** 0 sagittal, 1 axial */
  mix: number;
  /** weights of grey film, contour lines, false colour; "to" shows above the sweep line */
  from: Vec3;
  to: Vec3;
  sweep: number;
  glow: number;
  phase: number;
  red: number;
  dim: number;
  reveal: number;
  lens: [number, number, number, number];
  lensMode: Vec3;
  ring: number;
  band: Vec3;
  shade: [number, number, number, number];
  trail: Float32Array;
  rings: Float32Array;
  sparks: Float32Array;
  volume: VolumeView | null;
  fibres: FibreView | null;
  sheets: SheetView | null;
};

export const blankView = (): View => ({
  sag: [0, 0, 1],
  ax: [0, 0, 1],
  mix: 0,
  from: [0, 0, 1],
  to: [0, 0, 1],
  sweep: 2,
  glow: 0,
  phase: 0,
  red: 1,
  dim: 1,
  reveal: 2,
  lens: [0, 0, 0, 0],
  lensMode: [0, 0, 1],
  ring: 0,
  band: [0, 0.05, 0],
  shade: [0, 1, 0, 0],
  trail: new Float32Array(TRAIL * 4),
  rings: new Float32Array(RINGS * 4),
  sparks: new Float32Array(SPARKS * 4),
  volume: null,
  fibres: null,
  sheets: null,
});

let decoded: Promise<Record<keyof typeof maps, ImageBitmap | HTMLImageElement>> | null = null;
function decode() {
  decoded ??= Promise.all(
    (Object.keys(maps) as (keyof typeof maps)[]).map(
      (k) =>
        new Promise<[keyof typeof maps, HTMLImageElement]>((ok, no) => {
          const im = new Image();
          im.onload = () => ok([k, im]);
          im.onerror = no;
          im.src = maps[k];
        })
    )
  ).then((all) => Object.fromEntries(all) as Record<keyof typeof maps, HTMLImageElement>);
  return decoded;
}

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

function scale() {
  const px = new Uint8Array(LUT * 4);
  const dist = new Uint8Array(LUT);
  for (let k = 0; k < LUT; k++) {
    const x = k / LUT;
    let s = 0;
    while (s + 1 < STOPS.length && STOPS[s + 1][0] <= x) s++;
    let shade = 1;
    let near = SPAN;
    for (let j = 1; j < STOPS.length; j++) {
      const off = x - STOPS[j][0];
      near = Math.min(near, Math.abs(off));
      // two faint echoes beside every boundary, the nested outlines of the reference
      for (const e of [-0.0115, 0.0115]) shade *= 1 - 0.34 * Math.max(0, 1 - Math.abs(off - e) / 0.002);
    }
    const c = rgb(STOPS[s][1]);
    px.set([c[0] * shade, c[1] * shade, c[2] * shade, 255], k * 4);
    dist[k] = Math.round((near / SPAN) * 255);
  }
  return { px, dist };
}

export class ScanRenderer {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private at: Record<string, WebGLUniformLocation | null> = {};
  private prog: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private volume: Volume | null = null;
  private fibres: Fibres | null = null;
  private sheets: Sheets | null = null;
  ready = false;
  lost = false;

  static supported() {
    try {
      return !!document.createElement('canvas').getContext('webgl2');
    } catch {
      return false;
    }
  }

  constructor(canvas: HTMLCanvasElement, keep = false, private solid = false) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: keep,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('webgl2');
    this.gl = gl;
    canvas.addEventListener('webglcontextlost', () => (this.lost = true));
  }

  async load() {
    const im = await decode();
    const gl = this.gl;
    const make = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || 'shader');
      return s;
    };
    const prog = (this.prog = gl.createProgram()!);
    gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
    gl.bindAttribLocation(prog, 0, 'p');
    gl.linkProgram(prog);
    gl.useProgram(prog);
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS) as number;
    for (let k = 0; k < n; k++) {
      const name = gl.getActiveUniform(prog, k)!.name.replace('[0]', '');
      this.at[name] = gl.getUniformLocation(prog, name);
    }

    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    const tex = (unit: number, uniform: string, up: () => void, mip = false) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      up();
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(this.at[uniform], unit);
    };
    const img = (i: TexImageSource) => () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, i);
    const { px, dist } = scale();
    tex(0, 'tSag', img(im.sag));
    tex(1, 'tRed', img(im.red));
    tex(2, 'tAx', img(im.ax));
    tex(3, 'tRaw', img(im.raw), true);
    tex(4, 'tLut', () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, LUT, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, px), true);
    tex(5, 'tDist', () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, LUT, 1, 0, gl.RED, gl.UNSIGNED_BYTE, dist));
    gl.bindVertexArray(null);
    if (this.solid) this.volume = new Volume(gl, 4);
    this.ready = true;
    return this;
  }

  /** width and height in CSS pixels */
  draw(v: View, width: number, height: number, dpr: number) {
    const { gl, at, canvas } = this;
    if (!this.ready || this.lost) return;
    const W = Math.max(1, Math.round(width * dpr));
    const H = Math.max(1, Math.round(height * dpr));
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    gl.viewport(0, 0, W, H);
    if (v.dim < 0.004) {
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    } else this.flat(v, W, H, dpr);
    if (v.volume && v.volume.alpha > 0.004) (this.volume ??= new Volume(gl, 4)).draw(v.volume, width, height, dpr);
    if (v.fibres) (this.fibres ??= new Fibres(gl, 4)).draw(v.fibres, width, height, dpr);
    if (v.sheets)
      (this.sheets ??= new Sheets(gl, 6, (mode, w, h, d) => {
        const whole = blankView();
        whole.mix = 1;
        whole.ax = [w / d / 2, h / d / 2, h / d];
        whole.from = whole.to = mode ? [0, 0, 1] : [0, 1, 0];
        this.flat(whole, w, h, d);
      })).draw(v.sheets, width, height, dpr);
  }

  private flat(v: View, W: number, H: number, dpr: number) {
    const { gl, at } = this;
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(at.uRes, W / dpr, H / dpr);
    gl.uniform1f(at.uDpr, dpr);
    gl.uniform3fv(at.uS, v.sag);
    gl.uniform3fv(at.uA, v.ax);
    gl.uniform1f(at.uMix, v.mix);
    gl.uniform3fv(at.uFrom, v.from);
    gl.uniform3fv(at.uTo, v.to);
    gl.uniform1f(at.uSweep, v.sweep);
    gl.uniform1f(at.uGlow, v.glow);
    gl.uniform1f(at.uPhase, v.phase);
    gl.uniform1f(at.uRed, v.red);
    gl.uniform1f(at.uDim, v.dim);
    gl.uniform1f(at.uReveal, v.reveal);
    gl.uniform4fv(at.uLens, v.lens);
    gl.uniform3fv(at.uLensMode, v.lensMode);
    gl.uniform1f(at.uRing, v.ring);
    gl.uniform3fv(at.uBand, v.band);
    gl.uniform4fv(at.uShade, v.shade);
    gl.uniform4fv(at.uTrail, v.trail);
    gl.uniform4fv(at.uRing2, v.rings);
    gl.uniform4fv(at.uSpark, v.sparks);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
