import { isAddress } from 'ethers';
import { useEffect, useState } from 'react';
import { clubsOf, explain, membersOf } from '../chain/contract';
import { ink } from '../config';
import { sampleSource } from '../lib/sample';
import { plural, same, short } from '../lib/text';
import type { Club, Member } from '../lib/types';
import { Link, Spine } from '../ui/bits';
import { Fern } from '../ui/Fern';

/** Every book one reader has finished, with the line they closed it with. */
export function ShelfPage({ who }: { who: string }) {
  const [books, setBooks] = useState<{ club: Club; me: Member }[] | null>(null), [error, setError] = useState('');
  const sample = who === 'you', valid = sample || isAddress(who);
  useEffect(() => {
    if (!valid) return;
    setBooks(null); setError('');
    (sample ? sampleSource.load('sample').then((b) => [{ club: b.club, me: b.members.find((m) => m.address === 'you') }])
      : clubsOf(who).then((l) => Promise.all(l.map(async (club) => ({ club, me: (await membersOf(club.id)).find((m) => same(m.address, who)) })))))
      .then((l) => setBooks((l as { club: Club; me: Member }[]).filter((x) => x.me?.closing))).catch((e) => setError(explain(e).message));
  }, [who, sample, valid]);
  if (!valid) return <main className="wrap lost"><Fern open={12} /><h1>That isn’t a wallet address.</h1><Link to="/app" className="pill pill-olive">See all clubs</Link></main>;
  const name = books?.at(-1)?.me.name;
  return <main className="wrap shelf-page"><h1>{name ? `${name}’s shelf` : 'A shelf'}</h1><p className="hint">{sample ? 'From the sample club, saved only in this browser' : short(who)}{!!books?.length && `. ${plural(books.length, 'finished book')}.`}</p>
    {error ? <div className="empty"><p>{error}</p></div> : !books ? <p aria-busy="true">Dusting…</p>
      : !books.length ? <div className="empty"><Fern open={20} follow /><div><h3>Nothing here yet</h3><p>A book lands on the shelf once its closing line is written.</p><Link to="/app" className="pill pill-olive">Find a club</Link></div></div>
        : <><div className="board">{books.map(({ club }) => <Link key={club.id} to={`/c/${club.id}`} aria-label={club.title}><Spine title={club.title} author={club.author} chapters={club.chapters} /></Link>)}<Fern open={100} happy follow /></div>
          <ul className="closings">{books.map(({ club, me }) => <li key={club.id}><p style={{ color: ink(me.ink) }}>{me.closing}</p><Link to={`/c/${club.id}`}>{club.title}</Link></li>)}</ul></>}
  </main>;
}
