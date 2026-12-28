import { useEffect, useRef, useState } from 'react';
import { CHAIN, LINKS } from '../config';
import { usePath } from '../lib/router';
import { short } from '../lib/text';
import { useWallet } from '../lib/wallet';
import { Copy, Dialog, Link } from './bits';
import { Icon, Logo } from './icons';

export function WalletButton() {
  const w = useWallet(), [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!open) return; const f = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as Node)) setOpen(false); }; addEventListener('pointerdown', f); addEventListener('keydown', f); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', f); }; }, [open]);
  if (w.wrongNetwork) return <button className="pill pill-warn" onClick={() => void w.switchChain().catch(() => {})}>Switch to {CHAIN.name}</button>;
  if (!w.address) return <><button className="pill pill-line" disabled={w.busy} onClick={() => void w.connect().catch(() => {})}>{w.busy ? 'Check your wallet…' : 'Connect wallet'}</button><WalletNotice /></>;
  return <div className="wallet" ref={box}>
    <button className="pill pill-line" aria-expanded={open} onClick={() => setOpen(!open)}><i className="dot" />{short(w.address)}</button>
    {open && <div className="menu"><Link to={`/s/${w.address}`} onClick={() => setOpen(false)}><Icon n="shelf" />My shelf</Link><Copy text={w.address} className="">Copy address</Copy><button onClick={() => { w.disconnect(); setOpen(false); }}><Icon n="close" size={16} />Disconnect</button></div>}
  </div>;
}

function WalletNotice() {
  const w = useWallet();
  return <Dialog open={!!w.error} onClose={w.clearError} label="Wallet">
    {w.error === 'install' ? <><h2>You’ll need MetaMask to write</h2><p>Reading clubs is open to everyone. Joining and leaving notes happens on BOT Chain, so it needs a wallet in this browser. On a phone, open this page inside the MetaMask app.</p>
      <div className="row"><a className="pill pill-olive" href={LINKS.metamask} target="_blank" rel="noreferrer">Get MetaMask <Icon n="out" size={16} /></a><Link className="pill pill-ghost" to="/c/sample" onClick={w.clearError}>Try the sample club</Link></div></>
      : <><h2>Not connected</h2><p>{w.error}</p><button className="pill pill-olive" onClick={() => void w.connect().catch(() => {})}>Try again</button></>}
  </Dialog>;
}

const LINKS_NAV = [['How it works', '/#how'], ['Clubs', '/app'], ['Shelf', '/#shelf'], ['FAQ', '/#faq']];
export function Nav() {
  const path = usePath(), [stuck, setStuck] = useState(false), [open, setOpen] = useState(false);
  useEffect(() => { const f = () => setStuck(scrollY > 40); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  useEffect(() => setOpen(false), [path]);
  return <header className={`nav ${stuck || open ? 'is-stuck' : ''}`}><div className="nav-in">
    <Link to="/" className="logo" aria-label="Margin Club, home"><Logo />Margin Club</Link>
    <nav aria-label="Main" className={open ? 'is-open' : ''}>{LINKS_NAV.map(([t, to]) => <Link key={t} to={to} onClick={() => setOpen(false)} aria-current={to === path ? 'page' : undefined}>{t}</Link>)}</nav>
    <div className="nav-side"><WalletButton /><Link to="/app/new" className="pill nav-start">Start a club</Link>
      <button className="round nav-menu" aria-label="Menu" aria-expanded={open} onClick={() => setOpen(!open)}><Icon n={open ? 'close' : 'menu'} size={22} /></button></div>
  </div></header>;
}
