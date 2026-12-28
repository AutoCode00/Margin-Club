export interface Club { id: string; starter: string; title: string; author: string; bookRef: string; chapters: number; startsOn: number; pace: number; members: number; closed: boolean; finishers: number }
export interface Member { address: string; name: string; ink: number; closing: string; furthest: number }
export interface Note { index: number; by: string; text: string; page: number; at: number; same: number; newView: number; hidden: boolean; reacted: boolean }
export interface Bundle { club: Club; members: Member[]; counts: number[] }
export interface Question { question: string; why: string; notes: { chapter: number; index: number }[] }
export type Answer = { status: 'ok'; questions: Question[]; sample?: boolean } | { status: 'few'; count: number };
export interface StartInput { title: string; author: string; bookRef: string; chapters: number; startsOn: number; pace: number; name: string; ink: number }
export type Progress = (stage: 'wallet' | 'mining') => void;

/** Everything a club page needs, whether the club lives on BOT Chain or only in this browser. */
export interface Source {
  sample: boolean;
  load(id: string): Promise<Bundle>;
  notes(id: string, chapter: number, me: string): Promise<Note[]>;
  join(id: string, name: string, ink: number, p: Progress): Promise<void>;
  leaveNote(id: string, chapter: number, text: string, page: number, p: Progress): Promise<void>;
  react(id: string, chapter: number, index: number, same: boolean, p: Progress): Promise<void>;
  hide(id: string, chapter: number, index: number, hidden: boolean, p: Progress): Promise<void>;
  finish(id: string, closing: string, p: Progress): Promise<void>;
  close(id: string, p: Progress): Promise<void>;
  questions(id: string, chapters: number[]): Promise<Answer>;
}
