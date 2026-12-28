import { useSyncExternalStore } from 'react';

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '').replace(/^\.$/, '');
/** Preview builds are served from an unknown folder, so they route on "#c-sample" instead of "/c/sample". */
const HASH = import.meta.env.VITE_ROUTER === 'hash';

const read = () => {
  if (HASH) return '/' + location.hash.slice(1).replace(/-/g, '/');
  const p = location.pathname;
  return (p.startsWith(BASE) ? p.slice(BASE.length) : p).replace(/\/+$/, '') || '/';
};
let listeners: (() => void)[] = [];
const tell = () => listeners.forEach((l) => l());
addEventListener('popstate', tell);
addEventListener('hashchange', tell);

export const href = (to: string) => (HASH ? `#${to.split(/[?#]/)[0].slice(1).replace(/\//g, '-')}` : BASE + to);
export const absolute = (to: string) => new URL(href(to), location.href).href;
export function go(to: string) {
  const [path, anchor] = to.split('#');
  if (path !== read()) { history.pushState(null, '', href(path)); tell(); scrollTo({ top: 0, behavior: 'instant' }); }
  if (anchor) requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })));
}
export const usePath = () => useSyncExternalStore((l) => { listeners.push(l); return () => { listeners = listeners.filter((x) => x !== l); }; }, read);
