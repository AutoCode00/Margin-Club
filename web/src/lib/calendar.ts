import type { Club } from './types';
import { weeks } from './text';

/** One all-day entry per week of reading, written with ics.js (loaded only when asked for). */
export async function downloadCalendar(club: Club, url: string) {
  const { createEvents } = await import('ics');
  const { value, error } = createEvents(weeks(club.startsOn, club.chapters, club.pace).map((w) => {
    const d = new Date(w.starts * 1000);
    return { start: [d.getFullYear(), d.getMonth() + 1, d.getDate()] as [number, number, number], duration: { days: 1 }, title: `${club.title}: ${w.from === w.to ? `chapter ${w.from}` : `chapters ${w.from} to ${w.to}`}`, description: 'A guide, not a deadline. Leave one note per chapter.', url };
  }));
  if (error || !value) throw error;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([value], { type: 'text/calendar' }));
  a.download = `${club.title.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase()}.ics`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
