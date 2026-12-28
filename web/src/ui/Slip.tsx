import type { CSSProperties, ReactNode } from 'react';
import { ink } from '../config';

const TILT = [-1.6, 1.1, -0.7, 1.8, -1.2, 0.6];
export const slipStyle = (i: number, color: number) => ({ '--ink': ink(color), '--tilt': `${TILT[i % TILT.length]}deg`, '--drop': `${[0, 26, 8, 34, 14, 22][i % 6]}px`, '--in': `${[-34, -14, -46, -22, -40, -10][i % 6]}px` }) as CSSProperties;

/** A folded slip shows a first name and an ink colour, and nothing else. */
export function SealedSlip({ i, name, color, onClick }: { i: number; name: string; color: number; onClick?(): void }) {
  const inner = <><span className="slip-name">{name}</span><i className="slip-flap" /></>;
  return onClick ? <button type="button" className="slip slip-sealed" style={slipStyle(i, color)} onClick={onClick} aria-label={`Sealed note from ${name}`}>{inner}</button>
    : <div className="slip slip-sealed" style={slipStyle(i, color)}>{inner}</div>;
}
export function OpenSlip({ i, name, color, text, page, children, className = '', id }: { i: number; name: string; color: number; text: ReactNode; page?: number; children?: ReactNode; className?: string; id?: string }) {
  return <article className={`slip slip-open ${className}`} style={slipStyle(i, color)} id={id}>
    <p className="slip-text">{text}</p>
    <footer><span className="slip-name">{name}</span>{!!page && <span className="slip-page">p. {page}</span>}</footer>
    {children}
  </article>;
}
