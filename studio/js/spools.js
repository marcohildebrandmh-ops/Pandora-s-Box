// Real spools: wound filament that runs through the tube into the print head and gets less
import { THREE, W, wake } from './world.js';
import * as D from './data.js';
import { CONFIG, col as hex } from './brand.js';
const COL = CONFIG.filament.slice(0, 4).map((f) => hex(f.color)),
  R0 = 0.04,
  R1 = 0.091,
  BW = 0.05;
const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
function flange() {
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.1, 0, Math.PI * 2);
  const c = new THREE.Path();
  c.absarc(0, 0, 0.026, 0, Math.PI * 2, true);
  s.holes.push(c);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      p = new THREE.Path(),
      r = 0.0135,
      q = 0.066;
    const n = 24;
    for (let k = 0; k <= n; k++) {
      const t = (-k / n) * Math.PI * 2,
        rad = q + Math.cos(t) * r,
        an = a + Math.sin(t) * 0.32;
      p[k ? 'lineTo' : 'moveTo'](Math.cos(an) * rad, Math.sin(an) * rad);
    }
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, {
    depth: 0.0026,
    bevelEnabled: true,
    bevelSize: 0.0006,
    bevelThickness: 0.0005,
    bevelSegments: 2,
    curveSegments: 72,
  });
  g.translate(0, 0, -0.0013);
  g.rotateY(Math.PI / 2);
  return g;
}
function coil(r) {
  const n = 29,
    P = [new THREE.Vector2(R0, -BW / 2)];
  for (let i = 0; i < n; i++)
    for (let k = 0; k <= 4; k++) {
      const a = (Math.PI * k) / 4,
        w = BW / n;
      P.push(new THREE.Vector2(r - w * 0.5 + Math.sin(a) * w * 0.5, -BW / 2 + (i + 0.5) * w - Math.cos(a) * w * 0.5));
    }
  P.push(new THREE.Vector2(R0, BW / 2));
  const g = new THREE.LatheGeometry(P, 72);
  g.rotateZ(Math.PI / 2);
  return g;
}
const lab = (m, col) => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = '#fff';
  x.beginPath();
  x.roundRect(2, 2, 252, 124, 16);
  x.fill();
  x.fillStyle = col;
  x.fillRect(2, 92, 252, 24);
  x.fillStyle = '#101416';
  x.font = '800 44px Inter, sans-serif';
  x.fillText('FILAMENT', 18, 50);
  x.font = '600 26px Inter, sans-serif';
  x.fillText('1.75 mm · 1 kg', 18, 82);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};
// Tube along a curve, follows the moving print head
function hose(n, k, r, mat) {
  const g = new THREE.BufferGeometry(),
    p = new Float32Array((n + 1) * k * 3),
    q = new Float32Array((n + 1) * k * 3),
    ix = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < k; j++) {
      const a = i * k + j,
        b = i * k + ((j + 1) % k);
      ix.push(a, b, a + k, b, b + k, a + k);
    }
  g.setIndex(ix);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(q, 3));
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  const T = new THREE.Vector3(),
    U = new THREE.Vector3(1, 0, 0),
    V = new THREE.Vector3(),
    C = new THREE.Vector3(),
    X = new THREE.Vector3();
  m.userData.put = (f, d) => {
    for (let i = 0; i <= n; i++) {
      f(i / n, C);
      d(i / n, T);
      T.normalize();
      X.copy(U).addScaledVector(T, -U.dot(T)).normalize();
      V.crossVectors(T, X);
      for (let j = 0; j < k; j++) {
        const a = (j / k) * Math.PI * 2,
          c = Math.cos(a),
          s = Math.sin(a),
          o = (i * k + j) * 3;
        for (let z = 0; z < 3; z++) {
          const v = X.getComponent(z) * c + V.getComponent(z) * s;
          q[o + z] = v;
          p[o + z] = C.getComponent(z) + v * r;
        }
      }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  };
  return m;
}
let S = null;
export function setupSpools(r) {
  const fg = flange(),
    fm = std('#23272a', { roughness: 0.32 }),
    hub = new THREE.CylinderGeometry(0.0245, 0.0245, 0.064, 40).rotateZ(Math.PI / 2),
    core = new THREE.CylinderGeometry(R0, R0, BW, 48).rotateZ(Math.PI / 2);
  S = { r, L: [], light: new THREE.PointLight('#fff4e0', 0, 0.6, 1.4) };
  r.scene.add(S.light);
  for (let i = 0; i < 4; i++) {
    const g = r.nodes['spool' + (i + 1)];
    if (!g) continue;
    [...g.children].forEach((m) => {
      m.visible = false;
    });
    const m = std(COL[i], { roughness: i ? 0.34 : 0.28, envMapIntensity: 1.25 }),
      w = new THREE.Mesh(coil(R1), m);
    for (const s of [-1, 1]) {
      const f = new THREE.Mesh(fg, fm);
      f.position.x = s * 0.0275;
      g.add(f);
      const l = new THREE.Mesh(
        new THREE.PlaneGeometry(0.044, 0.022),
        new THREE.MeshStandardMaterial({ map: lab(i, COL[i]), roughness: 0.6, transparent: true }),
      );
      l.rotation.y = (s * Math.PI) / 2;
      l.position.set(s * 0.0296, 0, 0);
      l.translateY(0.041);
      g.add(l);
    }
    g.add(new THREE.Mesh(core, std('#2a2e31')), new THREE.Mesh(hub, std('#c9ced2', { metalness: 0.7, roughness: 0.35 })), w);
    const st = hose(10, 7, 0.00125, m),
      fi = hose(34, 7, 0.00125, m),
      pt = hose(
        34,
        10,
        0.0024,
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          transparent: true,
          opacity: 0.34,
          roughness: 0.15,
          depthWrite: false,
        }),
      );
    pt.renderOrder = 6;
    r.scene.add(st, fi, pt);
    S.L.push({ i, g, w, st, fi, pt, r: R1, C: r.A['ptfe' + (i + 1)].clone(), P: r.A['port' + (i + 1)].clone() });
  }
  D.onStore(level);
  level();
  follow();
}
export function level(used) {
  if (!S) return;
  for (const q of S.L) {
    const g = Math.max(0, Math.min(1000, (D.S.spool[q.i] ?? 1000) - (Array.isArray(used) ? used[q.i] : 0))),
      r = Math.sqrt(R0 ** 2 + ((R1 ** 2 - R0 ** 2) * g) / 1000);
    if (Math.abs(r - q.r) > 0.00015 || g === 0) {
      q.r = r;
      q.w.visible = q.st.visible = q.fi.visible = g > 0.5;
      q.w.geometry.dispose();
      q.w.geometry = coil(r);
      lay(q);
      wake(2);
    }
  }
}
const lay = (q) => {
  const c = q.g.position,
    w = new THREE.Vector3();
  q.g.parent.localToWorld(w.copy(c));
  const dy = q.C.y - w.y,
    dz = q.C.z - w.z,
    d = Math.hypot(dy, dz),
    a = Math.atan2(dz, dy) + Math.acos(Math.min(1, q.r / d)),
    A = new THREE.Vector3(q.C.x, w.y + Math.cos(a) * q.r, w.z + Math.sin(a) * q.r),
    D_ = q.C.clone().sub(A);
  q.st.userData.put(
    (t, o) => o.copy(A).addScaledVector(D_, t),
    (t, o) => o.copy(D_),
  );
};
const a = new THREE.Vector3(),
  b = new THREE.Vector3(),
  e = new THREE.Vector3();
export function follow(on) {
  if (!S) return;
  const h = S.r.nodes.head,
    hm = h.userData.home,
    gm = h.parent;
  for (const q of S.L) {
    const dx = h.position.x - hm.x,
      dy = h.position.y - hm.y;
    e.copy(q.P);
    e.x += dx;
    e.y += dy;
    const n = q.i - 1.5,
      H = 0.1 + Math.abs(n) * 0.012;
    a.set(q.C.x, q.C.y + H, q.C.z + 0.05);
    b.set(e.x + n * 0.004, e.y + 0.27, e.z + 0.045);
    const A = q.C,
      B = a.clone(),
      C = b.clone(),
      E = e.clone(),
      f = (t, o) => {
        const u = 1 - t;
        o.set(0, 0, 0)
          .addScaledVector(A, u * u * u)
          .addScaledVector(B, 3 * u * u * t)
          .addScaledVector(C, 3 * u * t * t)
          .addScaledVector(E, t * t * t);
      },
      d = (t, o) => {
        const u = 1 - t;
        o.set(0, 0, 0)
          .addScaledVector(A, -3 * u * u)
          .addScaledVector(B, 3 * u * u - 6 * u * t)
          .addScaledVector(C, 6 * u * t - 3 * t * t)
          .addScaledVector(E, 3 * t * t);
      };
    q.fi.userData.put(f, d);
    q.pt.userData.put(f, d);
    if (!q.ok) {
      lay(q);
      q.ok = 1;
    }
  }
  S.light.position.set(S.r.A.head.x + h.position.x - hm.x, S.r.A.bed.y + 0.075 + h.position.y - hm.y, S.r.A.head.z + 0.06);
  if (on !== undefined) S.light.intensity = on ? 0.16 : 0;
}
export const spin = (i, dt) => {
  const q = S && S.L[i];
  if (q) q.g.rotation.x -= dt;
};
