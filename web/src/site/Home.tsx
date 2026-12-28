import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { deployed, finished, latest, membersOf } from '../chain/contract';
import { beginWith } from '../app/Start';
import { LIMITS, ink } from '../config';
import { SAMPLE_CLOSINGS } from '../lib/sample';
import { chars, longQuote } from '../lib/text';
import type { Club } from '../lib/types';
import { BookSearch } from '../ui/BookSearch';
import { Chip, Dialog, Link, Spine } from '../ui/bits';
import { Fern, type FernHandle } from '../ui/Fern';
import { Icon } from '../ui/icons';
import { OpenSlip, SealedSlip } from '../ui/Slip';

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);
const art = (n: string) => `${import.meta.env.BASE_URL}art/${n}.jpg`;
const HERO = [
  { name: 'Ana', color: 1, text: 'Fezziwig spent a few pounds and they remember it for life.', page: 38 },
  { name: 'Tom', color: 2, text: 'Belle doesn’t shout. She just lets him go. That’s worse.', page: 42 },
  { name: 'Ines', color: 3, text: 'I’d have begged for one more minute at the party.', page: 45 },
];
const TYPED = 'He was a lonely kid first. I’d forgotten that.';

export function Home() {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      let gone = false; const splits: SplitText[] = [];
      document.fonts.ready.then(() => { if (gone) return;
        gsap.utils.toArray<HTMLElement>('[data-lines]').forEach((el) => {
          splits.push(SplitText.create(el, { type: 'lines', mask: 'lines', linesClass: 'line', autoSplit: true, onSplit: (s) => gsap.from(s.lines, { yPercent: 105, duration: 0.95, ease: 'power4.out', stagger: 0.09, scrollTrigger: el.closest('.hero') ? undefined : { trigger: el, start: 'top 86%', once: true } }) }));
        });
        ScrollTrigger.refresh();
      });
      // The collage slides apart behind the page as you leave the hero.
      gsap.utils.toArray<HTMLElement>('.hero [data-drift]').forEach((el) => gsap.to(el, { y: () => +el.dataset.drift! * innerHeight, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: 0.6 } }));
      gsap.from('.hero-art > [data-drift]', { scale: 1.04, y: 90, opacity: 0, duration: 1.2, stagger: 0.12, ease: 'power3.out', clearProps: 'scale' });
      gsap.utils.toArray<HTMLElement>('.when-shot img, .try-art img').forEach((el) => gsap.fromTo(el, { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } }));
      gsap.from('.late-row .leaf', { scale: 0, transformOrigin: '0% 50%', duration: 0.7, stagger: 0.05, ease: 'back.out(2)', scrollTrigger: { trigger: '.late-row', start: 'top 85%', once: true } });
      // Spines have a CSS hover transition. Left on, it would fight this and leave books sunk in the shelf.
      gsap.fromTo('.shelf .board > *', { y: 130, opacity: 0, rotation: 5, transition: 'none' }, { y: 0, opacity: 1, rotation: 0, duration: 0.8, stagger: 0.07, ease: 'back.out(1.3)', clearProps: 'transform,opacity,transition', scrollTrigger: { trigger: '.shelf .board', start: 'top 82%', once: true } });
      gsap.from('.when-shot .rise', { y: 70, opacity: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: '.when-shot', start: 'top 70%', once: true } });
      return () => { gone = true; splits.forEach((s) => s.revert()); };
    });
  }, { scope: root });
  return <main className="home" ref={root}><Rail /><Hero /><Try /><Late /><When /><Shelf /><Faq /><Reading /></main>;
}

/** Fern as the page's bookmark: she slides down the edge and uncurls as you read. */
function Rail() {
  const [p, setP] = useState(0), el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = () => { const max = document.documentElement.scrollHeight - innerHeight - 900, v = Math.max(0, Math.min(1, scrollY / Math.max(1, max))); el.current?.style.setProperty('--p', String(v)); el.current?.classList.toggle('is-on', scrollY > innerHeight * 0.7 && scrollY < max); setP(Math.round(v * 20) * 5); };
    f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f);
  }, []);
  return <div className="rail" ref={el} aria-hidden="true"><Fern open={p} happy={p > 80} follow /></div>;
}

function Hero() {
  const [fresh, setFresh] = useState<Club | null>(null), root = useRef<HTMLElement>(null), [step, setStep] = useState(0);
  useEffect(() => { if (deployed) latest(0, 1).then((c) => setFresh(c[0] ?? null)).catch(() => {}); }, []);
  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: reduce)', () => setStep(3));
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const el = root.current!.querySelector('.typed')!, o = { n: 0 }; el.textContent = '';
      gsap.timeline({ delay: 0.9 }).to(o, { n: TYPED.length, duration: 2.1, ease: 'none', onUpdate: () => { el.textContent = TYPED.slice(0, Math.round(o.n)); } })
        .add(() => setStep(1), '+=0.45').add(() => setStep(2), '+=0.55').add(() => setStep(3), '+=0.55');
      return () => { el.textContent = TYPED; };
    });
  }, { scope: root });
  useGSAP(() => { if (step) gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => { gsap.from(`.hero-slips > :nth-child(${step})`, { rotationX: -90, rotation: step % 2 ? 10 : -10, y: -20, transformOrigin: '50% 0%', transformPerspective: 700, duration: 0.9, ease: 'back.out(1.6)', clearProps: 'transform' }); }); }, { scope: root, dependencies: [step] });
  return <section className="hero" ref={root}>
    <div className="hero-words">
      <Link className="news" to={fresh ? `/c/${fresh.id}` : '/c/sample'}><b>New</b><span>{fresh ? `${fresh.title} just started on-chain` : 'Try the sample club, no wallet needed'}</span><Icon n="arrow" size={16} /></Link>
      <h1 data-lines>The book club that happens in the margins</h1>
      <p>One note per chapter.<br />Write yours, then read theirs.</p>
      <Link to="/app/new" className="pill pill-olive pill-huge">Start a club <Icon n="arrow" /></Link>
    </div>
    <div className="hero-art">
      <img className="art-van" data-drift="-0.1" src={art('arlesienne')} alt="" />
      <img className="art-corot" data-drift="0.12" src={art('corot')} alt="A woman reading in a field, painted by Camille Corot" />
      <div className="art-ferns" data-drift="-0.2" />
      <div className="hero-page" data-drift="0"><Fern open={74} happy={step === 3} className="hero-fern" follow />
        <div className="paper"><h3>A Christmas Carol</h3><p className="chips"><Chip icon="book">Chapter 2</Chip><Chip icon="people">4</Chip></p>
          <p className="hero-ask">What stayed with you?</p><p className="hero-note"><span className="typed">{TYPED}</span><i className="caret" /></p>
          <span className="folio">45</span></div>
        <div className="hero-slips">{HERO.map((s, i) => (step > i ? <OpenSlip key={`o${s.name}`} i={i} {...s} /> : <SealedSlip key={`s${s.name}`} i={i} name={s.name} color={s.color} />))}</div></div>
    </div>
  </section>;
}

function Try() {
  const [text, setText] = useState(''), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null), fern = useRef<FernHandle>(null);
  const quote = longQuote(text), over = chars(text) > LIMITS.note;
  useGSAP(() => { if (open) { fern.current?.cheer(); gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => { gsap.from('.slip-open', { rotationX: -88, rotation: (i) => (i % 2 ? 9 : -9), y: -24, opacity: 0, transformOrigin: '50% 0%', transformPerspective: 700, duration: 0.95, ease: 'back.out(1.5)', stagger: 0.17, clearProps: 'transform,opacity' }); }); } }, { scope: box, dependencies: [open] });
  return <section className="try" id="how"><div className="wrap">
    <header className="split"><h2 data-lines>Write first.<br />Then peek.</h2><p>Everyone’s notes stay folded until you leave your own. You read what you thought before you read what they thought. Have a go with chapter 1.</p></header>
    <div className="try-bed" ref={box}><div className="try-art"><img src={art('tokikaze')} alt="A woman reading a letter, painted by Fuhiken Tokikaze" loading="lazy" /></div>
      <form className="paper try-page" onSubmit={(e) => { e.preventDefault(); if (text.trim() && !quote && !over) setOpen(true); }}>
        <h3>Chapter 1</h3><p className="chips"><Chip icon="book">A Christmas Carol</Chip></p><p className="hint">Scrooge meets the ghost of his old partner, and tells him he’s probably indigestion.</p>
        {open ? <p className="hero-note">{text}</p> : <><textarea aria-label="Your note for chapter 1" rows={3} value={text} placeholder="What stayed with you?" onChange={(e) => setText(e.target.value)} />
          <p className={`note-help ${quote || over ? 'field-error' : ''}`}><span>{quote ? 'Say it in your own words.' : ''}</span><span>{chars(text)} / {LIMITS.note}</span></p></>}
        <div className="row">{open ? <><Link to="/c/sample" className="pill pill-olive">Carry on in the sample club <Icon n="arrow" /></Link><button type="button" className="pill pill-ghost" onClick={() => { setOpen(false); setText(''); }}>Fold them again</button></>
          : <><button className="pill pill-olive" disabled={!text.trim() || quote || over}>Leave my note</button><button type="button" className="textlink" onClick={() => { setText('I’m just reading along.'); setOpen(true); }}><Icon n="book" size={16} />I’m just reading along</button></>}</div>
        <Fern open={open ? 100 : 16 + Math.min(40, chars(text))} happy={open} ref={fern} className="try-fern" follow />
      </form>
      <div className="slips">{[['Ana', 1, 'He has a ghost in the doorway and he blames his dinner.', 14], ['Tom', 2, 'The clerk’s fire is one coal. That told me everything.', 5], ['Ines', 3, 'Marley scared me less than Scrooge did.', 19]].map(([n, c, t, p], i) => (open ? <OpenSlip key={`o${n}`} i={i} name={n as string} color={c as number} text={t} page={p as number} /> : <SealedSlip key={`s${n}`} i={i} name={n as string} color={c as number} />))}</div>
    </div>
    <ul className="rules"><li><Icon n="fold" size={34} /><span><b>Folded until you write.</b> You only see a name and an ink.</span></li><li><Icon n="book" size={34} /><span><b>No spoilers.</b> Chapters ahead of you stay shut.</span></li><li><Icon n="pen" size={34} /><span><b>280 characters.</b> Your words, and short quotes only.</span></li></ul>
  </div></section>;
}

const LATE = ['Right on time.', 'A week late.', 'Two weeks late.', 'Three weeks late.', 'Four weeks late.', 'Five weeks late.'];
function Late() {
  const [late, setLate] = useState(3), club = 12, you = club - late * 2;
  return <section className="late"><div className="wrap">
    <h2 data-lines>For the slow readers</h2>
    <div className="late-row" style={{ '--n': 12 } as CSSProperties}>{Array.from({ length: 12 }, (_, i) => <span key={i} className={i < you ? 'is-read' : ''}><svg className="leaf" viewBox="0 0 30 16"><path d="M1 8C7 0 19-1 29 8 19 17 7 16 1 8Z" /></svg></span>)}
      <b className="late-you" style={{ '--at': you } as CSSProperties}>you</b><b className="late-club" style={{ '--at': club } as CSSProperties}>the club</b></div>
    <div className="late-foot"><p><b>{LATE[late]}</b> {late ? 'Every chapter still takes your note, and nobody sees a warning about it.' : 'Lovely. It makes no difference to anyone.'}</p>
      <label>How late are you?<input type="range" min={0} max={5} value={late} onChange={(e) => setLate(+e.target.value)} aria-valuetext={LATE[late]} /></label></div>
  </div></section>;
}

const WHEN = [
  { tab: 'Before you meet', title: 'Leave a note', body: 'One per chapter, whenever you get to it. The page number is optional and so is being clever.', art: 'bonvin', alt: 'A woman reading by a window, by François Bonvin' },
  { tab: 'Around the table', title: 'Bring three questions', body: 'AI reads the notes, finds where you disagree, and gives you three things to talk about. Each one points to the notes behind it.', art: 'vermeer-imitator', alt: 'A young woman reading, by an imitator of Johannes Vermeer' },
  { tab: 'When it’s done', title: 'Write a closing line', body: 'Everyone gets one last line. Then the book closes and moves to your club’s shelf, on BOT Chain, for good.', art: 'neer', alt: 'The Reader, by Eglon van der Neer' },
];
function When() {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    const tabs = gsap.utils.toArray<HTMLElement>('.when-tabs a');
    gsap.utils.toArray<HTMLElement>('.when-item').forEach((el, i) => ScrollTrigger.create({ trigger: el, start: 'top 55%', end: 'bottom 55%', onUpdate: (s) => tabs[i].style.setProperty('--fill', String(s.progress)), onToggle: (s) => tabs[i].classList.toggle('is-on', s.isActive) }));
  }, { scope: root });
  return <section className="when" ref={root}><div className="wrap when-grid">
    <div className="when-tabs">{WHEN.map((w, i) => <a key={w.tab} href={`#when-${i}`} onClick={(e) => { e.preventDefault(); document.getElementById(`when-${i}`)?.scrollIntoView({ block: 'center' }); }}>{w.tab}</a>)}</div>
    <div><h2 data-lines>Before, during and after the meet-up</h2>
      {WHEN.map((w, i) => <article className="when-item" id={`when-${i}`} key={w.tab}><h3>{w.title}</h3><p>{w.body}</p>
        <div className={`when-shot shot-${i}`}><img src={art(w.art)} alt={w.alt} loading="lazy" />
          {i === 0 && <div className="paper rise"><h3>Chapter 3</h3><p className="hero-ask">What stayed with you?</p><p className="hero-note" style={{ color: ink(1) }}>The Cratchits praise the pudding and nobody says it’s small.<i className="caret" /></p><span className="note-help"><span /><span>60 / 280</span></span></div>}
          {i === 1 && <div className="rise shot-q"><div className="shot-pair"><OpenSlip i={0} name="Tom" color={2} text="Bob drinks to Scrooge’s health. I couldn’t have." /><OpenSlip i={1} name="Ana" color={1} text="They praise the pudding and nobody says it’s small." /></div><p>What does your family never say out loud at the table?</p></div>}
          {i === 2 && <div className="rise shot-end"><Spine title="A Christmas Carol" author="Charles Dickens" chapters={5} /><Spine title="Middlemarch" author="George Eliot" chapters={40} /><Fern open={100} happy /></div>}
        </div></article>)}</div>
  </div></section>;
}

function Shelf() {
  const [books, setBooks] = useState<Club[]>([]), [pick, setPick] = useState<Club | 'sample' | null>(null), [lines, setLines] = useState<{ name: string; ink: number; closing: string }[] | null>(null);
  useEffect(() => { if (deployed) finished(0, 14).then(setBooks).catch(() => {}); }, []);
  const show = (c: Club | 'sample') => { setPick(c); setLines(c === 'sample' ? SAMPLE_CLOSINGS : null); if (c !== 'sample') membersOf(c.id).then((m) => setLines(m.filter((x) => x.closing))).catch(() => setLines([])); };
  return <section className="shelf" id="shelf"><div className="wrap">
    <header className="split"><h2 data-lines>Books that got finished</h2><p>{books.length ? 'Pull one out to read what everyone wrote on the last page.' : 'The first finished book will stand here. Until then there’s a sample to pull out.'}</p></header>
    <div className="board">{books.map((b) => <Spine key={b.id} title={b.title} author={b.author} chapters={b.chapters} onClick={() => show(b)} />)}
      {!books.length && <Spine title="A Christmas Carol" author="Charles Dickens" chapters={5} onClick={() => show('sample')} />}
      {books.length < 7 && ['yours?', '', '', 'or yours', ''].slice(books.length ? 2 : 0).map((t, i) => <Spine key={i} title={t} author={String(i)} chapters={[24, 9, 36, 14, 28][i]} ghost />)}
      <Fern open={100} follow /></div>
  </div>
    <Dialog open={!!pick} onClose={() => setPick(null)} label="Closing lines" className="dialog-book">
      <h2>{pick === 'sample' ? 'A Christmas Carol' : pick?.title}</h2><p className="hint">{pick === 'sample' ? 'Charles Dickens. A sample book with made-up readers.' : pick?.author}</p>
      {!lines ? <p aria-busy="true">Turning to the last page…</p> : <ul className="closings">{lines.map((l) => <li key={l.name + l.closing}><p style={{ color: ink(l.ink) }}>{l.closing}</p><span>{l.name}</span></li>)}</ul>}
      {pick && pick !== 'sample' && <Link className="pill pill-olive" to={`/c/${pick.id}`}>Open the club</Link>}
    </Dialog></section>;
}

const FAQ = [
  ['Are my notes private?', 'No. The site folds them until somebody has written their own, but they’re stored on BOT Chain, where anyone can read them, for good. Please don’t write anything private.'],
  ['Does AI read the book?', 'No, only your notes, with nicknames and without wallet addresses. It’s told not to add anything about the book that your notes don’t mention.'],
  ['Can we write in any language?', 'Yes. 280 characters is 280 characters in every script, and the questions come back in the language most of you wrote in.'],
  ['What does it cost?', 'Just gas, paid in BOT, each time you start, join, write or react. There’s no token and nothing to buy.'],
  ['What if somebody writes something horrible?', 'The person who started the club can hide a note on the site. It can’t be deleted from the chain.'],
  ['What happens if I fall behind?', 'Nothing. The dates are a guide. You can leave notes late, even after the club has finished.'],
];
function Faq() {
  return <section className="faq" id="faq"><h2 data-lines>Fair questions</h2><div>{FAQ.map(([q, a], i) => <details key={q} name="faq" open={i === 0}><summary>{q}<i /></summary><p>{a}</p></details>)}</div></section>;
}

function Reading() {
  return <section className="reading"><div className="reading-ferns" aria-hidden="true" /><div className="wrap"><h2 data-lines>What are you reading?</h2>
    <BookSearch dark onPick={(b) => beginWith({ title: b.title.slice(0, LIMITS.title), author: b.author.slice(0, LIMITS.author), bookRef: b.key })} onManual={(title) => beginWith({ title })} /><p>Pick a book and you’re halfway to a club.</p></div></section>;
}
