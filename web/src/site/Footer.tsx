import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useRef, useState } from 'react';
import { deployed, stats } from '../chain/contract';
import { CHAIN, CONTRACT, LINKS } from '../config';
import botLogo from '../art/botchain-logo-dark.png';
import { short } from '../lib/text';
import { Copy, Link } from '../ui/bits';
import { Fern } from '../ui/Fern';
import { Icon } from '../ui/icons';

gsap.registerPlugin(ScrollTrigger, useGSAP);
const TOC: [string, string, boolean?][] = [['Start a club', '/app/new'], ['Clubs', '/app'], ['Shelf', '/#shelf'], ['FAQ', '/#faq'], ['Privacy', '/privacy'], ['BOT Chain docs', LINKS.docs, true], ['Faucet', LINKS.faucet, true], ['Telegram', LINKS.telegram, true]];

export function Footer() {
  const root = useRef<HTMLElement>(null), [seen, setSeen] = useState(false);
  const [n, setN] = useState<{ clubs: number; notes: number; books: number } | null>(null);
  useEffect(() => { if (deployed) stats().then(setN).catch(() => {}); }, []);
  useGSAP(() => { ScrollTrigger.create({ trigger: root.current, start: 'top 70%', once: true, onEnter: () => setSeen(true) }); }, { scope: root });
  const today = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  return <footer className="foot" ref={root}><div className="foot-page">
    <div className="foot-top"><h2>The end.</h2>
      <nav aria-label="Contents"><ol className="toc">{TOC.map(([t, to, out]) => <li key={t}>{out ? <a href={to} target="_blank" rel="noreferrer"><span>{t}</span><i /><Icon n="out" size={16} /></a> : <Link to={to}><span>{t}</span><i /><Icon n="arrow" size={16} /></Link>}</li>)}</ol></nav></div>
    <Fern open={seen ? 100 : 8} happy={seen} className="foot-fern" follow />
    <section className="card" aria-label="Library card"><i className="card-hole" />
      <dl>
        <div className="card-kept"><dt>Kept at</dt><dd><a href={LINKS.chain} target="_blank" rel="noreferrer" aria-label="BOT Chain website"><img src={botLogo} alt="BOT Chain" width="219" height="48" /></a>{CONTRACT && <span className="stamp" aria-hidden="true">Kept on chain<b>{today}</b></span>}</dd></div>
        <div><dt>Shelf mark</dt><dd><span className="mark">MarginClub · {CONTRACT ? short(CONTRACT) : 'not deployed yet'}</span>{CONTRACT && <Copy text={CONTRACT} className="round-copy">Copy</Copy>}<a className="pill pill-olive" href={LINKS.contract} target="_blank" rel="noreferrer">View on explorer <Icon n="out" size={16} /></a></dd></div>
        <div><dt>Borrowed by</dt><dd className="borrowed">{([['clubs', n?.clubs], ['notes', n?.notes], ['finished books', n?.books]] as const).map(([k, v]) => <span key={k}><b>{v ?? '–'}</b>{k}</span>)}</dd></div>
      </dl></section>
    <Link to="/app/new" className="foot-slip">start the next one?</Link>
  </div>
    <p className="foot-base">© 2026 Margin Club · write in the margins<span>Runs on {CHAIN.name}. Paintings from The Met, public domain.</span></p>
  </footer>;
}
