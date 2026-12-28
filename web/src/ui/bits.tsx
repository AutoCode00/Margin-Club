import { useEffect, useRef, useState, type AnchorHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import { explain } from '../chain/contract';
import { INKS, ink } from '../config';
import { go, href } from '../lib/router';
import { hash } from '../lib/text';
import type { Progress } from '../lib/types';
import { Icon } from './icons';

export function Link({ to, onClick, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a href={href(to)} {...rest} onClick={(e) => { onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(to); }} />;
}

export type TxState = { stage: 'idle' | 'wallet' | 'mining' | 'error'; message?: string };
/** One transaction at a time, with its state in words. Whatever was typed stays where it is. */
export function useTx() {
  const [state, set] = useState<TxState>({ stage: 'idle' });
  const busy = state.stage === 'wallet' || state.stage === 'mining';
  const run = async <T,>(job: (p: Progress) => Promise<T>): Promise<T | undefined> => {
    if (busy) return;
    set({ stage: 'wallet' });
    try { const r = await job((stage) => set({ stage })); set({ stage: 'idle' }); return r ?? (true as T); }
    catch (e) { set({ stage: 'error', message: explain(e).message }); }
  };
  return { state, busy, run, clear: () => set({ stage: 'idle' }) };
}
export function TxLine({ state, sample, kept }: { state: TxState; sample?: boolean; kept?: string }) {
  if (state.stage === 'idle') return null;
  if (state.stage === 'error') return <p className="tx tx-error" role="alert">{state.message}{kept && ` ${kept}`}</p>;
  return <p className="tx" role="status"><i className="spinner" />{sample ? 'Saving in this browser…' : state.stage === 'wallet' ? 'Confirm in your wallet…' : 'Writing to BOT Chain…'}</p>;
}

export function InkPicker({ value, onChange, taken = [] }: { value: number; onChange(i: number): void; taken?: number[] }) {
  return <fieldset className="inks"><legend>Your ink</legend>
    {INKS.map((k, i) => <label key={k.name} title={taken.includes(i) ? `${k.name}, already used here` : k.name}>
      <input type="radio" name="ink" checked={value === i} onChange={() => onChange(i)} aria-label={k.name} />
      <span style={{ '--ink': k.hex } as CSSProperties}>{taken.includes(i) && value !== i && <b />}</span></label>)}
    <em style={{ color: ink(value) }}>{INKS[value].name} it is.</em>
  </fieldset>;
}

export function Copy({ text, children, className = 'pill pill-ghost' }: { text: string; children: ReactNode; className?: string }) {
  const [done, setDone] = useState<'' | 'yes' | 'no'>('');
  return <button type="button" className={className} onClick={async () => { try { await navigator.clipboard.writeText(text); setDone('yes'); } catch { setDone('no'); } setTimeout(() => setDone(''), 1800); }}>
    <Icon n={done === 'yes' ? 'check' : 'copy'} size={16} /><span aria-live="polite">{done === 'yes' ? 'Copied' : done === 'no' ? 'Copy blocked' : children}</span></button>;
}

export function Dialog({ open, onClose, label, className = '', children }: { open: boolean; onClose(): void; label: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return <dialog ref={ref} className={`dialog ${className}`} aria-label={label} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
    {open && <div className="dialog-in"><button className="round dialog-x" onClick={onClose} aria-label="Close"><Icon n="close" /></button>{children}</div>}
  </dialog>;
}

const CLOTH = ['#5B6F00', '#7A3B69', '#2F5D8C', '#B4532A', '#1F6A5B', '#7A5A14', '#292929', '#8A2F3C'];
/** A spine drawn from the book itself: thicker for more chapters, height and cloth from the title. */
export function Spine({ title, author, chapters, onClick, ghost, className = '' }: { title: string; author: string; chapters: number; onClick?(): void; ghost?: boolean; className?: string }) {
  const h = hash(title + author), long = [...title].length, word = Math.max(...title.split(/\s+/).map((w) => w.length));
  const style = { '--cloth': CLOTH[h % CLOTH.length], '--w': `${46 + Math.min(chapters, 40) * 1.1}px`, '--h': `${262 + (h >> 4) % 62}px`, '--fs': long > 34 ? '14px' : long > 18 || word > 9 ? '17px' : '20px' } as CSSProperties;
  const kind = (h >> 9) % 3;
  const inner = ghost ? <span className="spine-title">{title}</span> : <><i className="spine-band" /><span className="spine-title">{title}</span><span className="spine-author">{author.split(' ').at(-1)}</span>
    <svg className="spine-curl" viewBox="0 0 20 26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M7 25C7 16 4 12 6 7c1.500-4 8-4.500 9.500 0 1.200 3.800-3 6-5.200 3.800-1.300-1.400 0-3.300 1.500-2.700" /></svg></>;
  const cls = `spine spine-${kind} ${ghost ? 'is-ghost' : ''} ${className}`;
  return onClick ? <button type="button" className={cls} style={style} onClick={onClick} aria-label={`${title} by ${author}. Read the closing lines`}>{inner}</button> : <span className={cls} style={style}>{inner}</span>;
}

export function Chip({ icon, children }: { icon: string; children: ReactNode }) { return <span className="chip"><Icon n={icon} size={15} />{children}</span>; }
