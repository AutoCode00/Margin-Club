import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import type { Rive as RiveType, StateMachineInput } from '@rive-app/canvas-lite';
import openArt from '../art/fern-open.svg';
import curledArt from '../art/fern-curled.svg';

export interface FernHandle { cheer(): void }
interface Props { open?: number; happy?: boolean; className?: string; label?: string; follow?: boolean; ref?: Ref<FernHandle> }

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
let engine: Promise<typeof import('@rive-app/canvas-lite') | null> | null = null;
/** The Rive runtime is about 940 KB of WebAssembly, so it loads once, after the page is up. */
const loadRive = () => (engine ??= new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 1500 }) : setTimeout(r, 300)))
  .then(() => import('@rive-app/canvas-lite'))
  .then((m) => {
    const rive = ((m as any).default?.Rive ? (m as any).default : m) as typeof m;
    (rive.Rive as any).suppressDeprecationWarnings = ['state-machines-param', 'state-machine-inputs'];
    rive.RuntimeLoader.setWasmUrl(`${import.meta.env.BASE_URL}rive.wasm`);
    return rive;
  }).catch(() => null));

/** Fern, from public/fern.riv (built by rive/build-fern.mjs). Falls back to a still drawing. */
export function Fern({ open = 100, happy = false, className = '', label, follow = false, ref }: Props) {
  const box = useRef<HTMLSpanElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const inputs = useRef<Record<string, StateMachineInput>>({});
  const want = useRef({ open, happy }), shown = useRef(open);
  const [live, setLive] = useState(false);
  want.current = { open, happy };

  useImperativeHandle(ref, () => ({ cheer: () => inputs.current.cheer?.fire() }), []);

  useEffect(() => {
    if (calm()) return;
    let rive: RiveType | null = null, gone = false, raf = 0, visible = true;
    const watch = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (rive) visible ? rive.play() : rive.pause(); if (visible) tick(); });
    const tick = () => { // ease the curl towards wherever the page wants it
      cancelAnimationFrame(raf);
      const step = () => {
        const i = inputs.current; if (gone || !i.open || !visible) return;
        const d = want.current.open - shown.current; shown.current += Math.abs(d) < 0.1 ? d : d * 0.07;
        i.open.value = shown.current; if (i.happy && i.happy!.value !== want.current.happy) i.happy!.value = want.current.happy;
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    };
    const look = (e: PointerEvent) => {
      if (!inputs.current.look || !box.current || !visible) return;
      const r = box.current.getBoundingClientRect();
      inputs.current.look!.value = 50 + Math.max(-50, Math.min(50, (e.clientX - r.left - r.width / 2) / 6));
    };
    void loadRive().then((m) => {
      if (!m || gone || !canvas.current) return;
      const c = canvas.current, d = Math.min(devicePixelRatio, 2); c.width = c.clientWidth * d; c.height = c.clientHeight * d;
      rive = new m.Rive({
        src: `${import.meta.env.BASE_URL}fern.riv`, canvas: c, artboard: 'Fern', stateMachines: 'Fern', autoplay: true,
        layout: new m.Layout({ fit: m.Fit.Contain, alignment: m.Alignment.BottomCenter }),
        onLoad: () => { if (gone || !rive) return; inputs.current = Object.fromEntries((rive.stateMachineInputs('Fern') ?? []).map((i) => [i.name, i])); inputs.current.open!.value = shown.current; setLive(true); watch.observe(c); tick(); },
        onLoadError: () => setLive(false),
      });
    });
    if (follow) addEventListener('pointermove', look, { passive: true });
    return () => { gone = true; cancelAnimationFrame(raf); watch.disconnect(); removeEventListener('pointermove', look); inputs.current = {}; rive?.cleanup(); };
  }, [follow]);

  return <span ref={box} className={`fern ${live ? 'is-live' : ''} ${className}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
    <img src={open > 50 ? openArt : curledArt} alt="" />
    <canvas ref={canvas} />
  </span>;
}
