// Builds Fern: a pressed fern leaf rigged as a chain of joints.
//   node rive/build-fern.mjs  ->  public/fern.riv + src/art/fern-*.svg (still fallbacks)
//
// State machine "Fern"
//   open   number 0-100   0 = curled fiddlehead, 100 = fully uncurled
//   look   number 0-100   where the eyes point, 50 = straight ahead
//   happy  bool           a wider smile
//   cheer  trigger        hop and ruffle
import fs from 'node:fs';
import { Riv, T, KEY } from './riv.mjs';

const W = 320, H = 390, N = 18;
const STEM = 0xff4c5a14, LEAF = 0xff6f8420, LEAF2 = 0xff8ea338, HEAD = 0xff7d9229, WHITE = 0xffffffff, INK = 0xff292929, BLUSH = 0xffd9a35c;
const lerp = (a, b, t) => a + (b - a) * t, rad = (d) => (d * Math.PI) / 180;

// ---- rig description: plain tree, shared by the .riv writer and the SVG stills
const nodes = [];
const add = (parent, kind, props, extra = {}) => { const n = { kind, parent, props, id: nodes.length + 1, ...extra }; nodes.push(n); return n; };
const group = (parent, props = {}) => add(parent, 'Node', props);
const ellipse = (parent, w, h, color, props = {}) => { const s = add(parent, 'Shape', props); add(s, 'Ellipse', { pw: w, ph: h }); paint(s, color); return s; };
const paint = (s, color) => { const f = add(s, 'Fill', {}); add(f, 'Solid', { color }); };
const leafShape = (parent, L, fat, color, props) => {
  const s = add(parent, 'Shape', props), p = add(s, 'Path', { closed: true });
  add(p, 'Cubic', { vx: 0, vy: 0, inRot: rad(fat), inDist: L * 0.42, outRot: rad(-fat), outDist: L * 0.42 });
  add(p, 'Cubic', { vx: L, vy: 0, inRot: rad(180 + fat * 0.55), inDist: L * 0.4, outRot: rad(180 - fat * 0.55), outDist: L * 0.4 });
  paint(s, color);
  return s;
};

const root = group(null, { x: 150, y: 380 });
const body = group(root);
const joints = [], sways = [], leaves = [];
let at = body, face;
const curled = [], opened = [];
for (let i = 0; i < N; i++) {
  const t = i / (N - 1), len = lerp(21, 13, t), thick = lerp(10, 6.5, t);
  const joint = group(at, i ? { y: -at.len } : {});
  const sway = group(joint);
  joints.push(joint); sways.push(sway);
  curled.push(i < 4 ? [-9, -5, -2, 2][i] : lerp(9, 43, ((i - 4) / (N - 5)) ** 0.9));
  opened.push(-7 * (i === 0) + 2.6 * Math.cos((i / (N - 1)) * Math.PI * 1.5));
  const stem = add(sway, 'Shape', { y: -len / 2 });
  add(stem, 'Rect', { pw: thick, ph: len + thick, radius: thick / 2 }); paint(stem, STEM);
  if (i > 3 && i < N - 1) {
    const size = Math.sin(((i - 3) / (N - 3)) * Math.PI * 0.84 + 0.42) * 60;
    for (const side of [-1, 1]) {
      const hinge = group(sway, { x: side * thick * 0.2, y: -len * (side < 0 ? 0.62 : 0.38) });
      leafShape(hinge, size, 34, (i + (side > 0)) % 2 ? LEAF : LEAF2, {});
      leaves.push({ hinge, side, open: side < 0 ? 180 + 24 : -24, shut: side < 0 ? 180 + 62 : -62, i });
    }
  }
  if (i === N - 1) {
    const head = group(sway, { y: -len });
    ellipse(head, 50, 48, HEAD);
    leafShape(head, 26, 34, LEAF2, { x: -1, y: -19, rotation: rad(-78) });
    leafShape(head, 20, 34, LEAF, { x: 3, y: -19, rotation: rad(-38) });
    face = group(head);
  }
  sway.len = len; at = sway;
}
const eyes = [-10.5, 10.5].map((x) => { const e = group(face, { x, y: -3 }); ellipse(e, 16, 18, WHITE); const p = group(e); ellipse(p, 8.8, 10.4, INK); ellipse(p, 3, 3, WHITE, { x: 1.8, y: -2.4 }); return { e, p }; });
ellipse(face, 6, 3.6, BLUSH, { x: -16.5, y: 9.5 }); ellipse(face, 6, 3.6, BLUSH, { x: 16.5, y: 9.5 });
const mouth = add(face, 'Shape', { y: 9.5 });
{ const p = add(mouth, 'Path', { closed: true });
  add(p, 'Cubic', { vx: -5, vy: 0, inRot: rad(70), inDist: 5, outRot: rad(12), outDist: 3 });
  add(p, 'Cubic', { vx: 5, vy: 0, inRot: rad(168), inDist: 3, outRot: rad(110), outDist: 5 });
  paint(mouth, INK); }

// ---- animations: [node, property, [[frame, value], ...]]
const ease = nodes.length + 1; // the interpolator is written straight after the tree
const hold = (n, k, v) => [n, k, [[0, v]]];
const pose = (angles, leafKey, leafScale) => [
  ...joints.map((j, i) => hold(j, 'rotation', rad(angles[i]))),
  hold(face, 'rotation', -rad(angles.reduce((a, b) => a + b, 0)) + rad(leafKey === 'shut' ? 8 : 0)),
  ...leaves.flatMap((l) => [hold(l.hinge, 'rotation', rad(l[leafKey])), hold(l.hinge, 'scaleX', leafScale(l)), hold(l.hinge, 'scaleY', leafScale(l))]),
];
const animations = [
  ['curled', 60, 0, pose(curled, 'shut', (l) => lerp(0.6, 0.16, l.i / N))],
  ['opened', 60, 0, pose(opened, 'open', () => 1)],
  ['sway', 240, 1, sways.slice(1).map((s, i) => { const a = 0.25 + i * 0.05; const p = i * 3; return [s, 'rotation', [[0, rad(-a)], [100 + p, rad(a)], [240, rad(-a)]]]; })],
  ['blink', 270, 1, eyes.map(({ e }) => [e, 'scaleY', [[0, 1], [120, 1], [125, 0.08], [131, 1], [150, 1], [155, 0.08], [161, 1], [270, 1]]])],
  ['look-left', 60, 0, eyes.flatMap(({ p }) => [hold(p, 'x', -3)])],
  ['look-right', 60, 0, eyes.flatMap(({ p }) => [hold(p, 'x', 3)])],
  ['calm', 60, 0, [hold(mouth, 'scaleX', 0.72), hold(mouth, 'scaleY', 0.5)]],
  ['smile', 60, 0, [hold(mouth, 'scaleX', 1.25), hold(mouth, 'scaleY', 1.3)]],
  ['rest', 60, 0, [hold(body, 'y', 0), hold(body, 'scaleX', 1), hold(body, 'scaleY', 1), hold(body, 'rotation', 0)]],
  ['cheer', 66, 0, [
    [body, 'y', [[0, 0], [10, 0], [24, -20], [38, 0], [66, 0]]],
    [body, 'scaleY', [[0, 1], [10, 0.9], [22, 1.06], [38, 0.93], [50, 1.02], [66, 1]]],
    [body, 'scaleX', [[0, 1], [10, 1.08], [22, 0.95], [38, 1.06], [50, 0.99], [66, 1]]],
    [body, 'rotation', [[0, 0], [16, rad(-5)], [30, rad(5)], [44, rad(-3)], [66, 0]]],
  ]],
];
const A = Object.fromEntries(animations.map((a, i) => [a[0], i]));

const r = new Riv();
r.object(T.Backboard);
r.object(T.Artboard, { name: 'Fern', width: W, height: H });
// Rive paints the first drawable on top, so siblings go out in reverse of the SVG order.
const kids = (p) => nodes.filter((n) => n.parent === p);
const order = [];
(function walk(p) { for (const n of (!p || p.kind === 'Node' ? kids(p).reverse() : kids(p))) { order.push(n); walk(n); } })(null);
order.forEach((n, i) => { n.id = i + 1; });
for (const n of order) r.object(T[n.kind], { parentId: n.parent ? n.parent.id : 0, ...n.props });
r.object(T.Ease, { x1: 0.42, y1: 0, x2: 0.58, y2: 1 });
for (const [name, duration, loop, tracks] of animations) {
  r.object(T.Animation, { animName: name, fps: 60, duration, loop });
  for (const [n, prop, keys] of tracks) {
    r.object(T.KeyedObject, { objectId: n.id });
    r.object(T.KeyedProperty, { propertyKey: KEY[prop] });
    for (const [frame, value] of keys) r.object(T.KeyDouble, { frame, interp: 2, interpId: ease, value });
  }
}
r.object(T.Machine, { animName: 'Fern' });
r.object(T.Number, { smName: 'open', numValue: 100 });
r.object(T.Number, { smName: 'look', numValue: 50 });
r.object(T.Bool, { smName: 'happy', boolValue: false });
r.object(T.Trigger, { smName: 'cheer' });
const go = (stateTo, extra = {}) => r.object(T.Transition, { stateTo, ...extra });
const layer = (name, body) => { r.object(T.Layer, { smName: name }); r.object(T.Any); r.object(T.Entry); go(3); r.object(T.Exit); body(); };
const blend = (input, a, b) => () => { r.object(T.Blend1D, { blendInput: input }); r.object(T.BlendAnim, { blendAnim: A[a], blendValue: 0 }); r.object(T.BlendAnim, { blendAnim: A[b], blendValue: 100 }); };
layer('curl', blend(0, 'curled', 'opened'));
layer('eyes', blend(1, 'look-left', 'look-right'));
layer('sway', () => r.object(T.AnimState, { animationId: A.sway }));
layer('blink', () => r.object(T.AnimState, { animationId: A.blink }));
layer('mouth', () => {
  r.object(T.AnimState, { animationId: A.calm }); go(4, { mix: 220 }); r.object(T.OnBool, { inputId: 2, op: 0 });
  r.object(T.AnimState, { animationId: A.smile }); go(3, { mix: 220 }); r.object(T.OnBool, { inputId: 2, op: 1 });
});
layer('hop', () => {
  r.object(T.AnimState, { animationId: A.rest }); go(4); r.object(T.OnTrigger, { inputId: 3 });
  r.object(T.AnimState, { animationId: A.cheer }); go(3, { flags: 4 | 8, exitTime: 100 });
});
const url = (p) => new URL(p, import.meta.url);
fs.writeFileSync(url('../public/fern.riv'), r.buffer());

// ---- stills for reduced motion / no WebAssembly
const f = (n) => +n.toFixed(2), hex = (c) => '#' + (c & 0xffffff).toString(16).padStart(6, '0');
const still = (names) => {
  const over = new Map();
  for (const nm of names) for (const [n, k, keys] of animations[A[nm]][3]) over.set(n, { ...(over.get(n) ?? {}), [k]: keys[0][1] });
  const draw = (n) => {
    const p = { ...n.props, ...(over.get(n) ?? {}) }, ch = kids(n);
    if (n.kind === 'Node') return `<g${tf(p)}>${ch.map(draw).join('')}</g>`;
    const fill = hex(kids(ch.find((c) => c.kind === 'Fill'))[0].props.color), g = ch[0];
    if (g.kind === 'Ellipse') return `<ellipse${tf(p)} rx="${f(g.props.pw / 2)}" ry="${f(g.props.ph / 2)}" fill="${fill}"/>`;
    if (g.kind === 'Rect') return `<rect${tf(p)} x="${f(-g.props.pw / 2)}" y="${f(-g.props.ph / 2)}" width="${f(g.props.pw)}" height="${f(g.props.ph)}" rx="${f(g.props.radius)}" fill="${fill}"/>`;
    const [a, b] = kids(g).map((v) => v.props), pt = (v, k) => `${f(v.vx + Math.cos(v[k + 'Rot']) * v[k + 'Dist'])} ${f(v.vy + Math.sin(v[k + 'Rot']) * v[k + 'Dist'])}`;
    return `<path${tf(p)} d="M${a.vx} ${a.vy}C${pt(a, 'out')} ${pt(b, 'in')} ${f(b.vx)} ${b.vy}C${pt(b, 'out')} ${pt(a, 'in')} ${a.vx} ${a.vy}Z" fill="${fill}"/>`;
  };
  const tf = (p) => { const t = [];
    if (p.x || p.y) t.push(`translate(${f(p.x ?? 0)} ${f(p.y ?? 0)})`);
    if (p.rotation) t.push(`rotate(${f((p.rotation * 180) / Math.PI)})`);
    if ((p.scaleX ?? 1) !== 1 || (p.scaleY ?? 1) !== 1) t.push(`scale(${f(p.scaleX ?? 1)} ${f(p.scaleY ?? 1)})`);
    return t.length ? ` transform="${t.join('')}"` : ''; };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">${draw(root)}</svg>\n`;
};
fs.writeFileSync(url('../src/art/fern-open.svg'), still(['opened', 'smile']));
fs.writeFileSync(url('../src/art/fern-curled.svg'), still(['curled', 'calm']));
console.log('fern.riv', r.bytes.length, 'bytes,', order.length, 'objects');
