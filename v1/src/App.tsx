import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { motion, MotionConfig } from 'motion/react';
import { cn } from '@/lib/utils';
import { covers } from '@/covers';
import { NerveFibre } from '@/components/NerveFibre';
import { TextEffect } from '@/components/ui/text-effect';
import { AnimatedBackground } from '@/components/ui/animated-background';
import { ProgressiveBlur } from '@/components/ui/progressive-blur';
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
type Section = 'profilo' | 'progetti' | 'ricerca' | 'contatti';

const SECTIONS: Section[] = ['profilo', 'progetti', 'ricerca', 'contatti'];
const spring = { type: 'spring', bounce: 0.16, duration: 0.5 } as const;

/* ---------- small pieces ---------- */

function Icon({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn('size-6', className)}
    >
      {children}
    </svg>
  );
}

const icons = {
  calendar: (
    <Icon>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </Icon>
  ),
  mail: (
    <Icon>
      <rect x="3" y="5" width="18" height="14" rx="3.5" />
      <path d="m4 7.5 6.6 5.2a2.3 2.3 0 0 0 2.8 0L20 7.5" />
    </Icon>
  ),
  phone: (
    <Icon>
      <path d="M5.2 4.4 7.4 3.6c.7-.2 1.4.1 1.7.8l1.1 2.7c.2.6.1 1.2-.4 1.6L8.300 10c1 2.300 3.400 4.700 5.700 5.700l1.300-1.500c.4-.5 1-.6 1.600-.4l2.700 1.100c.7.3 1 1 .8 1.700l-.8 2.200c-.3.800-1 1.300-1.800 1.200C10.800 19.500 4.500 13.200 4 6.200c0-.8.4-1.500 1.200-1.800Z" />
    </Icon>
  ),
  link: (
    <Icon>
      <path d="M10.200 13.800a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1" />
      <path d="M13.800 10.200a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1" />
    </Icon>
  ),
  save: (
    <Icon>
      <circle cx="10" cy="8" r="4" />
      <path d="M3 20c.5-3.700 3.400-6 7-6 1.200 0 2.300.2 3.200.7M18 14v6M15 17h6" />
    </Icon>
  ),
  plus: (
    <Icon className="size-5">
      <path d="M12 5v14M5 12h14" strokeWidth="2.25" />
    </Icon>
  ),
  close: (
    <Icon className="size-5">
      <path d="m6.500 6.500 11 11M17.500 6.500l-11 11" strokeWidth="2.25" />
    </Icon>
  ),
  chevron: (
    <Icon className="size-4">
      <path d="m9 5 7 7-7 7" strokeWidth="2.250" />
    </Icon>
  ),
  back: (
    <Icon className="size-5">
      <path d="m15 5-7 7 7 7" strokeWidth="2.250" />
    </Icon>
  ),
  forward: (
    <Icon className="size-5">
      <path d="m9 5 7 7-7 7" strokeWidth="2.250" />
    </Icon>
  ),
};

/* ---------- navigation ---------- */

function useActiveSection() {
  const [active, setActive] = useState<Section | ''>('');
  const locked = useRef(0);

  useEffect(() => {
    const read = () => {
      if (Date.now() < locked.current) return;
      const line = window.innerHeight * 0.45;
      let current: Section | '' = '';
      for (const id of SECTIONS) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      const end = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      setActive(end ? 'contatti' : current);
    };
    const settle = () => {
      locked.current = 0;
      read();
    };
    read();
    window.addEventListener('scroll', read, { passive: true });
    window.addEventListener('scrollend', settle);
    window.addEventListener('resize', read);
    return () => {
      window.removeEventListener('scroll', read);
      window.removeEventListener('scrollend', settle);
      window.removeEventListener('resize', read);
    };
  }, []);

  const jump = useCallback((id: string | null) => {
    if (!id) return;
    locked.current = Date.now() + 1100; // let the smooth scroll finish before reading positions again
    setActive(id as Section);
  }, []);

  return { active, jump };
}

function Tabs({
  labels,
  active,
  onJump,
  className,
}: {
  labels: Record<Section, string>;
  active: Section | '';
  onJump: (id: string | null) => void;
  className?: string;
}) {
  return (
    <AnimatedBackground
      defaultValue={active}
      onValueChange={onJump}
      className="rounded-full bg-luxol"
      transition={spring}
    >
      {SECTIONS.map((id) => (
        <a
          key={id}
          data-id={id}
          href={`#${id}`}
          aria-current={active === id ? 'true' : undefined}
          className={cn(
            'items-center justify-center rounded-full font-medium transition-colors duration-200 data-[checked=true]:text-white',
            className
          )}
        >
          {labels[id]}
        </a>
      ))}
    </AnimatedBackground>
  );
}

/* ---------- projects ---------- */

function Project({
  item,
  lang,
  labels,
}: {
  item: Content['progetti'][number];
  lang: Lang;
  labels: Content['it']['progetti'];
}) {
  const p = item[lang];
  const cover = covers[item.copertina];
  const facts = [
    [labels.quando, p.data],
    [labels.dove, p.dove],
    [labels.formato, p.formato],
    [labels.ruolo, p.ruolo],
    [labels.intervento, p.intervento],
  ].filter(([, v]) => v);

  return (
    <MorphingDialog transition={{ type: 'spring', bounce: 0.06, duration: 0.5 }}>
      <MorphingDialogTrigger
        label={`${p.titolo} ${p.data}`}
        className="relative block h-[26.25rem] w-full overflow-hidden text-left transition-[scale] duration-200 active:scale-[.985]"
        style={{ borderRadius: 28 }}
      >
        <MorphingDialogImage src={cover.svg} alt="" className="absolute inset-0 h-full w-full object-cover object-bottom" />
        <div className={cn('absolute inset-x-0 top-0 p-6', cover.dark ? 'text-white' : 'text-ink')}>
          <MorphingDialogTitle className="text-[1.625rem] leading-[1.12] font-bold tracking-[-.012em] text-balance">
            {p.titolo}
          </MorphingDialogTitle>
          <MorphingDialogSubtitle className="mt-2.5 text-base">{p.data}</MorphingDialogSubtitle>
        </div>
        <span className="absolute right-4 bottom-4 grid size-11 place-items-center rounded-full bg-white text-ink">
          {icons.plus}
        </span>
      </MorphingDialogTrigger>

      <MorphingDialogContainer>
        <MorphingDialogContent
          className="relative flex max-h-[calc(100dvh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-[35rem] flex-col bg-white"
          style={{ borderRadius: 28 }}
        >
          <div className="overflow-y-auto overscroll-contain">
            <MorphingDialogImage
              src={cover.svg}
              alt=""
              className="h-56 w-full object-cover md:h-72"
              style={{ objectPosition: cover.focus }}
            />
            <div className="p-6 pb-8 md:p-9">
              <MorphingDialogTitle labels className="text-[1.875rem] leading-[1.1] font-bold tracking-[-.015em] text-balance">
                {p.titolo}
              </MorphingDialogTitle>
              <MorphingDialogDescription
                disableLayoutAnimation
                variants={{ initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }}
              >
                <p className="t-body mt-4">{p.testo}</p>
                <dl className="mt-7 border-t border-line">
                  {facts.map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[6.25rem_1fr] gap-3 border-b border-line py-3">
                      <dt className="t-meta">{k}</dt>
                      <dd className="text-base leading-[1.4] font-medium">{v}</dd>
                    </div>
                  ))}
                </dl>
              </MorphingDialogDescription>
            </div>
          </div>
          <MorphingDialogClose
            label={labels.chiudi}
            className="top-4 right-4 grid size-11 place-items-center rounded-full bg-white text-ink"
            variants={{ initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }}
          >
            {icons.close}
          </MorphingDialogClose>
        </MorphingDialogContent>
      </MorphingDialogContainer>
    </MorphingDialog>
  );
}

function Shelf({ data, lang }: { data: Content; lang: Lang }) {
  const labels = data[lang].progetti;
  const ref = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  const read = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 });
  }, []);

  useEffect(() => {
    read();
    window.addEventListener('resize', read);
    return () => window.removeEventListener('resize', read);
  }, [read]);

  const move = (dir: 1 | -1) => {
    const el = ref.current;
    const card = el?.querySelector('li');
    if (!el || !card) return;
    const step = card.getBoundingClientRect().width + 16;
    const fit = Math.max(1, Math.floor(el.clientWidth / step) - 1);
    el.scrollBy({ left: dir * step * fit, behavior: 'smooth' });
  };

  const arrow =
    'grid size-11 place-items-center rounded-full bg-ink/[.07] transition-colors hover:bg-ink/[.12] disabled:opacity-35';

  return (
    <>
      <ul ref={ref} onScroll={read} className="shelf mt-10 md:mt-14">
        {data.progetti.map((item) => (
          <li key={item.copertina}>
            <Project item={item} lang={lang} labels={labels} />
          </li>
        ))}
      </ul>
      <div className="wrap no-print mt-6 hidden justify-end gap-3 md:flex">
        <button type="button" className={arrow} onClick={() => move(-1)} disabled={edge.start} aria-label={labels.precedente}>
          {icons.back}
        </button>
        <button type="button" className={arrow} onClick={() => move(1)} disabled={edge.end} aria-label={labels.successivo}>
          {icons.forward}
        </button>
      </div>
    </>
  );
}

/* ---------- research ---------- */

function Publication({ item, first }: { item: Content['pubblicazioni'][number]; first: string }) {
  return (
    <li className="border-b border-line">
      <a
        href={item.link}
        target="_blank"
        rel="noopener"
        className="group grid grid-cols-[1fr_auto] items-center gap-x-4 py-5 md:grid-cols-[1fr_17rem_auto] md:gap-x-12"
      >
        <span lang="en" className="t-row group-hover:text-luxol">
          {item.titolo}
        </span>
        <span className="t-meta mt-1.5 max-md:row-start-2 md:mt-0">
          <span lang="en">{item.rivista}</span>, {item.anno}
          {item.primaAutrice && <span className="block text-ink">{first}</span>}
        </span>
        <span className="text-graphite max-md:row-span-2 max-md:row-start-1 max-md:col-start-2">{icons.chevron}</span>
      </a>
    </li>
  );
}

function Publications({ data, lang }: { data: Content; lang: Lang }) {
  const t = data[lang].ricerca;
  const [open, setOpen] = useState(false);
  const lead = data.pubblicazioni.slice(0, 4);
  const rest = data.pubblicazioni.slice(4);

  return (
    <div className="mt-10 md:mt-14">
      <ul className="border-t border-line">
        {lead.map((p) => (
          <Publication key={p.titolo} item={p} first={t.primaAutrice} />
        ))}
      </ul>
      {rest.length > 0 && (
        <Disclosure open={open} onOpenChange={setOpen} transition={{ duration: 0.38, ease: [0.3, 0, 0.1, 1] }}>
          <DisclosureContent>
            <ul>
              {rest.map((p) => (
                <Publication key={p.titolo} item={p} first={t.primaAutrice} />
              ))}
            </ul>
          </DisclosureContent>
          <DisclosureTrigger>
            <button type="button" className="btn btn-quiet no-print mt-8 max-md:w-full">
              {open ? t.meno : t.altre}
            </button>
          </DisclosureTrigger>
        </Disclosure>
      )}
      {data.contatti.schedaOspedale && (
        <p className="mt-6">
          <a className="link t-body" href={data.contatti.schedaOspedale} target="_blank" rel="noopener">
            {t.elenco}
          </a>
        </p>
      )}
    </div>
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
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function Contact({ data, lang }: { data: Content; lang: Lang }) {
  const t = data[lang].contattiSezione;
  const c = data.contatti;
  const [apple, setApple] = useState(false);

  useEffect(() => setApple(/iPhone|iPad|Macintosh/.test(navigator.userAgent)), []);

  const map = (q: string) =>
    (apple ? 'https://maps.apple.com/?q=' : 'https://www.google.com/maps/search/?api=1&query=') + encodeURIComponent(q);

  const tile =
    'flex min-h-[5.25rem] last:odd:col-span-2 sm:last:odd:col-span-1 flex-col items-center justify-center gap-1.5 rounded-[1.25rem] bg-white text-base font-medium text-luxol transition-colors hover:bg-luxol hover:text-white active:bg-luxol active:text-white';

  const actions = [
    c.prenota && (
      <a key="prenota" className={tile} href={c.prenota} target="_blank" rel="noopener" aria-label={t.prenotaEsteso}>
        {icons.calendar}
        {t.prenota}
      </a>
    ),
    c.telefono && (
      <a key="telefono" className={tile} href={`tel:${c.telefono.replace(/[^+\d]/g, '')}`}>
        {icons.phone}
        {t.telefono}
      </a>
    ),
    c.email && (
      <a key="email" className={tile} href={`mailto:${c.email}`}>
        {icons.mail}
        {t.email}
      </a>
    ),
    c.linkedin && (
      <a key="linkedin" className={tile} href={c.linkedin} target="_blank" rel="noopener">
        {icons.link}
        {t.linkedin}
      </a>
    ),
    <button key="salva" type="button" className={tile} onClick={() => saveContact(data, lang)} aria-label={t.salvaEsteso}>
      {icons.save}
      {t.salva}
    </button>,
  ].filter(Boolean);

  return (
    <div className="mt-10 md:mt-14 lg:grid lg:grid-cols-2 lg:gap-16">
      <div
        className={cn(
          'no-print grid gap-2.5 self-start',
          actions.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-5 lg:grid-cols-3'
        )}
      >
        {actions}
      </div>
      <ul className="mt-10 border-t border-line lg:mt-0">
        {t.sedi.map((s) => (
          <li key={s.nome} className="border-b border-line">
            <a
              href={map(`${s.nome}, ${s.indirizzo}`)}
              target="_blank"
              rel="noopener"
              className="group grid grid-cols-[1fr_auto] items-center gap-4 py-5"
            >
              <span>
                <span className="t-row block group-hover:text-luxol">{s.nome}</span>
                <span className="t-meta mt-1 block">{s.ruolo}</span>
                <span className="t-meta block">{s.indirizzo}</span>
                <span className="sr-only">{t.mappa}</span>
              </span>
              <span className="text-graphite">{icons.chevron}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------- page ---------- */

export function App({ data, startLang = 'it' }: { data: Content; startLang?: Lang }) {
  const [lang, setLang] = useState<Lang>(startLang);
  const [pastName, setPastName] = useState(false);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const { active, jump } = useActiveSection();
  const t = data[lang];
  const c = data.contatti;

  useEffect(() => {
    try {
      const saved = localStorage.getItem('lingua');
      if (saved === 'it' || saved === 'en') setLang(saved);
    } catch {
      /* storage can be unavailable, Italian stays the default */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = data[lang].titoloPagina;
    document.querySelector('meta[name="description"]')?.setAttribute('content', data[lang].descrizione);
  }, [data, lang]);

  // The large title folds into the bar once it scrolls away, as on iOS.
  useEffect(() => {
    const el = nameRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setPastName(!e.isIntersecting), { rootMargin: '-64px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // In-page links scroll by hand, so they also work inside previews and embeds.
  useEffect(() => {
    const go = (e: MouseEvent) => {
      const link = (e.target as Element).closest?.('a[href^="#"]');
      const el = link && document.getElementById(link.getAttribute('href')!.slice(1));
      if (!el || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
      el.tabIndex = -1;
      el.focus({ preventScroll: true });
    };
    document.addEventListener('click', go);
    return () => document.removeEventListener('click', go);
  }, []);

  const choose = (next: string | null) => {
    if (next !== 'it' && next !== 'en') return;
    setLang(next);
    try {
      localStorage.setItem('lingua', next);
    } catch {
      /* the choice simply lasts for this visit */
    }
  };

  const legal = [
    [t.piede.ordine, data.datiProfessionali.ordine],
    [t.piede.iva, data.datiProfessionali.partitaIva],
    [t.piede.comunicazione, data.datiProfessionali.comunicazioneOrdine],
  ].filter(([, v]) => v);

  return (
    <MotionConfig reducedMotion="user">
      <motion.header layoutRoot className="fixed inset-x-0 top-0 z-30">
        <div className={cn('pt-[env(safe-area-inset-top)] transition-colors duration-300', pastName && 'glass')}>
          <div className="wrap flex h-14 items-center justify-between">
            <a
              href="#inizio"
              tabIndex={pastName ? 0 : -1}
              aria-hidden={!pastName}
              className={cn(
                'py-2 text-[1.125rem] font-bold tracking-[-.008em] transition-[opacity,transform] duration-300',
                pastName ? 'opacity-100' : 'pointer-events-none translate-y-1.5 opacity-0'
              )}
            >
              Maira Gironi
            </a>
            <div className="flex items-center gap-5">
              <nav aria-label="Menu" className="hidden md:flex">
                <Tabs labels={t.menu} active={active} onJump={jump} className="h-9 px-4 text-base after:absolute after:inset-x-0 after:-inset-y-1.5" />
              </nav>
              <div role="group" aria-label="Lingua, language" className="flex rounded-full bg-ink/[.07] p-0.5">
                <AnimatedBackground
                  defaultValue={lang}
                  onValueChange={choose}
                  className="rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/.16)]"
                  transition={spring}
                >
                  {(['it', 'en'] as const).map((l) => (
                    <button
                      key={l}
                      data-id={l}
                      type="button"
                      aria-pressed={lang === l}
                      aria-label={l === 'it' ? 'IT, italiano' : 'EN, English'}
                      className="h-10 min-w-12 items-center justify-center rounded-full text-base font-medium after:absolute after:inset-x-0 after:-inset-y-1"
                    >
                      {l === 'it' ? 'IT' : 'EN'}
                    </button>
                  ))}
                </AnimatedBackground>
              </div>
            </div>
          </div>
        </div>
      </motion.header>

      <main>
        <section id="inizio" className="pt-[calc(env(safe-area-inset-top)+5.25rem)] pb-20 md:pt-32 md:pb-28">
          <div className="wrap">
            <h1 ref={nameRef} className="t-name">
              Maira <br className="md:hidden" />
              Gironi
            </h1>
            <TextEffect
              key={lang}
              as="p"
              per="line"
              preset="fade-in-blur"
              speedReveal={0.7}
              speedSegment={0.5}
              className="t-lead mt-7 md:mt-11"
            >
              {t.hero.ruolo}
            </TextEffect>
            <div className="no-print mt-7 flex flex-wrap items-center gap-x-6 gap-y-4 md:mt-9">
              {c.prenota && (
                <a className="btn btn-solid" href={c.prenota} target="_blank" rel="noopener">
                  {t.hero.prenota}
                </a>
              )}
              <a className="link text-[1.0625rem]" href="#progetti">
                {t.hero.progetti}
              </a>
            </div>
          </div>
          <div className="mt-9 md:mt-20">
            <NerveFibre t={t.mielina} />
          </div>
        </section>

        <section id="profilo" className="bg-fog py-24 md:py-36">
          <div className="wrap">
            <h2 className="t-section max-w-[15ch]">{t.profilo.titolo}</h2>
            <div className="mt-8 md:mt-14 md:grid md:grid-cols-[1fr_minmax(0,27rem)] md:gap-16 lg:gap-24">
              <div className="max-w-[36rem]">
                <p className="t-lead">{t.profilo.apertura}</p>
                <p className="t-body mt-6 text-graphite">{t.profilo.testo}</p>
                {c.foto && (
                  <img src={c.foto} alt="Maira Gironi" className="mt-10 aspect-[4/5] w-full max-w-[24rem] rounded-[1.75rem] object-cover" />
                )}
              </div>
              <div className="mt-14 md:mt-1.5">
                <h3 className="t-row">{t.profilo.percorso}</h3>
                <ol className="mt-4 border-t border-line">
                  {t.profilo.tappe.map((s) => (
                    <li key={s.titolo} className="grid grid-cols-[5.75rem_1fr] gap-3 border-b border-line py-4">
                      <span className="t-meta pt-px [font-feature-settings:'tnum']">{s.anno}</span>
                      <span>
                        <span className="t-row block">{s.titolo}</span>
                        <span className="t-meta mt-0.5 block">{s.dove}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </div>
        </section>

        <section id="progetti" className="py-24 md:py-36">
          <div className="wrap">
            <h2 className="t-section max-w-[14ch]">{t.progetti.titolo}</h2>
            <p className="t-lead mt-6 max-w-[26ch] text-graphite">{t.progetti.apertura}</p>
          </div>
          <Shelf data={data} lang={lang} />
        </section>

        <section id="ricerca" className="pb-24 md:pb-36">
          <div className="wrap">
            <h2 className="t-section max-w-[15ch]">{t.ricerca.titolo}</h2>
            <p className="t-lead mt-6 max-w-[26ch] text-graphite">{t.ricerca.apertura}</p>
            <Publications data={data} lang={lang} />
          </div>
        </section>

        <section id="contatti" className="bg-fog pt-24 md:pt-36">
          <div className="wrap">
            <h2 className="t-section max-w-[16ch]">{t.contattiSezione.titolo}</h2>
            <Contact data={data} lang={lang} />
          </div>
        </section>
      </main>

      <footer className="bg-fog pt-16 pb-[calc(env(safe-area-inset-bottom)+7.5rem)] md:pt-24 md:pb-16">
        <div className="wrap t-meta">
          <p className="max-w-[60ch]">{t.piede.qualifica}</p>
          {legal.map(([k, v]) => (
            <p key={k} className="mt-1">
              {k}: {v}
            </p>
          ))}
          <p className="mt-3 max-w-[60ch]">{t.piede.avviso}</p>
          <p className="mt-3">© 2026 Maira Gironi</p>
        </div>
      </footer>

      <div
        className={cn(
          'no-print fixed inset-x-0 bottom-0 z-30 transition-[opacity,transform,visibility] duration-500 ease-[cubic-bezier(.2,.8,.2,1)] md:hidden',
          pastName ? 'visible translate-y-0 opacity-100' : 'invisible translate-y-10 opacity-0'
        )}
      >
        <ProgressiveBlur
          direction="bottom"
          blurLayers={5}
          blurIntensity={0.9}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28"
        />
        <motion.nav
          layoutRoot
          aria-label="Menu"
          className="relative flex justify-center px-3 pb-[max(env(safe-area-inset-bottom),.875rem)]"
        >
          <div className="glass flex rounded-full p-1.5 shadow-[0_6px_28px_rgb(0_0_0/.14),0_0_0_.5px_rgb(0_0_0/.08)]">
            <Tabs labels={t.menu} active={active} onJump={jump} className="h-11 px-[clamp(.75rem,4vw,1.125rem)] text-base" />
          </div>
        </motion.nav>
      </div>
    </MotionConfig>
  );
}
