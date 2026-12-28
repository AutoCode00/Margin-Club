import '@fontsource/besley/400.css';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/caveat/600.css';
import './styles.css';
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { ClubPage } from './app/Club';
import { Desk } from './app/Desk';
import { ShelfPage } from './app/Shelf';
import { Start } from './app/Start';
import { usePath } from './lib/router';
import { WalletProvider } from './lib/wallet';
import { Footer } from './site/Footer';
import { Home } from './site/Home';
import { Privacy } from './site/Privacy';
import { Link } from './ui/bits';
import { Fern } from './ui/Fern';
import { Nav } from './ui/Nav';

function Page({ path }: { path: string }) {
  const [, a, b, c] = path.split('/');
  if (path === '/') return <Home />;
  if (a === 'app') return b === 'new' ? <Start /> : <Desk />;
  if (a === 'c' && (b === 'sample' || /^\d{1,9}$/.test(b ?? ''))) return <ClubPage key={b} id={b} meet={c === 'meet'} />;
  if (a === 's' && b) return <ShelfPage who={b} />;
  if (a === 'privacy') return <Privacy />;
  return <main className="wrap lost"><Fern open={10} follow /><h1>This page is missing from the book.</h1><Link to="/" className="pill pill-olive">Back to the start</Link></main>;
}
function App() {
  const path = usePath();
  useEffect(() => { document.title = path === '/' ? 'Margin Club: the book club in the margins' : 'Margin Club'; }, [path]);
  return <WalletProvider><a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.querySelector<HTMLElement>('main')?.focus(); }}>Skip to content</a><Nav /><Page path={path} /><Footer key={path === '/' ? 'h' : 'a'} /></WalletProvider>;
}
createRoot(document.getElementById('root')!).render(<App />);
