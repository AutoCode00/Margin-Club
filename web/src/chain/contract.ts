import { Contract, Interface, JsonRpcProvider, Network, isError, type ContractTransactionResponse, type Signer } from 'ethers';
import abi from './abi.json';
import { CHAIN, CONTRACT, WORKER } from '../config';
import type { Answer, Bundle, Club, Member, Note, Progress, Source, StartInput } from '../lib/types';

const network = Network.from(CHAIN.id);
const provider = new JsonRpcProvider(CHAIN.rpc, network, { staticNetwork: network, batchMaxCount: 20 });
const iface = new Interface(abi);
const live = CONTRACT ? new Contract(CONTRACT, abi, provider) : null;
export const deployed = !!live;

export class NotOpenYet extends Error { constructor() { super('The contract is not on BOT Chain yet.'); } }
const contract = () => { if (!live) throw new NotOpenYet(); return live; };

const club = (id: bigint | string, c: any): Club => ({ id: String(id), starter: c.starter, title: c.title, author: c.author, bookRef: c.bookRef, chapters: Number(c.chapters), startsOn: Number(c.startsOn), pace: Number(c.pace), members: Number(c.members), closed: c.closed, finishers: Number(c.finishers) });

export const latest = async (skip = 0, limit = 12) => { const r = await contract().latest(skip, limit); return r.ids.map((id: bigint, i: number) => club(id, r.page[i])) as Club[]; };
export const finished = async (skip = 0, limit = 24) => { const r = await contract().finishedClubs(skip, limit); return r.ids.map((id: bigint, i: number) => club(id, r.page[i])) as Club[]; };
export const stats = async () => { const [clubs, notes, books] = await contract().stats(); return { clubs: Number(clubs), notes: Number(notes), books: Number(books) }; };
export const clubsOf = async (who: string) => { const ids: bigint[] = await contract().clubsOf(who); return Promise.all(ids.map(async (id) => club(id, await contract().getClub(id)))); };
export const membersOf = async (id: string): Promise<Member[]> => { const r = await contract().membersOf(id); return r.who.map((a: string, i: number) => { const m = r.members[i]; return { address: a, name: m.name, ink: Number(m.ink), closing: m.closing, furthest: Number(m.furthest) }; }); };

const REASONS: Record<string, string> = {
  NoSuchClub: 'There is no club here.', NoSuchChapter: 'That chapter isn’t in this book.', NoSuchNote: 'That note isn’t there any more.',
  BadLength: 'That text is empty or too long.', ClubIsClosed: 'This club has finished and isn’t taking new members.', ClubIsFull: 'This club is full: 30 readers.',
  AlreadyJoined: 'You’re already in this club.', NotAMember: 'Join the club first.', NotTheStarter: 'Only the person who started the club can do that.',
  AlreadyWrote: 'You’ve already left your note for this chapter.', AlreadyReacted: 'You’ve already reacted to this note.', OwnNote: 'That one’s yours.',
  AlreadyFinished: 'You’ve already written your closing line.', LastChapterNeedsANote: 'Leave a note in the last chapter first.',
};
export class TxError extends Error { constructor(message: string, public rejected = false) { super(message); } }
export function explain(e: unknown): TxError {
  if (e instanceof TxError) return e;
  if (e instanceof NotOpenYet) return new TxError(e.message);
  if (isError(e, 'ACTION_REJECTED')) return new TxError('You closed the wallet request. Nothing was sent.', true);
  const any = e as any;
  const data = any?.data ?? any?.info?.error?.data?.data ?? any?.info?.error?.data ?? any?.error?.data;
  if (typeof data === 'string' && data.length >= 10) { try { const n = iface.parseError(data)?.name; if (n && REASONS[n]) return new TxError(REASONS[n]); } catch { /* unknown error */ } }
  if (any?.revert?.name && REASONS[any.revert.name]) return new TxError(REASONS[any.revert.name]);
  if (isError(e, 'INSUFFICIENT_FUNDS') || /insufficient funds/i.test(any?.message ?? '')) return new TxError('Not enough BOT in this wallet to pay for gas.');
  if (any?.code === -32002) return new TxError('MetaMask already has a request open. Have a look there.');
  return new TxError('That didn’t reach BOT Chain. Try again in a moment.');
}

type GetSigner = () => Promise<Signer>;
async function send(getSigner: GetSigner, p: Progress, call: (c: Contract) => Promise<ContractTransactionResponse>) {
  try {
    contract();
    p('wallet');
    const signer = await getSigner();
    const tx = await call(new Contract(CONTRACT, abi, signer));
    p('mining');
    const receipt = await tx.wait();
    if (!receipt || receipt.status !== 1) throw new TxError('BOT Chain turned that transaction down.');
    return receipt;
  } catch (e) { throw explain(e); }
}

export async function startClub(getSigner: GetSigner, i: StartInput, p: Progress): Promise<string> {
  const receipt = await send(getSigner, p, (c) => c.start(i.title, i.author, i.bookRef, i.chapters, i.startsOn, i.pace, i.name, i.ink));
  for (const log of receipt.logs) { const parsed = iface.parseLog(log); if (parsed?.name === 'Started') return String(parsed.args.id); }
  throw new TxError('The club started, but its number didn’t come back. Look for it under your clubs.');
}

export function chainSource(getSigner: GetSigner): Source {
  return {
    sample: false,
    async load(id): Promise<Bundle> {
      const [c, members, counts] = await Promise.all([contract().getClub(id), membersOf(id), contract().noteCounts(id)]);
      return { club: club(id, c), members, counts: counts.map(Number) };
    },
    async notes(id, chapter, me): Promise<Note[]> {
      const [list, mine] = await Promise.all([contract().notesOf(id, chapter), me ? contract().reactedOf(id, chapter, me) : []]);
      return list.map((n: any, index: number) => ({ index, by: n.by, text: n.text, page: Number(n.page), at: Number(n.at), same: Number(n.same), newView: Number(n.newView), hidden: n.hidden, reacted: !!mine[index] }));
    },
    join: async (id, name, ink, p) => { await send(getSigner, p, (c) => c.join(id, name, ink)); },
    leaveNote: async (id, ch, text, page, p) => { await send(getSigner, p, (c) => c.leaveNote(id, ch, text, page)); },
    react: async (id, ch, i, same, p) => { await send(getSigner, p, (c) => c.react(id, ch, i, same)); },
    hide: async (id, ch, i, hidden, p) => { await send(getSigner, p, (c) => c.hideNote(id, ch, i, hidden)); },
    finish: async (id, closing, p) => { await send(getSigner, p, (c) => c.finish(id, closing)); },
    close: async (id, p) => { await send(getSigner, p, (c) => c.closeClub(id)); },
    async questions(id, chapters): Promise<Answer> {
      if (!WORKER) throw new Error('no worker');
      const r = await fetch(`${WORKER}/margin/questions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ club: Number(id), chapters }), signal: AbortSignal.timeout(60_000) });
      if (!r.ok) throw new Error(`worker ${r.status}`);
      return r.json();
    },
  };
}
