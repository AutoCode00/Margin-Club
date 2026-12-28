export interface Book { key: string; title: string; author: string; year?: number }
/** Open Library search: free, no key. */
export async function searchBooks(q: string, signal: AbortSignal): Promise<Book[]> {
  const url = `https://openlibrary.org/search.json?${new URLSearchParams({ title: q, limit: '6', fields: 'key,title,author_name,first_publish_year' })}`;
  // A search that hangs must end in "type it yourself", not in a spinner.
  const r = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(7000)]) });
  if (!r.ok) throw new Error(String(r.status));
  const { docs } = await r.json();
  return docs.map((d: any) => ({ key: String(d.key).replace('/works/', ''), title: String(d.title), author: d.author_name?.[0] ?? '', year: d.first_publish_year }));
}
