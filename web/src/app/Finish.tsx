import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';
import { useRef } from 'react';
import type { Club } from '../lib/types';
import { Spine } from '../ui/bits';
import { Fern, type FernHandle } from '../ui/Fern';

gsap.registerPlugin(Flip, useGSAP);
/** The page closes into a spine, the spine slides onto the shelf, and Fern uncurls. */
export function FinishScene({ club, onDone }: { club: Club; onDone(): void }) {
  const root = useRef<HTMLDivElement>(null), fern = useRef<FernHandle>(null), btn = useRef<HTMLButtonElement>(null);
  useGSAP(() => {
    btn.current?.focus();
    const q = gsap.utils.selector(root), spine = q('.finish-book .spine')[0] as HTMLElement, slot = q('.finish-slot')[0] as HTMLElement;
    const shelf = q('.finish-shelf')[0] as HTMLElement;
    // The page has gone by now, so the shelf takes the middle of the room.
    const middle = () => { const r = shelf.getBoundingClientRect(); return innerWidth / 2 - (r.left + r.width / 2); };
    const settle = () => { const s = Flip.getState(spine); slot.append(spine); return s; };
    gsap.matchMedia().add({ motion: '(prefers-reduced-motion: no-preference)', still: '(prefers-reduced-motion: reduce)' }, (c) => {
      if (c.conditions!.still) { settle(); gsap.set(q('.finish-page'), { autoAlpha: 0 }); gsap.set(shelf, { x: middle() }); return; }
      gsap.timeline()
        .from(root.current, { opacity: 0, duration: 0.3 })
        .from(q('.finish-page'), { y: 60, opacity: 0, duration: 0.5, ease: 'power3.out' })
        .from(q('.finish-shelf'), { y: 80, opacity: 0, duration: 0.5 }, '<')
        .set(spine, { opacity: 0 }, 0)
        .to(q('.finish-page'), { rotationY: -86, transformPerspective: 1100, transformOrigin: '50% 50%', duration: 0.75, ease: 'power2.in' }, '+=0.35')
        .set(q('.finish-page'), { autoAlpha: 0 }).set(spine, { opacity: 1 })
        .add(() => { const s = settle(); Flip.from(s, { duration: 0.95, ease: 'power3.inOut', absolute: true, onComplete: () => { fern.current?.cheer(); gsap.to(shelf, { x: middle(), duration: 0.9, ease: 'power3.inOut' }); } }); }, '+=0.12')
        .from(q('.finish-words'), { y: 24, opacity: 0, duration: 0.6, ease: 'power3.out' }, '+=1');
    });
  }, { scope: root });
  return <div className="finish" ref={root} role="dialog" aria-modal="true" aria-label="Book finished">
    <div className="finish-stage"><div className="finish-book"><div className="finish-page"><span>{club.title}</span><b>The end.</b></div><Spine title={club.title} author={club.author} chapters={club.chapters} /></div>
      <div className="finish-shelf"><div className="finish-slot"><Spine title={club.title} author={club.author} chapters={club.chapters} ghost /></div><Fern open={100} happy ref={fern} /></div></div>
    <div className="finish-words"><h2>That’s a book finished.</h2><button ref={btn} className="pill pill-olive pill-big" onClick={onDone}>See my shelf</button></div>
  </div>;
}
