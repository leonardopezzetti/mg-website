import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatedBackground } from '@/components/ui/animated-background';

type State = 'integra' | 'danneggiata';

type Text = {
  integra: string;
  danneggiata: string;
  testoIntegra: string;
  testoDanneggiata: string;
  invia: string;
  descrizione: string;
  stato: string;
};

const PITCH = 156;
const W = 134;
const H = 66;
const VBW = 2340;
const VBH = 140;
const CX = VBW / 2;
const CY = VBH / 2;
const REACH = 7;
const KS = Array.from({ length: REACH * 2 + 1 }, (_, i) => i - REACH);
const INSETS = [0, 6, 12, 18, 24];
const HURT = [0, 1];

const HOP = 165; // one leap between nodes
const CRAWL = 1500; // the same stretch without myelin

const capX = (k: number) => CX + k * PITCH;
const nodeX = (k: number) => CX + (k + 0.5) * PITCH;

export function NerveFibre({ t }: { t: Text }) {
  const [state, setState] = useState<State>('integra');
  const stateRef = useRef<State>(state);
  const svgRef = useRef<SVGSVGElement>(null);
  const timers = useRef<number[]>([]);

  const send = useCallback(() => {
    const svg = svgRef.current;
    if (!svg || typeof svg.animate !== 'function') return;
    const hurt = stateRef.current === 'danneggiata';
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const { width, height } = svg.getBoundingClientRect();
    const half = width / Math.max(width / VBW, height / VBH) / 2;
    const first = Math.max(-REACH, Math.floor(-half / PITCH) - 1);
    const last = Math.min(REACH - 1, Math.ceil(half / PITCH));

    const spark = (k: number, delay: number, strength: number) => {
      const el = svg.querySelector(`[data-part="spark"][data-k="${k}"]`);
      el?.animate(
        calm
          ? [{ opacity: 0 }, { opacity: strength, offset: 0.2 }, { opacity: strength, offset: 0.8 }, { opacity: 0 }]
          : [
              { opacity: 0, transform: 'scale(.35)' },
              { opacity: strength, transform: 'scale(1)', offset: 0.18 },
              { opacity: 0, transform: 'scale(1.12)' },
            ],
        { duration: calm ? 2200 : 720, delay: calm ? 0 : delay, easing: 'ease-out' }
      );
    };
    const charge = (k: number, delay: number, duration: number, strength: number) => {
      const el = svg.querySelector(`[data-part="charge"][data-k="${k}"]`);
      el?.animate([{ opacity: 0 }, { opacity: strength, offset: 0.25 }, { opacity: 0 }], {
        duration: calm ? 2200 : duration,
        delay: calm ? 0 : delay,
        easing: 'ease-out',
      });
    };
    const crawl = (k: number, delay: number, from: number, to: number, reach: number) => {
      if (calm) return;
      const model = svg.querySelector('[data-part="crawler"]');
      const track = svg.querySelector('[data-part="track"]');
      if (!model || !track) return;
      const dot = model.cloneNode(true) as SVGGElement;
      dot.style.opacity = '0'; // waits out of sight until its turn
      track.appendChild(dot);
      const a = nodeX(k - 1);
      const b = a + PITCH * reach;
      const run = dot.animate(
        [
          { transform: `translate(${a}px, ${CY}px)`, opacity: from },
          { transform: `translate(${b}px, ${CY}px)`, opacity: to },
        ],
        { duration: CRAWL * reach, delay, easing: 'linear' }
      );
      run.onfinish = () => dot.remove();
      run.oncancel = () => dot.remove();
    };

    let at = 0;
    for (let k = first; k <= last; k++) {
      const entering = k + 1; // segment to the right of node k
      if (hurt && entering === HURT[0]) {
        spark(k, at, 1);
        crawl(entering, at, 1, 0.55, 1);
        at += CRAWL;
        spark(k + 1, at, 0.42);
        crawl(entering + 1, at, 0.55, 0, 0.72);
        return;
      }
      spark(k, at, 1);
      charge(entering, at, HOP * 4, 0.34);
      at += HOP;
    }
  }, []);

  const later = useCallback((fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  }, []);

  // Two impulses the first time the fibre is on screen, then it rests.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const seen = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        later(send, 700);
        later(send, 2300);
      },
      { threshold: 0.6 }
    );
    seen.observe(svg);
    return () => {
      seen.disconnect();
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [later, send]);

  const change = (next: string | null) => {
    if (!next || next === stateRef.current) return;
    timers.current.forEach(clearTimeout);
    timers.current = [];
    stateRef.current = next as State;
    setState(next as State);
    later(send, 620);
  };

  return (
    <figure>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${VBW} ${VBH}`}
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label={t.descrizione}
        data-state={state}
        className="fibre block h-[124px] w-full cursor-pointer select-none md:h-[196px]"
        onClick={send}
      >
        <defs>
          <radialGradient id="halo">
            <stop offset="0" stopColor="#5f3dab" stopOpacity=".55" />
            <stop offset=".45" stopColor="#5f3dab" stopOpacity=".2" />
            <stop offset="1" stopColor="#5f3dab" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect x="0" y={CY - 5} width={VBW} height="10" fill="#5f3dab" fillOpacity=".26" />
        {KS.slice(0, -1).map((k) => (
          <rect key={k} x={capX(k) + W / 2 - 7} y={CY - 5} width={PITCH - W + 14} height="10" rx="5" fill="#5f3dab" />
        ))}

        {KS.map((k) => (
          <g key={k}>
            <g className="sheath" data-hurt={HURT.includes(k)}>
              {INSETS.map((d, i) => (
                <rect
                  key={d}
                  x={capX(k) - W / 2 + d}
                  y={CY - H / 2 + d}
                  width={W - d * 2}
                  height={H - d * 2}
                  rx={(H - d * 2) / 2}
                  strokeOpacity={1 - i * 0.15}
                />
              ))}
            </g>
            <rect
              data-part="charge"
              data-k={k}
              x={capX(k) - W / 2}
              y={CY - H / 2}
              width={W}
              height={H}
              rx={H / 2}
              fill="#0a5bd0"
            />
          </g>
        ))}

        <g data-part="track" />

        {KS.slice(0, -1).map((k) => (
          <g key={k} data-part="spark" data-k={k} style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
            <circle cx={nodeX(k)} cy={CY} r="52" fill="url(#halo)" />
            <circle cx={nodeX(k)} cy={CY} r="13" fill="#5f3dab" />
          </g>
        ))}

        <g style={{ display: 'none' }}>
          <g data-part="crawler">
            <circle r="44" fill="url(#halo)" />
            <circle r="11" fill="#5f3dab" />
          </g>
        </g>
      </svg>

      <figcaption className="wrap mt-7 md:mt-12 md:flex md:items-center md:justify-between md:gap-16">
        <div className="grid max-w-[36rem]" aria-live="polite">
          {(['integra', 'danneggiata'] as const).map((s) => (
            <p
              key={s}
              aria-hidden={state !== s}
              className={`t-body col-start-1 row-start-1 transition-opacity duration-300 ${
                state === s ? 'opacity-100' : 'invisible opacity-0'
              }`}
            >
              {s === 'integra' ? t.testoIntegra : t.testoDanneggiata}
            </p>
          ))}
        </div>

        <div className="no-print mt-6 flex flex-wrap items-center gap-3 md:mt-0 md:flex-none md:flex-nowrap">
          <div role="group" aria-label={t.stato} className="flex rounded-full bg-ink/[.07] p-1 max-md:w-full">
            <AnimatedBackground
              defaultValue={state}
              onValueChange={change}
              className="rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/.16)]"
              transition={{ type: 'spring', bounce: 0.16, duration: 0.45 }}
            >
              {(['integra', 'danneggiata'] as const).map((s) => (
                <button
                  key={s}
                  data-id={s}
                  type="button"
                  aria-pressed={state === s}
                  className="min-h-11 flex-auto items-center justify-center rounded-full px-[clamp(.5rem,3.5vw,.875rem)] text-[clamp(.875rem,4.1vw,1rem)] font-medium whitespace-nowrap"
                >
                  {t[s]}
                </button>
              ))}
            </AnimatedBackground>
          </div>
          <button type="button" onClick={send} className="btn btn-quiet max-md:w-full">
            {t.invia}
          </button>
        </div>
      </figcaption>
    </figure>
  );
}
