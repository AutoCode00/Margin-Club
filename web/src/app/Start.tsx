import { useEffect, useRef, useState, type FormEvent } from 'react';
import { deployed, startClub } from '../chain/contract';
import { LIMITS } from '../config';
import { keep, recall } from '../lib/memory';
import { go } from '../lib/router';
import { chars, day, fromDateInput, toDateInput, weeks } from '../lib/text';
import { useWallet } from '../lib/wallet';
import { InkPicker, Link, Spine, TxLine, useTx } from '../ui/bits';
import { BookSearch } from '../ui/BookSearch';
import { Fern, type FernHandle } from '../ui/Fern';
import { Icon } from '../ui/icons';

export interface Draft { title: string; author: string; bookRef: string; chapters: number; pace: number; date: string; name: string; ink: number }
export const emptyDraft = (): Draft => ({ title: '', author: '', bookRef: '', chapters: 12, pace: 2, date: toDateInput(new Date()), name: recall('name', ''), ink: 0 });
export const beginWith = (b: Partial<Draft>) => { keep('start', { ...emptyDraft(), ...b }); go('/app/new'); };

export function Start() {
  const { signer } = useWallet(), tx = useTx(), fern = useRef<FernHandle>(null);
  const [d, setD] = useState<Draft>(() => ({ ...emptyDraft(), ...recall<Partial<Draft>>('start', {}) }));
  const [manual, setManual] = useState(false), [tried, setTried] = useState(false);
  const set = (p: Partial<Draft>) => { setD((x) => ({ ...x, ...p })); tx.clear(); };
  useEffect(() => keep('start', d), [d]);
  const picked = !!d.title && !manual;
  const good = { title: !!d.title.trim(), chapters: d.chapters >= 1 && d.chapters <= LIMITS.chapters, name: !!d.name.trim(), date: /^\d{4}-\d\d-\d\d$/.test(d.date) };
  const done = Object.values(good).filter(Boolean).length;
  const plan = good.date && good.chapters ? weeks(fromDateInput(d.date), d.chapters, d.pace) : [];

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setTried(true);
    if (done < 4 || !deployed) return;
    const id = await tx.run((p) => startClub(signer, { ...d, title: d.title.trim(), author: d.author.trim(), name: d.name.trim(), startsOn: fromDateInput(d.date) }, p));
    if (typeof id === 'string') { keep('start', null); keep('name', d.name.trim()); keep('fresh', id); fern.current?.cheer(); setTimeout(() => go(`/c/${id}`), 700); }
  };

  return <main className="start wrap">
    <form onSubmit={submit} noValidate>
      <h1>Start a club</h1>
      <section className="step"><h2>The book</h2>
        {picked ? <div className="picked"><div><b>{d.title}</b><span>{d.author || 'Author not given'}</span></div><button type="button" className="pill pill-ghost" onClick={() => set({ title: '', author: '', bookRef: '' })}>Change</button></div>
          : manual ? <div className="fields"><label>Title<input value={d.title} maxLength={LIMITS.title} onChange={(e) => set({ title: e.target.value, bookRef: '' })} autoFocus /></label><label>Author<input value={d.author} maxLength={LIMITS.author} onChange={(e) => set({ author: e.target.value })} /></label>
            <button type="button" className="textlink" onClick={() => setManual(false)}>{d.title.trim() ? 'Use this book' : 'Search instead'}</button></div>
            : <BookSearch onPick={(b) => set({ title: b.title.slice(0, LIMITS.title), author: b.author.slice(0, LIMITS.author), bookRef: b.key.slice(0, 60) })} onManual={(t) => { set({ title: t, author: '', bookRef: '' }); setManual(true); }} />}
        {tried && !good.title && <p className="field-error">Pick a book first.</p>}
      </section>
      <section className="step"><h2>The pace</h2>
        <div className="fields fields-3">
          <label>Chapters or parts<input type="number" inputMode="numeric" min={1} max={LIMITS.chapters} value={d.chapters || ''} onChange={(e) => set({ chapters: Math.floor(+e.target.value) })} /></label>
          <label>First day<input type="date" value={d.date} onChange={(e) => set({ date: e.target.value })} /></label>
          <div className="stepper"><span id="pace-l">Chapters a week</span><div role="group" aria-labelledby="pace-l"><button type="button" onClick={() => set({ pace: Math.max(1, d.pace - 1) })} aria-label="Fewer">−</button><output>{d.pace}</output><button type="button" onClick={() => set({ pace: Math.min(Math.max(1, d.chapters), LIMITS.chapters, d.pace + 1) })} aria-label="More">+</button></div></div>
        </div>
        {!good.chapters ? <p className="field-error">Between 1 and {LIMITS.chapters}. For a longer book, count parts, or two chapters as one.</p>
          : !!plan.length && <p className="hint">{plan.length === 1 ? 'One week' : `${plan.length} weeks`}, finishing around {day(plan.at(-1)!.due)}. It’s a guide. Nobody gets locked out for being late.</p>}
      </section>
      <section className="step"><h2>You</h2>
        <div className="fields"><label>First name or nickname<input value={d.name} autoComplete="given-name" onChange={(e) => chars(e.target.value) <= LIMITS.name && set({ name: e.target.value })} /></label></div>
        {tried && !good.name && <p className="field-error">The club needs something to call you.</p>}
        <InkPicker value={d.ink} onChange={(ink) => set({ ink })} />
      </section>
      <p className="honest"><Icon n="eye" />Your nickname, notes and wallet address will be public on BOT Chain. Don’t write anything private.</p>
      {deployed ? <button className="pill pill-olive pill-big" disabled={tx.busy}>Start the club</button>
        : <div className="empty"><div><h3>Not today</h3><p>The contract isn’t on BOT Chain mainnet yet. Your draft is kept in this browser. Meanwhile, <Link to="/c/sample">the sample club</Link> works in full.</p></div></div>}
      <TxLine state={tx.state} kept="Your draft is kept." />
    </form>
    <aside className="start-side" aria-hidden="true"><div className="start-shelf">
      <Fern open={done * 25} happy={done === 4} ref={fern} follow />
      {d.title.trim() ? <Spine title={d.title} author={d.author || ' '} chapters={d.chapters || 1} key={d.title} className="spine-in" /> : <Spine title="Your book" author="" chapters={14} ghost />}
    </div></aside>
  </main>;
}
