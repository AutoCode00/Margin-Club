/** Small per-browser conveniences. Storage can be missing or full, so nothing here may throw. */
export function recall<T>(key: string, fallback: T): T {
  try { const v = localStorage.getItem(`mc:${key}`); return v === null ? fallback : (JSON.parse(v) as T); } catch { return fallback; }
}
export function keep(key: string, value: unknown) {
  try { value === null ? localStorage.removeItem(`mc:${key}`) : localStorage.setItem(`mc:${key}`, JSON.stringify(value)); } catch { /* private mode */ }
}
