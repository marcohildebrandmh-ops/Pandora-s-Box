// Factory: printer rack, two robot arms, conveyor, mobile robot and plan board. Plays the plan from core/fabrik.js in time-lapse.
import { THREE, W, B, animate, wake, shadow, hit } from './world.js';
import { nf } from './ui.js';
import { CONFIG, NEON, col } from './brand.js';
import * as D from './data.js';
import * as SC from './screens.js';
import { BOARDS } from './boards.js';
import { bauen, winkel } from './arm.js';
import * as F from '../core/fabrik.js';
import { gunzip } from '../core/model.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const V3 = THREE.Vector3,
  PI = Math.PI,
  N = 12,
  cl = (x, a, b) => Math.max(a, Math.min(b, x)),
  weich = (k) => k * k * (3 - 2 * k);
export const FARBE = [NEON, '#e879c9', '#ff9a3c', '#f2f5f6', '#b79cff', '#4fd1b5', '#ff7a90', '#c9a86a'];
export const Z = { P: null, t: 0, v: 1, an: true, R: null, zu: new Set() };
// ---------- Data and plan
const heute = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
let muster = null;
const bsp = () =>
  (muster ||= [
    ...D.PROD.slice(0, 3).map((p, i) => ({ id: 'b' + (i + 1), p: p.id, z: [40, 20, 5][i], f: heute([14, 9, 21][i]) })),
  ]);
export const beispiel = () => !(D.S.fab && D.S.fab.A);
export const auftraege = () => (beispiel() ? bsp() : D.S.fab.A);
export const einst = () => ({ ...F.NORM, ...((D.S.fab && D.S.fab.e) || {}) });
const tc = {};
export const teil = (p) => {
  const c = (tc[p] ||= D.cost(p));
  return c
    ? {
        h: c.h,
        farben: c.lines
          .map((l) => l[0])
          .sort()
          .join('+'),
        gramm: c.gr,
      }
    : { h: 1, farben: '', gramm: 0 };
};
export const name = (p) => (D.PROD.concat(D.BOTS).find((q) => q.id === p) || { t: p }).t;
export const teile = () =>
  D.PROD.concat(D.BOTS)
    .filter((p) => D.cost(p.id))
    .map((p) => [p.id, p.t]);
let start = new Date(),
  schl = '';
export function rechne(neu) {
  if (neu) start = new Date();
  const A = auftraege(),
    e = einst(),
    s = JSON.stringify([A, e, +start]);
  if (s === schl && Z.P) return Z.P;
  schl = s;
  for (const k in tc) delete tc[k];
  const A_ = A.map((a) => (a.ext ? { ...a, fertig: a.z } : a));
  Z.P = F.plane(A_, e, teil, start);
  Z.rat = F.rat(Z.P, A_, e, teil, start);
  Z.t = Z.P.start;
  Z.weg = new Set();
  mal();
  Z.zu.forEach((f) => f());
  if (Z.R) {
    Z.R.neu();
    lauf();
  }
  return Z.P;
}
export const setze = (A, e) => {
  D.setFab({ A: A || auftraege().map((a) => ({ ...a })), e: e || (D.S.fab && D.S.fab.e) || {} });
  rechne(true);
};
export const farbe = (id) =>
  FARBE[
    Math.max(
      0,
      Z.P.A.findIndex((a) => a.id === id),
    ) % FARBE.length
  ];
// ---------- Plan board
let tafel = null,
  letzt = 0;
const mal = () => {
  if (tafel) tafel.d();
};
const FT = (s, w = 600) => `${w} ${s}px Inter, sans-serif`;
export function male(x, B_, H) {
  const P = Z.P;
  x.fillStyle = '#0c1012';
  x.fillRect(0, 0, B_, H);
  if (!P) return;
  const T = (t, a, b, f, c, al = 'left') => {
      x.font = f;
      x.fillStyle = c;
      x.textAlign = al;
      x.fillText(t, a, b);
    },
    hell = '#f3f6f7',
    grau = '#8d999f',
    st = F.stand(P, Z.t),
    ende = F.datum(P, P.ende),
    jetzt = F.datum(P, Z.t);
  T('Production plan', 50, 84, FT(50, 760), hell);
  T(
    beispiel()
      ? 'Sample. Tap and enter your own orders.'
      : `${P.A.length} ${P.A.length === 1 ? 'order' : 'orders'}, ${nf(P.rest)} parts open`,
    50,
    124,
    FT(25, 500),
    grau,
  );
  [
    [P.rest ? ende.t : 'nothing open', 'all done'],
    [`${nf(Math.min(st.n, P.roh))} / ${nf(P.roh)}`, 'made, incl. reserve'],
    [nf(P.nutzD * 100) + ' %', 'printer utilisation'],
    [`${jetzt.t} ${jetzt.h}`, 'time-lapse clock'],
  ].forEach(([a, b], i) => {
    const X = B_ - 50 - (3 - i) * 300;
    T(a, X, 84, FT(33, 760), i === 0 ? (P.spaet ? '#ff9a3c' : NEON) : hell, 'right');
    T(b, X, 122, FT(21, 500), grau, 'right');
  });
  // Bar chart per printer
  const x0 = 150,
    x1 = B_ - 50,
    y0 = 190,
    n = P.s.n,
    dE = Math.max(P.start + 6, P.ende),
    rh = Math.min(46, 400 / n),
    X = (t) => x0 + ((t - P.start) / (dE - P.start)) * (x1 - x0),
    y1 = y0 + rh * n,
    tage = (dE - P.start) / 24,
    sch = tage > 60 ? 14 : tage > 24 ? 7 : tage > 12 ? 2 : 1;
  for (let i = Math.floor(P.start / 24); i * 24 < dE; i++) {
    if (P.K.offen(i)) {
      const a = Math.max(x0, X(i * 24 + P.s.ab)),
        b = Math.min(x1, X(i * 24 + P.s.ab + P.s.std));
      if (b > a) {
        x.fillStyle = '#182024';
        x.fillRect(a, y0 - 6, b - a, y1 - y0 + 6);
      }
    }
    if (i % sch === 0 && X(i * 24) >= x0 - 1 && X(i * 24) < x1 - 60) {
      x.fillStyle = '#2b363b';
      x.fillRect(X(i * 24), y0 - 14, 2, y1 - y0 + 14);
      T(F.datum(P, i * 24 + 1).t, X(i * 24) + 8, y0 - 14, FT(20, 500), grau);
    }
  }
  for (let i = 0; i < n; i++) T('Printer ' + (i + 1), 50, y0 + rh * i + rh * 0.68, FT(Math.min(20, rh * 0.6), 500), grau);
  const fb = Object.fromEntries(P.A.map((a) => [a.id, farbe(a.id)])),
    br = P.jobs.length > 900;
  for (const j of P.jobs) {
    const a = X(j.von),
      w = Math.max(1, X(j.bis) - a - (br ? 0 : 1.5));
    x.globalAlpha = j.bis <= Z.t ? 0.38 : 1;
    x.fillStyle = fb[j.a];
    x.fillRect(a, y0 + rh * j.m + rh * 0.14, w, rh * 0.72);
  }
  x.globalAlpha = 1;
  if (!P.jobs.length) T('No open orders', (x0 + x1) / 2, (y0 + y1) / 2 + 10, FT(30, 600), grau, 'center');
  x.fillStyle = '#ffffff';
  x.fillRect(Math.min(x1, X(Z.t)) - 1.5, y0 - 10, 3, y1 - y0 + 14);
  // Orders
  const L = P.A.slice(0, 6),
    sp = L.length > 3 ? 2 : 1,
    cw = (B_ - 100 - (sp - 1) * 50) / sp,
    a0 = y1 + 48,
    ah = Math.min(74, (H - a0 - 20) / Math.ceil(L.length / sp));
  L.forEach((a, i) => {
    const X0 = 50 + (i % sp) * (cw + 50),
      Y = a0 + Math.floor(i / sp) * ah,
      ok = !a.spaet,
      fz = Math.min(26, ah * 0.38);
    x.fillStyle = fb[a.id];
    x.beginPath();
    x.roundRect(X0, Y, 14, fz, 4);
    x.fill();
    T(`${nf(a.z)} × ${name(a.p)}`, X0 + 28, Y + fz * 0.86, FT(fz, 650), hell);
    T(
      a.ext
        ? 'at the manufacturer'
        : !a.rest
          ? 'done'
          : F.datum(P, a.ende).t + (ok ? (a.f ? ', on time' : '') : `, ${a.spaet} ${a.spaet === 1 ? 'day' : 'days'} late`),
      X0 + cw,
      Y + fz * 0.86,
      FT(fz * 0.9, 650),
      ok ? NEON : '#ff9a3c',
      'right',
    );
    x.fillStyle = '#232c30';
    x.beginPath();
    x.roundRect(X0 + 28, Y + fz * 1.25, cw - 28, 9, 4);
    x.fill();
    const k = a.ext ? 0 : a.roh ? Math.min(1, (st.f[a.id] || 0) / a.roh) : 1;
    if (k > 0) {
      x.fillStyle = fb[a.id];
      x.beginPath();
      x.roundRect(X0 + 28, Y + fz * 1.25, Math.max(9, (cw - 28) * k), 9, 4);
      x.fill();
    }
  });
  if (P.A.length > 6) T(`and ${P.A.length - 6} more`, B_ - 50, H - 14, FT(20, 500), grau, 'right');
}
// ---------- Hall
const std = (color, roughness = 0.45, metalness = 0.05, o = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
const kiste = (x, y, z, a = 0, b = 0, c = 0, r = 0.006) =>
    new RoundedBoxGeometry(x, y, z, 2, Math.min(r, x / 2.1, y / 2.1, z / 2.1)).translate(a, b, c),
  rolle = (r, l, a, b, c, ax = 'y', n = 24) => {
    const g = new THREE.CylinderGeometry(r, r, l, n).toNonIndexed();
    if (ax === 'x') g.rotateZ(PI / 2);
    if (ax === 'z') g.rotateX(PI / 2);
    return g.translate(a, b, c);
  };
const eins = (L) => mergeGeometries(L.map((g) => (g.index ? g.toNonIndexed() : g)));
async function ladeTeile() {
  const r = await fetch('fabrik/teile.bin');
  if (!r.ok) throw new Error('fabrik/teile.bin is missing');
  const u = await gunzip(await r.arrayBuffer()),
    b = u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength),
    hl = new DataView(b).getUint32(0, true),
    H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, hl))),
    o = 4 + hl,
    G = {};
  for (const [k, q] of Object.entries(H)) {
    const p = new Int16Array(b, o + q.o, q.n * 3),
      n = new Int8Array(b, o + q.o + q.n * 6, q.n * 3),
      c = new Uint8Array(b, o + q.o + q.n * 9, q.n * 3),
      P = new Float32Array(q.n * 3),
      M = new Float32Array(q.n * 3),
      C = new Float32Array(q.n * 3),
      K = new THREE.Color();
    let lo = [9, 9, 9],
      hi = [-9, -9, -9];
    for (let i = 0; i < q.n; i++)
      for (let a = 0; a < 3; a++) {
        const v = (P[i * 3 + a] = p[a * q.n + i] / 20000);
        lo[a] = Math.min(lo[a], v);
        hi[a] = Math.max(hi[a], v);
        M[i * 3 + a] = n[a * q.n + i] / 127;
      }
    for (let i = 0; i < q.n; i++) {
      K.setRGB(c[i] / 255, c[q.n + i] / 255, c[2 * q.n + i] / 255, THREE.SRGBColorSpace);
      K.toArray(C, i * 3);
      P[i * 3] -= (lo[0] + hi[0]) / 2;
      P[i * 3 + 1] -= lo[1];
      P[i * 3 + 2] -= (lo[2] + hi[2]) / 2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(M, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.userData.h = hi[1] - lo[1];
    G[k] = g;
  }
  return G;
}
const PX = (i) => -4.3 + 0.66 * (i % 6),
  PY = (i) => (i < 6 ? 1.05 : 0.3),
  PZ = -2.85,
  BETT = 0.125,
  RAUS = 0.33,
  BAND = 0.8,
  TORX = 2.0,
  ENDE = 3.5;
export async function setupFabrik(api, r) {
  tafel = SC.screen(r, 'disp_fabrik', 1700, male);
  if (!BOARDS.some((b) => b[0] === 'disp_fabrik')) BOARDS.push(['disp_fabrik', 'Production plan', 'planung', male, 1700, 888]);
  {
    const m = r.disp.disp_fabrik;
    m.userData.pick = 'board:disp_fabrik';
    m.updateWorldMatrix(true, false);
    r.hits.push(m);
  }
  const H = (id, c, s) => hit(r, id, B(...c), [s[0], s[2], s[1]]);
  H('farm', [-2.65, 2.88, 1], [4.1, 0.8, 1.9]);
  H('linie', [1.9, 1.0, 0.95], [3.7, 0.7, 1]);
  H('linie', [4.1, 1.6, 1.0], [0.7, 0.8, 1.5]);
  H('lager', [-5.1, -1.85, 1], [0.5, 2.3, 2]);
  H('lager', [4.75, -1.7, 0.7], [0.7, 2.1, 0.8]);
  const G = await ladeTeile(),
    S = r.scene,
    M = {
      w: std('#eceff0', 0.42),
      d: std('#23292d', 0.45, 0.2),
      s: std('#a9b2b7', 0.3, 0.9),
      p: std('#8f9aa0', 0.5, 0.3),
      n: new THREE.MeshBasicMaterial({ color: NEON }),
      k: std('#c9995f', 0.82),
      ki: std('#b5834a', 0.85),
    },
    o = new THREE.Object3D(),
    C = new THREE.Color();
  // Printers: twelve slots, one draw call per assembly
  const I = (g, m) => {
      const q = new THREE.InstancedMesh(g, m, N);
      q.frustumCulled = false;
      q.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      S.add(q);
      return q;
    },
    set = (q, i, x, y, z, s = 1) => {
      o.position.set(x, y, z);
      o.rotation.set(0, 0, 0);
      o.scale.setScalar(s);
      o.updateMatrix();
      q.setMatrixAt(i, o.matrix);
      q.instanceMatrix.needsUpdate = true;
    };
  const DR = {
    fest: [
      I(
        eins([
          kiste(0.43, 0.075, 0.4, 0, 0.055, 0, 0.02),
          kiste(0.44, 0.035, 0.05, 0, 0.545, -0.06, 0.012),
          kiste(0.07, 0.06, 0.06, -0.205, 0.1, -0.06, 0.01),
          kiste(0.07, 0.06, 0.06, 0.205, 0.1, -0.06, 0.01),
        ]),
        M.w,
      ),
      I(
        eins([
          kiste(0.032, 0.45, 0.04, -0.205, 0.33, -0.06, 0.005),
          kiste(0.032, 0.45, 0.04, 0.205, 0.33, -0.06, 0.005),
          kiste(0.39, 0.02, 0.36, 0, 0.012, 0, 0.006),
          kiste(0.13, 0.045, 0.01, 0.11, 0.058, 0.2, 0.004),
          rolle(0.03, 0.1, 0, 0.6, -0.06, 'x'),
        ]),
        M.d,
      ),
    ],
    rolle: I(eins([rolle(0.078, 0.055, 0, 0.6, -0.06, 'x', 36)]), std('#ffffff', 0.4)),
    bett: I(eins([kiste(0.24, 0.01, 0.24, 0, BETT - 0.02, 0, 0.003), kiste(0.05, 0.02, 0.3, 0, BETT - 0.034, 0, 0.004)]), M.s),
    platte: I(
      eins([
        kiste(0.26, 0.008, 0.26, 0, BETT - 0.006, 0, 0.003),
        kiste(0.05, 0.008, 0.04, 0, BETT - 0.006, 0.14, 0.003),
        kiste(0.03, 0.034, 0.014, 0, BETT + 0.013, 0.15, 0.004),
      ]),
      M.p,
    ),
    quer: I(eins([kiste(0.38, 0.022, 0.026, 0, 0.05, -0.03, 0.004)]), M.s),
    kopf: I(eins([kiste(0.062, 0.075, 0.062, 0, 0.058, 0, 0.012), rolle(0.006, 0.02, 0, 0.012, 0)]), M.w),
    led: I(eins([kiste(0.36, 0.007, 0.006, 0, 0.088, 0.201, 0.002)]), new THREE.MeshBasicMaterial({ color: '#ffffff' })),
  };
  for (const q of [DR.rolle, DR.led]) for (let i = 0; i < N; i++) q.setColorAt(i, C.set('#ffffff'));
  // The printed part grows: nothing above the print height is drawn
  const tm = std('#ffffff', 0.55, 0, { vertexColors: true }),
    wm = std('#ffffff', 0.55, 0, { vertexColors: true, side: THREE.DoubleSide });
  wm.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float hoch; varying float vD;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvD = hoch - position.y;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vD;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vD < 0.0) discard;');
  };
  const DT = {};
  const druckteil = (p) =>
    (DT[p] ||= (() => {
      const g = G[p] || G.enclosure;
      const q = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'color']) q.setAttribute(k, g.attributes[k]);
      q.setAttribute('hoch', new THREE.InstancedBufferAttribute(new Float32Array(N), 1));
      const m = I(q, wm);
      for (let i = 0; i < N; i++) set(m, i, 0, -9, 0, 0);
      return m;
    })());
  // Robots
  const arm = (x, z, y = 0) => {
    const p = new THREE.Group();
    p.position.set(x, y, z);
    S.add(p);
    const q = bauen({ scene: p, nodes: {} });
    q.g.position.set(0, 0, 0);
    q.ti.removeFromParent();
    q.zi.removeFromParent();
    return { ...q, p, w: 0, r: 0.5, y: 1.05, auf: 1, L: [], tip: new V3() };
  };
  const R1 = arm(-1.5, -1.75, 0.1),
    R2 = arm(4.1, -1.78);
  {
    const s = new THREE.Mesh(eins([kiste(0.36, 0.05, 0.3, 0, 0.005, 0, 0.012)]), M.d),
      t = new THREE.Mesh(eins([rolle(0.12, 0.6, 0, 0.32, 0, 'y', 40)]), M.w),
      l = new THREE.Mesh(eins([rolle(0.1215, 0.01, 0, 0.56, 0, 'y', 40)]), M.n),
      sh = shadow(0.3, 0.35);
    sh.position.y = -0.095;
    R1.p.add(s, t, l, sh);
  }
  for (const f of R2.fi) f.visible = false;
  {
    const c = new THREE.Mesh(eins([rolle(0.013, 0.06, 0, -0.1, 0), rolle(0.02, 0.012, 0, -0.13, 0)]), M.s),
      g = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.024, 28), M.p);
    g.position.y = -0.148;
    g.material = M.d;
    R2.gr.add(c, g);
  }
  R1.w = PI * 0.5;
  R1.zx = -1.5;
  const stelle = (R) => {
    const p = R.tip.set(Math.sin(R.w) * R.r, R.y, Math.cos(R.w) * R.r),
      k = winkel(p);
    R.q1.rotation.y = R.w;
    R.q2.rotation.x = k.t1;
    R.q3.rotation.x = k.t2 - k.t1;
    R.q4.rotation.x = -k.t2;
    R.q6.rotation.y = -R.w;
    R.fi[0].position.x = -(0.012 + R.auf * 0.03);
    R.fi[1].position.x = -R.fi[0].position.x;
    p.add(R.p.position);
    if (R.halt) R.halt.position.copy(p).add(R.halt.userData.ab);
  };
  const pol = (x, z) => [(Math.atan2(x, z) + 2 * PI + 1e-3) % (2 * PI), Math.hypot(x, z)],
    fahr = (R, dt) => {
      const s = R.L[0];
      if (!s) return false;
      if (!s.v) {
        s.v = { w: R.w, r: R.r, y: R.y, auf: R.auf, x: R.p.position.x };
        s.k = 0;
        s.vor && s.vor();
      }
      s.k = Math.min(1, s.k + dt / s.d);
      const e = weich(s.k);
      for (const q of ['w', 'r', 'y', 'auf']) if (s[q] !== undefined) R[q] = s.v[q] + (s[q] - s.v[q]) * e;
      if (s.x !== undefined) R.p.position.x = s.v.x + (s.x - s.v.x) * e;
      stelle(R);
      if (s.k >= 1) {
        R.L.shift();
        s.f && s.f();
      }
      return true;
    };
  // Parts on the belt: plate with handle and printed part
  const pg = DR.platte.geometry,
    band = [];
  const stueck = (p) => {
    const g = new THREE.Group(),
      a = new THREE.Mesh(pg, M.p),
      b = new THREE.Mesh(G[p] || G.enclosure, tm);
    a.position.y = -BETT;
    b.position.y = -0.002;
    g.add(a, b);
    g.userData = { p, teil: b, platte: a, ab: new V3(0, -0.03, -0.15), s: 'arm' };
    S.add(g);
    return g;
  };
  const laser = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.52),
    new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
  );
  laser.rotation.y = PI / 2;
  laser.position.set(TORX, BAND + 0.28, -1.0);
  S.add(laser);
  // Box and mobile robot
  const kg = eins([
      kiste(0.4, 0.006, 0.32, 0, 0.003, 0, 0.001),
      kiste(0.4, 0.23, 0.006, 0, 0.115, 0.157, 0.001),
      kiste(0.4, 0.23, 0.006, 0, 0.115, -0.157, 0.001),
      kiste(0.006, 0.23, 0.32, 0.197, 0.115, 0, 0.001),
      kiste(0.006, 0.23, 0.32, -0.197, 0.115, 0, 0.001),
    ]),
    kd = eins([kiste(0.4, 0.005, 0.158, 0, 0, 0.079, 0.001)]),
    et = eins([kiste(0.1, 0.07, 0.002, 0.1, 0.13, 0.161, 0.0005)]),
    karton = () => {
      const g = new THREE.Group(),
        a = new THREE.Mesh(kg, M.k),
        e = new THREE.Mesh(et, M.w),
        D_ = [-1, 1].map((s) => {
          const q = new THREE.Group(),
            d = new THREE.Mesh(kd, M.ki);
          if (s > 0) d.rotation.y = PI;
          q.add(d);
          q.position.set(0, 0.232, s * 0.157);
          g.add(q);
          return q;
        });
      g.add(a, e);
      g.userData = { D: D_, n: 0, zu: 0 };
      klappe(g, 0);
      S.add(g);
      return g;
    },
    klappe = (g, k) => {
      g.userData.zu = k;
      g.userData.D[0].rotation.x = -(1 - k) * 2.1;
      g.userData.D[1].rotation.x = (1 - k) * 2.1;
    };
  const amr = new THREE.Group();
  amr.add(
    new THREE.Mesh(eins([kiste(0.52, 0.17, 0.44, 0, 0.13, 0, 0.05), kiste(0.46, 0.03, 0.38, 0, 0.63, 0, 0.01)]), M.w),
    new THREE.Mesh(
      eins([
        kiste(0.5, 0.05, 0.42, 0, 0.05, 0, 0.02),
        kiste(0.05, 0.42, 0.05, -0.17, 0.42, 0, 0.008),
        kiste(0.05, 0.42, 0.05, 0.17, 0.42, 0, 0.008),
        kiste(0.12, 0.05, 0.01, 0, 0.15, 0.218, 0.003),
        rolle(0.05, 0.03, 0, 0.235, 0.12, 'y', 28),
      ]),
      M.d,
    ),
    new THREE.Mesh(eins([kiste(0.524, 0.012, 0.444, 0, 0.1, 0, 0.004)]), M.n),
  );
  {
    const s = shadow(0.42, 0.42);
    s.position.y = 0.004;
    amr.add(s);
  }
  S.add(amr);
  const DOCK = [4.6, -1.05],
    WEG = [
      [4.6, -1.05],
      [4.4, -0.4],
      [4.42, 0.1],
      [4.75, 0.42],
    ],
    amrA = { k: 0, z: 'voll', t: 0 },
    rollen = [];
  let kart = null;
  const setA = (k) => {
    const n = WEG.length - 1,
      i = Math.min(n - 1, Math.floor(k * n)),
      f = k * n - i,
      a = WEG[i],
      b = WEG[i + 1];
    amr.position.set(a[0] + (b[0] - a[0]) * f, 0, a[1] + (b[1] - a[1]) * f);
  };
  setA(0);
  amrA.z = 'dock';
  const neuK = () => {
    kart = karton();
    kart.position.set(DOCK[0], 0.648, DOCK[1]);
    kart.scale.setScalar(0.01);
  };
  neuK();
  // ---------- Sequence
  const eis = Array(N).fill(null),
    wart = [];
  let vor = null,
    zeit = 0;
  const pick = (i) => {
    const x = PX(i),
      y = PY(i) + BETT + 0.02 - 0.1,
      rx = cl(x, -4.45, 0.3),
      [w, rr] = pol(x - rx, -0.62 + 0),
      hoch = y + (PY(i) > 0.6 ? 0.26 : 0.3),
      dx = Math.abs(R1.p.position.x - rx),
      eng = 0.47;
    let st = null;
    R1.L.push(
      { d: 0.4 + dx * 0.55, x: rx, w: PI * 0.5, r: eng, y: 1.05, auf: 1 },
      { d: 0.8, w, r: eng, y: hoch },
      { d: 0.55, r: rr, y: hoch },
      { d: 0.5, y },
      {
        d: 0.3,
        auf: 0.25,
        f: () => {
          st = stueck(eis[i].p);
          R1.halt = st;
          eis[i].leer = true;
        },
      },
      { d: 0.5, y: y + 0.22 + (G[eis[i].p] || G.enclosure).userData.h * 0.3 },
      {
        d: 0.5,
        r: eng,
        y: 1.2,
        f: () => {
          eis[i] = null;
        },
      },
      { d: 0.4 + Math.abs(rx - 0.05) * 0.5, x: 0.05, w: PI * 0.5, y: 1.22 },
      { d: 0.7, w: pol(0.4, 0.9)[0], r: pol(0.4, 0.9)[1], y: 1.05 },
      { d: 0.5, y: BAND + 0.03 - 0.1, vor: () => {}, frei: 1 },
      {
        d: 0.25,
        auf: 1,
        f: () => {
          R1.halt = null;
          st.userData.s = 'band';
          st.position.set(0.45, BAND + 0.002, -1.0);
          band.push(st);
        },
      },
      { d: 0.45, y: 1.05 },
      { d: 0.7, w: PI * 0.5, r: 0.5, y: 1.1 },
    );
  };
  const packen = (g) => {
    const h_ = g.userData.teil.geometry.userData.h,
      [w, rr] = pol(ENDE - 4.1, 0.78),
      w0 = w - 2 * PI,
      [w1, r1] = pol(0.5, 0.73),
      top = BAND + 0.002 + h_;
    R2.L.push(
      { d: 0.7, w: w0, r: rr, y: top + 0.2 },
      { d: 0.4, y: top },
      {
        d: 0.25,
        f: () => {
          const t = g.userData.teil,
            q = new THREE.Group();
          q.add(t);
          t.position.set(0, 0, 0);
          q.userData.ab = new V3(0, -h_, 0);
          S.add(q);
          R2.halt = q;
          g.userData.s = 'leer';
        },
      },
      { d: 0.45, y: top + 0.34 },
      { d: 0.9, w: w1, r: r1, y: 1.02 + h_ },
      { d: 0.4, y: 0.72 + h_ },
      {
        d: 0.2,
        f: () => {
          const q = R2.halt;
          R2.halt = null;
          S.remove(q);
          kart.userData.n++;
          if (kart.userData.n <= 3) {
            q.position.set((kart.userData.n - 2) * 0.02, 0.012 + (kart.userData.n - 1) * 0.012, 0);
            q.scale.setScalar(Math.min(1, 0.2 / Math.max(0.2, h_ + 0.02)));
            kart.add(q);
          }
        },
      },
      { d: 0.4, y: 1.06 + h_ * 0.4, r: 0.55 },
    );
  };
  const RZ = (i) => 2.5 - i * 0.43;
  function linie(dt) {
    // Removal
    if (!R1.L.length && wart.length && band.every((g) => g.position.x > 0.85)) {
      const i = wart.shift();
      if (eis[i]) pick(i);
    }
    if (!fahr(R1, dt)) stelle(R1);
    // Belt
    let v = 9;
    for (const g of band) {
      const u = g.userData;
      if (u.s === 'leer') {
        u.t = (u.t || 0) + dt;
        g.position.x += dt * 0.25;
        g.position.y -= dt * 0.5 * Math.min(1, u.t * 2);
        if (u.t > 0.7) {
          S.remove(g);
          u.weg = 1;
        }
        continue;
      }
      let z = Math.min(ENDE, v - 0.36);
      if (!u.ok && g.position.x <= TORX) z = Math.min(z, TORX);
      const x = Math.min(z, g.position.x + dt * 0.34);
      if (!u.ok && x >= TORX) {
        u.scan = (u.scan || 0) + dt;
        laser.material.opacity = 0.42 * Math.sin(Math.min(1, u.scan / 1.1) * PI);
        laser.position.x = TORX - 0.12 + Math.min(1, u.scan / 1.1) * 0.24;
        if (u.scan > 1.1) {
          u.ok = 1;
          laser.material.opacity = 0;
        }
      }
      g.position.x = x;
      v = x;
    }
    for (let i = band.length - 1; i >= 0; i--) if (band[i].userData.weg) band.splice(i, 1);
    // Packing
    const g0 = band.find((g) => g.userData.s === 'band');
    if (
      !R2.L.length &&
      g0 &&
      g0.position.x >= ENDE - 0.002 &&
      amrA.z === 'dock' &&
      kart &&
      kart.scale.x > 0.99 &&
      kart.userData.n < 3
    )
      packen(g0);
    if (!fahr(R2, dt)) stelle(R2);
    // Mobile robot: close the box, drive, drop off, return with a new box
    if (kart && kart.scale.x < 1) kart.scale.setScalar(Math.min(1, kart.scale.x + dt * 2.5));
    if (amrA.z === 'dock' && kart.userData.n >= 3 && !R2.L.length) {
      klappe(kart, Math.min(1, kart.userData.zu + dt * 1.6));
      if (kart.userData.zu >= 1) {
        amrA.z = 'hin';
        amrA.t = 0;
      }
    } else if (amrA.z === 'hin' || amrA.z === 'her') {
      amrA.t = Math.min(1, amrA.t + dt / 4.2);
      setA(amrA.z === 'hin' ? weich(amrA.t) : 1 - weich(amrA.t));
      if (amrA.z === 'hin') kart.position.set(amr.position.x, 0.648, amr.position.z);
      if (amrA.t >= 1) {
        if (amrA.z === 'hin') {
          amrA.z = 'ab';
          rollen.unshift(kart);
          if (rollen.length > 4) rollen[4].userData.raus = 1;
          kart = null;
        } else {
          amrA.z = 'dock';
          neuK();
        }
      }
    } else if (amrA.z === 'ab') {
      if (rollen[0].position.z > 0.95) {
        amrA.z = 'her';
        amrA.t = 0;
      }
    }
    for (let i = rollen.length - 1; i >= 0; i--) {
      const q = rollen[i];
      if (q.userData.raus) {
        q.scale.setScalar(q.scale.x - dt * 1.4);
        if (q.scale.x < 0.05) {
          S.remove(q);
          rollen.splice(i, 1);
        }
        continue;
      }
      const z = RZ(Math.max(0, rollen.length - 1 - i - (rollen.length > 4 ? 1 : 0)));
      q.position.z = Math.min(z, q.position.z + dt * 0.45);
      q.position.x += (4.75 - q.position.x) * Math.min(1, dt * 4);
      q.position.y = 0.622;
    }
  }
  // Spool colour on the printer: the filament with the most weight in this part
  const filF = (p) => {
    const L = [...((D.cost(p) || {}).lines || [])].sort((a, b) => b[1] - a[1]),
      f = L[0] && CONFIG.filament.find((q) => q.name === L[0][0]);
    return f ? col(f.color) : '#1b1e21';
  };
  function drucker() {
    const P = Z.P,
      st = F.stand(P, Z.t),
      n = P.s.n;
    for (const q of Object.values(DT)) q.visible = false;
    for (let i = 0; i < N; i++) {
      const da = i < n,
        x = PX(i),
        y = PY(i),
        s = da ? 1 : 0,
        j = st.D[i] || null,
        a = vor && vor[i];
      // just finished: holds still until the robot takes the plate
      if (Z.an && a && (!j || j.von !== a.von) && P.s.robo && wart.length < 2 && !eis[i] && !wart.includes(i)) {
        eis[i] = { p: a.p, k: 1, auto: zeit };
        wart.push(i);
      }
      const e = eis[i],
        q = e || j,
        k = e ? 1 : j ? j.k : 0,
        dr = !e && j && !j.wartet,
        zz =
          PZ +
          (e
            ? RAUS * Math.min(1, (e.a = Math.min(1, (e.a || 0) + 0.05)))
            : dr
              ? Math.sin(zeit * 2.3 + i * 1.7) * 0.055
              : q
                ? 0
                : 0),
        h_ = q ? (G[q.p] || G.enclosure).userData.h : 0,
        ky = y + BETT + (dr ? k * h_ : e || j ? h_ + 0.04 : 0.05);
      for (const m of DR.fest) set(m, i, x, y, PZ, s);
      set(DR.rolle, i, x, y, PZ, s);
      DR.rolle.setColorAt(i, C.set(q ? filF(q.p) : '#c9d0d4'));
      set(DR.led, i, x, y, PZ, s);
      DR.led.setColorAt(i, C.set(e || (j && j.wartet) ? '#ffffff' : dr ? NEON : '#5a656a'));
      set(DR.bett, i, x, y, zz, s);
      set(DR.platte, i, x, y, zz, e && e.leer ? 0 : s);
      set(DR.quer, i, x, Math.min(ky, y + 0.47), PZ - 0.03, s);
      set(DR.kopf, i, x + (dr ? Math.sin(zeit * 5.1 + i * 2.1) * 0.07 : -0.13), Math.min(ky, y + 0.47), PZ, s);
      if (q && da && !(e && e.leer) && k > 0.004) {
        const t = druckteil(q.p);
        t.visible = true;
        set(t, i, x, y + BETT, zz, 1);
        t.geometry.attributes.hoch.setX(i, k * h_ * 1.002 + 0.0004);
        t.geometry.attributes.hoch.needsUpdate = true;
      }
      for (const [p, t] of Object.entries(DT))
        if (!q || !da || (p !== q.p && t !== DT[q.p]) || (e && e.leer) || k <= 0.004) set(t, i, 0, -9, 0, 0);
    }
    DR.rolle.instanceColor.needsUpdate = DR.led.instanceColor.needsUpdate = true;
    vor = st.D;
  }
  Z.R = {
    api,
    r,
    neu() {
      vor = null;
      wart.length = 0;
      for (let i = 0; i < N; i++) if (eis[i] && !R1.L.length) eis[i] = null;
      drucker();
      wake(4);
    },
    tick(dt) {
      zeit += dt;
      if (Z.t < Z.P.ende) Z.t = Math.min(Z.P.ende, Z.t + dt * Z.v);
      drucker();
      linie(dt);
    },
    lage: () => ({
      band: band.length,
      rollen: rollen.length,
      kart: kart && kart.userData.n,
      amr: amrA.z,
      R1: R1.L.length,
      R2: R2.L.length,
      wart: wart.length,
      eis: eis.filter(Boolean).length,
      tip1: R1.tip.toArray(),
      tip2: R2.tip.toArray(),
    }),
  };
  D.onStore(() => rechne());
  {
    const v = r.an;
    r.an = () => {
      v && v();
      lauf();
    };
  }
  rechne(true);
  drucker();
  stelle(R1);
  stelle(R2);
  window.__fab = { Z, F, setze, rechne };
  lauf();
}
let geht = false;
const ruht = () => {
  const l = Z.R.lage();
  return Z.t >= Z.P.ende && !l.R1 && !l.R2 && !l.wart && !l.band && l.amr === 'dock' && !(l.kart >= 3);
};
export function lauf() {
  if (geht || !Z.R || !Z.an) return;
  geht = true;
  animate((dt) => {
    if (W.room !== Z.R.r || !Z.an) {
      geht = false;
      return false;
    }
    Z.R.tick(dt);
    const n = performance.now();
    if (n - letzt > 400) {
      letzt = n;
      mal();
      Z.zu.forEach((f) => f(1));
    }
    if (ruht()) {
      geht = false;
      mal();
      Z.zu.forEach((f) => f());
      return false;
    }
  });
}
export const schalte = (v) => {
  Z.an = v;
  if (v) {
    if (Z.t >= Z.P.ende) {
      Z.t = Z.P.start;
      Z.R && Z.R.neu();
    }
    lauf();
  }
};
