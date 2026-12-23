// Typical values (data sheets, room temperature). E, sy, su in MPa, eu = elongation at break, rho g/cm³,
// td = loss factor, zf = strength across the layers
import { CONFIG } from '../config.js';
export const MAT = {
  TPU: {
    n: 'TPU 95A (printed)',
    E: 45,
    sy: 9,
    su: 32,
    eu: 4.5,
    rho: 1.21,
    td: 0.13,
    zf: 0.75,
    cls: 'gummi',
    col: '#17191c',
    nu: 0.45,
  },
  PETG: {
    n: 'PETG (printed)',
    E: 1900,
    sy: 45,
    su: 48,
    eu: 0.12,
    rho: 1.27,
    td: 0.03,
    zf: 0.6,
    cls: 'zaeh',
    col: CONFIG.accent,
    nu: 0.38,
  },
  PLA: {
    n: 'PLA (printed)',
    E: 3000,
    sy: 52,
    su: 55,
    eu: 0.04,
    rho: 1.24,
    td: 0.02,
    zf: 0.55,
    cls: 'sproede',
    col: '#f2f2ee',
    nu: 0.36,
  },
  ABS: {
    n: 'ABS (printed)',
    E: 1900,
    sy: 35,
    su: 37,
    eu: 0.09,
    rho: 1.05,
    td: 0.03,
    zf: 0.5,
    cls: 'zaeh',
    col: '#d8221f',
    nu: 0.37,
  },
  PACF: {
    n: 'PA6-CF (printed)',
    E: 6500,
    sy: 85,
    su: 95,
    eu: 0.03,
    rho: 1.17,
    td: 0.02,
    zf: 0.4,
    cls: 'sproede',
    col: '#2c2f33',
    nu: 0.35,
  },
  PA12: {
    n: 'PA12 (SLS, print service)',
    E: 1700,
    sy: 42,
    su: 48,
    eu: 0.18,
    rho: 1.01,
    td: 0.04,
    zf: 0.9,
    cls: 'zaeh',
    col: '#cfd3d6',
    nu: 0.39,
  },
  ALU: {
    n: 'Aluminium 6061-T6',
    E: 69000,
    sy: 276,
    su: 310,
    eu: 0.12,
    rho: 2.7,
    td: 0.002,
    zf: 1,
    cls: 'metall',
    col: '#c7ccd1',
    nu: 0.33,
  },
  STAHL: {
    n: 'Structural steel S235',
    E: 210000,
    sy: 235,
    su: 390,
    eu: 0.26,
    rho: 7.85,
    td: 0.002,
    zf: 1,
    cls: 'metall',
    col: '#8d9399',
    nu: 0.3,
  },
  EICHE: {
    n: 'Oak (along the grain)',
    E: 12000,
    sy: 70,
    su: 90,
    eu: 0.009,
    rho: 0.7,
    td: 0.02,
    zf: 0.1,
    cls: 'sproede',
    col: '#c99b63',
    nu: 0.35,
  },
  GLAS: {
    n: 'Float glass',
    E: 70000,
    sy: 45,
    su: 45,
    eu: 0.00065,
    rho: 2.5,
    td: 0.001,
    zf: 1,
    cls: 'sproede',
    col: '#cfe9e4',
    nu: 0.22,
  },
  KARTON: {
    n: 'Corrugated board, B flute (liner direction)',
    E: 900,
    sy: 7,
    su: 9,
    eu: 0.018,
    rho: 0.14,
    td: 0.1,
    zf: 0.5,
    cls: 'sproede',
    col: '#b98a55',
    nu: 0.3,
  },
};
// Engineering stress over strain
export function stress(m, e) {
  if (e <= 0) return 0;
  if (e >= m.eu) return 0;
  if (m.cls === 'gummi') {
    const a = m.sy * (1 - Math.exp((-m.E * e) / m.sy));
    return a + (m.su - m.sy) * Math.pow(e / m.eu, 1.6);
  }
  const ey = m.sy / m.E;
  if (e < ey * 0.85) return m.E * e;
  if (m.cls === 'sproede') {
    const t = (e - ey * 0.85) / Math.max(1e-9, m.eu - ey * 0.85);
    return m.sy * 0.85 + (m.su - m.sy * 0.85) * (1 - Math.pow(1 - Math.min(1, t), 2));
  }
  const eu = m.cls === 'metall' ? m.eu * 0.65 : ey * 1.9; // necking starts
  if (e < eu) {
    const t = (e - ey * 0.85) / (eu - ey * 0.85);
    return m.sy * 0.85 + (m.su - m.sy * 0.85) * (1 - Math.pow(1 - t, m.cls === 'metall' ? 5 : 2.4));
  }
  const t = (e - eu) / (m.eu - eu);
  return m.cls === 'metall' ? m.su * (1 - 0.22 * t * t) : m.su * (0.66 + 0.34 * Math.exp(-7 * t));
}
export const neck = (m, e) => {
  if (m.cls === 'gummi' || m.cls === 'sproede') return 0;
  const ey = m.sy / m.E,
    eu = m.cls === 'metall' ? m.eu * 0.65 : ey * 1.9;
  return Math.max(0, Math.min(1, (e - eu) / (m.eu - eu)));
};
// Tensile test on the standard specimen (ISO 527 1A: 10 × 4 mm, L0 = 50 mm)
export function tensile(k, spec = {}) {
  const m = MAT[k],
    b = spec.b || 10,
    t = spec.t || 4,
    L0 = spec.L0 || 50,
    z = spec.dir === 'Z',
    f = z ? m.zf : 1,
    mm = z
      ? { ...m, sy: m.sy * f, su: m.su * f, eu: m.eu * Math.max(0.12, f * f), cls: m.cls === 'zaeh' ? 'sproede' : m.cls }
      : m,
    A = b * t,
    N = 240,
    P = [];
  let W = 0,
    pe = 0,
    ps = 0,
    Fm = 0,
    sm = 0;
  for (let i = 0; i <= N; i++) {
    const e = mm.eu * Math.pow(i / N, m.cls === 'metall' || m.cls === 'zaeh' ? 1.7 : 1) * 0.99999,
      s = stress(mm, e);
    W += ((s + ps) / 2) * (e - pe);
    pe = e;
    ps = s;
    if (s > sm) {
      sm = s;
      Fm = s * A;
    }
    P.push({ e, s, F: s * A, dl: e * L0, neck: neck(mm, e) });
  }
  return {
    mat: k,
    m: mm,
    A,
    L0,
    pts: P,
    Fmax: Fm,
    smax: sm,
    Fy: mm.sy * A,
    dlBreak: mm.eu * L0,
    energy: (W * A * L0) / 1000,
    type: mm.cls,
  };
}
// Three-point bending (ISO 178: 80 × 10 × 4 mm, span 64 mm): cross section in fibres, Bernoulli hypothesis
export function bending(k, spec = {}) {
  const m = MAT[k],
    b = spec.b || 10,
    h = spec.h || 4,
    L = spec.L || 64,
    P = [],
    n = 40;
  let Fm = 0,
    brk = null,
    yl = null;
  for (let i = 1; i <= 400; i++) {
    const w = i * ((L * 0.3) / 400),
      er = (6 * w * h) / (L * L);
    let M = 0;
    for (let j = 0; j < n; j++) {
      const y = (((j + 0.5) / n) * h) / 2,
        e = (er * y) / (h / 2);
      M += 2 * stress({ ...m, eu: 1e9, eu0: m.eu }, Math.min(e, m.eu * 0.999)) * 0 + 2 * sig(m, e) * y * b * (h / 2 / n);
    }
    const F = (4 * M) / L;
    if (!yl && er >= m.sy / m.E) yl = { w, F };
    if (er >= m.eu) {
      brk = { w, F };
      break;
    }
    Fm = Math.max(Fm, F);
    P.push({ w, F, er });
  }
  return { mat: k, m, pts: P, Fmax: Fm, yield: yl, brk, L, b, h };
}
const sig = (m, e) => stress(m, Math.min(e, m.eu * 0.9999));
