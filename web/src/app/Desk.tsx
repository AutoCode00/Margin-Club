import { useEffect, useState } from 'react';
import { clubsOf, deployed, explain, latest } from '../chain/contract';
import type { Club } from '../lib/types';
import { plural } from '../lib/text';
import { useWallet } from '../lib/wallet';
import { Link, Spine } from '../ui/bits';
import { Fern } from '../ui/Fern';
import { Icon } from '../ui/icons';

function ClubRow({ c }: { c: Club }) {
  return <Link to={`/c/${c.id}`} className="club-row"><Spine title={c.title} author={c.author} chapters={c.chapters} className="spine-mini" />
    <span><b>{c.title}</b><small>{c.author || 'Author not given'}</small></span>
    <span className="club-meta">{plural(c.members, 'reader')}<small>{c.closed ? 'Finished' : c.finishers ? `${c.finishers} finished` : plural(c.chapters, 'chapter')}</small></span><Icon n="arrow" /></Link>;
}

export function Desk() {
  const { address } = useWallet();
  const [all, setAll] = useState<Club[] | null>(null), [mine, setMine] = useState<Club[]>([]), [error, setError] = useState(''), [more, setMore] = useState(false), [again, setAgain] = useState(0);
  useEffect(() => {
    if (!deployed) { setAll([]); return; }
    setError(''); latest(0, 12).then((c) => { setAll(c); setMore(c.length === 12); }).catch((e) => setError(explain(e).message));
  }, [again]);
  useEffect(() => { setMine([]); if (deployed && address) clubsOf(address).then((c) => setMine(c.reverse())).catch(() => {}); }, [address, again]);
  const others = all?.filter((c) => !mine.some((m) => m.id === c.id)) ?? null;
  return <main className="desk wrap">
    <header className="desk-head"><h1>Clubs</h1><Link to="/app/new" className="pill pill-olive pill-big">Start a club <Icon n="arrow" /></Link></header>
    {!!mine.length && <section><h2>Yours</h2><div className="club-list">{mine.map((c) => <ClubRow key={c.id} c={c} />)}</div></section>}
    <section><h2>{mine.length ? 'Other clubs' : 'On BOT Chain'}</h2>
      {error ? <div className="empty"><p>{error}</p><button className="pill pill-ghost" onClick={() => setAgain((n) => n + 1)}>Try again</button></div>
        : all === null ? <div className="club-list" aria-busy="true">{[0, 1, 2].map((i) => <div className="club-row skeleton" key={i} />)}</div>
          : others!.length || more ? <><div className="club-list">{others!.map((c) => <ClubRow key={c.id} c={c} />)}</div>{more && <button className="pill pill-ghost" onClick={() => void latest(all!.length, 12).then((c) => { setAll([...all!, ...c]); setMore(c.length === 12); }).catch((e) => setError(explain(e).message))}>Show older clubs</button>}</>
            : mine.length ? <p className="hint">Nobody else has started a club yet. Send your link to somebody.</p>
            : <div className="empty"><Fern open={18} follow /><div><h3>{deployed ? 'No clubs yet' : 'The library opens soon'}</h3><p>{deployed ? 'The first one on the shelf could be yours.' : 'The contract isn’t on BOT Chain mainnet yet, so clubs can’t be started today. The sample club works in full.'}</p></div></div>}
    </section>
    <section className="sample-strip"><div><h2>Just looking?</h2><p>The sample club is reading <i>A Christmas Carol</i>. Its readers are made up, it needs no wallet, and what you write stays in this browser.</p></div><Link to="/c/sample" className="pill pill-dark pill-big">Open the sample club <Icon n="arrow" /></Link></section>
  </main>;
}
