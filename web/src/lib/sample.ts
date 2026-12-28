import { keep, recall } from './memory';
import type { Bundle, Note, Source } from './types';

/** A club that lives only in this browser, so anyone can try the whole thing without a wallet.
 *  The readers and their notes are made up. The site says so wherever it appears. */
export const ME = 'you';
const N = (by: string, text: string, page: number, same: number, newView: number) => ({ by, text, page, same, newView });
const BOOK: Record<number, ReturnType<typeof N>[]> = {
  1: [N('ana', 'He has a ghost in the doorway and he blames his dinner.', 14, 2, 0), N('tom', 'The clerk’s fire is one coal. That told me everything.', 5, 1, 0), N('ines', 'Marley scared me less than Scrooge did.', 19, 0, 2)],
  2: [N('ana', 'Fezziwig spent a few pounds and they remember it for life.', 38, 2, 0), N('tom', 'Belle doesn’t shout. She just lets him go. That’s worse.', 42, 1, 1), N('ines', 'He begs the ghost to stop. I’d have begged for one more minute at the party.', 45, 0, 2)],
  3: [N('ana', 'The Cratchits praise the pudding and nobody says it’s small.', 61, 2, 0), N('tom', 'Bob drinks to Scrooge’s health. I couldn’t have.', 63, 1, 1), N('ines', 'I liked this ghost and I think we weren’t supposed to trust him.', 70, 0, 1)],
  4: [N('ana', 'They laugh about him and sell his curtains.', 82, 1, 0), N('ines', 'He knows whose grave it is long before he asks.', 90, 1, 0)],
  5: [N('ines', 'He’s so happy he can’t work out how to shave.', 97, 1, 0)],
};
const PEOPLE = [{ address: 'ana', name: 'Ana', ink: 1, furthest: 4 }, { address: 'tom', name: 'Tom', ink: 2, furthest: 3 }, { address: 'ines', name: 'Ines', ink: 3, furthest: 5 }];
export const SAMPLE_CLOSINGS = [
  { name: 'Ana', ink: 1, closing: 'I called my old boss. He’s fine.' },
  { name: 'Tom', ink: 2, closing: 'It’s about fear, and I had it filed under Christmas.' },
  { name: 'Ines', ink: 3, closing: 'Next year I’m reading it aloud.' },
];
const QUESTIONS: Record<number, { question: string; why: string; notes: { chapter: number; index: number }[] }[]> = {
  1: [{ question: 'Who was more frightening in chapter 1, Marley or Scrooge, and when did you decide?', why: 'Ines found Scrooge scarier; Ana laughed at him.', notes: [{ chapter: 1, index: 2 }, { chapter: 1, index: 0 }] },
    { question: 'What small detail told you the most about someone in this book?', why: 'Tom stopped at one piece of coal.', notes: [{ chapter: 1, index: 1 }] },
    { question: 'When you don’t want to believe something, what do you blame it on?', why: 'Ana noticed the excuse about dinner.', notes: [{ chapter: 1, index: 0 }] }],
  2: [{ question: 'Belle lets him go without raising her voice. Would a fight have changed him?', why: 'Tom says calm is worse, and not everyone agreed.', notes: [{ chapter: 2, index: 1 }] },
    { question: 'Would you ask the ghost to stop, or to stay a minute longer?', why: 'Ines would have stayed; two of you never saw it that way.', notes: [{ chapter: 2, index: 2 }] },
    { question: 'What has somebody done for you that cost little and lasted?', why: 'Ana’s note on Fezziwig got the most agreement.', notes: [{ chapter: 2, index: 0 }] }],
  3: [{ question: 'Could you drink to the health of someone who treats you the way Scrooge treats Bob?', why: 'Tom couldn’t, and one of you disagreed.', notes: [{ chapter: 3, index: 1 }] },
    { question: 'Did you trust the second ghost?', why: 'Ines liked him and still had doubts.', notes: [{ chapter: 3, index: 2 }] },
    { question: 'What does your family never say out loud at the table?', why: 'Ana noticed nobody mentions the size of the pudding.', notes: [{ chapter: 3, index: 0 }] }],
};

interface Saved { joined?: { name: string; ink: number }; notes: Record<number, { text: string; page: number; at: number }>; reacted: Record<string, boolean>; hidden: Record<string, boolean>; closing?: string }
const EMPTY: Saved = { notes: {}, reacted: {}, hidden: {} };
const get = () => ({ ...EMPTY, ...recall<Saved>('sample', EMPTY) });
const put = (f: (s: Saved) => void) => { const s = structuredClone(get()); f(s); keep('sample', s); };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const began = () => { const k = recall<number>('sample:start', 0) || Math.floor(Date.now() / 1000) - 9 * 86400; keep('sample:start', k); return k; };
export const resetSample = () => { keep('sample', null); keep('read:sample', null); keep('along:sample', null); };

function notesFor(ch: number): Note[] {
  const s = get(), start = began();
  const list: Note[] = (BOOK[ch] ?? []).map((n, index) => {
    const r = s.reacted[`${ch}:${index}`];
    return { ...n, index, at: start + (ch * 2 + index) * 40000, same: n.same + (r === true ? 1 : 0), newView: n.newView + (r === false ? 1 : 0), hidden: !!s.hidden[`${ch}:${index}`], reacted: r !== undefined };
  });
  const mine = s.notes[ch];
  if (mine) list.push({ index: list.length, by: ME, text: mine.text, page: mine.page, at: mine.at, same: 0, newView: 0, hidden: false, reacted: false });
  return list;
}

export const sampleSource: Source = {
  sample: true,
  async load(): Promise<Bundle> {
    const s = get(), mine = Object.keys(s.notes).map(Number);
    const members = PEOPLE.map((p) => ({ ...p, closing: s.closing ? SAMPLE_CLOSINGS.find((c) => c.name === p.name)!.closing : p.name === 'Ines' ? SAMPLE_CLOSINGS[2].closing : '' }));
    if (s.joined) members.push({ address: ME, ...s.joined, closing: s.closing ?? '', furthest: Math.max(0, ...mine) });
    return {
      club: { id: 'sample', starter: 'ana', title: 'A Christmas Carol', author: 'Charles Dickens', bookRef: '', chapters: 5, startsOn: began(), pace: 1, members: members.length, closed: !!s.closing, finishers: members.filter((m) => m.closing).length },
      members, counts: [1, 2, 3, 4, 5].map((c) => notesFor(c).length),
    };
  },
  notes: async (_id, ch) => notesFor(ch),
  async join(_id, name, ink) { await wait(350); put((s) => { s.joined = { name, ink }; }); },
  async leaveNote(_id, ch, text, page) { await wait(450); put((s) => { s.notes[ch] = { text, page, at: Math.floor(Date.now() / 1000) }; }); },
  async react(_id, ch, i, same) { put((s) => { s.reacted[`${ch}:${i}`] = same; }); },
  async hide(_id, ch, i, hidden) { put((s) => { s.hidden[`${ch}:${i}`] = hidden; }); },
  async finish(_id, closing) { await wait(400); put((s) => { s.closing = closing; }); },
  async close() { /* the sample club is never closed by hand */ },
  async questions(_id, chapters) {
    await wait(1500);
    const count = chapters.reduce((n, c) => n + notesFor(c).filter((x) => !x.hidden).length, 0);
    if (count < 3) return { status: 'few', count };
    const sets = chapters.map((c) => QUESTIONS[c]).filter(Boolean);
    if (!sets.length) return { status: 'few', count };
    const picked = sets.length === 1 ? sets[0] : [0, 1, 2].map((i) => sets[(sets.length - 1 + i) % sets.length][i % 3]);
    return { status: 'ok', questions: [...new Set(picked)].slice(0, 3), sample: true };
  },
};
