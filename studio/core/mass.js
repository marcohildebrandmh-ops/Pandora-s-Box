// Target vs actual: derive shrinkage and contour offset from measured prints and correct the next one
const cl = (x, a, b) => Math.max(a, Math.min(b, x)),
  mean = (L) => L.reduce((s, v) => s + v, 0) / L.length;
export const NEUTRAL = { s: 1, z: 1, xy: 0, g: 1, t: 1, n: 0 };
// Run: soll [x,y,z] target, ist [x,y,z] actual (null = not measured), k = correction already active, gs/gi grams, ts/ti seconds
export function ausgleich(L) {
  const R = L.slice(-8);
  if (!R.length) return null;
  const P = [],
    Z = [],
    Gg = [],
    Tt = [];
  for (const r of R) {
    const k = r.k || NEUTRAL;
    for (const a of [0, 1]) if (r.ist[a] > 0) P.push([r.soll[a] * k.s + 2 * k.xy, r.ist[a]]);
    if (r.ist[2] > 0) Z.push(r.ist[2] / (r.soll[2] * k.z));
    if (r.gi > 0 && r.gs > 0) Gg.push(r.gi / (r.gs / k.g));
    if (r.ti > 0 && r.ts > 0) Tt.push(r.ti / (r.ts / k.t));
  }
  let a = 1,
    b = 0;
  if (P.length) {
    const c = P.map((p) => p[0]),
      mx = Math.max(...c),
      mn = Math.min(...c),
      mc = mean(c),
      mi = mean(P.map((p) => p[1]));
    if (mx / mn >= 1.6 && mx - mn >= 20) {
      let u = 0,
        v = 0;
      for (const [x, y] of P) {
        u += (x - mc) * (y - mi);
        v += (x - mc) ** 2;
      }
      a = cl(u / v, 0.97, 1.03);
      b = mi - a * mc;
    } else if (mc < 60) b = mi - mc;
    else a = cl(mi / mc, 0.97, 1.03);
    b = cl(b, -0.8, 0.8);
  }
  const f = (x, n) => +x.toFixed(n);
  return {
    s: f(1 / a, 5),
    z: f(1 / (Z.length ? cl(mean(Z), 0.97, 1.03) : 1), 5),
    xy: f(-b / a / 2, 3),
    g: f(Gg.length ? cl(mean(Gg), 0.7, 1.4) : 1, 3),
    t: f(Tt.length ? cl(mean(Tt), 0.5, 2) : 1, 3),
    n: R.length,
  };
}
// Spot measuring errors: off by more than 4 % and more than 0.8 mm
export const auffaellig = (soll, ist) =>
  ist.map((v, i) => (v > 0 && Math.abs(v - soll[i]) > Math.max(0.8, soll[i] * 0.04) ? i : -1)).filter((i) => i >= 0);
export const skaliere = (pos, k) => {
  if (!k || (k.s === 1 && k.z === 1)) return pos;
  const p = new Float32Array(pos.length);
  for (let i = 0; i < p.length; i += 3) {
    p[i] = pos[i] * k.s;
    p[i + 1] = pos[i + 1] * k.s;
    p[i + 2] = pos[i + 2] * k.z;
  }
  return p;
};
// Calibration angle: two different lengths separate shrinkage from contour offset
export function messwinkel(L = 100, B = 50, H = 20, w = 12) {
  const Q = [
      [0, 0],
      [L, 0],
      [L, w],
      [w, w],
      [w, B],
      [0, B],
    ],
    pos = [],
    idx = [];
  for (const z of [0, H]) for (const [x, y] of Q) pos.push(x, y, z);
  for (const [a, b, c] of [
    [3, 4, 5],
    [3, 5, 0],
    [3, 0, 1],
    [3, 1, 2],
  ]) {
    idx.push(a, c, b, a + 6, b + 6, c + 6);
  }
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    idx.push(i, j, j + 6, i, j + 6, i + 6);
  }
  return { pos: Float32Array.from(pos), idx: Uint32Array.from(idx) };
}
