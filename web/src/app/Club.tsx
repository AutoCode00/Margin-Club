import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { chainSource, explain } from '../chain/contract';
import { LIMITS, ink } from '../config';
import { downloadCalendar } from '../lib/calendar';
import { keep, recall } from '../lib/memory';
import { absolute, go } from '../lib/router';
import { ME, resetSample, sampleSource } from '../lib/sample';
import { chapterNow, chars, day, longQuote, plural, same, weeks } from '../lib/text';
import type { Bundle, Member, Note, Source } from '../lib/types';
import { useWallet } from '../lib/wallet';
import { Chip, Copy, Dialog, InkPicker, Link, TxLine, useTx } from '../ui/bits';
import { Fern, type FernHandle } from '../ui/Fern';
import { Icon } from '../ui/icons';
import { OpenSlip, SealedSlip } from '../ui/Slip';
import { FinishScene } from './Finish';
import { MeetUp } from './MeetUp';

export function useClub(id: string) {
  const wallet = useWallet();
  const source: Source = useMemo(() => (id === 'sample' ? sampleSource : chainSource(wallet.signer)), [id, wallet.signer]);
  const me = source.sample ? ME : wallet.address;
  const [data, setData] = useState<Bundle | null>(null), [error, setError] = useState('');
  const reload = useCallback(async () => { try { setData(await source.load(id)); setError(''); } catch (e) { setError(explain(e).message); } }, [id, source]);
  useEffect(() => { setData(null); void reload(); }, [reload]);
  const [read, setReadState] = useState(() => recall<number>(`read:${id}`, 0));
  const setRead = (n: number) => { setReadState(n); keep(`read:${id}`, n); };
  const member = data?.members.find((m) => same(m.address, me));
  const upTo = Math.max(read, member?.furthest ?? 0);
  return { source, me, data, error, reload, member, read: upTo, setRead };
}
type ClubState = ReturnType<typeof useClub> & { data: Bundle };

export function ClubPage({ id, meet }: { id: string; meet: boolean }) {
  const s = useClub(id);
  if (s.error && !s.data) return <main className="wrap lost"><Fern open={12} follow /><h1>{s.error}</h1><div className="row"><button className="pill pill-ghost" onClick={() => void s.reload()}>Try again</button><Link to="/app" className="pill pill-olive">See all clubs</Link></div></main>;
  if (!s.data) return <main className="wrap club-loading" aria-busy="true"><Fern open={30} /><p>Finding the page…</p></main>;
  return meet ? <MeetUp id={id} {...(s as ClubState)} /> : <Pages id={id} {...(s as ClubState)} />;
}

function Pages({ id, source, me, data, reload, member, read, setRead }: { id: string } & ClubState) {
  const { club, members, counts } = data;
  const reading = Math.min(club.chapters + 1, read + 1), end = club.chapters + 1;
  const [at, setAt] = useState(() => (member?.closing ? end : Math.min(club.chapters, member && read ? read : reading)));
  const [invite, setInvite] = useState(false), [finishing, setFinishing] = useState(false);
  const fern = useRef<FernHandle>(null);
  useEffect(() => { if (recall('fresh', '') === id) { keep('fresh', null); setInvite(true); } }, [id]);
  const now = chapterNow(club.startsOn, club.chapters, club.pace);
  const done = club.chapters ? read / club.chapters : 0;

  return <main className="club">
    <header className="club-head wrap">
      <div><h1>{club.title}</h1>
        <p className="chips"><Chip icon="book">{club.author || 'Author not given'}</Chip><Chip icon="people">{plural(club.members, 'reader')}</Chip><Chip icon="calendar">{club.closed ? 'Finished' : now ? `Around chapter ${now}` : `Starts ${day(club.startsOn)}`}</Chip>{source.sample && <span className="chip chip-lime">Sample, saved only in this browser</span>}</p></div>
      <div className="row"><button className="pill pill-ghost" onClick={() => setInvite(true)}><Icon n="people" />{source.sample ? 'About this sample' : 'Invite'}</button><Link to={`/c/${id}/meet`} className="pill pill-dark"><Icon n="spark" />Meet up</Link></div>
    </header>
    <div className="club-grid">
      <Stem {...{ club, members, counts, at, reading, me, done, id }} onPick={setAt} fern={fern} />
      <Chapter key={`${id}:${at}`} {...{ id, source, me, data, reload, member, read, setRead, at, reading }} onGo={setAt} onCheer={() => fern.current?.cheer()} onFinished={() => setFinishing(true)} />
    </div>
    {finishing && <FinishScene club={club} onDone={() => { setFinishing(false); go(source.sample ? '/s/you' : `/s/${me}`); }} />}
    <Dialog open={invite} onClose={() => setInvite(false)} label="Invite readers">
      {source.sample ? <><h2>This is a sample</h2><p>Ana, Tom and Ines are made up. You can join, write, react and finish the book. Nothing goes to BOT Chain, and it’s only visible to you.</p><button className="pill pill-ghost" onClick={() => { resetSample(); location.reload(); }}>Start the sample over</button></>
        : <><h2>Bring somebody</h2><p>Anyone with this link can join until the club has {LIMITS.members} readers. They’ll need MetaMask and a little BOT for gas.</p><p className="invite-link">{absolute(`/c/${id}`)}</p><div className="row"><Copy text={absolute(`/c/${id}`)} className="pill pill-olive">Copy the link</Copy><button className="pill pill-ghost" onClick={() => void downloadCalendar(club, absolute(`/c/${id}`))}><Icon n="calendar" />Add the weeks to my calendar</button></div></>}
    </Dialog>
  </main>;
}

/** The chapter list is a fern stem: every chapter is a leaf, and it fills when you leave your note. */
function Stem({ club, members, counts, at, reading, me, done, id, onPick, fern }: { club: Bundle['club']; members: Member[]; counts: number[]; at: number; reading: number; me: string; done: number; id: string; onPick(n: number): void; fern: React.Ref<FernHandle> }) {
  const week = weeks(club.startsOn, club.chapters, club.pace), end = club.chapters + 1;
  const list = useRef<HTMLOListElement>(null), along = recall<number[]>(`along:${id}`, []);
  useEffect(() => { const el = list.current?.querySelector<HTMLElement>('[aria-current]'), box = list.current; if (el && box) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, top: el.offsetTop - box.clientHeight / 2 }); }, [at]);
  const here = members.find((m) => same(m.address, me));
  return <nav className="stem" aria-label="Chapters">
    <ol ref={list} style={{ '--done': done } as CSSProperties}>
      {Array.from({ length: club.chapters }, (_, i) => i + 1).map((c) => {
        const who = members.filter((m) => m.furthest === c), w = week[Math.ceil(c / club.pace) - 1];
        return <li key={c}><button onClick={() => onPick(c)} aria-current={at === c ? 'true' : undefined} className={`${c < reading ? 'is-read' : ''} ${c > reading ? 'is-ahead' : ''}`}>
          <svg className="leaf" viewBox="0 0 30 16" aria-hidden="true"><path d="M1 8C7 0 19-1 29 8 19 17 7 16 1 8Z" /></svg>
          <span>Chapter {c}<small>{counts[c - 1] ? plural(counts[c - 1], 'note') : `Week of ${day(w.starts)}`}</small></span>
          <span className="who">{who.slice(0, 4).map((m) => <b key={m.address} style={{ background: ink(m.ink) }} title={`${m.name} is here`}>{[...m.name][0]}</b>)}{who.length > 4 && <em>+{who.length - 4}</em>}{along.includes(c) && here !== undefined && <i title="You read along here"><Icon n="book" size={14} /></i>}</span></button></li>;
      })}
      <li><button onClick={() => onPick(end)} aria-current={at === end ? 'true' : undefined} className={reading < end ? 'is-ahead' : ''}><svg className="leaf leaf-end" viewBox="0 0 30 16" aria-hidden="true"><circle cx="15" cy="8" r="6" /></svg><span>The end<small>{club.finishers ? plural(club.finishers, 'closing line') : 'Closing lines'}</small></span></button></li>
    </ol>
    <Fern open={12 + done * 88} happy={done === 1} ref={fern} follow />
  </nav>;
}

interface ChapterProps extends Pick<ClubState, 'source' | 'me' | 'data' | 'reload' | 'member' | 'read' | 'setRead'> { id: string; at: number; reading: number; onGo(n: number): void; onCheer(): void; onFinished(): void }
function Chapter(p: ChapterProps) {
  const { at, reading, data: { club }, onGo, setRead } = p, end = club.chapters + 1;
  if (at > reading || (at === end && p.read < club.chapters)) return <section className="sheet sheet-wait"><Fern open={14} follow /><h2>{at === end ? 'The ending can wait.' : `Chapter ${at} can wait.`}<br />You’re on {Math.min(reading, club.chapters)}.</h2><p>Notes ahead of you stay closed so nobody spoils anything.</p>
    <div className="row"><button className="pill pill-olive" onClick={() => onGo(Math.min(reading, club.chapters))}>Back to chapter {Math.min(reading, club.chapters)}</button><button className="pill pill-ghost" onClick={() => setRead(at - 1)}>{at === end ? 'I’ve finished the book' : `I’ve read up to chapter ${at}`}</button></div></section>;
  return at === end ? <TheEnd {...p} /> : <Leaf {...p} />;
}

function Leaf({ id, source, me, data, reload, member, setRead, read, at, onGo, onCheer }: ChapterProps) {
  const { club, members } = data;
  const [notes, setNotes] = useState<Note[] | null>(null), [error, setError] = useState('');
  const [along, setAlong] = useState(() => recall<number[]>(`along:${id}`, []).includes(at));
  const [text, setText] = useState(() => recall(`draft:${id}:${at}`, '')), [page, setPage] = useState('');
  const tx = useTx(), react = useTx(), [wasSealed, setWasSealed] = useState(false);
  const margin = useRef<HTMLDivElement>(null), count = useRef(-1);

  const refresh = useCallback(async () => {
    try { const n = await source.notes(id, at, me); if (count.current >= 0 && n.length > count.current) onCheer(); count.current = n.length; setNotes(n); setError(''); }
    catch (e) { setError(explain(e).message); }
  }, [id, at, me, source]); // eslint-disable-line
  useEffect(() => { void refresh(); if (source.sample) return; const t = setInterval(() => { if (!document.hidden) void refresh(); }, 15000); return () => clearInterval(t); }, [refresh, source.sample]);

  const mine = notes?.find((n) => same(n.by, me)), others = notes?.filter((n) => !same(n.by, me)) ?? [];
  const isStarter = same(club.starter, me), unlocked = !!mine || along;
  const shown = others.filter((n) => !n.hidden || isStarter);
  const person = (a: string) => members.find((m) => same(m.address, a)) ?? { name: 'A reader', ink: 0 };

  useGSAP(() => { // slips unfold one after another, each a little off-true
    if (!unlocked || !wasSealed || !margin.current) return;
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => { gsap.from('.slip-open', { rotationX: -88, rotation: (i) => (i % 2 ? 9 : -9), y: -26, opacity: 0, transformOrigin: '50% 0%', transformPerspective: 700, duration: 0.95, ease: 'back.out(1.5)', stagger: 0.16, clearProps: 'transform,opacity' }); });
  }, { scope: margin, dependencies: [unlocked, wasSealed] });

  const size = chars(text), quote = longQuote(text), pageNo = Math.floor(+page) || 0;
  const submit = async (e: FormEvent) => {
    e.preventDefault(); if (!text.trim() || quote || size > LIMITS.note || pageNo > 65535 || pageNo < 0) return;
    if (await tx.run((p) => source.leaveNote(id, at, text.trim(), pageNo, p))) { keep(`draft:${id}:${at}`, null); setWasSealed(true); if (at > read) setRead(at); await Promise.all([refresh(), reload()]); onCheer(); }
  };
  const w = weeks(club.startsOn, club.chapters, club.pace)[Math.ceil(at / club.pace) - 1];

  return <>
    <section className="sheet" aria-label={`Chapter ${at}`}>
      <header className="running"><span>{club.title}</span><span>Week of {day(w.starts)}</span></header>
      <h2>Chapter {at}</h2>
      {mine ? <div className="my-note" style={{ '--ink': ink(member?.ink ?? 0) } as CSSProperties}><p>{mine.text}</p><footer><span>{member?.name ?? 'You'}</span>{!!mine.page && <span>p. {mine.page}</span>}{!!(mine.same + mine.newView) && <span>{mine.same} same, {mine.newView} never saw it that way</span>}</footer></div>
        : !member ? <Join {...{ id, source, reload, club, members, me }} />
          : <form className="write" onSubmit={submit} style={{ '--ink': ink(member.ink) } as CSSProperties}>
            <label htmlFor="note">What stayed with you?</label>
            <textarea id="note" value={text} rows={5} placeholder="One thing is enough." onChange={(e) => { setText(e.target.value); keep(`draft:${id}:${at}`, e.target.value); tx.clear(); }} aria-describedby="note-help" aria-invalid={quote || size > LIMITS.note} />
            <p id="note-help" className={`note-help ${quote || size > LIMITS.note ? 'field-error' : ''}`}><span>{quote ? 'Say it in your own words. Quotes stop at 20 words.' : size > LIMITS.note ? `${size - LIMITS.note} too many` : ''}</span><span>{size} / {LIMITS.note}</span></p>
            <div className="write-foot"><label className="page-no">Page <input inputMode="numeric" value={page} maxLength={5} placeholder="any" onChange={(e) => setPage(e.target.value.replace(/\D/g, ''))} /></label>
              <button className="pill pill-olive pill-big" disabled={tx.busy || !text.trim() || quote || size > LIMITS.note}>Leave my note</button></div>
            <TxLine state={tx.state} sample={source.sample} kept="Your note is kept here." />
          </form>}
      {mine && <div className="next">{at < club.chapters ? <button className="pill pill-olive" onClick={() => onGo(at + 1)}>On to chapter {at + 1} <Icon n="arrow" /></button> : <button className="pill pill-olive" onClick={() => onGo(at + 1)}>{member?.closing ? 'See the closing lines' : 'Write your closing line'} <Icon n="arrow" /></button>}
        {shown.length + 1 >= 3 && <Link to={`/c/${id}/meet`} className="pill pill-ghost"><Icon n="spark" />Find our questions</Link>}</div>}
      <span className="folio" aria-hidden="true">{at}</span>
    </section>
    <div className="margin" ref={margin} aria-live="polite">
      {error ? <div className="margin-note"><p>{error}</p><button className="textlink" onClick={() => void refresh()}>Try again</button></div>
        : !notes ? [0, 1].map((i) => <div className="slip slip-sealed skeleton" key={i} />)
          : !shown.length ? <div className="margin-first"><Fern open={42} follow /><p>{mine ? 'Nobody else has written here yet.' : 'You’re the first in this margin.'}</p></div>
            : unlocked ? <div className="slips">{shown.map((n, i) => { const who = person(n.by); return <OpenSlip key={n.index} i={i} name={who.name} color={who.ink} text={n.text} page={n.page} className={n.hidden ? 'is-hidden' : ''}>
              <div className="slip-acts">{n.hidden ? <span>Hidden on the site. Still on the chain.</span> : [true, false].map((same_) => <button key={String(same_)} disabled={n.reacted || react.busy || !member} onClick={() => void react.run((p) => source.react(id, at, n.index, same_, p)).then((ok) => ok && refresh())}>{same_ ? 'Same' : 'Never saw it that way'}{!!(same_ ? n.same : n.newView) && <b>{same_ ? n.same : n.newView}</b>}</button>)}
                {isStarter && <button className="slip-hide" title={n.hidden ? 'Show this note again' : 'Hide this note on the site'} aria-label={n.hidden ? 'Show this note again' : 'Hide this note on the site'} disabled={react.busy} onClick={() => void react.run((p) => source.hide(id, at, n.index, !n.hidden, p)).then((ok) => ok && refresh())}><Icon n={n.hidden ? 'eye' : 'hide'} size={16} /></button>}</div>
            </OpenSlip>; })}</div>
              : <div className="slips slips-sealed">{shown.map((n, i) => { const who = person(n.by); return <SealedSlip key={n.index} i={i} name={who.name} color={who.ink} />; })}
                <p className="margin-hint">{member ? 'Leave yours and these unfold.' : `${plural(shown.length, 'note')} folded here.`}</p>
                <button className="textlink" onClick={() => { const a = recall<number[]>(`along:${id}`, []); keep(`along:${id}`, [...new Set([...a, at])]); setWasSealed(true); setAlong(true); if (at > read) setRead(at); }}><Icon n="book" size={16} />I’m just reading along</button></div>}
      <TxLine state={react.state} sample={source.sample} />
    </div>
  </>;
}

function Join({ id, source, reload, club, members, me }: { id: string; source: Source; reload(): Promise<void>; club: Bundle['club']; members: Member[]; me: string }) {
  const w = useWallet(), tx = useTx(), taken = members.map((m) => m.ink);
  const [name, setName] = useState(() => recall('name', '')), [color, setColor] = useState(() => [0, 1, 2, 3, 4, 5].find((i) => !taken.includes(i)) ?? 0);
  if (club.closed) return <p className="closed-note">This club has finished. You can still read what they left in the margins.</p>;
  if (members.length >= LIMITS.members) return <div className="closed-note"><p>This club is full: {LIMITS.members} readers.</p><Link to="/app/new" className="pill pill-olive">Start a second one</Link></div>;
  return <form className="join" onSubmit={async (e) => { e.preventDefault(); if (!name.trim()) return; if (await tx.run((p) => source.join(id, name.trim(), color, p))) { keep('name', name.trim()); await reload(); } }}>
    <h3>Join this club</h3>
    <label>First name or nickname<input value={name} autoComplete="given-name" onChange={(e) => chars(e.target.value) <= LIMITS.name && setName(e.target.value)} /></label>
    <InkPicker value={color} onChange={setColor} taken={taken} />
    <p className="honest"><Icon n="eye" />{source.sample ? 'This is the sample club, so nothing here leaves your browser.' : 'Sealed here, but public on BOT Chain. Don’t write anything private.'}</p>
    <button className="pill pill-olive pill-big" disabled={tx.busy || !name.trim()}>{source.sample || (me && !w.wrongNetwork) ? 'Join' : w.wrongNetwork ? 'Switch to BOT Chain and join' : 'Connect wallet and join'}</button>
    <TxLine state={tx.state} sample={source.sample} />
  </form>;
}

function TheEnd({ id, source, me, data, reload, member, onGo, onFinished }: ChapterProps) {
  const { club, members } = data, tx = useTx();
  const [text, setText] = useState(() => recall(`draft:${id}:end`, '')), size = chars(text);
  const lines = members.filter((m) => m.closing), can = member && member.furthest >= club.chapters;
  const isStarter = same(club.starter, me);
  return <><section className="sheet" aria-label="The end">
    <header className="running"><span>{club.title}</span><span>{plural(club.finishers, 'closing line')}</span></header>
    <h2>The end</h2>
    {member?.closing ? <div className="my-note" style={{ '--ink': ink(member.ink) } as CSSProperties}><p>{member.closing}</p><footer><span>{member.name}</span></footer></div>
      : can ? <form className="write" style={{ '--ink': ink(member.ink) } as CSSProperties} onSubmit={async (e) => { e.preventDefault(); if (!text.trim() || size > LIMITS.closing || longQuote(text)) return; if (await tx.run((p) => source.finish(id, text.trim(), p))) { keep(`draft:${id}:end`, null); await reload(); onFinished(); } }}>
        <label htmlFor="closing">One line to close the book</label>
        <textarea id="closing" rows={3} value={text} placeholder="What do you take with you?" onChange={(e) => { setText(e.target.value); keep(`draft:${id}:end`, e.target.value); tx.clear(); }} />
        <p className={`note-help ${size > LIMITS.closing || longQuote(text) ? 'field-error' : ''}`}><span>{longQuote(text) ? 'Say it in your own words.' : ''}</span><span>{size} / {LIMITS.closing}</span></p>
        <button className="pill pill-olive pill-big" disabled={tx.busy || !text.trim() || size > LIMITS.closing}>Put it on the shelf</button><TxLine state={tx.state} sample={source.sample} kept="Your line is kept here." /></form>
        : member ? <div className="closed-note"><p>Your closing line comes after your note for chapter {club.chapters}.</p><button className="pill pill-olive" onClick={() => onGo(club.chapters)}>Go to chapter {club.chapters}</button></div>
          : <p className="closed-note">Each reader closes the book with one line. Theirs are in the margin.</p>}
    {isStarter && !club.closed && !source.sample && <div className="closed-note closed-small"><p>Everyone who’s going to join has joined? Closing the club stops new members. The people in it can still write.</p><button className="textlink" disabled={tx.busy} onClick={() => void tx.run((p) => source.close(id, p)).then((ok) => ok && reload())}>Close the club</button></div>}
  </section>
    <div className="margin">{lines.filter((m) => !same(m.address, me)).length ? <div className="slips">{lines.filter((m) => !same(m.address, me)).map((m, i) => <OpenSlip key={m.address} i={i} name={m.name} color={m.ink} text={m.closing} />)}</div> : <div className="margin-first"><Fern open={90} /><p>No other closing lines yet.</p></div>}</div></>;
}
