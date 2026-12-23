import { CSSProperties, ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, MotionConfig, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { cn } from '@/lib/utils';
import { MARK } from '@/mark';
import { STOPS } from '@/scan/renderer';
import { Stage, type Mode, type SceneName } from '@/scan/stage';
import { develop, liveFilm, type Still } from '@/scan/films';
import { ScanRenderer } from '@/scan/renderer';
import { TextEffect } from '@/components/ui/text-effect';
import { AnimatedBackground } from '@/components/ui/animated-background';
import { Magnetic } from '@/components/ui/magnetic';
import { Tilt } from '@/components/ui/tilt';
import { Disclosure, DisclosureContent, DisclosureTrigger } from '@/components/ui/disclosure';
import {
  MorphingDialog,
  MorphingDialogClose,
  MorphingDialogContainer,
  MorphingDialogContent,
  MorphingDialogDescription,
  MorphingDialogImage,
  MorphingDialogSubtitle,
  MorphingDialogTitle,
  MorphingDialogTrigger,
} from '@/components/ui/morphing-dialog';

import type contentJson from '../content.json';

export type Content = typeof contentJson;
type Lang = 'it' | 'en';
type Section = 'profilo' | 'lettura' | 'progetti' | 'ricerca' | 'contatti';

const SECTIONS: Section[] = ['profilo', 'lettura', 'progetti', 'ricerca', 'contatti'];
const MODES: Mode[] = ['grigio', 'contorni', 'colore'];
const out = [0.2, 0.8, 0.2, 1] as const;
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/** The scan's own colour scale as a hard-edged gradient, from a given signal strength up. */
function scale(from = 0) {
  const parts: string[] = [];
  STOPS.forEach(([at, colour], i) => {
    const next = STOPS[i + 1]?.[0] ?? 1;
    if (next <= from) return;
    const a = ((Math.max(at, from) - from) / (1 - from)) * 100;
    const b = ((next - from) / (1 - from)) * 100;
    parts.push(`${colour} ${a.toFixed(2)}% ${b.toFixed(2)}%`);
  });
  return `linear-gradient(90deg, ${parts.join(', ')})`;
}
const ROOT = { '--scala': scale(), '--scala-viva': scale(0.24) } as CSSProperties;
const BLANK = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='5'/%3E";

/* ---------- small pieces ---------- */

function Icon({ d, className, w = 1.6 }: { d: string; className?: string; w?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cn('size-5', className)}>
      <path d={d} />
    </svg>
  );
}
const PLUS = 'M12 5v14M5 12h14';
const ARROW = 'M7 17 17 7M8.500 7H17v8.500';

/** A heading that is acquired like a scan: a line passes and leaves the text behind. */
function Scanned({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div initial="off" whileInView="on" viewport={{ once: true, amount: 0.55 }} className="relative">
      <motion.div
        className={className}
        variants={{ off: { clipPath: 'inset(-12% -6% 112% -6%)' }, on: { clipPath: 'inset(-12% -6% -12% -6%)' } }}
        transition={{ duration: 1.15, ease: [0.5, 0, 0.2, 1] }}
      >
        {children}
      </motion.div>
      <motion.span
        aria-hidden="true"
        className="scan-line"
        variants={{ off: { top: '-6%', opacity: 0 }, on: { top: '106%', opacity: [0, 1, 1, 0] } }}
        transition={{ duration: 1.15, ease: [0.5, 0, 0.2, 1], opacity: { duration: 1.15, times: [0, 0.12, 0.8, 1] } }}
      />
    </motion.div>
  );
}

/** The mg monogram. While the page scrolls, an impulse in the colours of the scan runs along the letters. */
function Mark() {
  const { scrollYProgress } = useScroll();
  const at = useSpring(scrollYProgress, { stiffness: 160, damping: 34 });
  const m = useTransform(at, [0.02, 0.56], [26, -122]);
  const g = useTransform(at, [0.44, 0.98], [26, -122]);
  return (
    <svg viewBox="-2 -2 61 36.500" className="h-[1.8125rem] w-auto" aria-hidden="true" fill="none" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
      <linearGradient id="mg" gradientUnits="userSpaceOnUse" x1="0" x2="57">
        {['#1148b4', '#1f86ea', '#2f9e14', '#c8600c'].map((c, i) => (
          <stop key={c} offset={i / 3} stopColor={c} />
        ))}
      </linearGradient>
      {MARK.map((d, i) => (
        <g key={d}>
          <path d={d} stroke="currentColor" />
          <motion.path d={d} stroke="url(#mg)" strokeDasharray="24 400" style={{ strokeDashoffset: i ? g : m }} />
        </g>
      ))}
    </svg>
  );
}

function useActive() {
  const [active, setActive] = useState<Section | ''>('');
  const [tone, setTone] = useState<'dark' | 'light'>('dark');
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      let now: Section | '' = '';
      for (const id of SECTIONS) {
        const top = document.getElementById(id)?.getBoundingClientRect().top ?? 1e9;
        if (top <= innerHeight * 0.45) now = id;
      }
      setActive(scrollY + innerHeight >= document.documentElement.scrollHeight - 4 ? 'contatti' : now);
      const p = document.getElementById('progetti')?.getBoundingClientRect();
      setTone(p && p.top <= 36 && p.bottom >= 36 ? 'light' : 'dark');
      // the dark veil under the menu ends where the light panel begins
      document.documentElement.style.setProperty('--velo', `${p && p.top > 0 ? Math.min(144, p.top) : 144}px`);
    };
    const ask = () => (raf ||= requestAnimationFrame(read));
    read();
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    return () => {
      removeEventListener('scroll', ask);
      removeEventListener('resize', ask);
      cancelAnimationFrame(raf);
    };
  }, []);
  return { active, tone };
}

/* ---------- films ---------- */

function FilmCard({
  item,
  still,
  lang,
  labels,
  index,
}: {
  item: Content['progetti'][number];
  still?: Still;
  lang: Lang;
  labels: Content['it']['progetti'];
  index: number;
}) {
  const p = item[lang];
  const host = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const facts = [
    [labels.quando, p.data],
    [labels.dove, p.dove],
    [labels.formato, p.formato],
    [labels.ruolo, p.ruolo],
    [labels.intervento, p.intervento],
  ].filter(([, v]) => v);

  // Without a cursor, the film in the middle of the screen is the one that wakes up.
  useEffect(() => {
    if (matchMedia('(hover: hover)').matches) return;
    const el = card.current!;
    const io = new IntersectionObserver(
      ([e]) => (e.isIntersecting ? liveFilm().enter(host.current!, item.copertina) : liveFilm().leave(host.current!)),
      { rootMargin: '-46% 0px -46% 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [item.copertina]);

  return (
    <motion.li
      initial={{ y: -46, rotate: index % 2 ? 0.9 : -0.9, opacity: 0 }}
      whileInView={{ y: 0, rotate: 0, opacity: 1 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ type: 'spring', stiffness: 120, damping: 13, delay: (index % 3) * 0.09, opacity: { duration: 0.35, delay: (index % 3) * 0.09 } }}
      style={{ transformOrigin: '50% 0%' }}
    >
      {/* the clip that holds the film to the panel */}
      <span aria-hidden="true" className="relative z-10 mx-auto -mb-2 block h-3.5 w-24 rounded-[3px] bg-linear-to-b from-[#c9d1dd] to-[#98a3b4] shadow-[0_1px_0_rgb(255_255_255/.8)_inset,0_2px_5px_rgb(20_30_50/.35)]" />
      <Tilt rotationFactor={4.5} springOptions={{ stiffness: 170, damping: 20 }} style={{ transformStyle: 'flat' }}>
        <div
          ref={card}
          onPointerEnter={(e) => e.pointerType !== 'touch' && liveFilm().enter(host.current!, item.copertina, e.clientX, e.clientY)}
          onPointerMove={(e) => e.pointerType !== 'touch' && liveFilm().move(host.current!, e.clientX, e.clientY)}
          onPointerLeave={(e) => e.pointerType !== 'touch' && liveFilm().leave(host.current!)}
          onFocus={(e) => e.target.matches(':focus-visible') && liveFilm().enter(host.current!, item.copertina)}
          onBlur={() => liveFilm().leave(host.current!)}
        >
          <MorphingDialog transition={{ type: 'spring', bounce: 0.04, duration: 0.6 }}>
            <MorphingDialogTrigger
              label={`${p.titolo} ${p.data}`}
              className="group block aspect-[4/5] w-full overflow-hidden bg-black text-left text-white shadow-[0_1px_2px_rgb(15_25_50/.35),0_28px_50px_-18px_rgb(15_25_50/.5)] outline-ink"
              style={{ borderRadius: 14 }}
            >
              <MorphingDialogImage src={still?.rest || BLANK} alt="" className="absolute inset-0 h-full w-full object-cover" />
              <div ref={host} className="absolute inset-0" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black via-black/80 to-transparent p-6 pt-24 pr-16">
                <MorphingDialogTitle className="text-[clamp(1.375rem,1.75vw,1.875rem)] leading-[1.14] font-medium tracking-[-.022em] text-balance">
                  {p.titolo}
                </MorphingDialogTitle>
                <MorphingDialogSubtitle className="t-meta mt-2 text-white/85">{p.data}</MorphingDialogSubtitle>
              </div>
              <span className="absolute right-5 bottom-5 grid size-10 place-items-center rounded-full bg-white text-ink transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:rotate-90">
                <Icon d={PLUS} w={2} />
              </span>
            </MorphingDialogTrigger>

            <MorphingDialogContainer>
              <MorphingDialogContent
                className="relative max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-[68rem] overflow-hidden bg-[#0a0c10] text-white shadow-[0_0_0_1px_rgb(255_255_255/.12)]"
                style={{ borderRadius: 20 }}
              >
                <div className="max-h-[inherit] overflow-y-auto overscroll-contain md:grid md:grid-cols-[5fr_6fr] md:items-stretch">
                  <div className="relative h-64 bg-black md:h-auto md:min-h-[37rem]">
                    <MorphingDialogImage src={still?.colour || BLANK} alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_35%]" />
                  </div>
                  <div className="flex flex-col p-7 md:p-11 md:pt-16">
                    <MorphingDialogTitle labels className="pr-10 text-[clamp(1.875rem,3vw,3rem)] leading-[1.05] tracking-[-.032em] text-balance">
                      {p.titolo}
                    </MorphingDialogTitle>
                    <MorphingDialogDescription
                      disableLayoutAnimation
                      variants={{ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0 } }}
                    >
                      <p className="t-body mt-6 text-white/90">{p.testo}</p>
                      <dl className="mt-9 border-t border-white/15">
                        {facts.map(([k, v], i) => (
                          <motion.div
                            key={k}
                            initial={{ opacity: 0, x: 14 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.16 + i * 0.05, duration: 0.5, ease: out }}
                            className="grid grid-cols-[6.5rem_1fr] gap-4 border-b border-white/15 py-3.5"
                          >
                            <dt className="t-meta text-soft">{k}</dt>
                            <dd className="t-meta">{v}</dd>
                          </motion.div>
                        ))}
                      </dl>
                    </MorphingDialogDescription>
                  </div>
                </div>
                <MorphingDialogClose
                  label={labels.chiudi}
                  className="top-5 right-5 grid size-11 place-items-center rounded-full bg-white text-ink transition-transform duration-500 hover:rotate-90"
                  variants={{ initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }}
                >
                  <Icon d={PLUS} w={2} className="rotate-45" />
                </MorphingDialogClose>
              </MorphingDialogContent>
            </MorphingDialogContainer>
          </MorphingDialog>
        </div>
      </Tilt>
    </motion.li>
  );
}

/* ---------- reading ---------- */

function Reading({ t, mode, onPick, onBand }: { t: Content['it']['lettura']; mode: Mode; onPick: (m: Mode) => void; onBand: (v: number | null) => void }) {
  const [value, setValue] = useState(0.565);
  const follow = (e: React.PointerEvent<HTMLInputElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const v = Math.min(0.985, Math.max(0.015, (e.clientX - r.left) / r.width));
    setValue(v);
    onBand(v);
  };
  return (
    <div id="lettura-testo" className="max-w-[35rem] wide:short:max-w-[46vw]">
      <Scanned>
        <h2 className="t-title text-[clamp(2.5rem,4.700vw,5.250rem)]!">{t.titolo}</h2>
      </Scanned>

      <div role="group" aria-label={t.gruppo} className="no-print mt-9 inline-flex rounded-full bg-white/12 p-1 backdrop-blur-md md:mt-11">
        <AnimatedBackground
          defaultValue={mode}
          onValueChange={(v) => v && onPick(v as Mode)}
          className="rounded-full bg-white"
          transition={{ type: 'spring', bounce: 0.14, duration: 0.5 }}
        >
          {MODES.map((m, i) => (
            <button
              key={m}
              type="button"
              data-id={m}
              aria-pressed={mode === m}
              className="min-h-11 items-center justify-center rounded-full px-[clamp(.75rem,1.4vw,1.25rem)] text-base font-medium whitespace-nowrap max-[22.4rem]:px-1.5 max-[22.4rem]:text-[.9375rem] transition-colors duration-300 data-[checked=true]:text-ink"
            >
              {t.modi[i].nome}
            </button>
          ))}
        </AnimatedBackground>
      </div>

      <div className="mt-7 grid" aria-live="polite">
        {MODES.map((m, i) => (
          <p
            key={m}
            aria-hidden={mode !== m}
            className={cn('t-lead col-start-1 row-start-1 max-w-[25ch] transition-[opacity,filter] duration-500', mode === m ? 'opacity-100' : 'invisible opacity-0 blur-[6px]')}
          >
            {t.modi[i].testo}
          </p>
        ))}
      </div>

      <div className="no-print mt-9 max-w-[29rem]">
        <input
          type="range"
          min={0}
          max={1}
          step={0.005}
          value={value}
          aria-label={t.scala}
          className="scale"
          onChange={(e) => {
            setValue(+e.target.value);
            onBand(+e.target.value);
          }}
          onPointerMove={follow}
          onPointerLeave={() => onBand(null)}
          onFocus={(e) => e.target.matches(':focus-visible') && onBand(value)}
          onBlur={() => onBand(null)}
        />
        <div className="t-meta flex justify-between text-soft">
          <span>{t.debole}</span>
          <span>{t.forte}</span>
        </div>
      </div>
    </div>
  );
}

/* ---------- research ---------- */

const LIGHTS = [0.145, 0.265, 0.375, 0.45, 0.565, 0.655, 0.768];

function Row({ item, first, light, onBand }: { item: Content['pubblicazioni'][number]; first: string; light: number; onBand: (v: number | null) => void }) {
  return (
    <li className="relative border-b border-white/18">
      <a
        href={item.link}
        target="_blank"
        rel="noopener"
        className="group block py-6"
        onPointerEnter={() => onBand(light)}
        onPointerLeave={() => onBand(null)}
        onFocus={() => onBand(light)}
        onBlur={() => onBand(null)}
      >
        <span className="flex items-start gap-5 transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:translate-x-3">
          <span className="min-w-0 flex-1">
            <span lang="en" className="block text-[clamp(1.1875rem,1.55vw,1.5rem)] leading-[1.28] tracking-[-.014em] text-pretty">
              {item.titolo}
            </span>
            <span className="t-meta mt-1.5 block text-soft">
              <span lang="en">{item.rivista}</span>, {item.anno}
              {item.primaAutrice && <span className="text-white">. {first}</span>}
            </span>
          </span>
          <Icon d={ARROW} className="mt-1.5 size-6 flex-none text-soft transition-[transform,color] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:translate-x-1 group-hover:-translate-y-1 group-hover:text-white" />
        </span>
        <span aria-hidden="true" className="absolute inset-x-0 -bottom-px h-0.5 origin-left scale-x-0 bg-(image:--scala-viva) transition-transform duration-700 ease-[cubic-bezier(.2,.8,.2,1)] group-hover:scale-x-100 group-focus-visible:scale-x-100" />
      </a>
    </li>
  );
}

/* ---------- contact ---------- */

function saveContact(data: Content, lang: Lang) {
  const { email, telefono, linkedin } = data.contatti;
  const hospital = data[lang].contattiSezione.sedi[0];
  const [street, city] = hospital.indirizzo.split(', ');
  const card = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    'N:Gironi;Maira;;Dott.ssa;',
    'FN:Maira Gironi',
    `TITLE:${lang === 'it' ? 'Neurologa' : 'Neurologist'}`,
    `ORG:${hospital.nome}`,
    email && `EMAIL;TYPE=INTERNET,WORK:${email}`,
    telefono && `TEL;TYPE=WORK,VOICE:${telefono}`,
    `ADR;TYPE=WORK:;;${street};${city};;;Italia`,
    linkedin && `URL:${linkedin}`,
    'END:VCARD',
  ].filter(Boolean);
  const url = URL.createObjectURL(new Blob([card.join('\r\n')], { type: 'text/vcard;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'Maira-Gironi.vcf';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function Contact({ data, lang }: { data: Content; lang: Lang }) {
  const t = data[lang].contattiSezione;
  const c = data.contatti;
  const [copied, setCopied] = useState(false);
  const [apple, setApple] = useState(false);
  useEffect(() => setApple(/iPhone|iPad|Macintosh/.test(navigator.userAgent)), []);
  const map = (q: string) => (apple ? 'https://maps.apple.com/?q=' : 'https://www.google.com/maps/search/?api=1&query=') + encodeURIComponent(q);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(c.email);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      location.href = `mailto:${c.email}`;
    }
  };
  const row = 'flex items-center justify-between gap-6 border-b border-white/18 py-4 text-[clamp(1.25rem,1.7vw,1.75rem)] tracking-[-.018em]';

  return (
    <>
      {c.prenota && (
        <div className="no-print mt-10 inline-block md:mt-12">
          <Magnetic intensity={0.32} range={170} springOptions={{ stiffness: 160, damping: 14, mass: 0.4 }}>
            <a className="pill min-h-16 px-9 text-xl" href={c.prenota} target="_blank" rel="noopener" aria-label={t.prenotaEsteso}>
              {data[lang].hero.prenota}
            </a>
          </Magnetic>
        </div>
      )}
      <ul className="mt-12 border-t border-white/18">
        {c.telefono && (
          <li className={row}>
            <a href={`tel:${c.telefono.replace(/[^+\d]/g, '')}`}><span className="underline-scale">{c.telefono}</span></a>
          </li>
        )}
        {c.email && (
          <li className={row}>
            <a href={`mailto:${c.email}`} className="min-w-0 break-words max-sm:text-[clamp(1.0625rem,4.900vw,1.25rem)]">
              <span className="underline-scale">
                {c.email.split('@')[0]}@<wbr />
                {c.email.split('@')[1]}
              </span>
            </a>
            <button type="button" onClick={copy} aria-label={`${copied ? t.copiata : t.copia} ${t.email}`} className="no-print relative h-10 w-24 flex-none overflow-hidden rounded-full bg-white/12 text-base font-medium transition-colors hover:bg-white/22">
              {[t.copia, t.copiata].map((label, i) => (
                <span key={label} aria-hidden="true" className="absolute inset-0 grid place-items-center transition-transform duration-500 ease-[cubic-bezier(.2,.8,.2,1)]" style={{ transform: `translateY(${(i - (copied ? 1 : 0)) * 100}%)` }}>
                  {label}
                </span>
              ))}
            </button>
          </li>
        )}
        {c.linkedin && (
          <li className={row}>
            <a href={c.linkedin} target="_blank" rel="noopener"><span className="underline-scale">{t.linkedin}</span></a>
          </li>
        )}
        <li className={cn(row, 'no-print')}>
          <button type="button" onClick={() => saveContact(data, lang)}><span className="underline-scale">{t.salvaEsteso}</span></button>
        </li>
      </ul>
      <div className="mt-10 grid gap-8 sm:grid-cols-2">
        {t.sedi.map((s) => (
          <a key={s.nome} href={map(`${s.nome}, ${s.indirizzo}`)} target="_blank" rel="noopener" className="t-meta block">
            <span className="underline-scale font-medium text-white">{s.nome}</span>
            <span className="mt-1 block text-soft">{s.ruolo}</span>
            <span className="block text-soft">{s.indirizzo}</span>
            <span className="sr-only">{t.mappa}</span>
          </a>
        ))}
      </div>
    </>
  );
}

/* ---------- page ---------- */

export function App({ data }: { data: Content }) {
  const [lang, setLang] = useState<Lang>('it');
  const [stills, setStills] = useState<Record<string, Still>>({});
  const [mode, setMode] = useState<Mode>('grigio');
  const [noGl, setNoGl] = useState(false);
  const [pastName, setPastName] = useState(false);
  const [more, setMore] = useState(false);
  const [reached, setReached] = useState(-1);
  // without JavaScript the page is a plain document: the scroll choreography starts only here
  const [live, setLive] = useState(false);
  useBeforePaint(() => setLive(true), []);
  const [playing, setPlaying] = useState(true);
  const [wide, setWide] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const name = useRef<HTMLHeadingElement>(null);
  const pathRef = useRef<HTMLElement>(null);
  const panel = useRef<HTMLElement>(null);
  const { active, tone } = useActive();
  const calm = !!useReducedMotion();
  const t = data[lang];
  const c = data.contatti;

  /* scan engine */
  useEffect(() => {
    if (!ScanRenderer.supported()) {
      setNoGl(true);
      return;
    }
    const s = new Stage(canvas.current!);
    stage.current = s;
    // the graphics card can take the canvas away, for instance after a long time in the background
    const lost = () => {
      s.stop();
      setNoGl(true);
    };
    const el = canvas.current!;
    el.addEventListener('webglcontextlost', lost);
    const scene = (n: SceneName, id: string) => ({ name: n, el: document.getElementById(id)! });
    s.start(
      [scene('profilo', 'profilo'), scene('percorso', 'percorso'), scene('lettura', 'lettura'), scene('progetti', 'progetti'), scene('ricerca', 'ricerca'), scene('contatti', 'contatti')],
      document.getElementById('progetti'),
      document.getElementById('lettura-testo')
    ).catch(() => setNoGl(true));
    // the films are developed once the opening is over, or earlier if the reader gets close to them
    let asked = false;
    const ask = () => {
      if (asked) return;
      asked = true;
      develop(data.progetti.map((p) => p.copertina)).then(setStills).catch(() => {});
    };
    const idle = window.setTimeout(ask, 4200);
    const near = new IntersectionObserver(([e]) => e.isIntersecting && ask(), { rootMargin: '250% 0px' });
    near.observe(document.getElementById('progetti')!);
    return () => {
      clearTimeout(idle);
      near.disconnect();
      el.removeEventListener('webglcontextlost', lost);
      s.stop();
    };
  }, [data]);

  useEffect(() => stage.current?.setMode(mode), [mode]);
  useEffect(() => void (liveFilm().paused = !playing), [playing]);
  const band = useCallback((v: number | null) => stage.current?.setBand(v), []);

  /* the reading follows the scroll; picking one simply moves the scroll to it */
  useEffect(() => {
    const read = () => {
      const el = document.getElementById('lettura')!;
      const r = el.getBoundingClientRect();
      const p = -r.top / (r.height - innerHeight);
      setMode(p < 0.3 ? 'grigio' : p < 0.64 ? 'contorni' : 'colore');
    };
    read();
    addEventListener('scroll', read, { passive: true });
    return () => removeEventListener('scroll', read);
  }, []);
  const pick = (m: Mode) => {
    const el = document.getElementById('lettura')!;
    const at = { grigio: 0.12, contorni: 0.47, colore: 0.82 }[m];
    scrollTo({ top: scrollY + el.getBoundingClientRect().top + (el.offsetHeight - innerHeight) * at, behavior: 'instant' });
  };

  /* the name always runs exactly from margin to margin, whatever font the device has */
  useEffect(() => {
    const el = name.current!;
    const fit = () => {
      const css = getComputedStyle(el);
      const m = document.createElement('span');
      m.textContent = innerWidth < 768 ? 'Gironi' : 'Maira Gironi';
      m.style.cssText = `position:absolute;visibility:hidden;white-space:nowrap;font:400 200px ${css.fontFamily};letter-spacing:-.045em;font-optical-sizing:auto`;
      document.body.append(m);
      const em = m.getBoundingClientRect().width / 200;
      m.remove();
      // side bearings and the trailing letter space do not count as visible width
      el.style.setProperty('--name-fit', (1 / (em - 0.092)).toFixed(4));
    };
    fit();
    document.fonts?.ready.then(fit);
    addEventListener('resize', fit);
    return () => removeEventListener('resize', fit);
  }, []);

  /* language */
  useEffect(() => {
    try {
      const saved = localStorage.getItem('lingua');
      if (saved === 'it' || saved === 'en') setLang(saved);
    } catch {
      /* Italian stays the default */
    }
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = data[lang].titoloPagina;
    document.querySelector('meta[name="description"]')?.setAttribute('content', data[lang].descrizione);
  }, [data, lang]);
  const choose = (next: string | null) => {
    if (next !== 'it' && next !== 'en') return;
    setLang(next);
    try {
      localStorage.setItem('lingua', next);
    } catch {
      /* the choice lasts for this visit */
    }
  };

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setPastName(!e.isIntersecting), { rootMargin: '-80px 0px 0px 0px' });
    io.observe(name.current!);
    return () => io.disconnect();
  }, []);

  /* in-page links scroll by hand, so they also work inside previews */
  useEffect(() => {
    const go = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.('a[href^="#"]');
      const el = link && document.getElementById(link.getAttribute('href')!.slice(1));
      if (!el || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      el.tabIndex = -1;
      el.focus({ preventScroll: true });
    };
    document.addEventListener('click', go);
    return () => document.removeEventListener('click', go);
  }, []);

  /* the light panel warms up as it comes in: one slow ramp, never a flicker */
  const { scrollYProgress: rise } = useScroll({ target: panel, offset: ['start 92%', 'start 38%'] });
  const glow = useTransform(rise, [0, 1], ['#0a0d13', '#eff3f9']);
  const { scrollYProgress: walked } = useScroll({ target: pathRef, offset: ['start start', 'end end'] });
  const line = useSpring(useTransform(walked, [0, 0.86], [0.04, 1]), { stiffness: 120, damping: 30 });
  const leave = useTransform(walked, [0.9, 0.985], [1, 0]);
  useMotionValueEvent(walked, 'change', (p) => setReached(Math.floor((p / 0.86) * t.profilo.tappe.length + 0.12)));
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setPlaying(false);
    }
  }, []);
  useEffect(() => {
    const q = matchMedia('(min-width: 64rem)');
    const read = () => setWide(q.matches);
    read();
    q.addEventListener('change', read);
    return () => q.removeEventListener('change', read);
  }, []);
  const toggle = () => {
    stage.current?.setPlaying(!playing);
    setPlaying(!playing);
  };

  const lead = data.pubblicazioni.slice(0, 4);
  const rest = data.pubblicazioni.slice(4);
  const legal = [
    [t.piede.ordine, data.datiProfessionali.ordine],
    [t.piede.iva, data.datiProfessionali.partitaIva],
    [t.piede.comunicazione, data.datiProfessionali.comunicazioneOrdine],
  ].filter(([, v]) => v);

  return (
    <MotionConfig reducedMotion="user">
      <div style={ROOT}>
        <canvas ref={canvas} aria-hidden="true" className={cn('no-print fixed inset-0 h-full w-full', noGl && 'hidden')} />
        {noGl && <div aria-hidden="true" className="fallback fixed inset-0" />}

        <motion.header
          layoutRoot
          className={cn('no-print fixed inset-x-0 top-0 z-40 transition-colors duration-500', tone === 'light' ? 'on-panel text-ink' : 'text-white')}
        >
          <div aria-hidden="true" className={cn('pointer-events-none absolute inset-x-0 top-0 -z-10 h-36 bg-linear-to-b from-black via-black/88 via-38% to-transparent [clip-path:inset(0_0_calc(100%-var(--velo,144px))_0)] transition-opacity duration-500', tone === 'dark' && pastName ? 'opacity-100' : 'opacity-0')} />
          <div aria-hidden="true" className={cn('pointer-events-none absolute inset-0 -z-10 bg-panel/85 backdrop-blur-xl transition-opacity duration-500', tone === 'light' ? 'opacity-100' : 'opacity-0')} />
          <div className="m flex h-[4.75rem] items-center justify-between gap-6">
            <a href="#inizio" aria-label="Maira Gironi" className="flex min-h-11 items-center gap-3">
              <Mark />
              <span className={cn('text-lg font-medium tracking-[-.02em] whitespace-nowrap transition-[opacity,transform] max-[22.4rem]:hidden duration-500 ease-[cubic-bezier(.2,.8,.2,1)]', pastName ? 'opacity-100' : '-translate-x-2 opacity-0')}>
                Maira Gironi
              </span>
            </a>
            <div className="flex items-center gap-[clamp(1rem,2.4vw,2.5rem)]">
              <nav aria-label="Menu" className="hidden items-center lg:flex">
                <AnimatedBackground defaultValue={active} className="inset-x-3.5 top-auto bottom-2 h-0.5 bg-(image:--scala-viva)" transition={{ type: 'spring', bounce: 0, duration: 0.6 }}>
                  {SECTIONS.map((id) => (
                    <a key={id} data-id={id} href={`#${id}`} aria-current={active === id ? 'true' : undefined} className="h-11 items-center px-3.5 text-base">
                      {t.menu[id]}
                    </a>
                  ))}
                </AnimatedBackground>
              </nav>
              {!noGl && (
                <button type="button" onClick={toggle} aria-label={playing ? t.movimento.ferma : t.movimento.riprendi} className="group -mr-2 grid size-11 place-items-center">
                  <span className="relative grid size-8 place-items-center rounded-full border border-current/35 transition-colors duration-300 group-hover:border-current">
                    <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden="true">
                      {playing ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M7 4v16l13-8z" />}
                    </svg>
                  </span>
                </button>
              )}
              <div role="group" aria-label="Lingua, language" className="flex">
                {(['it', 'en'] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    data-id={l}
                    onClick={() => choose(l)}
                    aria-pressed={lang === l}
                    aria-label={l === 'it' ? 'IT, italiano' : 'EN, English'}
                    className={cn('h-11 px-2 text-base transition-opacity duration-300 hover:opacity-100', lang === l ? 'font-medium' : 'opacity-60')}
                  >
                    {l === 'it' ? 'IT' : 'EN'}
                  </button>
                ))}
              </div>
              {c.prenota && (
                <motion.div
                  aria-hidden={!pastName}
                  initial={false}
                  animate={{ width: pastName ? 'auto' : 0, opacity: pastName ? 1 : 0, marginLeft: pastName ? 0 : 'calc(-1 * clamp(1rem, 2.4vw, 2.5rem))' }}
                  transition={{ duration: 0.6, ease: out }}
                  className={cn('hidden sm:block', !pastName && 'overflow-hidden')}
                >
                  <a className="pill h-11 px-5 text-base whitespace-nowrap" tabIndex={pastName ? 0 : -1} href={c.prenota} target="_blank" rel="noopener" aria-label={t.contattiSezione.prenotaEsteso}>
                    {t.contattiSezione.prenota}
                  </a>
                </motion.div>
              )}
            </div>
          </div>
        </motion.header>

        <main className="relative">
          <section id="inizio" className="relative flex h-[100svh] min-h-[37rem] flex-col justify-end wide:short:min-h-[23rem]">
            <div className="m pb-[clamp(1.75rem,4.500svh,3.500rem)]">
              <h1 ref={name} aria-label="Maira Gironi" className="t-name">
                <span aria-hidden="true" className="md:hidden">
                  <TextEffect as="span" per="char" className="block" variants={letters} delay={calm ? 0 : 0.9}>Maira</TextEffect>
                  <TextEffect as="span" per="char" className="block" variants={letters} delay={calm ? 0 : 1.1}>Gironi</TextEffect>
                </span>
                <span aria-hidden="true" className="max-md:hidden">
                  <TextEffect as="span" per="char" className="block" variants={letters} delay={calm ? 0 : 0.9}>Maira Gironi</TextEffect>
                </span>
              </h1>
              <div className="mt-6 md:mt-10 wide:hidden">
                <p className="t-lead whitespace-pre-line">{t.hero.ruolo}</p>
                {c.prenota && (
                  <a className="pill no-print mt-6 min-h-13 px-7 text-[1.0625rem]" href={c.prenota} target="_blank" rel="noopener">
                    {t.hero.prenota}
                  </a>
                )}
              </div>
            </div>
            <div className="m absolute inset-x-0 top-[31svh] tall:hidden short:top-20">
              <TextEffect key={lang} as="p" per="line" preset="fade-in-blur" delay={calm ? 0 : 1.5} speedReveal={0.5} speedSegment={0.4} className="t-lead">
                {t.hero.ruolo}
              </TextEffect>
              {c.prenota && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: calm ? 0 : 2.1, duration: 0.9 }} className="no-print mt-8 inline-block short:mt-4">
                  <Magnetic intensity={0.3} range={150} springOptions={{ stiffness: 160, damping: 14, mass: 0.4 }}>
                    <a className="pill min-h-14 px-7 text-[1.0625rem]" href={c.prenota} target="_blank" rel="noopener">
                      {t.hero.prenota}
                    </a>
                  </Magnetic>
                </motion.div>
              )}
            </div>
          </section>

          <section id="profilo" className="relative flex min-h-[135svh] items-center">
            <div className="m w-full">
              <div className="max-w-[44rem] lg:max-w-[43vw]">
                <Scanned>
                  <h2 className="t-title">{t.profilo.titolo}</h2>
                </Scanned>
                <p className="t-lead mt-10 md:mt-14">{t.profilo.apertura}</p>
                <p className="t-body mt-7 text-soft">{t.profilo.testo}</p>
                {c.foto && <img src={c.foto} alt="Maira Gironi" className="mt-12 aspect-[4/5] w-full max-w-[24rem] rounded-2xl object-cover" />}
              </div>
            </div>
          </section>

          <section id="percorso" ref={pathRef} aria-label={t.profilo.percorso} className={cn('relative', live && 'h-[330svh] motion-reduce:h-[230svh]')}>
            <div className={cn('flex items-end', live && 'sticky top-0 h-[100svh]')}>
              <motion.div className="m relative w-full pb-[max(2.5rem,6svh)]" style={{ opacity: live ? leave : 1 }}>
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 -top-16 bottom-0 bg-linear-to-t from-black from-55% via-black/75 via-80% to-transparent short:hidden" />
                <div aria-hidden="true" className="relative h-px bg-white/20">
                  <motion.div className="absolute inset-0 origin-left bg-white" style={{ scaleX: line }} />
                </div>
                {/* side by side on a desktop, one at a time on smaller screens */}
                <ol className={cn('relative grid gap-x-8 gap-y-12 lg:h-[17.5rem] lg:grid-cols-4', live && 'max-lg:[&>li]:col-start-1 max-lg:[&>li]:row-start-1')} onPointerLeave={() => stage.current?.setLit(null)}>
                  {t.profilo.tappe.map((s, i, all) => {
                    const shown = !live || (wide ? calm || reached >= i : Math.min(Math.max(reached, 0), all.length - 1) === i);
                    return (
                      <li
                        key={s.anno}
                        onPointerEnter={() => stage.current?.setLit((i + 0.5) / all.length)}
                        className={cn('pt-6 transition-[opacity,translate] duration-700 ease-[cubic-bezier(.2,.8,.2,1)]', !shown && 'translate-y-4 opacity-0 max-lg:pointer-events-none max-lg:duration-300')}
                      >
                        <span className="block text-[clamp(2.75rem,4.400vw,5rem)] leading-none tracking-[-.045em]">{s.anno}</span>
                        <ul className="mt-5 space-y-4">
                          {s.voci.map((v) => (
                            <li key={v.titolo}>
                              <span className="t-body block leading-[1.35]!">{v.titolo}</span>
                              <span className="t-meta mt-0.5 block text-soft">
                                {v.dove}
                                {v.inCorso && `, ${t.profilo.inCorso}`}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </li>
                    );
                  })}
                </ol>
              </motion.div>
            </div>
          </section>

          <section id="lettura" className={cn('relative', live && 'h-[310svh] short:h-auto')}>
            <div className="sticky top-0 flex h-[100svh] min-h-[37rem] items-center max-lg:items-end max-lg:pb-8 short:static short:min-h-[48rem]">
              <div className="m w-full">
                <Reading t={t.lettura} mode={mode} onPick={pick} onBand={band} />
              </div>
            </div>
          </section>

          <motion.section id="progetti" ref={panel} style={{ backgroundColor: glow }} className="on-panel relative z-10 text-ink">
            <div className="m py-[18svh]">
              <div className="grid gap-x-12 gap-y-8 lg:grid-cols-[7fr_5fr] lg:items-end">
                <Scanned>
                  <h2 className="t-title">{t.progetti.titolo}</h2>
                </Scanned>
                <p className="t-lead max-w-[26ch] text-slate lg:pb-2">{t.progetti.apertura}</p>
              </div>
              <ul className="mt-16 grid gap-x-[clamp(1.25rem,2.400vw,2.750rem)] gap-y-16 sm:grid-cols-2 md:mt-24 lg:grid-cols-3">
                {data.progetti.map((item, i) => (
                  <FilmCard key={item.copertina} item={item} still={stills[item.copertina]} lang={lang} labels={t.progetti} index={i} />
                ))}
              </ul>
            </div>
          </motion.section>

          <section id="ricerca" className="relative py-[22svh]">
            <div className="m">
              <div className="lg:max-w-[56vw]">
                <Scanned>
                  <h2 className="t-title">{t.ricerca.titolo}</h2>
                </Scanned>
                <p className="t-lead mt-8 text-soft">{t.ricerca.apertura}</p>
                <ul className="mt-14 border-t border-white/18">
                  {lead.map((p, i) => (
                    <Row key={p.titolo} item={p} first={t.ricerca.primaAutrice} light={LIGHTS[i % LIGHTS.length]} onBand={band} />
                  ))}
                </ul>
                {rest.length > 0 && (
                  <Disclosure open={more} onOpenChange={setMore} transition={{ duration: 0.55, ease: out }}>
                    <DisclosureContent>
                      <ul>
                        {rest.map((p, i) => (
                          <Row key={p.titolo} item={p} first={t.ricerca.primaAutrice} light={LIGHTS[(i + 4) % LIGHTS.length]} onBand={band} />
                        ))}
                      </ul>
                    </DisclosureContent>
                    <DisclosureTrigger>
                      <button type="button" className="pill no-print mt-10 min-h-13 px-6 text-[1.0625rem]">
                        {more ? t.ricerca.meno : t.ricerca.altre}
                      </button>
                    </DisclosureTrigger>
                  </Disclosure>
                )}
                {c.schedaOspedale && (
                  <p className="t-body mt-8">
                    <a href={c.schedaOspedale} target="_blank" rel="noopener">
                      <span className="underline-scale">{t.ricerca.elenco}</span>
                    </a>
                  </p>
                )}
              </div>
            </div>
          </section>

          <section id="contatti" className="relative flex min-h-[112svh] items-center pt-[16svh] pb-[calc(8svh+6rem)]">
            <div className="m w-full">
              <div className="lg:ml-auto lg:w-[40vw]">
                <Scanned>
                  <h2 className="t-title text-[clamp(2.5rem,5.200vw,5.750rem)]!">{t.contattiSezione.titolo}</h2>
                </Scanned>
                <Contact data={data} lang={lang} />
              </div>
            </div>
          </section>
        </main>

        <footer className="relative -mt-24 pt-24 pb-10">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-linear-to-t from-black from-60% to-transparent" />
          <div className="m t-meta relative grid gap-x-12 gap-y-2 text-soft lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <p>{t.piede.qualifica}</p>
              {legal.map(([k, v]) => (
                <p key={k}>
                  {k}: {v}
                </p>
              ))}
              <p>
                {t.piede.avviso} {t.piede.immagini}
              </p>
            </div>
            <p>© 2026 Maira Gironi</p>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}

const letters = {
  container: { hidden: { opacity: 1 }, visible: { opacity: 1, transition: { staggerChildren: 0.055 } } },
  item: {
    hidden: { opacity: 0, y: '0.32em', filter: 'blur(14px)' },
    visible: { opacity: 1, y: '0em', filter: 'blur(0px)', transition: { duration: 1.05, ease: [0.2, 0.8, 0.2, 1] } },
  },
};
