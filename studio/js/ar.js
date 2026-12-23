// Any part at true size in the AR preview: the USDZ file is built here in the browser
import { THREE } from './world.js';
import { h, btn } from './ui.js';
import { ON } from './brand.js';
export const kannAr = (() => {
  try {
    return document.createElement('a').relList.supports('ar');
  } catch {
    return false;
  }
})();
const IC = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='${encodeURIComponent(ON)}' stroke-width='2' stroke-linejoin='round'%3E%3Cpath d='M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9'/%3E%3C/svg%3E`,
  MAX = 70000;
// Merge very fine meshes so the iPad shows them smoothly. Points move by at most one grid step
function raster(pos, idx, c) {
  const M = new Map(),
    P = [],
    id = new Uint32Array(pos.length / 3),
    n = [];
  for (let i = 0; i < id.length; i++) {
    const k = Math.round(pos[i * 3] / c) + ',' + Math.round(pos[i * 3 + 1] / c) + ',' + Math.round(pos[i * 3 + 2] / c);
    let q = M.get(k);
    if (q === undefined) {
      q = P.length / 3;
      M.set(k, q);
      P.push(0, 0, 0);
      n.push(0);
    }
    for (let a = 0; a < 3; a++) P[q * 3 + a] += pos[i * 3 + a];
    n[q]++;
    id[i] = q;
  }
  for (let q = 0; q < n.length; q++) for (let a = 0; a < 3; a++) P[q * 3 + a] /= n[q];
  const I = [];
  for (let i = 0; i < idx.length; i += 3) {
    const a = id[idx[i]],
      b = id[idx[i + 1]],
      d = id[idx[i + 2]];
    if (a !== b && b !== d && a !== d) I.push(a, b, d);
  }
  return { pos: P, idx: I };
}
export function vereinfache(parts) {
  const n = parts.reduce((s, q) => s + q.idx.length / 3, 0);
  if (n <= MAX) return { parts, c: 0 };
  for (let c = 0.25; c < 9; c *= 1.3) {
    const L = parts.map((q) => ({ ...q, ...raster(q.pos, q.idx, c) }));
    if (L.reduce((s, q) => s + q.idx.length / 3, 0) <= MAX) return { parts: L.filter((q) => q.idx.length), c };
  }
  return { parts, c: 0 };
}
// Parts in mm (Z up) to a group in metres (Y up), centred on the floor
export function gruppe(m) {
  const { lo, hi } = m.box,
    cx = (lo[0] + hi[0]) / 2,
    cy = (lo[1] + hi[1]) / 2,
    g = new THREE.Group();
  for (const q of vereinfache(m.parts).parts) {
    const p = new Float32Array(q.pos.length);
    for (let i = 0; i < p.length; i += 3) {
      p[i] = (q.pos[i] - cx) / 1000;
      p[i + 1] = (q.pos[i + 2] - lo[2]) / 1000;
      p[i + 2] = -(q.pos[i + 1] - cy) / 1000;
    }
    let ge = new THREE.BufferGeometry();
    ge.setAttribute('position', new THREE.BufferAttribute(p, 3));
    ge.setIndex(new THREE.BufferAttribute(Uint32Array.from(q.idx), 1));
    ge = ge.toNonIndexed();
    kanten(ge);
    g.add(new THREE.Mesh(ge, new THREE.MeshStandardMaterial({ color: q.color, roughness: 0.55, metalness: 0 })));
  }
  return g;
}
function kanten(g) {
  const p = g.attributes.position.array,
    n = p.length / 9,
    F = new Float32Array(n * 3),
    M = new Map(),
    N = new Float32Array(p.length);
  for (let t = 0; t < n; t++) {
    const o = t * 9,
      ax = p[o + 3] - p[o],
      ay = p[o + 4] - p[o + 1],
      az = p[o + 5] - p[o + 2],
      bx = p[o + 6] - p[o],
      by = p[o + 7] - p[o + 1],
      bz = p[o + 8] - p[o + 2];
    F[t * 3] = ay * bz - az * by;
    F[t * 3 + 1] = az * bx - ax * bz;
    F[t * 3 + 2] = ax * by - ay * bx;
    for (let k = 0; k < 3; k++) {
      const q = p
        .slice(o + k * 3, o + k * 3 + 3)
        .map((v) => Math.round(v * 1e5))
        .join();
      const L = M.get(q);
      if (L) L.push(t);
      else M.set(q, [t]);
    }
  }
  const len = (t) => Math.hypot(F[t * 3], F[t * 3 + 1], F[t * 3 + 2]) || 1e-12;
  for (let t = 0; t < n; t++)
    for (let k = 0; k < 3; k++) {
      const o = t * 9 + k * 3,
        q = p
          .slice(o, o + 3)
          .map((v) => Math.round(v * 1e5))
          .join(),
        lt = len(t);
      let x = 0,
        y = 0,
        z = 0;
      for (const s of M.get(q)) {
        const d = (F[t * 3] * F[s * 3] + F[t * 3 + 1] * F[s * 3 + 1] + F[t * 3 + 2] * F[s * 3 + 2]) / lt / len(s);
        if (d > 0.8) {
          x += F[s * 3];
          y += F[s * 3 + 1];
          z += F[s * 3 + 2];
        }
      }
      const l = Math.hypot(x, y, z) || 1;
      N[o] = x / l;
      N[o + 1] = y / l;
      N[o + 2] = z / l;
    }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
}
export async function usdz(g) {
  const { USDZExporter } = await import('three/addons/exporters/USDZExporter.js'),
    s = new THREE.Scene();
  s.add(g);
  s.updateMatrixWorld(true);
  return new Uint8Array(await new USDZExporter().parseAsync(s, { quickLookCompatible: true }));
}
// Button: prepare first, then open. hol() returns the group in metres
export function arTeil(hol, t = 'Place on the table in AR') {
  if (!kannAr) return h('p.dim', {}, 'AR at true size works on iPad and iPhone.');
  const w = h('div', { style: 'display:grid' });
  let url = null;
  const b = btn(t, async () => {
    b.disabled = true;
    b.textContent = 'Preparing AR …';
    await new Promise((r) => setTimeout(r, 40));
    try {
      const g = await hol(),
        d = await usdz(g);
      g.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(new Blob([d], { type: 'model/vnd.usdz+zip' }));
      w.replaceChildren(
        h(
          'a.btn.neon.arl',
          { rel: 'ar', href: url + '#allowsContentScaling=0' },
          h('img', { src: IC, width: '22', height: '22', alt: '' }),
          h('span', {}, 'Ready: open in AR'),
        ),
      );
    } catch (e) {
      console.warn(e);
      b.disabled = false;
      b.textContent = 'AR did not work, try again';
    }
  });
  w.append(b);
  return w;
}
