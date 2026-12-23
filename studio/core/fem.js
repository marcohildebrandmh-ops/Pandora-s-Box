// Linear solid FEM on voxels (Hex8, matrix-free, PCG). Units: mm, N, MPa.
import { contours } from './slicer.js';
export function voxelize(parts, N = 72, o = {}) {
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (const q of parts)
    for (let i = 0; i < q.pos.length; i++) {
      const a = i % 3;
      lo[a] = Math.min(lo[a], q.pos[i]);
      hi[a] = Math.max(hi[a], q.pos[i]);
    }
  const sz = hi.map((h, i) => h - lo[i]),
    h = Math.max(Math.max(...sz) / N, Math.cbrt((sz[0] * sz[1] * sz[2]) / (o.max || 220000))),
    n = sz.map((s) => Math.max(1, Math.ceil(s / h - 1e-6))),
    [nx, ny, nz] = n,
    SS = 3,
    o0 = lo.map((l, i) => l - (n[i] * h - sz[i]) / 2);
  const frac = new Float32Array(nx * ny * nz),
    zs = Array.from({ length: nz * 2 }, (_, i) => o0[2] + ((i + 0.5) * h) / 2 + 1.37e-4),
    cs = contours(parts, zs),
    row = [];
  for (let l = 0; l < zs.length; l++) {
    const k = l >> 1;
    for (let r = 0; r < ny * SS; r++) {
      const y = (o0[1] + ((r + 0.5) * h) / SS) * 1000 + 0.31,
        j = (r / SS) | 0;
      row.length = 0;
      for (const q of cs[l])
        for (const p of q.poly)
          for (let i = 0, m = p.length; i < m; i++) {
            const a = p[i],
              b = p[i + 1 === m ? 0 : i + 1];
            if (a.Y > y !== b.Y > y) row.push([(a.X + ((y - a.Y) / (b.Y - a.Y)) * (b.X - a.X)) / 1000, a.Y < b.Y ? 1 : -1]);
          }
      row.sort((a, b) => a[0] - b[0]);
      let w = 0,
        x0 = 0;
      for (const [x, s] of row) {
        if (w === 0) x0 = x;
        w += s;
        if (w === 0) {
          const a = (x0 - o0[0]) / h,
            b = (x - o0[0]) / h;
          for (let i = Math.max(0, Math.floor(a)); i <= Math.min(nx - 1, Math.floor(b)); i++)
            frac[i + nx * (j + ny * k)] += Math.max(0, Math.min(b, i + 1) - Math.max(a, i)) / (SS * 2);
        }
      }
    }
  }
  // Print structure: solid walls at the surface, infill inside
  const wall = o.wall ?? 1.26,
    inf = (o.infill ?? 100) / 100,
    rho = new Float32Array(frac.length),
    at = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? 0 : frac[i + nx * (j + ny * k)]);
  for (let k = 0, e = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++, e++) {
        const f = Math.min(1, frac[e]);
        if (f < 0.04) continue;
        let open = 0;
        for (const [a, b, c] of [
          [1, 0, 0],
          [-1, 0, 0],
          [0, 1, 0],
          [0, -1, 0],
          [0, 0, 1],
          [0, 0, -1],
        ])
          if (at(i + a, j + b, k + c) < 0.5) open++;
        const s = open ? Math.min(1, inf + (1 - inf) * Math.min(1, (open * wall) / h)) : inf;
        rho[e] = Math.max(0.02, f * s);
      }
  return { n, h, o: o0, rho, frac, lo, hi };
}
const GP = [-1, 1].map((s) => s / Math.sqrt(3)),
  CO = [
    [-1, -1, -1],
    [1, -1, -1],
    [1, 1, -1],
    [-1, 1, -1],
    [-1, -1, 1],
    [1, -1, 1],
    [1, 1, 1],
    [-1, 1, 1],
  ];
const Bm = (x, y, z, h) => {
  const B = Array.from({ length: 6 }, () => new Float64Array(24));
  CO.forEach(([a, b, c], i) => {
    const dx = (a * (1 + b * y) * (1 + c * z)) / 4 / h,
      dy = (b * (1 + a * x) * (1 + c * z)) / 4 / h,
      dz = (c * (1 + a * x) * (1 + b * y)) / 4 / h;
    B[0][i * 3] = dx;
    B[1][i * 3 + 1] = dy;
    B[2][i * 3 + 2] = dz;
    B[3][i * 3] = dy;
    B[3][i * 3 + 1] = dx;
    B[4][i * 3 + 1] = dz;
    B[4][i * 3 + 2] = dy;
    B[5][i * 3] = dz;
    B[5][i * 3 + 2] = dx;
  });
  return B;
};
const Dm = (nu) => {
  const c = 1 / ((1 + nu) * (1 - 2 * nu)),
    D = Array.from({ length: 6 }, () => new Float64Array(6));
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) D[i][j] = c * (i === j ? 1 - nu : nu);
  for (let i = 3; i < 6; i++) D[i][i] = 1 / (2 * (1 + nu));
  return D;
};
function Ke(nu, h) {
  const D = Dm(nu),
    K = new Float64Array(576);
  // selective reduced integration: volumetric part at the centre only, against shear and volumetric locking
  const B0 = Bm(0, 0, 0, h);
  for (const x of GP)
    for (const y of GP)
      for (const z of GP) {
        const B = Bm(x, y, z, h),
          Bb = B.map((r) => r.slice());
        for (let i = 0; i < 24; i++) {
          const v = (B[0][i] + B[1][i] + B[2][i]) / 3,
            v0 = (B0[0][i] + B0[1][i] + B0[2][i]) / 3;
          for (let a = 0; a < 3; a++) Bb[a][i] += v0 - v;
        }
        for (let i = 0; i < 24; i++)
          for (let j = 0; j < 24; j++) {
            let s = 0;
            for (let a = 0; a < 6; a++) for (let b = 0; b < 6; b++) s += Bb[a][i] * D[a][b] * Bb[b][j];
            K[i * 24 + j] += (s * h * h * h) / 8;
          }
      }
  return K;
}
// One grid: dense node numbers over the whole raster, so that coarsening stays simple
function level(n, Ec, fixG, K) {
  const [nx, ny, nz] = n,
    NX = nx + 1,
    NY = ny + 1,
    NN = NX * NY * (nz + 1),
    el = [];
  for (let e = 0; e < Ec.length; e++) if (Ec[e] > 0) el.push(e);
  const nid = new Int32Array(NN).fill(-1),
    g = [];
  const conn = new Int32Array(el.length * 8),
    E = new Float64Array(el.length);
  el.forEach((e, q) => {
    const i = e % nx,
      j = ((e / nx) | 0) % ny,
      k = (e / (nx * ny)) | 0;
    E[q] = Ec[e];
    for (let m = 0; m < 8; m++) {
      const c = CO[m],
        w = i + (c[0] + 1) / 2 + NX * (j + (c[1] + 1) / 2 + NY * (k + (c[2] + 1) / 2));
      if (nid[w] < 0) {
        nid[w] = g.length;
        g.push(w);
      }
      conn[q * 8 + m] = nid[w];
    }
  });
  const nn = g.length,
    nd = nn * 3,
    fix = new Uint8Array(nd),
    dg = new Float64Array(nd);
  if (fixG) for (let i = 0; i < nn; i++) for (let a = 0; a < 3; a++) fix[i * 3 + a] = fixG[g[i] * 3 + a];
  for (let q = 0; q < el.length; q++)
    for (let m = 0; m < 8; m++) for (let a = 0; a < 3; a++) dg[conn[q * 8 + m] * 3 + a] += E[q] * K[(m * 3 + a) * 25];
  return {
    n,
    NX,
    NY,
    NN,
    nid,
    g,
    conn,
    E,
    ne: el.length,
    nn,
    nd,
    fix,
    dg,
    K,
    el,
    x: new Float64Array(nd),
    b: new Float64Array(nd),
    r: new Float64Array(nd),
    d: new Float64Array(nd),
  };
}
const ue = new Float64Array(24),
  re = new Float64Array(24);
function mul(L, u, r) {
  const { conn, E, ne, K, fix, nd } = L;
  r.fill(0);
  for (let q = 0; q < ne; q++) {
    const c = q * 8,
      e = E[q];
    for (let m = 0, t = 0; m < 8; m++, t += 3) {
      const g = conn[c + m] * 3;
      ue[t] = u[g];
      ue[t + 1] = u[g + 1];
      ue[t + 2] = u[g + 2];
    }
    for (let i = 0, o = 0; i < 24; i++) {
      let s = 0;
      for (let j = 0; j < 24; j += 4, o += 4)
        s += K[o] * ue[j] + K[o + 1] * ue[j + 1] + K[o + 2] * ue[j + 2] + K[o + 3] * ue[j + 3];
      re[i] = s;
    }
    for (let m = 0, t = 0; m < 8; m++, t += 3) {
      const g = conn[c + m] * 3;
      r[g] += e * re[t];
      r[g + 1] += e * re[t + 1];
      r[g + 2] += e * re[t + 2];
    }
  }
  for (let i = 0; i < nd; i++) if (fix[i]) r[i] = 0;
}
function coarsen(F, h2K) {
  const [nx, ny, nz] = F.n,
    n = [nx, ny, nz].map((v) => Math.max(1, Math.ceil(v / 2))),
    Ec = new Float64Array(n[0] * n[1] * n[2]);
  F.el.forEach((e, q) => {
    const i = e % nx,
      j = ((e / nx) | 0) % ny,
      k = (e / (nx * ny)) | 0;
    Ec[(i >> 1) + n[0] * ((j >> 1) + n[1] * (k >> 1))] += F.E[q] / 8;
  });
  const CX = n[0] + 1,
    CY = n[1] + 1,
    fg = new Uint8Array(CX * CY * (n[2] + 1) * 3);
  for (let i = 0; i < F.nn; i++) {
    const w = F.g[i],
      x = w % F.NX,
      y = ((w / F.NX) | 0) % F.NY,
      z = (w / (F.NX * F.NY)) | 0;
    if (!(x & 1 || y & 1 || z & 1))
      for (let a = 0; a < 3; a++) fg[((x >> 1) + CX * ((y >> 1) + CY * (z >> 1))) * 3 + a] = F.fix[i * 3 + a];
  }
  const C = level(n, Ec, fg, h2K),
    pi = new Int32Array(F.nn * 8).fill(-1),
    pw = new Float32Array(F.nn * 8);
  for (let i = 0; i < F.nn; i++) {
    const w = F.g[i],
      p = [w % F.NX, ((w / F.NX) | 0) % F.NY, (w / (F.NX * F.NY)) | 0];
    let c = 0;
    for (let m = 0; m < 8; m++) {
      let wt = 1,
        q = [];
      for (let a = 0; a < 3; a++) {
        const s = (m >> a) & 1;
        if (p[a] & 1) {
          wt *= 0.5;
          q.push((p[a] >> 1) + s);
        } else {
          if (s) wt = 0;
          q.push(p[a] >> 1);
        }
      }
      if (wt > 0) {
        const t = C.nid[q[0] + CX * (q[1] + CY * q[2])];
        if (t >= 0) {
          pi[i * 8 + c] = t;
          pw[i * 8 + c++] = wt;
        }
      }
    }
  }
  F.pi = pi;
  F.pw = pw;
  return C;
}
const smooth = (L, n, zero) => {
  const { x, b, r, d, dg, nd, fix } = L; // Chebyshev smoother
  const lm = L.lm,
    a = lm / 6,
    t = (lm + a) / 2,
    de = (lm - a) / 2,
    s1 = t / de;
  let rho = 1 / s1;
  if (zero) {
    x.fill(0);
    r.set(b);
  } else {
    mul(L, x, r);
    for (let i = 0; i < nd; i++) r[i] = b[i] - r[i];
  }
  for (let i = 0; i < nd; i++) {
    d[i] = fix[i] ? 0 : r[i] / dg[i] / t;
    x[i] += d[i];
  }
  for (let k = 1; k < n; k++) {
    mul(L, d, L.t || (L.t = new Float64Array(nd)));
    const rn = 1 / (2 * s1 - rho),
      c1 = rn * rho,
      c2 = (2 * rn) / de;
    rho = rn;
    for (let i = 0; i < nd; i++) {
      r[i] -= L.t[i];
      d[i] = fix[i] ? 0 : c1 * d[i] + (c2 * r[i]) / dg[i];
      x[i] += d[i];
    }
  }
};
function vcycle(H, l) {
  const L = H[l];
  if (l === H.length - 1) {
    smooth(L, 40, true);
    return;
  }
  smooth(L, 3, true);
  const C = H[l + 1];
  mul(L, L.x, L.r);
  C.b.fill(0);
  for (let i = 0; i < L.nn; i++)
    for (let a = 0; a < 3; a++) {
      const k = i * 3 + a;
      if (L.fix[k]) continue;
      const v = L.b[k] - L.r[k];
      for (let m = i * 8; m < i * 8 + 8 && L.pi[m] >= 0; m++) C.b[L.pi[m] * 3 + a] += L.pw[m] * v;
    }
  for (let i = 0; i < C.nd; i++) if (C.fix[i]) C.b[i] = 0;
  vcycle(H, l + 1);
  for (let i = 0; i < L.nn; i++)
    for (let a = 0; a < 3; a++) {
      const k = i * 3 + a;
      if (L.fix[k]) continue;
      let v = 0;
      for (let m = i * 8; m < i * 8 + 8 && L.pi[m] >= 0; m++) v += L.pw[m] * C.x[L.pi[m] * 3 + a];
      L.x[k] += v;
    }
  smooth(L, 3, false);
}
export function solve(vx, mat, bc, prog = () => {}, tol = 1e-5, maxit = 600) {
  const nu = Math.min(0.42, mat.nu || 0.36),
    K = Ke(nu, vx.h),
    P = 1.4,
    Ec = new Float64Array(vx.rho.length);
  for (let e = 0; e < Ec.length; e++) if (vx.rho[e] > 0) Ec[e] = mat.E * Math.pow(vx.rho[e], P);
  const L0 = level(vx.n, Ec, null, K),
    { NX, NY, nid, conn, nn, nd, ne, el, fix } = L0,
    nz = vx.n[2],
    [nx, ny] = vx.n,
    Ee = L0.E,
    xyz = new Array(nd);
  for (let i = 0; i < nn; i++) {
    const w = L0.g[i];
    xyz[i * 3] = vx.o[0] + (w % NX) * vx.h;
    xyz[i * 3 + 1] = vx.o[1] + (((w / NX) | 0) % NY) * vx.h;
    xyz[i * 3 + 2] = vx.o[2] + ((w / (NX * NY)) | 0) * vx.h;
  }
  const f = new Float64Array(nd),
    info = bc({ xyz, nn, h: vx.h, lo: vx.lo, hi: vx.hi, f, fix, w: L0.dg }) || {},
    H = [L0];
  let s_ = 1;
  while (H[H.length - 1].nn > 250 && Math.min(...H[H.length - 1].n) > 1 && H.length < 6) {
    s_ *= 2;
    H.push(
      coarsen(
        H[H.length - 1],
        K.map((v) => v * s_),
      ),
    );
  }
  for (const L of H) {
    const v = L.d,
      t = L.r;
    for (let i = 0; i < L.nd; i++) v[i] = L.fix[i] ? 0 : (Math.sin(i * 12.9898) * 43758.5453) % 1;
    let lm = 1;
    for (let k = 0; k < 14; k++) {
      mul(L, v, t);
      let m = 0;
      for (let i = 0; i < L.nd; i++) {
        t[i] = L.fix[i] ? 0 : t[i] / L.dg[i];
        m += t[i] * t[i];
      }
      lm = Math.sqrt(m);
      for (let i = 0; i < L.nd; i++) v[i] = t[i] / (lm || 1);
    }
    L.lm = lm * 1.15;
  }
  const u = new Float64Array(nd),
    r = new Float64Array(nd),
    p = new Float64Array(nd),
    Ap = new Float64Array(nd),
    z = L0.x;
  let rz = 0,
    b2 = 0,
    it = 0,
    rr = 1;
  for (let i = 0; i < nd; i++) {
    r[i] = fix[i] ? 0 : f[i];
    b2 += r[i] * r[i];
  }
  L0.b.set(r);
  vcycle(H, 0);
  for (let i = 0; i < nd; i++) {
    p[i] = z[i];
    rz += r[i] * z[i];
  }
  for (; it < maxit && b2 > 0; it++) {
    mul(L0, p, Ap);
    let pA = 0;
    for (let i = 0; i < nd; i++) pA += p[i] * Ap[i];
    const al = rz / pA;
    let n2 = 0;
    for (let i = 0; i < nd; i++) {
      u[i] += al * p[i];
      r[i] -= al * Ap[i];
      n2 += r[i] * r[i];
    }
    rr = Math.sqrt(n2 / b2);
    if (rr < tol) break;
    L0.b.set(r);
    vcycle(H, 0);
    let s = 0;
    for (let i = 0; i < nd; i++) s += r[i] * z[i];
    const be = s / rz;
    rz = s;
    for (let i = 0; i < nd; i++) p[i] = z[i] + be * p[i];
    if (it % 4 === 0) prog(Math.min(0.95, Math.log(rr + 1e-12) / Math.log(tol)), 'Solving');
  }
  // Von Mises stress in the material (element centre)
  const B = Bm(0, 0, 0, vx.h),
    D = Dm(nu),
    vm = new Float32Array(ne),
    sz = new Float32Array(ne),
    eps = new Float64Array(6),
    sg = new Float64Array(6),
    nv = new Float32Array(nn),
    nw = new Float32Array(nn);
  let energy = 0;
  for (let q = 0; q < ne; q++) {
    for (let a = 0; a < 6; a++) {
      let s = 0;
      for (let m = 0; m < 8; m++) for (let c = 0; c < 3; c++) s += B[a][m * 3 + c] * u[conn[q * 8 + m] * 3 + c];
      eps[a] = s;
    }
    for (let a = 0; a < 6; a++) {
      let s = 0;
      for (let b = 0; b < 6; b++) s += D[a][b] * eps[b];
      sg[a] = s * mat.E;
    }
    const [x, y, w, xy, yz, zx] = sg;
    vm[q] = Math.sqrt(((x - y) ** 2 + (y - w) ** 2 + (w - x) ** 2) / 2 + 3 * (xy * xy + yz * yz + zx * zx));
    sz[q] = Math.max(0, w);
    for (let m = 0; m < 8; m++) {
      nv[conn[q * 8 + m]] += vm[q] * vx.rho[el[q]];
      nw[conn[q * 8 + m]] += vx.rho[el[q]];
    }
  }
  for (let i = 0; i < nn; i++) nv[i] /= nw[i] || 1;
  let um = 0;
  for (let i = 0; i < nn; i++) um = Math.max(um, Math.hypot(u[i * 3], u[i * 3 + 1], u[i * 3 + 2]));
  for (let i = 0; i < nd; i++) energy += u[i] * f[i];
  const dense = [],
    zz = [];
  for (let q = 0; q < ne; q++)
    if (vx.rho[el[q]] > 0.2) {
      dense.push(vm[q]);
      zz.push(sz[q]);
    }
  const F = Float32Array.from(dense).sort(),
    Z = Float32Array.from(zz).sort(),
    pc = (A, x) => (A.length ? A[Math.min(A.length - 1, (A.length * x) | 0)] : 0);
  let qm = 0;
  for (let q = 0; q < ne; q++) if (vm[q] > vm[qm] && vx.rho[el[q]] > 0.2) qm = q;
  const e = el[qm],
    hot = [e % nx, ((e / nx) | 0) % ny, (e / (nx * ny)) | 0].map((i, a) => vx.o[a] + (i + 0.5) * vx.h);
  prog(1, 'Done');
  return {
    u: Float32Array.from(u),
    nid,
    NX,
    NY,
    NZ: nz + 1,
    levels: H.length,
    vm: nv,
    xyz: Float32Array.from(xyz),
    it,
    res: rr,
    ne,
    nn,
    umax: um,
    s99: pc(F, 0.995),
    smax: F[F.length - 1] || 0,
    sz99: pc(Z, 0.995),
    hot,
    energy: energy / 2,
    h: vx.h,
    o: vx.o,
    n: vx.n,
    info,
  };
}
// Load cases. F in N (total force).
export const CASES = {
  druck: { n: 'Squeeze', d: 'Stands on the floor, load from above' },
  biegung: { n: 'Bend', d: 'Rests on both ends, load in the middle' },
  zug: { n: 'Pull', d: 'Fixed at one end, pulled at the other' },
};
export function bcFor(kind, F, o = {}) {
  return (g) => {
    const { xyz, nn, h, f, fix } = g,
      lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < nn * 3; i++) {
      const a = i % 3;
      lo[a] = Math.min(lo[a], xyz[i]);
      hi[a] = Math.max(hi[a], xyz[i]);
    }
    const L = hi.map((x, i) => x - lo[i]),
      ax = L[0] >= L[1] ? 0 : 1,
      load = (ids, a, s) => {
        let W = 0;
        for (const i of ids) W += g.w[i * 3 + a];
        for (const i of ids) f[i * 3 + a] += (s * F * g.w[i * 3 + a]) / W;
      },
      pick = (fn) => {
        const r = [];
        for (let i = 0; i < nn; i++) if (fn(xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2], i)) r.push(i);
        return r;
      },
      hold = (ids, A) =>
        ids.forEach((i) =>
          A.forEach((a) => {
            fix[i * 3 + a] = 1;
          }),
        );
    const c = (i, a) => xyz[i * 3 + a],
      top = o.pad || 0,
      eps = h * 0.6;
    // top and bottom node of each column
    const col = new Map();
    for (let i = 0; i < nn; i++) {
      const k = Math.round(c(i, 0) / h) * 100003 + Math.round(c(i, 1) / h),
        q = col.get(k);
      if (!q) col.set(k, [i, i]);
      else {
        if (c(i, 2) < c(q[0], 2)) q[0] = i;
        if (c(i, 2) > c(q[1], 2)) q[1] = i;
      }
    }
    const tops = [...col.values()].map((q) => q[1]),
      bots = [...col.values()].map((q) => q[0]);
    if (kind === 'zug') {
      const a = L.indexOf(Math.max(...L)),
        d = Math.max(h * 1.1, L[a] * 0.06);
      hold(
        pick((x, y, z, i) => c(i, a) < lo[a] + d),
        [0, 1, 2],
      );
      load(
        pick((x, y, z, i) => c(i, a) > hi[a] - d),
        a,
        1,
      );
      return { axis: a };
    }
    if (kind === 'biegung') {
      const s = Math.max(h * 1.1, L[ax] * 0.05),
        A = bots.filter((i) => c(i, ax) < lo[ax] + s),
        B = bots.filter((i) => c(i, ax) > hi[ax] - s),
        T = tops.filter((i) => Math.abs(c(i, ax) - (lo[ax] + hi[ax]) / 2) < s);
      hold(A, [2]);
      hold(B, [2]);
      hold(A.slice(0, 1), [0, 1]);
      hold(A, [ax]);
      const o1 = 1 - ax;
      hold(A.slice(0, 2), [o1]);
      hold(B.slice(0, 1), [o1]);
      load(T, 2, -1);
      return { axis: ax };
    }
    hold(
      pick((x, y, z) => z < lo[2] + Math.max(eps, L[2] * (o.flat || 0.01))),
      [0, 1, 2],
    );
    load(
      tops.filter((i) => c(i, 2) > hi[2] - Math.max(eps, L[2] * (o.flat || 0.01))),
      2,
      -1,
    );
    return { axis: 2 };
  };
}
export function verdict(r, mat, F) {
  const sy = mat.sy,
    su = mat.su,
    sfy = sy / (r.s99 || 1e-9),
    sfz = (su * mat.zf) / (r.sz99 || 1e-9),
    sf = Math.min(sfy, sfz),
    soft = mat.cls === 'gummi';
  return {
    sf,
    Fy: F * sf,
    Fb: F * Math.min(su / (r.s99 || 1e-9), sfz),
    mode: sfz < sfy ? 'layers' : soft ? 'set' : 'yield',
    ok: sf >= 2 ? 'holds' : sf >= 1 ? 'tight' : 'fails',
    k: F / (r.umax || 1e-9),
  };
}
