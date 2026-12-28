// A very small writer for the .riv runtime format (major version 7).
// Property and type keys come from rive-runtime/include/rive/generated.
const U = 'uint', F = 'float', S = 'string', C = 'color', B = 'bool';
const P = {
  name: [4, S], parentId: [5, U], width: [7, F], height: [8, F], x: [13, F], y: [14, F],
  rotation: [15, F], scaleX: [16, F], scaleY: [17, F], opacity: [18, F],
  pw: [20, F], ph: [21, F], ox: [123, F], oy: [124, F], radius: [31, F],
  vx: [24, F], vy: [25, F], inRot: [84, F], inDist: [85, F], outRot: [86, F], outDist: [87, F],
  closed: [32, B], color: [37, C], thickness: [47, F], cap: [48, U],
  animName: [55, S], fps: [56, U], duration: [57, U], loop: [59, U],
  objectId: [51, U], propertyKey: [53, U], frame: [67, U], interp: [68, U], interpId: [69, U], value: [70, F],
  x1: [63, F], y1: [64, F], x2: [65, F], y2: [66, F],
  smName: [138, S], numValue: [140, F], boolValue: [141, B],
  animationId: [149, U], stateTo: [151, U], flags: [152, U], mix: [158, U], exitTime: [160, U],
  inputId: [155, U], op: [156, U], blendInput: [167, U], blendAnim: [165, U], blendValue: [166, F],
};
export const T = {
  Backboard: 23, Artboard: 1, Node: 2, Shape: 3, Ellipse: 4, Rect: 7, Path: 16, Cubic: 6, Straight: 5,
  Fill: 20, Stroke: 24, Solid: 18, Ease: 28, Animation: 31, KeyedObject: 25, KeyedProperty: 26, KeyDouble: 30,
  Machine: 53, Number: 56, Bool: 59, Trigger: 58, Layer: 57, Entry: 63, Any: 62, Exit: 64, AnimState: 61,
  Blend1D: 76, BlendAnim: 75, Transition: 65, OnTrigger: 68, OnBool: 71,
};
export class Riv {
  bytes = [0x52, 0x49, 0x56, 0x45, 7, 0, 0, 0]; // "RIVE", 7.0, file id 0, empty property table
  uint(n) { do { let b = n & 127; n >>>= 7; this.bytes.push(n ? b | 128 : b); } while (n); }
  object(type, props = {}) {
    this.uint(type);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined) continue;
      const [key, kind] = P[k] ?? (() => { throw new Error(`unknown property ${k}`); })();
      this.uint(key);
      if (kind === U) this.uint(v);
      else if (kind === B) this.bytes.push(v ? 1 : 0);
      else if (kind === S) { const b = Buffer.from(v); this.uint(b.length); this.bytes.push(...b); }
      else { const b = Buffer.alloc(4); kind === F ? b.writeFloatLE(v) : b.writeUInt32LE(v >>> 0); this.bytes.push(...b); }
    }
    this.bytes.push(0);
  }
  buffer() { return Buffer.from(this.bytes); }
}
export const KEY = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, v[0]]));
