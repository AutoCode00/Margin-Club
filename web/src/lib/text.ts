import { LIMITS } from '../config';

export const chars = (s: string) => [...s].length;
export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
export const same = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const PAIRS = [/"([^"]+)"/g, /“([^”]+)”/g, /„([^“”]+)[“”]/g, /«([^»]+)»/g, /»([^«]+)«/g, /「([^」]+)」/g, /『([^』]+)』/g];
/** True when a note contains a quotation longer than the limit. Languages written
 *  without spaces are counted by the character, three to a word. */
export function longQuote(s: string): boolean {
  return PAIRS.some((re) => [...s.matchAll(re)].some(([, q]) => {
    const dense = (q.match(/[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0e7f]/g) ?? []).length;
    return q.trim().split(/\s+/).filter(Boolean).length + dense / 3 > LIMITS.quoteWords;
  }));
}

export function hash(s: string): number {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return h >>> 0;
}

const DAY = 86400;
/** Which chapters fall in which week. Dates are a guide and nothing depends on them. */
export function weeks(startsOn: number, chapters: number, pace: number) {
  return Array.from({ length: Math.ceil(chapters / pace) }, (_, w) => ({
    from: w * pace + 1, to: Math.min(chapters, (w + 1) * pace), starts: startsOn + w * 7 * DAY, due: startsOn + (w * 7 + 6) * DAY,
  }));
}
export function chapterNow(startsOn: number, chapters: number, pace: number, now = Date.now() / 1000) {
  now += DAY / 2; // clubs start at noon, and the whole first day counts
  if (now < startsOn) return 0;
  return Math.min(chapters, (Math.floor((now - startsOn) / (7 * DAY)) + 1) * pace);
}
export const day = (sec: number) => new Date(sec * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
export const toDateInput = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fromDateInput = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Math.floor(new Date(y, m - 1, d, 12).getTime() / 1000); };
