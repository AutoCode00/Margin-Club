import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ink } from '../config';
import { plural, same } from '../lib/text';
import type { Bundle, Note, Question, Source } from '../lib/types';
import { Link } from '../ui/bits';
import { Fern } from '../ui/Fern';
import { Icon } from '../ui/icons';
import { OpenSlip } from '../ui/Slip';

type Ref_ = { chapter: number; index: number };
type View = { kind: 'idle' } | { kind: 'busy' } | { kind: 'few'; count: number } | { kind: 'ok'; questions: Question[]; sample?: boolean } | { kind: 'fallback'; notes: Ref_[] };

export function MeetUp({ id, source, me, data: { club, members, counts }, read }: { id: string; source: Source; me: string; data: Bundle; read: number }) {
  const can = useMemo(() => counts.map((n, i) => ({ c: i + 1, n })).filter((x) => x.n && x.c <= read), [counts, read]);
  const [picked, setPicked] = useState<number[]>(() => can.slice(-3).map((x) => x.c));
  const [view, setView] = useState<View>({ kind: 'idle' }), [notes, setNotes] = useState<Record<number, Note[]>>({});
  const [slide, setSlide] = useState(-1), stage = useRef<HTMLDivElement>(null), show = useRef<HTMLDivElement>(null);
  const find = (r: Ref_) => notes[r.chapter]?.[r.index];
  const person = (a?: string) => members.find((m) => same(m.address, a)) ?? { name: 'A reader', ink: 0 };

  const ask = async () => {
    setView({ kind: 'busy' });
    let got: Record<number, Note[]> = {};
    try {
      got = Object.fromEntries(await Promise.all(picked.map(async (c) => [c, await source.notes(id, c, me)] as const)));
      setNotes(got);
      const a = await source.questions(id, picked);
      setView(a.status === 'few' ? { kind: 'few', count: a.count } : { kind: 'ok', questions: a.questions, sample: a.sample });
    } catch { // no AI today: the notes people reacted to most start a conversation just as well
      const top = Object.entries(got).flatMap(([c, l]) => l.filter((n) => !n.hidden).map((n) => ({ chapter: +c, index: n.index, score: n.same + n.newView }))).sort((a, b) => b.score - a.score);
      setView(top.length < 3 ? { kind: 'few', count: top.length } : { kind: 'fallback', notes: top.slice(0, 3) });
    }
  };

  useGSAP(() => { // two slips slide together and the question comes up between them
    if (view.kind !== 'ok' && view.kind !== 'fallback') return;
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
      gsap.utils.toArray<HTMLElement>('.q').forEach((q, i) => {
        const s = q.querySelectorAll('.slip'), t = gsap.timeline({ delay: i * 0.45 });
        t.from(s, { x: (k) => (k % 2 ? 220 : -220), rotation: (k) => (k % 2 ? 14 : -14), opacity: 0, duration: 0.8, ease: 'power3.out' }).from(q.querySelectorAll('.q-words > *'), { y: 26, opacity: 0, duration: 0.55, stagger: 0.08, ease: 'power3.out', clearProps: 'transform,opacity' }, '-=0.3');
      });
    });
  }, { scope: stage, dependencies: [view], revertOnUpdate: true });

  const questions = view.kind === 'ok' ? view.questions : [];
  useEffect(() => {
    if (slide < 0) return;
    show.current?.focus();
    const f = (e: KeyboardEvent) => { if (['ArrowRight', ' ', 'PageDown'].includes(e.key)) { e.preventDefault(); setSlide((s) => Math.min(questions.length - 1, s + 1)); } if (['ArrowLeft', 'PageUp'].includes(e.key)) setSlide((s) => Math.max(0, s - 1)); if (e.key === 'Escape') setSlide(-1); };
    addEventListener('keydown', f); document.body.style.overflow = 'hidden';
    return () => { removeEventListener('keydown', f); document.body.style.overflow = ''; };
  }, [slide, questions.length]);
  const present = () => { setSlide(0); void document.documentElement.requestFullscreen?.().catch(() => {}); };
  const leave = () => { setSlide(-1); if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); };
  const slipFor = (r: Ref_, i: number) => { const n = find(r); if (!n || n.hidden) return null; const p = person(n.by); return <OpenSlip key={`${r.chapter}:${r.index}`} i={i} name={`${p.name}, chapter ${r.chapter}`} color={p.ink} text={n.text} />; };

  return <main className="meet wrap" ref={stage}>
    <Link to={`/c/${id}`} className="textlink no-print"><Icon n="back" />Back to the book</Link>
    <header><h1>Meet up</h1><p className="print-only">{club.title}</p>
      <p className="no-print">{can.length ? 'Pick the chapters you want to talk about. AI reads only the notes, never the book.' : 'There’s nothing to talk about yet. Leave a note in the chapter you’re reading first.'}</p></header>
    {!!can.length && <div className="meet-pick no-print"><div className="pick" role="group" aria-label="Chapters">{can.map(({ c, n }) => <button key={c} aria-pressed={picked.includes(c)} onClick={() => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : [...p, c].sort((a, b) => a - b).slice(-10)))}>Chapter {c}<small>{plural(n, 'note')}</small></button>)}</div>
      <button className="pill pill-dark pill-big" disabled={!picked.length || view.kind === 'busy'} onClick={() => void ask()}>{view.kind === 'busy' ? <i className="spinner" /> : <Icon n="spark" />}{view.kind === 'busy' ? 'Reading your notes…' : view.kind === 'idle' ? 'Find our questions' : 'Ask again'}</button></div>}
    <div aria-live="polite">
      {view.kind === 'busy' && <div className="meet-busy"><Fern open={55} follow /></div>}
      {view.kind === 'few' && <div className="empty"><Fern open={26} follow /><div><h3>AI needs a few more notes to find good questions</h3><p>There {view.count === 1 ? 'is' : 'are'} {plural(view.count, 'note')} in what you picked. Three is enough, so add a chapter or nudge somebody.</p></div></div>}
      {view.kind === 'ok' && <><div className="meet-acts no-print"><button className="pill pill-olive" onClick={present}><Icon n="full" />Show full screen</button><button className="pill pill-ghost" hidden={import.meta.env.VITE_ROUTER === 'hash'} onClick={() => print()}><Icon n="print" />Print</button>{view.sample && <span className="hint">Sample questions, written by hand.</span>}</div>
        {questions.map((q, i) => <article className="q" key={q.question}><div className="q-words"><h2>{q.question}</h2><p>{q.why}</p></div><div className="q-slips">{q.notes.map(slipFor)}</div><span className="q-n" aria-hidden="true">{i + 1}</span></article>)}</>}
      {view.kind === 'fallback' && <><div className="empty no-print"><Fern open={20} /><div><h3>AI is out of reach just now</h3><p>These are the three notes you reacted to most. They’ll do nicely.</p></div></div>{view.notes.map((r, i) => <article className="q q-note" key={i}><div className="q-slips">{slipFor(r, i)}</div></article>)}</>}
    </div>
    {slide >= 0 && questions[slide] && <div className="present" ref={show} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Question ${slide + 1} of ${questions.length}`}>
      <button className="round present-x" onClick={leave} aria-label="Leave full screen"><Icon n="close" size={26} /></button>
      <div className="present-q" key={slide}><h2>{questions[slide].question}</h2><p>{questions[slide].notes.map((r) => { const p = person(find(r)?.by); return <span key={`${r.chapter}${r.index}`} style={{ color: ink(p.ink) }}>{find(r)?.text}</span>; })}</p></div>
      <div className="present-nav"><button className="pill pill-line" disabled={!slide} onClick={() => setSlide(slide - 1)}><Icon n="back" />Back</button><span>{slide + 1} of {questions.length}</span><button className="pill pill-olive" disabled={slide === questions.length - 1} onClick={() => setSlide(slide + 1)}>Next<Icon n="arrow" /></button></div>
    </div>}
  </main>;
}
