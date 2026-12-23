// Products as 3D objects, printed toolpaths, stress views
import { THREE, W, B, shadow, wake, animate } from './world.js';
import { parseSTL, volume, bbox } from '../core/model.js';
import { CONFIG, NEON, col, rgb } from './brand.js';
import { setVolumes } from '../core/cost.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
const cache = {},
  quelle = {};
// Print plate: the parts lie side by side on the bed, each in its own orientation
function plates(parts) {
  let x = 0;
  const put = parts.map((q) => {
    const b = bbox([q]),
      pos = q.pos.slice();
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] += x - b.lo[0];
      pos[i + 1] -= b.lo[1];
      pos[i + 2] -= b.lo[2];
    }
    x += b.size[0] + 6;
    return { id: q.id, label: q.label, color: q.color, pos, idx: q.idx };
  });
  return [{ size: bbox(put).size, parts: put }];
}
// Load all products once, so that sizes and costs are known
export const loadAll = () => Promise.all(CONFIG.products.map((p) => model(p.id).catch((e) => console.warn(e.message))));
export const setQuelle = (id, f) => {
  quelle[id] = f;
};
export async function model(id) {
  return (cache[id] ||= (async () => {
    if (quelle[id]) return quelle[id]();
    const p = CONFIG.products.find((q) => q.id === id);
    if (!p) throw new Error('Unknown part: ' + id);
    const parts = await Promise.all(
      p.parts.map(async (q, i) => {
        const r = await fetch('models/' + q.file);
        if (!r.ok) throw new Error('Model file is missing: models/' + q.file);
        const g = parseSTL(await r.arrayBuffer());
        return { id: 'p' + i, label: q.name || p.title, color: col(q.color || 'accent'), pos: g.pos, idx: g.idx };
      }),
    );
    const m = { id, title: p.title, mat: p.material, note: '', parts, plates: plates(parts) };
    m.vol = m.parts.reduce((s, q) => s + volume(q.pos, q.idx), 0) / 1000;
    m.box = bbox(m.parts);
    setVolumes(
      id,
      parts.map((q) => volume(q.pos, q.idx) / 1000),
    );
    return m;
  })().catch((e) => {
    delete cache[id];
    throw e;
  }));
}
export const addModel = (id, m) => {
  m.vol = m.parts.reduce((s, q) => s + volume(q.pos, q.idx), 0) / 1000;
  m.box = bbox(m.parts);
  cache[id] = Promise.resolve(m);
  return m;
};
export function mesh(m, o = {}) {
  // mm -> m, Z up -> Y up, bottom centre at 0
  const g = new THREE.Group(),
    { lo, hi } = m.box,
    c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]];
  for (const q of m.parts) {
    const p = new Float32Array(q.pos.length);
    for (let i = 0; i < p.length; i += 3) {
      p[i] = (q.pos[i] - c[0]) / 1000;
      p[i + 1] = (q.pos[i + 2] - c[2]) / 1000;
      p[i + 2] = -(q.pos[i + 1] - c[1]) / 1000;
    }
    let ge = new THREE.BufferGeometry();
    ge.setAttribute('position', new THREE.BufferAttribute(p, 3));
    ge.setIndex(new THREE.BufferAttribute(q.idx, 1));
    if (!o.raw) ge = toCreasedNormals(ge, 0.6);
    const me = new THREE.Mesh(ge, new THREE.MeshStandardMaterial({ color: q.color, roughness: 0.55, envMapIntensity: 1.05 }));
    me.name = q.id;
    g.add(me);
  }
  g.userData.h = (hi[2] - lo[2]) / 1000;
  g.userData.r = Math.hypot(hi[0] - lo[0], hi[1] - lo[1]) / 2000;
  return g;
}
export const clear = (g) => {
  if (!g) return;
  g.removeFromParent();
  g.traverse((q) => {
    if (q.geometry) q.geometry.dispose();
    for (const m of [q.material].flat())
      if (m) {
        if (m.map) m.map.dispose();
        m.dispose();
      }
  });
  wake();
};
// Put it on the turntable
let shown = null;
export const shownId = () => shown && shown.id;
export async function show(id) {
  if (shown && shown.id === id && shown.room === W.room) return shown;
  const room = W.room,
    m = await model(id);
  hide();
  const g = mesh(m),
    a = room.A.turn;
  g.position.copy(a);
  room.scene.add(g);
  const s = shadow(g.userData.r * 1.25, 0.42);
  s.position.set(0, 0.0015, 0);
  g.add(s);
  shown = { id, m, g, s, room };
  g.scale.setScalar(0.001);
  let k = 0;
  animate((dt) => {
    k = Math.min(1, k + dt * 2.2);
    g.scale.setScalar(1 - (1 - k) ** 3);
    return k < 1;
  });
  return shown;
}
export const hide = () => {
  if (shown) clear(shown.g);
  shown = null;
};
export const cur = () => shown;
// Toolpaths as fine beads
const TC = [
  rgb(NEON),
  [95, 160, 240],
  [255, 150, 60],
  [235, 238, 240],
  [170, 120, 230],
  [150, 160, 165],
  [255, 90, 140],
  [90, 200, 190],
];
export function toolpath(s, cols, mode) {
  const g = new THREE.Group(),
    T = cols.map((c) => {
      const k = new THREE.Color(c);
      if (k.r + k.g + k.b < 0.1) k.set('#626b73');
      return [k.r, k.g, k.b].map((v) =>
        Math.round(255 * THREE.MathUtils.clamp(v < 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055, 0, 1)),
      );
    }),
    n = s.typ.length;
  const reduce = (a, b, keep, tol) => {
    const o = [];
    for (let i = a; i < b; i++) {
      if (!keep(s.typ[i])) continue;
      let j = i,
        k = i * 4;
      const x0 = s.seg[k],
        y0 = s.seg[k + 1];
      while (j + 1 < b && !s.brk[j + 1] && s.typ[j + 1] === s.typ[i]) {
        const q = (j + 1) * 4,
          dx = s.seg[q + 2] - x0,
          dy = s.seg[q + 3] - y0,
          l = Math.hypot(dx, dy) || 1;
        if (Math.abs((s.seg[q] - x0) * dy - (s.seg[q + 1] - y0) * dx) / l > tol || l < 0.01) break;
        j++;
      }
      o.push(i, j);
      i = j;
    }
    return o;
  };
  const build = (L, lay) => {
    const N = L.length / 2,
      pos = new Float32Array(N * 18),
      nr = new Int8Array(N * 24),
      col = new Uint8Array(N * 24),
      idx = new Uint32Array(N * 12),
      { z: Z_, W: W_ } = s;
    let l = lay || 0;
    for (let e = 0; e < N; e++) {
      const i = L[e * 2],
        j = L[e * 2 + 1];
      while (i >= s.start[l + 1]) l++;
      const x0 = (s.seg[i * 4] - 130) / 1000,
        z0 = -(s.seg[i * 4 + 1] - 130) / 1000,
        x1 = (s.seg[j * 4 + 2] - 130) / 1000,
        z1 = -(s.seg[j * 4 + 3] - 130) / 1000,
        d = Math.hypot(x1 - x0, z1 - z0) || 1,
        ux = (x1 - x0) / d,
        uz = (z1 - z0) / d,
        y = Z_[l] / 1000,
        h = (l ? Z_[l] - Z_[l - 1] : Z_[0]) / 1000,
        hw = (W_[s.typ[i]] * 0.52) / 1000,
        C = mode === 'art' ? TC[s.typ[i]] : T[s.tool[i]] || T[0],
        f = s.typ[i] === 3 ? 0.96 : 1;
      for (let k = 0; k < 6; k++) {
        const a = (k % 3) - 1,
          en = k > 2,
          v = e * 6 + k,
          X = (en ? x1 + ux * hw * 0.5 : x0 - ux * hw * 0.5) - uz * a * hw,
          Z = (en ? z1 + uz * hw * 0.5 : z0 - uz * hw * 0.5) + ux * a * hw;
        pos[v * 3] = X;
        pos[v * 3 + 1] = a ? y - h * 0.62 : y;
        pos[v * 3 + 2] = Z;
        nr[v * 4] = -uz * a * 105;
        nr[v * 4 + 1] = a ? 70 : 127;
        nr[v * 4 + 2] = ux * a * 105;
        for (let q = 0; q < 3; q++) col[v * 4 + q] = C[q] * f;
        col[v * 4 + 3] = 255;
      }
      const o = e * 12,
        b = e * 6;
      idx.set([b, b + 1, b + 3, b + 1, b + 4, b + 3, b + 1, b + 2, b + 4, b + 2, b + 5, b + 4], o);
    }
    const ge = new THREE.BufferGeometry();
    ge.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    ge.setAttribute('normal', new THREE.BufferAttribute(nr, 4, true));
    const ca = new THREE.BufferAttribute(col, 4, true);
    ge.setAttribute('color', ca);
    ge.setIndex(new THREE.BufferAttribute(idx, 1));
    return ge;
  };
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.38,
    envMapIntensity: 1.5,
    side: THREE.DoubleSide,
  });
  mat.onBeforeCompile = (q) => {
    q.vertexShader = q.vertexShader.replace(
      '#include <color_vertex>',
      '#include <color_vertex>\nvColor.rgb = pow(vColor.rgb, vec3(2.2));',
    );
  };
  let tol = 0.03,
    L;
  do {
    L = reduce(0, n, (t) => t !== 1 && t !== 2, tol);
    tol *= 2.2;
  } while (L.length / 2 > 330000 && tol < 1);
  const shell = new THREE.Mesh(build(L), mat),
    ends = new Uint32Array(s.n + 1);
  {
    let l = 0;
    for (let e = 0; e < L.length / 2; e++) while (L[e * 2] >= s.start[l + 1]) ends[++l] = e;
    while (l < s.n) ends[++l] = L.length / 2;
    ends[s.n] = L.length / 2;
  }
  g.add(shell);
  let top = null,
    tl = -1,
    tL = null;
  g.userData.set = (l, frac = 1) => {
    l = Math.max(0, Math.min(s.n - 1, l));
    shell.geometry.setDrawRange(0, ends[l] * 12);
    if (tl !== l) {
      if (top) {
        top.geometry.dispose();
        g.remove(top);
      }
      tL = reduce(s.start[l], s.start[l + 1], () => true, 0.02);
      top = new THREE.Mesh(build(tL, l), mat);
      g.add(top);
      tl = l;
    }
    const i = s.start[l] + (s.start[l + 1] - s.start[l]) * frac;
    let e = 0,
      hi = tL.length / 2;
    while (e < hi) {
      const m = (e + hi) >> 1;
      if (tL[m * 2] <= i) e = m + 1;
      else hi = m;
    }
    top.geometry.setDrawRange(0, frac >= 1 ? Infinity : e * 12);
    wake();
  };
  g.userData.set(s.n - 1);
  return g;
}
// Put FEM stress (colour) and deformation on the model
const RAMP = [
  [36, 84, 190],
  [44, 160, 190],
  [120, 200, 90],
  [245, 205, 60],
  [230, 60, 40],
];
export function stressMesh(m, r, lim) {
  const g = mesh(m, {}),
    { lo, hi } = m.box,
    c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]],
    NX = r.NX,
    NY = r.NY,
    L = [];
  g.children.forEach((me) => {
    const p = me.geometry.attributes.position,
      n = p.count,
      u = new Float32Array(n * 3),
      col = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const X = [p.getX(i) * 1000 + c[0], -p.getZ(i) * 1000 + c[1], p.getY(i) * 1000 + c[2]].map((v, a) => (v - r.o[a]) / r.h),
        b = X.map((v, a) => Math.max(0, Math.min(r.n[a] - 1, Math.floor(v))));
      let w = 0,
        s = 0,
        d = [0, 0, 0];
      for (let k = 0; k < 8; k++) {
        const q = [k & 1, (k >> 1) & 1, k >> 2],
          id = r.nid[b[0] + q[0] + NX * (b[1] + q[1] + NY * (b[2] + q[2]))];
        if (id < 0) continue;
        const t = q.reduce((a, v, ax) => a * (v ? X[ax] - b[ax] : 1 - X[ax] + b[ax]), 1) + 1e-4;
        w += t;
        s += t * r.vm[id];
        for (let a = 0; a < 3; a++) d[a] += t * r.u[id * 3 + a];
      }
      if (w > 0) {
        s /= w;
        u[i * 3] = d[0] / w / 1000;
        u[i * 3 + 1] = d[2] / w / 1000;
        u[i * 3 + 2] = -d[1] / w / 1000;
      }
      const f = Math.min(0.9999, s / lim) * 4,
        a = f | 0;
      for (let q = 0; q < 3; q++) col[i * 4 + q] = RAMP[a][q] + (RAMP[Math.min(4, a + 1)][q] - RAMP[a][q]) * (f - a);
      col[i * 4 + 3] = 255;
    }
    const ca = new THREE.BufferAttribute(col, 4, true);
    me.geometry.setAttribute('color', ca);
    me.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
    me.material.onBeforeCompile = (q) => {
      q.vertexShader = q.vertexShader.replace(
        '#include <color_vertex>',
        '#include <color_vertex>\nvColor.rgb = pow(vColor.rgb, vec3(2.2));',
      );
    };
    L.push([p, p.array.slice(), u]);
  });
  g.userData.def = (k) => {
    for (const [p, a, u] of L) {
      for (let i = 0; i < a.length; i++) p.array[i] = a[i] + u[i] * k;
      p.needsUpdate = true;
    }
    wake();
  };
  return g;
}
