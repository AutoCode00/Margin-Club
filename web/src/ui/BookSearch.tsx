import { useEffect, useId, useRef, useState } from 'react';
import { searchBooks, type Book } from '../lib/books';
import { Icon } from './icons';

export function BookSearch({ onPick, onManual, initial = '', autoFocus, dark }: { onPick(b: Book): void; onManual(title: string): void; initial?: string; autoFocus?: boolean; dark?: boolean }) {
  const [q, setQ] = useState(initial), [list, setList] = useState<Book[]>([]), [at, setAt] = useState(-1);
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'down'>('idle');
  const id = useId(), box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(!!initial);
  useEffect(() => {
    const t = q.trim(); setAt(-1);
    if (t.length < 2) { setList([]); setState('idle'); return; }
    const c = new AbortController(); setState('busy');
    const timer = setTimeout(() => searchBooks(t, c.signal).then((b) => { setList(b); setState('done'); }).catch((e) => { if (e.name !== 'AbortError') { setList([]); setState('down'); } }), 320);
    return () => { clearTimeout(timer); c.abort(); };
  }, [q]);
  const rows = list.length + (state === 'done' || state === 'down' ? 1 : 0);
  const choose = (i: number) => { setOpen(false); if (list[i]) onPick(list[i]); else onManual(q.trim()); };
  return <div className={`search ${dark ? 'search-dark' : ''}`} ref={box} onBlur={(e) => { if (!box.current?.contains(e.relatedTarget)) setOpen(false); }}>
    <label className="search-box"><Icon n="search" size={22} />
      <input id={`${id}-q`} value={q} autoFocus={autoFocus} placeholder="A title, in any language" aria-label="Search for a book by title" role="combobox" aria-expanded={open && rows > 0} aria-controls={`${id}-l`} aria-activedescendant={at >= 0 ? `${id}-${at}` : undefined} autoComplete="off" maxLength={120}
        onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAt((a) => Math.min(rows - 1, a + 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => Math.max(0, a - 1)); }
          if (e.key === 'Escape') setOpen(false);
          if (e.key === 'Enter' && q.trim()) { e.preventDefault(); if (at >= 0) choose(at); else if (list.length) choose(0); else onManual(q.trim()); }
        }} />
      {state === 'busy' && <i className="spinner" />}</label>
    {open && rows > 0 && <ul className="search-list" id={`${id}-l`} role="listbox">
      {list.map((b, i) => <li key={b.key} id={`${id}-${i}`} role="option" aria-selected={at === i} onPointerEnter={() => setAt(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(i)}><b>{b.title}</b><span>{[b.author, b.year].filter(Boolean).join(', ')}</span></li>)}
      <li id={`${id}-${list.length}`} role="option" aria-selected={at === list.length} className="search-manual" onPointerEnter={() => setAt(list.length)} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(list.length)}>
        <b>{state === 'down' ? 'Open Library isn’t answering' : list.length ? 'Not the one?' : 'We couldn’t find that book'}</b><span>Type the title and author yourself</span></li>
    </ul>}
  </div>;
}
