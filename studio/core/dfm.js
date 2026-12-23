// Manufacturability check on the triangle mesh: wall thickness by rays, overhangs, tool access, demoulding, dimensions.
import { CONFIG } from '../config.js';
// Search tree over the triangles of a part
export function baum(P, I) {
  const n = I.length / 3,
    C = new Float32Array(n * 3),
    B = new Float32Array(n * 6),
    O = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    O[i] = i;
    for (let a = 0; a < 3; a++) {
      const x = P[I[i * 3] * 3 + a],
        y = P[I[i * 3 + 1] * 3 + a],
        z = P[I[i * 3 + 2] * 3 + a];
      B[i * 6 + a] = Math.min(x, y, z);
      B[i * 6 + 3 + a] = Math.max(x, y, z);
      C[i * 3 + a] = (x + y + z) / 3;
    }
  }
  const N = [],
    bau = (s, e) => {
      const k = N.length,
        b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9],
        c = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
      N.push(null);
      for (let j = s; j < e; j++) {
        const i = O[j];
        for (let a = 0; a < 3; a++) {
          b[a] = Math.min(b[a], B[i * 6 + a]);
          b[a + 3] = Math.max(b[a + 3], B[i * 6 + 3 + a]);
          c[a] = Math.min(c[a], C[i * 3 + a]);
          c[a + 3] = Math.max(c[a + 3], C[i * 3 + a]);
        }
      }
      if (e - s <= 6) {
        N[k] = { b, s, e };
        return k;
      }
      const d = [0, 1, 2].map((a) => c[a + 3] - c[a]),
        ax = d.indexOf(Math.max(...d)),
        m = (c[ax] + c[ax + 3]) / 2;
      let l = s,
        r = e - 1;
      while (l <= r) {
        if (C[O[l] * 3 + ax] < m) l++;
        else {
          const t = O[l];
          O[l] = O[r];
          O[r--] = t;
        }
      }
      if (l === s || l === e) l = (s + e) >> 1;
      const L = bau(s, l),
        R = bau(l, e);
      N[k] = { b, L, R };
      return k;
    };
  if (n) bau(0, n);
  // nearest hit beyond tmin, returns [distance, triangle] or null; irgend: any hit will do
  const strahl = (o, d, tmin, irgend, passt) => {
    let best = Infinity,
      tr = -1;
    const iv = d.map((v) => 1 / (v || 1e-12)),
      S = [0];
    while (S.length) {
      const q = N[S.pop()];
      let t0 = tmin,
        t1 = best;
      for (let a = 0; a < 3; a++) {
        let u = (q.b[a] - o[a]) * iv[a],
          v = (q.b[a + 3] - o[a]) * iv[a];
        if (u > v) {
          const w = u;
          u = v;
          v = w;
        }
        if (u > t0) t0 = u;
        if (v < t1) t1 = v;
      }
      if (t0 > t1) continue;
      if (q.L !== undefined) {
        S.push(q.L, q.R);
        continue;
      }
      for (let j = q.s; j < q.e; j++) {
        const i = O[j],
          a = I[i * 3] * 3,
          b = I[i * 3 + 1] * 3,
          c = I[i * 3 + 2] * 3,
          e1x = P[b] - P[a],
          e1y = P[b + 1] - P[a + 1],
          e1z = P[b + 2] - P[a + 2],
          e2x = P[c] - P[a],
          e2y = P[c + 1] - P[a + 1],
          e2z = P[c + 2] - P[a + 2],
          hx = d[1] * e2z - d[2] * e2y,
          hy = d[2] * e2x - d[0] * e2z,
          hz = d[0] * e2y - d[1] * e2x,
          det = e1x * hx + e1y * hy + e1z * hz;
        if (Math.abs(det) < 1e-12) continue;
        const f = 1 / det,
          sx = o[0] - P[a],
          sy = o[1] - P[a + 1],
          sz = o[2] - P[a + 2],
          u = f * (sx * hx + sy * hy + sz * hz);
        if (u < -1e-6 || u > 1.000001) continue;
        const qx = sy * e1z - sz * e1y,
          qy = sz * e1x - sx * e1z,
          qz = sx * e1y - sy * e1x,
          v = f * (d[0] * qx + d[1] * qy + d[2] * qz);
        if (v < -1e-6 || u + v > 1.000001) continue;
        const t = f * (e2x * qx + e2y * qy + e2z * qz);
        if (t > tmin && t < best && (!passt || passt(i))) {
          best = t;
          tr = i;
          if (irgend) return [t, i];
        }
      }
    }
    return tr < 0 ? null : [best, tr];
  };
  return { strahl, C, n };
}
const zz = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647,
  AX = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
const normal = (P, I, i) => {
  const a = I[i * 3] * 3,
    b = I[i * 3 + 1] * 3,
    c = I[i * 3 + 2] * 3,
    x = P[b] - P[a],
    y = P[b + 1] - P[a + 1],
    z = P[b + 2] - P[a + 2],
    u = P[c] - P[a],
    v = P[c + 1] - P[a + 1],
    w = P[c + 2] - P[a + 2],
    n = [y * w - z * v, z * u - x * w, x * v - y * u],
    l = Math.hypot(...n);
  return l > 1e-12 ? [n[0] / l, n[1] / l, n[2] / l, l / 2] : null;
};
// Measure a mesh. max: number of sample points, spread by area
export function messe(P, I, max = 3000, saat = 4711) {
  const T = baum(P, I),
    n = T.n,
    r = zz(saat),
    kum = new Float64Array(n),
    sgn = volumeV(P, I) < 0 ? -1 : 1;
  let A = 0;
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < P.length; i++) {
    const a = i % 3;
    if (P[i] < lo[a]) lo[a] = P[i];
    if (P[i] > hi[a]) hi[a] = P[i];
  }
  for (let i = 0; i < n; i++) {
    const q = normal(P, I, i);
    A += q ? q[3] : 0;
    kum[i] = A;
  }
  const punkte = [],
    zug = [0, 0, 0, 0, 0, 0];
  let offen = 0,
    m = 0;
  for (let k = 0; k < max; k++) {
    const z = ((k + r()) / max) * A;
    let a = 0,
      b = n - 1;
    while (a < b) {
      const c = (a + b) >> 1;
      if (kum[c] < z) a = c + 1;
      else b = c;
    }
    const nn = normal(P, I, a);
    if (!nn) continue;
    let u = r(),
      v = r();
    if (u + v > 1) {
      u = 1 - u;
      v = 1 - v;
    }
    const i0 = I[a * 3] * 3,
      i1 = I[a * 3 + 1] * 3,
      i2 = I[a * 3 + 2] * 3,
      p = [0, 1, 2].map((q) => P[i0 + q] + (P[i1 + q] - P[i0 + q]) * u + (P[i2 + q] - P[i0 + q]) * v),
      N = nn.slice(0, 3).map((q) => q * sgn);
    m++;
    // Wall: the opposite face, which must really face the other way
    const t = T.strahl(
        p,
        N.map((q) => -q),
        1e-3,
      ),
      g = t && normal(P, I, t[1]),
      w = g && (g[0] * N[0] + g[1] * N[1] + g[2] * N[2]) * sgn < -0.5 ? t[0] : null;
    const frei = AX.map((d, q) => {
      const c = d[0] * N[0] + d[1] * N[1] + d[2] * N[2];
      if (c < -0.02) return false;
      const s = p.map((x, y) => x + N[y] * 0.02);
      return !T.strahl(s, d, 0.02, true);
    });
    frei.forEach((f, q) => {
      if (f) zug[q]++;
    });
    if (frei.some(Boolean)) offen++;
    punkte.push({ p, n: N, w, frei });
  }
  const W = punkte
      .filter((q) => q.w)
      .map((q) => q.w)
      .sort((a, b) => a - b),
    an = (q) => (W.length ? W[Math.min(W.length - 1, Math.floor(W.length * q))] : null);
  const paar = [0, 2, 4].map((q) => punkte.filter((z) => z.frei[q] || z.frei[q + 1]).length / m),
    bx = paar.indexOf(Math.max(...paar)) * 2,
    schr = punkte.filter((z) => Math.abs(z.n[bx / 2]) < Math.sin(Math.PI / 180)).length / m;
  return {
    punkte,
    W,
    dmin: an(0.01),
    d5: an(0.05),
    dmed: an(0.5),
    dmax: an(0.98),
    zugang: offen / m,
    form: paar[bx / 2],
    achse: 'XYZ'[bx / 2],
    steil: schr,
    lo,
    hi,
    size: hi.map((h, i) => h - lo[i]),
    vol: Math.abs(volumeV(P, I)),
    fl: A,
  };
}
function volumeV(p, x) {
  let v = 0;
  for (let i = 0; i < x.length; i += 3) {
    const a = x[i] * 3,
      b = x[i + 1] * 3,
      c = x[i + 2] * 3;
    v +=
      p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) -
      p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) +
      p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  return v / 6;
}
// Overhang as printed: share of the area facing down below the limit angle and not resting on the bed
export function ueberhang(P, I, grenz = 45) {
  let z0 = 1e9,
    A = 0,
    u = 0;
  for (let i = 2; i < P.length; i += 3) z0 = Math.min(z0, P[i]);
  const s = volumeV(P, I) < 0 ? -1 : 1,
    c = -Math.cos((grenz * Math.PI) / 180);
  for (let i = 0; i < I.length / 3; i++) {
    const n = normal(P, I, i);
    if (!n) continue;
    A += n[3];
    if (n[2] * s < c - 1e-6 && Math.min(P[I[i * 3] * 3 + 2], P[I[i * 3 + 1] * 3 + 2], P[I[i * 3 + 2] * 3 + 2]) > z0 + 0.3)
      u += n[3];
  }
  return A ? u / A : 0;
}
// Processes and their limits. Sources: Hubs (walls, tolerances, build volumes), Protolabs (injection moulding). Stricter value wins.
export const VERF = [
  {
    id: 'fdm',
    t: 'FDM',
    kurz: 'Filament printing',
    wand: 0.8,
    raum: [300, 320, 325],
    tol: (s) => Math.max(0.5, s * 0.005),
    haus: 'Print service with a large printer',
  },
  { id: 'sls', t: 'SLS', kurz: 'Nylon from powder', wand: 1, raum: [300, 300, 300], tol: (s) => Math.max(0.3, s * 0.003) },
  { id: 'mjf', t: 'MJF', kurz: 'Nylon from powder', wand: 1, raum: [380, 285, 380], tol: (s) => Math.max(0.3, s * 0.003) },
  { id: 'sla', t: 'SLA', kurz: 'Resin printing', wand: 1, raum: [145, 145, 175], tol: (s) => Math.max(0.3, s * 0.003) },
  {
    id: 'cnc',
    t: 'CNC',
    kurz: 'Milled aluminium',
    wand: 0.8,
    zugang: 1,
    tol: (s) => (s <= 6 ? 0.05 : s <= 30 ? 0.1 : s <= 120 ? 0.15 : s <= 400 ? 0.2 : 0.3),
  },
  { id: 'guss', t: 'Injection moulding', kurz: 'ABS', wand: 1.143, max: 3.556, raum: [751, 480, 203], form: 1, tol: () => 0.25 },
];
const EIN = /logo|line|text|pattern|stripe|window|mark/i,
  R = (v, n = 1) => v.toLocaleString(CONFIG.locale, { minimumFractionDigits: n, maximumFractionDigits: n }),
  pz = (v) => (v < 0.01 ? 'under 1 %' : Math.round(v * 100) + ' %');
export const passt = (s, raum) => {
  const a = [...s].sort((x, y) => y - x),
    b = [...raum].sort((x, y) => y - x);
  return a.every((v, i) => v <= b[i]);
};
// Measure a whole product; the print plates give the orientation for overhangs
export function analyse(m, max = 2400) {
  const T = m.parts.map((q) => {
      const r = messe(q.pos, q.idx, max);
      r.t = q.label || q.id;
      r.id = q.id;
      r.ein = EIN.test(r.t) && r.dmed !== null && r.dmed < 1.5;
      r.kaputt = r.W.length ? r.W.filter((w) => w < 0.05).length / r.W.length : 0;
      return r;
    }),
    pl = new Map();
  for (const p of m.plates || [])
    for (const q of p.parts) {
      const u = ueberhang(q.pos, q.idx);
      pl.set(q.id, Math.max(pl.get(q.id) || 0, u));
    }
  for (const r of T) r.ueber = pl.has(r.id) ? pl.get(r.id) : null;
  return T;
}
// Verdict per process: 0 fits, 1 needs a change, 2 not possible. Each statement names the measured value.
export function urteil(T, v) {
  const L = [],
    sag = (n, t, w) => L.push({ n, t, w }),
    K = T.filter((r) => !r.ein),
    E = T.filter((r) => r.ein);
  for (const r of K) {
    if (v.raum && !passt(r.size, v.raum))
      sag(2, r.t, `too big: ${r.size.map((s) => R(s, 0)).join(' × ')} mm, build volume ${v.raum.join(' × ')} mm`);
    const W = r.W.filter((w) => w >= 0.05);
    if (W.length) {
      const d = W.filter((w) => w < v.wand - 0.02).length / W.length;
      if (d > 0.01)
        sag(
          d > 0.3 ? 2 : 1,
          r.t,
          `wall ${R(W[Math.floor(W.length * 0.01)])} mm on ${pz(d)} of the area, minimum ${R(v.wand)} mm`,
        );
    }
    if (v.max) {
      const d = W.filter((w) => w > v.max).length / Math.max(1, W.length);
      if (d > 0.15) sag(1, r.t, `${pz(d)} of the area thicker than ${R(v.max)} mm, risk of sink marks`);
    }
    if (v.zugang && r.zugang < 0.97)
      sag(r.zugang < 0.8 ? 2 : 1, r.t, `the cutter cannot reach ${pz(1 - r.zugang)} of the area from any of the six directions`);
    if (v.form && r.form < 0.97) sag(r.form < 0.75 ? 2 : 1, r.t, `${pz(1 - r.form)} of the area gets stuck when demoulding`);
    if (v.form && r.steil > 0.1) sag(1, r.t, `${pz(r.steil)} of the area without draft, 2° is usual`);
    if (v.id === 'fdm' && r.ueber > 0.05) sag(1, r.t, `${pz(r.ueber)} of the area overhangs below 45°, needs supports`);
    if (r.kaputt > 0.03) sag(1, r.t, 'faces overlap in the model, merge them before sending');
  }
  if (E.length && v.id !== 'fdm')
    sag(1, E.map((r) => r.t).join(', '), 'a second colour as an inlay is not possible here, paint it or use one colour');
  return { n: L.reduce((a, q) => Math.max(a, q.n), 0), L: L.sort((a, b) => b.n - a.n) };
}
export const JA = ['fits', 'with changes', 'not like this'];
// Inspection: measured dimensions against the tolerance of the process
export const abnahme = (soll, ist, v) =>
  soll.map((s, i) =>
    ist[i] > 0 ? { s, i: ist[i], d: ist[i] - s, tol: v.tol(s), ok: Math.abs(ist[i] - s) <= v.tol(s) + 1e-9 } : null,
  );
