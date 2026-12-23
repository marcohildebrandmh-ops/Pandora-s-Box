// Slicer: contours -> walls, infill, top and bottom layers, supports, brim, time, weight, G-code
import ClipperLib from '../lib/clipper.js';
import { CONFIG } from '../config.js';
const C = ClipperLib,
  K = 1000,
  NZ = C.PolyFillType.pftNonZero;
export const TYPES = ['Outer wall', 'Inner wall', 'Infill', 'Top / bottom', 'Support', 'Skirt / brim', 'Ironing', 'Wipe tower'];
export const MATERIALS = {
  TPU: { q: 6, n: 'TPU 95A', d: 1.21, t: 225, bed: 45, v: 60, fan: 50, price: 19 },
  PETG: { q: 15, n: 'PETG', d: 1.27, t: 245, bed: 75, v: 150, fan: 40, price: 14 },
  PLA: { q: 21, n: 'PLA', d: 1.24, t: 215, bed: 60, v: 250, fan: 100, price: 17 },
  ABS: { q: 18, n: 'ABS', d: 1.05, t: 255, bed: 100, v: 200, fan: 10, price: 18 },
  ASA: { q: 18, n: 'ASA', d: 1.07, t: 255, bed: 100, v: 200, fan: 15, price: 24 },
};
export const PRINTER = { n: CONFIG.printer.name, bed: [260, 260, 260], vmax: 600, acc: 10000, nozzle: 0.4, tools: 4 };
export const DEF = {
  mat: 'PETG',
  layer: 0.2,
  layer1: 0.2,
  walls: 3,
  top: 4,
  bottom: 3,
  vase: false,
  seam: 'aligned',
  outerFirst: false,
  fuzzy: 0,
  xy: 0,
  foot: 0,
  infill: 15,
  pattern: 'gyroid',
  solid: 'lines',
  fillAngle: 45,
  overlap: 10,
  iron: false,
  ironFlow: 15,
  ironGap: 0.1,
  skirts: 0,
  skirtD: 6,
  brim: 0,
  brimGap: 0,
  support: false,
  angle: 50,
  supGap: 2.4,
  supXY: 0.45,
  supZ: 0.2,
  supIface: 2,
  supPlate: false,
  speed: 0,
  vOuter: 0,
  vInner: 0,
  vFill: 0,
  vSolid: 0,
  vSup: 0,
  v1: 40,
  vTravel: 300,
  acc: 6000,
  line: 0.42,
  wOuter: 0,
  wFill: 0,
  w1: 0,
  temp: 0,
  temp1: 0,
  bed: 0,
  bed1: 0,
  flow: 1,
  dia: 1.75,
  dens: 0,
  price: 0,
  maxQ: 0,
  fan: -1,
  fanOff: 2,
  slowT: 8,
  vMin: 15,
  retr: 0.6,
  retrV: 40,
  hop: 0.2,
  retrMin: 2,
  tower: true,
  purge: 60,
  towerW: 35,
  waste: 5,
  wallTime: 0.08,
  kw: 0.15,
  kwh: 0.37,
  startG: '',
  endG: '',
  toolG: '',
};
const VF = [0.5, 0.8, 1, 0.8, 1, 0.6, 0.15, 0.8];
const RND = 1 - Math.PI / 4; // rounded bead edges, calculated as in PrusaSlicer
export const area = (s, t, l) => {
  const h = l ? s.h : s.h1,
    w = !l && s.opt.w1 ? s.opt.w1 : s.W[t];
  return (w - h * RND) * h * s.opt.flow * (t === 6 ? s.opt.ironFlow / 100 : 1);
};
const speeds = (o, M) => {
  const v = o.speed || M.v,
    W = widths(o),
    q = o.maxQ || M.q || 15;
  return [o.vOuter, o.vInner, o.vFill, o.vSolid, o.vSup, 0, 0, 0].map((x, i) =>
    Math.min(x || v * VF[i], PRINTER.vmax, i === 6 ? 1e9 : q / (W[i] * o.layer)),
  );
};
const widths = (o) => {
  const w = o.line;
  return [o.wOuter || w, w, o.wFill || w, w, w, w, w, w];
};

const off = (ps, d, jt = C.JoinType.jtMiter) => {
  if (!ps.length) return [];
  const o = new C.ClipperOffset(2, 0.02 * K),
    r = new C.Paths();
  o.AddPaths(ps, jt, C.EndType.etClosedPolygon);
  o.Execute(r, d * K);
  return r;
};
const bool = (a, b, t) => {
  if (!a.length) return t === C.ClipType.ctUnion ? b : [];
  const c = new C.Clipper(),
    r = new C.Paths();
  c.AddPaths(a, C.PolyType.ptSubject, true);
  if (b.length) c.AddPaths(b, C.PolyType.ptClip, true);
  c.Execute(t, r, NZ, NZ);
  return r;
};
const diff = (a, b) => bool(a, b, C.ClipType.ctDifference),
  inter = (a, b) => (b.length ? bool(a, b, C.ClipType.ctIntersection) : []),
  uni = (a, b) => bool(a, b, C.ClipType.ctUnion);
const tidy = (ps, min = 0.4) => ps.filter((p) => Math.abs(C.Clipper.Area(p)) > min * K * K);

export function contours(parts, zs) {
  // per layer and part: closed contours, chained exactly along the mesh edges
  const out = zs.map(() => []);
  parts.forEach((q, pi) => {
    const { pos, idx } = q,
      nv = pos.length / 3,
      segs = zs.map(() => null),
      n = zs.length,
      z0 = zs[0],
      dz = n > 1 ? zs[1] - zs[0] : 1;
    for (let i = 0; i < idx.length; i += 3) {
      const v = [idx[i], idx[i + 1], idx[i + 2]],
        z = [pos[v[0] * 3 + 2], pos[v[1] * 3 + 2], pos[v[2] * 3 + 2]];
      const lo = Math.min(...z),
        hi = Math.max(...z);
      let a = Math.max(0, Math.ceil((lo - z0) / dz - 1e-9)),
        b = Math.min(n - 1, Math.floor((hi - z0) / dz + 1e-9));
      if (n > 1 && a > 0 && zs[a - 1] >= lo) a--;
      for (let l = a; l <= b; l++) {
        const h = zs[l];
        if (h < lo || h >= hi) continue;
        let s = -1,
          e = -1,
          sx,
          sy,
          ex,
          ey;
        for (let k = 0; k < 3; k++) {
          const m = (k + 1) % 3,
            za = z[k],
            zb = z[m];
          if (za > h === zb > h) continue;
          const A = v[k],
            B = v[m],
            P = A < B ? A : B,
            Q = A < B ? B : A,
            zp = pos[P * 3 + 2],
            t = (h - zp) / (pos[Q * 3 + 2] - zp),
            x = pos[P * 3] + t * (pos[Q * 3] - pos[P * 3]),
            y = pos[P * 3 + 1] + t * (pos[Q * 3 + 1] - pos[P * 3 + 1]),
            key = P * nv + Q;
          if (za > h) {
            s = key;
            sx = x;
            sy = y;
          } else {
            e = key;
            ex = x;
            ey = y;
          }
        }
        if (s < 0 || e < 0) continue;
        (segs[l] || (segs[l] = new Map())).set(e, [s, ex, ey]);
      }
    }
    segs.forEach((m, l) => {
      if (!m) return;
      const loops = [];
      while (m.size) {
        const first = m.keys().next().value;
        let k = first;
        const p = [];
        while (m.has(k)) {
          const g = m.get(k);
          m.delete(k);
          p.push({ X: Math.round(g[1] * K), Y: Math.round(g[2] * K) });
          k = g[0];
          if (k === first) break;
        }
        if (p.length > 2) loops.push(p);
      }
      if (loops.length) {
        let u = C.Clipper.SimplifyPolygons(loops, NZ);
        u = C.Clipper.CleanPolygons(u, 0.01 * K).filter((p) => p.length > 2);
        if (u.length) out[l].push({ part: pi, tool: q.tool || 0, poly: u });
      }
    });
  });
  return out;
}
function scan(polys, ang, gap, phase = 0) {
  // parallel paths, alternating direction, clipped to the region
  const c = Math.cos(ang),
    s = Math.sin(ang),
    E = [];
  let lo = 1e9,
    hi = -1e9;
  for (const p of polys)
    for (let i = 0; i < p.length; i++) {
      const a = p[i],
        b = p[(i + 1) % p.length],
        x0 = (a.X * c + a.Y * s) / K,
        y0 = (-a.X * s + a.Y * c) / K,
        x1 = (b.X * c + b.Y * s) / K,
        y1 = (-b.X * s + b.Y * c) / K;
      if (y0 === y1) continue;
      E.push(y0 < y1 ? [y0, y1, x0, (x1 - x0) / (y1 - y0)] : [y1, y0, x1, (x0 - x1) / (y0 - y1)]);
      lo = Math.min(lo, y0, y1);
      hi = Math.max(hi, y0, y1);
    }
  const k0 = Math.ceil((lo - phase) / gap),
    k1 = Math.floor((hi - phase) / gap);
  if (!(k1 >= k0)) return [];
  const rows = Array.from({ length: k1 - k0 + 1 }, () => []);
  for (const e of E)
    for (let k = Math.max(k0, Math.ceil((e[0] - phase) / gap)); k <= k1; k++) {
      const y = k * gap + phase;
      if (y >= e[1]) break;
      if (y >= e[0]) rows[k - k0].push(e[2] + (y - e[0]) * e[3]);
    }
  const out = [];
  rows.forEach((r, i) => {
    r.sort((a, b) => a - b);
    const y = (i + k0) * gap + phase,
      L = [];
    for (let j = 0; j + 1 < r.length; j += 2)
      if (r[j + 1] - r[j] > 0.25)
        L.push([
          [r[j] * c - y * s, r[j] * s + y * c],
          [r[j + 1] * c - y * s, r[j + 1] * s + y * c],
        ]);
    if (i & 1) {
      L.reverse();
      L.forEach((q) => q.reverse());
    }
    out.push(...L);
  });
  return out;
}
function gyroid(polys, z, gap) {
  const b = C.Clipper.GetBounds(polys),
    w = gap * 3.5,
    k = (2 * Math.PI) / w,
    cz = Math.cos(k * z),
    sz = Math.sin(k * z),
    out = [],
    subj = [];
  const vert = Math.abs(sz) <= Math.abs(cz),
    x0 = b.left / K - w,
    x1 = b.right / K + w,
    y0 = b.top / K - w,
    y1 = b.bottom / K + w,
    st = w / 14;
  const f = (u, flip) => {
    const a = vert ? sz : cz,
      d = vert ? cz : sz,
      r = Math.sqrt(a * a + d * d + 1e-9);
    return 0;
  };
  // sin(kx)cos(ky) + sin(ky)cos(kz) + sin(kz)cos(kx) = 0, solved for one axis
  if (vert)
    for (let n = Math.floor((x0 / w) * 2) - 1; n <= (x1 / w) * 2 + 1; n++) {
      const p = [];
      for (let y = y0; y <= y1; y += st) {
        const cy = Math.cos(k * y),
          sy = Math.sin(k * y),
          R = Math.hypot(cy, sz) || 1e-9,
          ph = Math.atan2(sz, cy),
          q = Math.max(-1, Math.min(1, (-sy * cz) / R)),
          as = Math.asin(q),
          u = (n & 1 ? Math.PI - as : as) - ph + 2 * Math.PI * Math.floor(n / 2);
        p.push({ X: Math.round((u / k) * K), Y: Math.round(y * K) });
      }
      subj.push(p);
    }
  else
    for (let n = Math.floor((y0 / w) * 2) - 1; n <= (y1 / w) * 2 + 1; n++) {
      const p = [];
      for (let x = x0; x <= x1; x += st) {
        const cx = Math.cos(k * x),
          sx = Math.sin(k * x),
          R = Math.hypot(cz, sx) || 1e-9,
          ph = Math.atan2(sx, cz),
          q = Math.max(-1, Math.min(1, (-sz * cx) / R)),
          as = Math.asin(q),
          u = (n & 1 ? Math.PI - as : as) - ph + 2 * Math.PI * Math.floor(n / 2);
        p.push({ X: Math.round(x * K), Y: Math.round((u / k) * K) });
      }
      subj.push(p);
    }
  // split the jumps between branches
  const parts = [];
  for (const p of subj) {
    let c = [];
    for (const q of p) {
      const l = c[c.length - 1];
      if (l && Math.hypot(q.X - l.X, q.Y - l.Y) > w * K * 0.45) {
        if (c.length > 1) parts.push(c);
        c = [];
      }
      c.push(q);
    }
    if (c.length > 1) parts.push(c);
  }
  return clipOpen(parts, polys);
}
function clipOpen(L, polys) {
  if (!L.length) return [];
  const c = new C.Clipper(),
    t = new C.PolyTree(),
    out = [];
  c.AddPaths(L, C.PolyType.ptSubject, false);
  c.AddPaths(polys, C.PolyType.ptClip, true);
  c.Execute(C.ClipType.ctIntersection, t, NZ, NZ);
  for (const p of C.Clipper.OpenPathsFromPolyTree(t)) if (p.length > 1) out.push(p.map((q) => [q.X / K, q.Y / K]));
  return out;
}
function honey(polys, s) {
  const b = C.Clipper.GetBounds(polys),
    H = (s * Math.sqrt(3)) / 2,
    L = [],
    x0 = Math.floor(b.left / K / (3 * s)) - 1,
    x1 = Math.ceil(b.right / K / (3 * s)) + 1;
  for (let r = Math.floor(b.top / K / H) - 1; r <= b.bottom / K / H + 1; r++) {
    const p = [],
      a = r & 1 ? H : 0,
      y = r * H;
    for (let n = x0; n <= x1; n++)
      for (const [u, v] of [
        [0, a],
        [s, a],
        [1.5 * s, H - a],
        [2.5 * s, H - a],
      ])
        p.push({ X: Math.round((n * 3 * s + u) * K), Y: Math.round((y + v) * K) });
    L.push(r & 1 ? p.reverse() : p);
  }
  return clipOpen(L, polys);
}
const rings = (polys, gap) => {
  const L = [];
  let p = off(polys, -gap / 2);
  while (p.length && L.length < 4000) {
    L.push(...p);
    p = tidy(off(p, -gap), 0.02);
  }
  return L.map((q) => q.map((a) => [a.X / K, a.Y / K]));
};
export function slice(parts, opt = {}, prog = () => {}) {
  const o = { ...DEF, ...opt },
    M0 = MATERIALS[o.mat] || MATERIALS.PETG,
    M = { ...M0, d: o.dens || M0.d },
    h = o.layer,
    h1 = o.layer1 || h,
    W = widths(o),
    w = o.line - h * RND,
    w0s = W[0] - h * RND,
    wfs = W[2] - h * RND;
  if (o.vase) {
    o.walls = 1;
    o.top = 0;
    o.infill = 0;
    o.support = false;
    o.iron = false;
  }
  let zmin = 1e9,
    zmax = -1e9;
  const lo = [1e9, 1e9],
    hi = [-1e9, -1e9];
  for (const q of parts)
    for (let i = 0; i < q.pos.length; i += 3) {
      zmin = Math.min(zmin, q.pos[i + 2]);
      zmax = Math.max(zmax, q.pos[i + 2]);
      for (let a = 0; a < 2; a++) {
        lo[a] = Math.min(lo[a], q.pos[i + a]);
        hi[a] = Math.max(hi[a], q.pos[i + a]);
      }
    }
  const n = Math.max(1, 1 + Math.round((zmax - zmin - h1) / h)),
    z = Float32Array.from({ length: n }, (_, i) => h1 + i * h),
    lh = (i) => (i ? h : h1),
    rest = contours(
      parts,
      Array.from({ length: n }, (_, i) => zmin + h1 + (i - 0.5) * h + 0.000137),
    ),
    cs = rest;
  if (Math.abs(h1 - h) > 1e-6) cs[0] = contours(parts, [zmin + h1 / 2 + 0.000137])[0];
  if (o.xy || o.foot)
    cs.forEach((L, i) =>
      L.forEach((q) => {
        const d = o.xy - (i === 0 ? o.foot : 0);
        if (d) q.poly = off(q.poly, d);
      }),
    );
  prog(0.12, 'Contours');
  const isl = cs.map((L, li) =>
    L.map((q) => {
      const walls = [],
        N = o.vase && li < o.bottom ? 1 : o.walls;
      let p = off(q.poly, -W[0] / 2),
        last = [];
      for (let k = 0; k < N && p.length; k++) {
        walls.push(p);
        last = p;
        p = off(p, k ? -w : -(w0s + w) / 2);
      }
      const inner = walls.length === N ? tidy(off(last, -w * (0.5 - o.overlap / 100)), 0.15) : [];
      return { ...q, walls, inner };
    }),
  );
  const all = isl.map((L) => L.reduce((a, q) => uni(a, q.inner), [])),
    sil = cs.map((L) => L.reduce((a, q) => uni(a, q.poly), []));
  prog(0.3, 'Walls');
  // Supports from top to bottom
  const sup = Array.from({ length: n }, () => []);
  if (o.support) {
    let acc = [];
    const d = h * Math.tan((o.angle * Math.PI) / 180),
      gz = Math.max(0, Math.round(o.supZ / h) - 1),
      raw = [];
    for (let i = n - 2; i >= 0; i--) {
      const oh = tidy(diff(sil[i + 1], off(sil[i], d)), 1.5);
      raw[i] = oh;
      const src = raw[i + gz];
      if (src && src.length) acc = uni(acc, off(src, 0.6));
      if (!acc.length) continue;
      acc = tidy(diff(acc, off(sil[i], o.supXY)), 2);
      if (i % 6 === 0) acc = C.Clipper.CleanPolygons(acc, 0.05 * K).filter((p) => p.length > 2);
      sup[i] = acc;
    }
    if (o.supPlate) {
      let u = [];
      for (let i = 0; i < n; i++) {
        u = uni(u, off(sil[i], o.supXY));
        if (sup[i].length) sup[i] = tidy(diff(sup[i], u), 2);
      }
    }
  }
  prog(0.38, 'Supports');
  // Colour order per layer, wipe tower beside the part
  let last = -1;
  const order = isl.map((L) => {
    const u = [...new Set(L.map((q) => q.tool))].sort((a, b) => (b === last) - (a === last) || a - b),
      q = L.slice().sort((a, b) => u.indexOf(a.tool) - u.indexOf(b.tool));
    if (u.length) last = u[u.length - 1];
    return { q, u };
  });
  let pr = -1,
    mx = 0,
    lastSw = -1;
  order.forEach((r, i) => {
    let c = 0;
    for (const t of r.u) {
      if (pr >= 0 && t !== pr) c++;
      pr = t;
    }
    r.sw = c;
    mx = Math.max(mx, c);
    if (c) lastSw = i;
  });
  let tw = null;
  if (o.tower && lastSw >= 0) {
    const dep = Math.ceil(o.purge / (w * h) / o.towerW) * w + w * 2,
      D = dep * mx,
      B = PRINTER.bed,
      pad = 8 + o.brim,
      cy = Math.max(4, Math.min(B[1] - D - 4, (lo[1] + hi[1] - D) / 2)),
      cx = Math.max(4, Math.min(B[0] - o.towerW - 4, (lo[0] + hi[0] - o.towerW) / 2));
    for (const [x, y] of [
      [hi[0] + pad, cy],
      [lo[0] - pad - o.towerW, cy],
      [cx, hi[1] + pad],
      [cx, lo[1] - pad - D],
    ])
      if (x >= 3 && y >= 3 && x + o.towerW <= B[0] - 3 && y + D <= B[1] - 3) {
        tw = { x, y, w: o.towerW, dep, D };
        break;
      }
  }
  const seg = [],
    typ = [],
    tool = [],
    start = [0],
    brk = [],
    V = speeds(o, M);
  const g = [0, 0, 0, 0],
    len = new Array(TYPES.length).fill(0),
    lt = new Float32Array(n),
    slow = new Float32Array(n).fill(1);
  let time = 0,
    travel = 0,
    retr = 0,
    swaps = 0,
    px = 0,
    py = 0,
    ct = -1,
    twG = 0;
  const acc = o.acc,
    me = { h, h1, W, opt: o };
  let li = 0;
  const path = (P, ty, tl, closed) => {
    const m = P.length;
    if (m < 2) return;
    const v = li === 0 ? Math.min(o.v1, V[ty]) : V[ty],
      d0 = Math.hypot(P[0][0] - px, P[0][1] - py);
    let T = 0;
    if (tl !== ct) {
      if (ct >= 0) {
        swaps++;
        T += 28;
      }
      ct = tl;
    }
    if (d0 > 0.5) {
      travel += d0;
      T += d0 / o.vTravel + 0.02;
      if (d0 > o.retrMin) {
        retr++;
        T += (2 * o.retr) / o.retrV + (o.hop ? 0.03 : 0);
      }
    }
    let vin = 5;
    const cnt = closed ? m : m - 1;
    let L = 0;
    for (let i = 0; i < cnt; i++) {
      const a = P[i],
        b = P[(i + 1) % m],
        c = P[(i + 2) % m],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy);
      if (l < 1e-4) continue;
      const ex = c[0] - b[0],
        ey = c[1] - b[1],
        q = Math.hypot(ex, ey),
        cs_ = q > 1e-6 && (closed || i + 2 < m) ? (dx * ex + dy * ey) / (l * q) : -1,
        vout = Math.min(v, cs_ > 0.999 ? v : Math.max(5, 9 / Math.sqrt(Math.max(1e-4, 1 - cs_))));
      const vp = Math.min(v, Math.sqrt(acc * l + (vin * vin + vout * vout) / 2));
      T += Math.max(0, l - (2 * vp * vp - vin * vin - vout * vout) / (2 * acc)) / vp + Math.max(0, 2 * vp - vin - vout) / acc;
      vin = vout;
      L += l;
      seg.push(a[0], a[1], b[0], b[1]);
      typ.push(ty);
      tool.push(tl);
      brk.push(L === l ? 1 : 0);
    }
    const e = closed ? P[0] : P[m - 1],
      gr = (L * area(me, ty, li) * M.d) / 1000;
    px = e[0];
    py = e[1];
    len[ty] += L;
    g[tl] += gr;
    if (ty === 7) twG += gr;
    time += T;
    lt[li] += T;
  };
  const pp = (p) => p.map((q) => [q.X / K, q.Y / K]);
  const near = (L) => {
    const r = [];
    L = L.slice();
    let x = px,
      y = py;
    while (L.length && r.length < 400) {
      let bi = 0,
        bd = 1e18;
      for (let i = 0; i < L.length; i++) {
        const d = (L[i][0][0] - x) ** 2 + (L[i][0][1] - y) ** 2;
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
      const q = L.splice(bi, 1)[0];
      r.push(q);
      x = q[0][0];
      y = q[0][1];
    }
    return r.concat(L);
  };
  // Seam: start point of the outer wall. Fixed random sequence, so the result is repeatable
  let rs = 7;
  const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647,
    seams = [];
  let prevSeams = [];
  const seam = (P) => {
    const m = P.length;
    let b = 0;
    if (o.seam === 'rear') {
      for (let i = 1; i < m; i++) if (P[i][1] > P[b][1]) b = i;
    } else if (o.seam === 'random') b = Math.floor(rnd() * m);
    else if (o.seam === 'nearest') {
      let bd = 1e18;
      for (let i = 0; i < m; i++) {
        const d = (P[i][0] - px) ** 2 + (P[i][1] - py) ** 2;
        if (d < bd) {
          bd = d;
          b = i;
        }
      }
    } else {
      let bd = 1e18,
        c = null;
      for (const s of prevSeams)
        for (let i = 0; i < m; i++) {
          const d = (P[i][0] - s[0]) ** 2 + (P[i][1] - s[1]) ** 2;
          if (d < bd) {
            bd = d;
            c = i;
          }
        }
      if (c != null && bd < 9) b = c;
      else {
        let bs = -9;
        for (let i = 0; i < m; i++) {
          const a = P[(i + m - 1) % m],
            q = P[i],
            e = P[(i + 1) % m],
            u = [q[0] - a[0], q[1] - a[1]],
            v = [e[0] - q[0], e[1] - q[1]],
            s = -(u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1) + q[1] * 1e-4;
          if (s > bs) {
            bs = s;
            b = i;
          }
        }
      }
      seams.push(P[b]);
    }
    return b ? P.slice(b).concat(P.slice(0, b)) : P;
  };
  const fuzz = (P) => {
    if (!o.fuzzy || li === 0) return P;
    const R = [],
      m = P.length;
    for (let i = 0; i < m; i++) {
      const a = P[i],
        b = P[(i + 1) % m],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy),
        k = Math.max(1, Math.round(l / 0.8));
      for (let j = 0; j < k; j++) {
        const t = (j + (k > 1 ? rnd() * 0.5 : 0)) / k,
          r = (rnd() - 0.5) * 2 * o.fuzzy;
        R.push([a[0] + dx * t - (dy / (l || 1)) * r, a[1] + dy * t + (dx / (l || 1)) * r]);
      }
    }
    return R;
  };
  for (li = 0; li < n; li++) {
    const zz = z[li],
      { q: ord, u: tools } = order[li],
      t0 = tools.length ? tools[0] : Math.max(0, ct);
    prevSeams = seams.splice(0);
    if (li === 0) {
      const bl = o.brim > 0 ? Math.round(o.brim / w) : 0;
      for (let k = o.skirts; k >= 1; k--)
        for (const p of off(
          C.Clipper.SimplifyPolygons(off(sil[0], o.brim + o.skirtD, C.JoinType.jtRound), NZ),
          w * (k - 0.5),
          C.JoinType.jtRound,
        ))
          path(pp(p), 5, t0, true);
      for (let k = bl; k >= 1; k--)
        for (const p of off(sil[0], o.brimGap + w * (k - 0.5), C.JoinType.jtRound)) path(pp(p), 5, t0, true);
    }
    let core = all[li],
      sw = 0;
    for (let k = 1; k <= o.top && core.length; k++) core = li + k < n ? inter(core, all[li + k]) : [];
    for (let k = 1; k <= o.bottom && core.length; k++) core = li - k >= 0 ? inter(core, all[li - k]) : [];
    const block = (i, tl, full) => {
      const y = tw.y + i * tw.dep,
        L = [
          [tw.x, y],
          [tw.x + tw.w, y],
          [tw.x + tw.w, y + tw.dep],
          [tw.x, y + tw.dep],
        ];
      path(L, 7, tl, true);
      const R = [L.map((a) => ({ X: a[0] * K, Y: a[1] * K }))];
      for (const q of scan(off(R, -w * 0.6), full ? 0 : (Math.PI / 4) * (li & 1 ? 1 : -1), full ? (w * h) / lh(li) : 5))
        path(q, 7, tl, false);
    };
    for (const q of ord) {
      if (tw && li <= lastSw && ct >= 0 && q.tool !== ct) block(sw++, q.tool, true);
      const outer = () => {
          for (const p of near((q.walls[0] || []).map(pp))) path(fuzz(seam(p)), 0, q.tool, true);
        },
        inner = () => {
          const L = near(q.walls.slice(1).reverse().flat().map(pp));
          for (const p of L) path(p, 1, q.tool, true);
        };
      if (o.outerFirst) {
        outer();
        inner();
      } else {
        inner();
        outer();
      }
      if (!q.inner.length) continue;
      const vase = o.vase && li >= o.bottom,
        sparse = o.infill >= 100 ? [] : tidy(inter(q.inner, core), 1),
        solid = vase ? [] : sparse.length ? tidy(diff(q.inner, off(sparse, 0.05)), 0.2) : q.inner;
      if (solid.length) {
        if (o.solid === 'concentric') for (const L of rings(solid, w)) path(L, 3, q.tool, true);
        else
          for (const L of scan(solid, (o.fillAngle * Math.PI) / 180 + (li & 1 ? Math.PI / 2 : 0), w)) path(L, 3, q.tool, false);
      }
      if (sparse.length && o.infill > 0) {
        const r = o.infill / 100,
          wf = wfs,
          A0 = (o.fillAngle * Math.PI) / 180;
        if (o.pattern === 'gyroid') for (const L of near(gyroid(sparse, zz, wf / r))) path(L, 2, q.tool, false);
        else if (o.pattern === 'honey') for (const L of near(honey(sparse, (1.54 * wf) / r))) path(L, 2, q.tool, false);
        else if (o.pattern === 'concentric') for (const L of rings(sparse, wf / r)) path(L, 2, q.tool, true);
        else {
          const A =
            o.pattern === 'grid'
              ? [A0, A0 + Math.PI / 2]
              : o.pattern === 'tri' || o.pattern === 'cubic'
                ? [A0, A0 + Math.PI / 3, A0 + (2 * Math.PI) / 3]
                : [A0 + (li & 1 ? Math.PI / 2 : 0)];
          A.forEach((a, i) => {
            for (const L of scan(
              sparse,
              a,
              (wf * A.length) / r,
              o.pattern === 'cubic' ? (zz / Math.SQRT2) * (i === 1 ? -1 : 1) : 0,
            ))
              path(L, 2, q.tool, false);
          });
        }
      }
      if (o.iron && li >= o.bottom) {
        const top = li + 1 < n ? tidy(diff(q.inner, sil[li + 1]), 1) : q.inner;
        if (top.length)
          for (const L of scan(top, (o.fillAngle * Math.PI) / 180 + (li & 1 ? Math.PI / 2 : 0), o.ironGap))
            path(L, 6, q.tool, false);
      }
    }
    if (tw && li <= lastSw) for (; sw < mx; sw++) block(sw, Math.max(0, ct), false);
    if (sup[li].length) {
      let ifc = [];
      for (let k = 1; k <= o.supIface; k++) ifc = uni(ifc, li + k < n ? diff(sup[li], sup[li + k]) : sup[li]);
      ifc = o.supIface ? tidy(ifc, 0.5) : [];
      const main = ifc.length ? diff(sup[li], ifc) : sup[li],
        tl = Math.max(0, ct);
      for (const L of scan(main, 0, o.supGap)) path(L, 4, tl, false);
      if (ifc.length) for (const L of scan(ifc, Math.PI / 2, w * 1.5)) path(L, 4, tl, false);
    }
    if (li > 0 && lt[li] > 0 && lt[li] < o.slowT) {
      slow[li] = Math.max(lt[li] / o.slowT, Math.min(1, o.vMin / V[0]));
      const nt = lt[li] / slow[li];
      time += nt - lt[li];
      lt[li] = nt;
    }
    start.push(typ.length);
    if (li % 10 === 0) prog(0.4 + (0.58 * li) / n, 'Toolpaths');
  }
  time += n * 0.4 + 240; // layer changes, heating, levelling
  const grams = g.reduce((a, b) => a + b, 0) * (1 + o.waste / 100),
    hours = time / 3600,
    price = o.price || M.price;
  prog(1, 'Done');
  return {
    opt: o,
    n,
    h,
    w: o.line,
    W: Float32Array.from(W),
    z,
    h1,
    V,
    slow,
    zmin,
    tw,
    seg: new Float32Array(seg),
    typ: new Uint8Array(typ),
    tool: new Uint8Array(tool),
    brk: new Uint8Array(brk),
    start: new Uint32Array(start),
    layerTime: lt,
    stats: {
      layers: n,
      time,
      hours,
      grams,
      gTool: g,
      len,
      travel,
      retr,
      swaps,
      tower: twG,
      noTower: o.tower && lastSw >= 0 && !tw,
      segs: typ.length,
      meters: grams / ((M.d * Math.PI * o.dia ** 2) / 4),
      cost: (grams / 1000) * price + hours * (o.kw * o.kwh + o.wallTime),
      costMat: (grams / 1000) * price,
      costRun: hours * (o.kw * o.kwh + o.wallTime),
    },
  };
}
const PT = [
  'External perimeter',
  'Perimeter',
  'Internal infill',
  'Solid infill',
  'Support material',
  'Skirt/Brim',
  'Ironing',
  'Wipe tower',
];
export const START =
    'G28 ; home\nM190 S{bed1} ; heat bed\nM109 S{temp1} ; heat nozzle\nT{tool}\nG1 Z2 F900\nG1 X10 Y5 F9000\nG1 Z0.25 F600\nG1 X110 Y5 E12 F1200 ; prime nozzle\nG92 E0',
  END = 'G1 E-2 F2400\nG1 Z{zend} F900\nG1 X10 Y240 F9000\nM104 S0\nM140 S0\nM107\nM84';
export const heat = (o) => {
  const M = MATERIALS[o.mat] || MATERIALS.PETG,
    t = o.temp || M.t,
    b = o.bed || M.bed;
  return { temp: t, temp1: o.temp1 || t, bed: b, bed1: o.bed1 || b, fan: o.fan < 0 ? M.fan : o.fan };
};
export function gcode(s, name = 'Studio') {
  if (s.raw) return s.raw;
  const o = s.opt,
    M = MATERIALS[o.mat],
    H = heat(o),
    L = [],
    f = (x, n = 3) => x.toFixed(n),
    A = (Math.PI * o.dia ** 2) / 4,
    used = [...new Set(s.tool)].sort(),
    T0 = s.tool[0] || used[0] || 0,
    zend = f(Math.min(PRINTER.bed[2], s.z[s.n - 1] + 10), 2),
    fill = (t, x = {}) => t.replace(/\{(\w+)\}/g, (m, k) => ({ ...H, tool: T0, zend, ...x })[k] ?? m);
  L.push(
    `; ${name} - built-in slicer`,
    `; Printer: ${PRINTER.n} (generic Marlin/Klipper G-code)`,
    '; CAUTION: not yet tested on a real machine. Check it in a G-code viewer before printing.',
    `; Material ${M.n}, layer ${o.layer} mm, walls ${o.walls}, infill ${o.infill} % ${o.pattern}`,
    `; estimated printing time (normal mode) = ${Math.floor(s.stats.hours)}h ${Math.round((s.stats.hours % 1) * 60)}m`,
    `; filament used [g] = ${f(s.stats.grams, 2)}`,
    `; filament used [mm] = ${f(s.stats.meters * 1000, 1)}`,
    'G21',
    'G90',
    'M83',
    `M140 S${H.bed1}`,
    `M104 S${H.temp1}`,
    ...fill(o.startG || START).split('\n'),
    'M107',
    `M204 S${o.acc}`,
  );
  let ct = T0,
    x = 0,
    y = 0,
    fan = 0;
  for (let l = 0; l < s.n; l++) {
    const z = s.z[l],
      lh = l ? s.h : s.h1,
      sl = s.slow[l],
      vase = o.vase && l >= o.bottom;
    L.push(';LAYER_CHANGE', `;Z:${f(z, 2)}`, `;HEIGHT:${f(lh, 2)}`, `;LAYER:${l}`);
    if (!vase) L.push(`G1 Z${f(z, 2)} F900`);
    if (l === 1) {
      if (H.temp !== H.temp1) L.push(`M104 S${H.temp}`);
      if (H.bed !== H.bed1) L.push(`M140 S${H.bed}`);
    }
    if (l >= o.fanOff) {
      const F = Math.round((sl < 1 ? Math.min(100, H.fan + (100 - H.fan) * (1 - sl)) : H.fan) * 2.55);
      if (F !== fan) L.push(`M106 S${(fan = F)}`);
    }
    let ty = -1,
      tot = 0,
      run = 0;
    if (vase)
      for (let i = s.start[l]; i < s.start[l + 1]; i++)
        tot += Math.hypot(s.seg[i * 4 + 2] - s.seg[i * 4], s.seg[i * 4 + 3] - s.seg[i * 4 + 1]);
    for (let i = s.start[l]; i < s.start[l + 1]; i++) {
      const a = i * 4,
        X = s.seg[a],
        Y = s.seg[a + 1],
        U = s.seg[a + 2],
        V = s.seg[a + 3],
        d = Math.hypot(U - X, V - Y),
        q = s.typ[i],
        wd = l === 0 && o.w1 ? o.w1 : s.W[q];
      if (s.tool[i] !== ct) {
        ct = s.tool[i];
        L.push(
          'G1 E-' + f(o.retr, 2) + ' F' + o.retrV * 60,
          ...(o.toolG ? fill(o.toolG, { tool: ct }).split('\n') : [`T${ct}`]),
          'G1 E' + f(o.retr, 2) + ' F' + o.retrV * 60,
        );
      }
      if (q !== ty) {
        ty = q;
        L.push(`;TYPE:${PT[ty]}`, `;WIDTH:${f(wd, 2)}`);
      }
      if (s.brk[i]) {
        const t = Math.hypot(X - x, Y - y);
        if (t > 0.05) {
          const r = t > o.retrMin && !vase;
          if (r) L.push(`G1 E-${f(o.retr, 2)} F${o.retrV * 60}`);
          if (r && o.hop) L.push(`G1 Z${f(z + o.hop, 2)} F9000`);
          L.push(`G0 X${f(X)} Y${f(Y)} F${o.vTravel * 60}`);
          if (r && o.hop) L.push(`G1 Z${f(z, 2)} F9000`);
          if (r) L.push(`G1 E${f(o.retr, 2)} F${o.retrV * 60}`);
        }
      }
      run += d;
      L.push(
        `G1 X${f(U)} Y${f(V)}${vase ? ` Z${f(z - lh + (lh * run) / tot)}` : ''} E${((d * area(s, q, l)) / A).toFixed(5)}${s.brk[i] ? ' F' + Math.round((l === 0 ? Math.min(o.v1, s.V[ty]) : Math.max(q === 6 ? 1 : Math.min(o.vMin, s.V[ty]), s.V[ty] * sl)) * 60) : ''}`,
      );
      x = U;
      y = V;
    }
  }
  L.push(
    ...fill(o.endG || END).split('\n'),
    '',
    ...prusaIni(o)
      .split('\n')
      .map((t) => '; ' + t),
    '',
  );
  return L.join('\n');
}
// Settings in PrusaSlicer terms: to open there and as a comment in the G-code
export function prusaIni(o) {
  o = { ...DEF, ...o };
  const M = MATERIALS[o.mat] || MATERIALS.PETG,
    H = heat(o),
    V = speeds(o, M),
    P = {
      gyroid: 'gyroid',
      grid: 'grid',
      tri: 'triangles',
      line: 'rectilinear',
      cubic: 'cubic',
      honey: 'honeycomb',
      concentric: 'concentric',
    },
    W = widths(o),
    B = PRINTER.bed,
    n4 = (v) => [v, v, v, v].join(','),
    esc = (t) => t.replace(/\\/g, '\\\\').replace(/\n/g, '\\n'),
    sub = (t) =>
      t
        .replace(/\{bed1\}/g, '[first_layer_bed_temperature]')
        .replace(/\{temp1\}/g, '[first_layer_temperature]')
        .replace(/\{tool\}/g, '[initial_tool]')
        .replace(/\{zend\}/g, '{max_layer_z+10}')
        .replace(/\{temp\}/g, '[temperature]')
        .replace(/\{bed\}/g, '[bed_temperature]');
  const E = {
    printer_technology: 'FFF',
    printer_model: '',
    printer_settings_id: PRINTER.n,
    print_settings_id: 'Studio',
    bed_shape: `0x0,${B[0]}x0,${B[0]}x${B[1]},0x${B[1]}`,
    max_print_height: B[2],
    gcode_flavor: 'marlin2',
    use_relative_e_distances: 1,
    layer_gcode: 'G92 E0',
    nozzle_diameter: n4(PRINTER.nozzle),
    single_extruder_multi_material: 1,
    wipe_tower: +o.tower,
    wipe_tower_width: o.towerW,
    wiping_volumes_matrix: Array.from({ length: 16 }, (_, i) => (i % 5 ? o.purge : 0)).join(','),
    layer_height: o.layer,
    first_layer_height: o.layer1,
    perimeters: o.walls,
    top_solid_layers: o.top,
    bottom_solid_layers: o.bottom,
    spiral_vase: +o.vase,
    seam_position: o.seam,
    external_perimeters_first: +o.outerFirst,
    fuzzy_skin: o.fuzzy ? 'external' : 'none',
    fuzzy_skin_thickness: o.fuzzy || 0.3,
    xy_size_compensation: o.xy,
    elefant_foot_compensation: o.foot,
    avoid_crossing_perimeters: 0,
    fill_density: Math.min(o.infill, 100) + '%',
    fill_pattern: o.infill >= 100 ? 'rectilinear' : P[o.pattern],
    top_fill_pattern: o.solid === 'concentric' ? 'concentric' : 'monotonic',
    bottom_fill_pattern: o.solid === 'concentric' ? 'concentric' : 'monotonic',
    fill_angle: o.fillAngle,
    infill_overlap: o.overlap + '%',
    ironing: +o.iron,
    ironing_flowrate: o.ironFlow + '%',
    ironing_spacing: o.ironGap,
    skirts: o.skirts,
    skirt_distance: o.skirtD,
    brim_width: o.brim,
    brim_type: o.brim ? 'outer_only' : 'no_brim',
    brim_separation: o.brimGap,
    support_material: +o.support,
    support_material_auto: 1,
    support_material_threshold: 90 - o.angle,
    support_material_spacing: o.supGap,
    support_material_xy_spacing: o.supXY,
    support_material_contact_distance: o.supZ,
    support_material_interface_layers: o.supIface,
    support_material_buildplate_only: +o.supPlate,
    perimeter_speed: +V[1].toFixed(1),
    external_perimeter_speed: +V[0].toFixed(1),
    infill_speed: +V[2].toFixed(1),
    solid_infill_speed: +V[3].toFixed(1),
    top_solid_infill_speed: +V[3].toFixed(1),
    support_material_speed: +V[4].toFixed(1),
    first_layer_speed: o.v1,
    travel_speed: o.vTravel,
    default_acceleration: o.acc,
    extrusion_width: W[1],
    external_perimeter_extrusion_width: W[0],
    perimeter_extrusion_width: W[1],
    infill_extrusion_width: W[2],
    solid_infill_extrusion_width: W[3],
    top_infill_extrusion_width: W[3],
    support_material_extrusion_width: W[4],
    first_layer_extrusion_width: o.w1 || W[1],
    filament_type: n4(o.mat === 'TPU' ? 'FLEX' : o.mat).replace(/,/g, ';'),
    filament_diameter: n4(o.dia),
    filament_density: n4(o.dens || M.d),
    filament_cost: n4(o.price || M.price),
    extrusion_multiplier: n4(o.flow),
    filament_max_volumetric_speed: n4(o.maxQ || M.q),
    temperature: n4(H.temp),
    first_layer_temperature: n4(H.temp1),
    bed_temperature: n4(H.bed),
    first_layer_bed_temperature: n4(H.bed1),
    min_fan_speed: n4(H.fan),
    max_fan_speed: n4(100),
    fan_always_on: n4(1),
    disable_fan_first_layers: n4(o.fanOff),
    slowdown_below_layer_time: n4(o.slowT),
    min_print_speed: n4(o.vMin),
    filament_colour: CONFIG.filament.map((f) => (f.color === 'accent' ? CONFIG.accent : f.color)).join(';'),
    retract_length: n4(o.retr),
    retract_speed: n4(o.retrV),
    retract_lift: n4(o.hop),
    retract_before_travel: n4(o.retrMin),
    start_gcode: esc(sub(o.startG || START)),
    end_gcode: esc(sub(o.endG || END)),
    toolchange_gcode: esc((o.toolG || '').replace(/\{tool\}/g, '[next_extruder]')),
  };
  return Object.entries(E)
    .map(([k, v]) => `${k} = ${v}`)
    .join('\n');
}
// Read G-code from other slicers: same shape as slice()
export function readG(txt) {
  const seg = [],
    typ = [],
    tool = [],
    brk = [],
    start = [0],
    zs = [],
    lt = [],
    len = new Array(TYPES.length).fill(0);
  let x = 0,
    y = 0,
    z = 0,
    e = 0,
    F = 1800,
    T = 0,
    rel = false,
    abs = true,
    ty = 0,
    pen = false,
    cz = -1,
    lh = 0.2,
    ew = 0.42,
    eMm = [0, 0, 0, 0],
    tm = 0,
    travel = 0,
    retr = 0,
    sw = 0,
    any = false;
  const W = [0.42, 0.42, 0.42, 0.42, 0.42, 0.42, 0.42, 0.42];
  const TM = [
    [/external perimeter|outer wall|wall-outer|overhang/i, 0],
    [/perimeter|inner wall|wall-inner|skin.?wall/i, 1],
    [/solid|top|bottom|skin|bridge|gap/i, 3],
    [/iron/i, 6],
    [/support/i, 4],
    [/skirt|brim/i, 5],
    [/tower|prime/i, 7],
    [/infill|fill/i, 2],
  ];
  const marks = /^;\s*(LAYER_CHANGE|LAYER:|CHANGE_LAYER)/im.test(txt),
    typed = /^;\s*(TYPE|FEATURE):/im.test(txt);
  let nl = true,
    live = !typed;
  const flushL = () => {
      start.push(typ.length);
      lt.push(tm);
      tm = 0;
    },
    meta = {};
  const line = (nx, ny, nz, de) => {
    const d = Math.hypot(nx - x, ny - y);
    if (de > 1e-6 && d > 1e-4 && live) {
      if (!any || (marks ? nl && nz > cz + 1e-4 : Math.abs(nz - cz) > 1e-4)) {
        nl = false;
        if (any) flushL();
        any = true;
        if (cz >= 0 && nz > cz) lh = nz - cz;
        else if (cz < 0) lh = nz;
        cz = nz;
        zs.push(nz);
      }
      seg.push(x, y, nx, ny);
      typ.push(ty);
      tool.push(Math.min(3, T));
      brk.push(pen ? 0 : 1);
      pen = true;
      len[ty] += d;
      eMm[Math.min(3, T)] += de;
      tm += d / (F / 60);
    } else {
      if (d > 1e-4) {
        travel += d;
        tm += d / (F / 60);
      }
      if (d > 0.01) pen = false;
      if (live && de) {
        eMm[Math.min(3, T)] += de;
        if (de < 0) retr++;
      }
    }
    x = nx;
    y = ny;
    z = nz;
  };
  for (const raw of txt.split('\n')) {
    const c = raw.indexOf(';');
    if (c >= 0) {
      const t = raw.slice(c + 1).trim();
      if (/^(LAYER_CHANGE|LAYER:|CHANGE_LAYER)/i.test(t)) nl = true;
      const m = t.match(/^(?:TYPE|FEATURE):\s*(.+)/i);
      if (m) {
        const q = TM.find((a) => a[0].test(m[1]));
        ty = q ? q[1] : 1;
        live = !/custom/i.test(m[1]);
      } else {
        const k = t.match(/^(?:LINE_)?WIDTH:\s*([\d.]+)/i);
        if (k) {
          ew = +k[1];
          if (ew > 0.1 && ew < 2) W[ty] = ew;
        } else {
          const v = t.match(/^([a-z_ [\]()0-9]+?)\s*[=:]\s*(.+)$/i);
          if (v && meta[v[1]] === undefined) meta[v[1]] = v[2];
        }
      }
    }
    const s = (c >= 0 ? raw.slice(0, c) : raw).trim();
    if (!s) continue;
    const w = s.split(/\s+/),
      g = w[0].toUpperCase();
    if (/^G[0123]$/.test(g)) {
      let nx = x,
        ny = y,
        nz = z,
        ne = null,
        I = 0,
        J = 0;
      for (let i = 1; i < w.length; i++) {
        const v = parseFloat(w[i].slice(1));
        switch (w[i][0].toUpperCase()) {
          case 'X':
            nx = abs ? v : x + v;
            break;
          case 'Y':
            ny = abs ? v : y + v;
            break;
          case 'Z':
            nz = abs ? v : z + v;
            break;
          case 'E':
            ne = v;
            break;
          case 'F':
            F = v || F;
            break;
          case 'I':
            I = v;
            break;
          case 'J':
            J = v;
        }
      }
      let de = 0;
      if (ne !== null) {
        de = rel ? ne : ne - e;
        e = rel ? e + ne : ne;
      }
      if (g === 'G2' || g === 'G3') {
        const cx = x + I,
          cy = y + J,
          r = Math.hypot(I, J),
          a0 = Math.atan2(y - cy, x - cx);
        let a1 = Math.atan2(ny - cy, nx - cx);
        if (g === 'G3' && a1 <= a0) a1 += 2 * Math.PI;
        if (g === 'G2' && a1 >= a0) a1 -= 2 * Math.PI;
        const n = Math.max(2, Math.ceil((Math.abs(a1 - a0) * r) / 0.8));
        for (let i = 1; i <= n; i++) {
          const a = a0 + ((a1 - a0) * i) / n;
          line(i === n ? nx : cx + r * Math.cos(a), i === n ? ny : cy + r * Math.sin(a), nz, de / n);
        }
      } else line(nx, ny, nz, de);
    } else if (g === 'G90') abs = true;
    else if (g === 'G91') abs = false;
    else if (g === 'M82') rel = false;
    else if (g === 'M83') rel = true;
    else if (g === 'G92') {
      for (let i = 1; i < w.length; i++) if (w[i][0].toUpperCase() === 'E') e = parseFloat(w[i].slice(1)) || 0;
    } else if (/^T\d+$/.test(g)) {
      const k = +g.slice(1);
      if (k < 16 && k !== T) {
        if (any) sw++;
        T = k;
        pen = false;
      }
    }
  }
  flushL();
  const n = zs.length;
  if (!n || !typ.length) throw new Error('The file contains no toolpaths.');
  const mt = String(meta.filament_type || '').toUpperCase(),
    mat = /FLEX|TPU/.test(mt) ? 'TPU' : ['PETG', 'PLA', 'ABS', 'ASA'].find((k) => mt.includes(k)) || 'PETG',
    M = MATERIALS[mat],
    dia = parseFloat(meta.filament_diameter) || 1.75,
    d = parseFloat(meta.filament_density) || M.d,
    k = (((Math.PI * dia ** 2) / 4) * d) / 1000,
    gT = eMm.map((a) => Math.max(0, a) * k),
    gr = gT.reduce((a, b) => a + b, 0),
    h = parseFloat(meta.layer_height) || (n > 2 ? zs[2] - zs[1] : lh),
    tt = String(meta['estimated printing time (normal mode)'] || '').match(/(\d+)\s*([dhms])/g),
    sec = tt ? tt.reduce((a, q) => a + parseInt(q) * { d: 86400, h: 3600, m: 60, s: 1 }[q.slice(-1)], 0) : 0,
    own = lt.reduce((a, b) => a + b, 0),
    time = sec || own * 1.15 + 240,
    f = time / Math.max(1, own),
    o = { ...DEF, mat, layer: h, waste: 0, dia, dens: d },
    hours = time / 3600;
  return {
    opt: o,
    n,
    h,
    w: W[1],
    W: Float32Array.from(W),
    z: Float32Array.from(zs),
    h1: zs[0],
    V: [],
    slow: new Float32Array(n).fill(1),
    raw: txt,
    gT,
    seg: new Float32Array(seg),
    typ: new Uint8Array(typ),
    tool: new Uint8Array(tool),
    brk: new Uint8Array(brk),
    start: new Uint32Array(start),
    layerTime: Float32Array.from(lt, (v) => v * f),
    stats: {
      layers: n,
      time,
      hours,
      grams: gr,
      gTool: gT,
      len,
      travel,
      retr,
      swaps: sw,
      tower: 0,
      segs: typ.length,
      meters: gr / (k * 1000),
      cost: (gr / 1000) * M.price + hours * (o.kw * o.kwh + o.wallTime),
      costMat: (gr / 1000) * M.price,
      costRun: hours * (o.kw * o.kwh + o.wallTime),
    },
  };
}
// Centre the parts on the bed
export function toBed(parts) {
  let lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (const q of parts)
    for (let i = 0; i < q.pos.length; i++) {
      const a = i % 3;
      lo[a] = Math.min(lo[a], q.pos[i]);
      hi[a] = Math.max(hi[a], q.pos[i]);
    }
  const d = [130 - (lo[0] + hi[0]) / 2, 130 - (lo[1] + hi[1]) / 2, -lo[2]],
    cols = [...new Set(parts.map((q) => q.color))];
  return parts.map((q) => {
    const pos = new Float32Array(q.pos.length);
    for (let i = 0; i < pos.length; i++) pos[i] = q.pos[i] + d[i % 3];
    return { ...q, pos, tool: q.tool !== undefined ? q.tool : Math.min(3, cols.indexOf(q.color)) };
  });
}
