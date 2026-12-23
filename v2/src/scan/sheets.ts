/*
  The axial scan as a pile of sheets seen from the side. Each one is turned a little more
  than the one below, like the hands of a clock, and goes from bare outlines to full colour.
*/
export type SheetView = {
  /** centre and size in CSS pixels */
  at: [number, number, number];
  yaw: number;
  pitch: number;
  /** distance between sheets, and how much each one turns on the previous */
  step: number;
  twist: number;
  /** sheet that is lit up, -1 for none */
  lit: number;
};

const COUNT = 6;
const VERT = `#version 300 es
in vec2 p; uniform vec2 uRes; uniform vec3 uAt; uniform float uYaw, uPitch, uZ; out vec2 uv;
void main(){
  vec3 q=vec3((p.x-.5)*.9342, p.y-.5, uZ);
  float c=cos(uYaw), s=sin(uYaw), x=q.x*c-q.y*s, y=q.x*s+q.y*c, cp=cos(uPitch), sp=sin(uPitch);
  float w=1.-(y*cp+q.z*sp)/2.6;
  vec2 px=uAt.xy+vec2(x,y*sp-q.z*cp)/w*uAt.z;
  gl_Position=vec4((px/uRes*2.-1.)*vec2(1.,-1.)*w, 0., w); uv=vec2(p.x,1.-p.y);
}`;
const FRAG = `#version 300 es
precision highp float;
in vec2 uv; uniform sampler2D tLines, tColour; uniform float uMode, uLight; out vec4 o;
void main(){
  vec3 c=mix(texture(tLines,uv).rgb,texture(tColour,uv).rgb,uMode);
  float head=1.-smoothstep(.93,.99,length((uv-vec2(.5,.503))/vec2(.415,.458)));
  float a=max(head*mix(.80,.97,uMode), smoothstep(.03,.2,max(c.r,max(c.g,c.b))));
  o=vec4(c*uLight,a);
}`;

export class Sheets {
  private prog: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private vao: WebGLVertexArrayObject;

  /** paint: draws the flat scan, 0 as outlines and 1 in colour, on the current target */
  constructor(private gl: WebGL2RenderingContext, private unit: number, paint: (mode: 0 | 1, w: number, h: number, dpr: number) => void) {
    const make = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || 'sheets');
      return s;
    };
    const p = (this.prog = gl.createProgram()!);
    gl.attachShader(p, make(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(p);
    for (const n of ['uRes', 'uAt', 'uYaw', 'uPitch', 'uZ', 'tLines', 'tColour', 'uMode', 'uLight']) this.u[n] = gl.getUniformLocation(p, n);
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);

    const w = 1196, h = 1280;
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    const target = gl.createFramebuffer();
    for (const mode of [0, 1] as const) {
      gl.activeTexture(gl.TEXTURE0 + unit + mode);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      const tex = gl.getParameter(gl.TEXTURE_BINDING_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, target);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.viewport(0, 0, w, h);
      paint(mode, w, h, 2);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.activeTexture(gl.TEXTURE0 + unit + mode);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.deleteFramebuffer(target);
  }

  draw(v: SheetView, w: number, h: number, dpr: number) {
    const { gl, u } = this;
    gl.viewport(0, 0, Math.round(w * dpr), Math.round(h * dpr));
    gl.useProgram(this.prog);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(u.uRes, w, h);
    gl.uniform3fv(u.uAt, v.at);
    gl.uniform1f(u.uPitch, v.pitch);
    gl.uniform1i(u.tLines, this.unit);
    gl.uniform1i(u.tColour, this.unit + 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    for (let i = 0; i < COUNT; i++) {
      const t = i / (COUNT - 1);
      gl.uniform1f(u.uZ, (i - (COUNT - 1) / 2) * v.step);
      gl.uniform1f(u.uYaw, v.yaw + (i - COUNT + 1) * v.twist);
      gl.uniform1f(u.uMode, Math.min(1, Math.max(0, (t - 0.35) / 0.55)));
      gl.uniform1f(u.uLight, 0.62 + 0.38 * t + (v.lit < 0 ? 0 : 0.55 * Math.exp(-((v.lit - i) ** 2) * 1.6)));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.bindVertexArray(null);
    gl.disable(gl.BLEND);
  }
}
