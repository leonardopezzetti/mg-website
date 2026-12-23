/*
  Covers for the six conferences. One small vocabulary, capsule, thread and dot,
  and each drawing says something about its subject.
*/
type Cover = { dark: boolean; svg: string; focus: string };

const W = 300;
const H = 420;
const BLUE = '#0a5bd0';
const NAVY = '#0a2a66';
const VIOLET = '#5f3dab';
const PLUM = '#432a80';

const frame = (bg: string, inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}"><rect width="${W}" height="${H}" fill="${bg}"/>${inner}</svg>`;

const n = (v: number) => Math.round(v * 100) / 100;

/** Fourteen capsules, one for each modifiable risk factor for dementia. */
function quadrante() {
  let s = '';
  for (let i = 0; i < 14; i++) {
    s += `<rect x="-9" y="-114" width="18" height="61" rx="9" fill="${BLUE}" transform="translate(136 288) rotate(${n((i * 360) / 14)})"/>`;
  }
  s += `<circle cx="136" cy="288" r="9" fill="${VIOLET}"/>`;
  return frame('#dfebfc', s);
}

/** A nerve fibre with one damaged segment of myelin. */
function assone() {
  const cap = (cx: number, hurt: boolean) => {
    let g = '';
    for (let i = 0; i < 5; i++) {
      const d = i * 8;
      const w = 168 - d * 2;
      const h = 84 - d * 2;
      const dash = hurt ? ` stroke-dasharray="${i % 2 ? '9 13' : '5 16'}" stroke-opacity="${n(0.55 + i * 0.1)}"` : '';
      g += `<rect x="${cx - w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="none" stroke="#fff" stroke-width="2.2"${dash}/>`;
    }
    return g;
  };
  const s = `<g transform="translate(150 300) rotate(-32)"><path d="M-330 0H330" stroke="#fff" stroke-width="6"/>${cap(-196, false)}${cap(0, true)}${cap(196, false)}</g>`;
  return frame(BLUE, s);
}

/** What we know is the disc; the wider it grows, the longer its border with the unknown. */
function orizzonte() {
  let s = `<circle cx="150" cy="300" r="30" fill="#fff"/>`;
  for (let ring = 1; ring <= 8; ring++) {
    const r = 30 + ring * 19;
    const count = 8 + ring * 7;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.21;
      const x = 150 + Math.cos(a) * r;
      const y = 300 + Math.sin(a) * r;
      if (y < 176) continue;
      s += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(3.6 - ring * 0.24)}" fill="#fff" fill-opacity="${n(1.02 - ring * 0.105)}"/>`;
    }
  }
  return frame(PLUM, s);
}

/** Time winding inwards. */
function spirale() {
  let s = '';
  let a = Math.PI * 1.08;
  let r = 124;
  while (r > 13) {
    const len = Math.max(5, r * 0.26);
    const th = Math.max(3.4, r * 0.105);
    const x = 142 + Math.cos(a) * r;
    const y = 286 + Math.sin(a) * r;
    s += `<rect x="${n(-len / 2)}" y="${n(-th / 2)}" width="${n(len)}" height="${n(th)}" rx="${n(th / 2)}" fill="${VIOLET}" transform="translate(${n(x)} ${n(y)}) rotate(${n((a * 180) / Math.PI + 90)})"/>`;
    const step = (len + th * 0.9) / r;
    a += step;
    r -= step * 5.4;
  }
  return frame('#e8e1f7', s);
}

/** From barely there to fully present. */
function sfumature() {
  let s = '';
  for (let i = 0; i < 8; i++) {
    s += `<rect x="${i * 38 + 2}" y="196" width="30" height="300" rx="15" fill="${VIOLET}" fill-opacity="${n(0.07 + (i / 7) ** 1.35 * 0.93)}"/>`;
  }
  return frame('#efeff2', s);
}

/** A signal that comes now and then, until it never stops. */
function segnale() {
  let s = '';
  let x = 27;
  let gap = 50;
  while (x < 274) {
    s += `<path d="M${n(x)} 186V334" stroke="#8fbaff" stroke-width="5" stroke-linecap="round"/>`;
    x += gap;
    gap = Math.max(4, gap * 0.8);
  }
  return frame(NAVY, s);
}

const uri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`;
/** focus: which part of the drawing stays in view when the sheet crops it to a banner */
const make = (svg: string, dark: boolean, focus = '50% 100%'): Cover => ({ dark, svg: uri(svg), focus });

export const covers: Record<string, Cover> = {
  quadrante: make(quadrante(), false),
  assone: make(assone(), true, '50% 88%'),
  orizzonte: make(orizzonte(), true, '50% 88%'),
  spirale: make(spirale(), false, '50% 84%'),
  sfumature: make(sfumature(), false),
  segnale: make(segnale(), true, '50% 71%'),
};
