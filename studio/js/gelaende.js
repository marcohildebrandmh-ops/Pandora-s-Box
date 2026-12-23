// Test field in the garden: the walking robot crosses ramp, steps, sand, rocks and beams. Each paw picks its own foothold.
import { THREE, W, animate, wake, loadRoom, view } from './world.js';
import { h, btn, seg, slider, stat, rows, toast, nf } from './ui.js';
import { NEON, ON, mix } from './brand.js';
import * as F from '../core/gelaende.js';
import { kann, waerme } from '../core/antrieb.js';
import { entwurf } from './p_antrieb.js';
import { eintrag } from './akte.js';
import { DOG, TELE, teleStep } from './robots.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
const PI = Math.PI,
  V3 = THREE.Vector3,
  M = F.MASS,
  std = (c, r = 0.7, m = 0, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o }),
  cl = (x, a, b) => Math.max(a, Math.min(b, x));
let G = null,
  api = null,
  melde = null;
const tl = new THREE.TextureLoader(),
  tex = (f, rx, ry, s) => {
    const t = tl.load(f, () => wake(3));
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.anisotropy = 8;
    if (s) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
function sandbild() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#d9bd86';
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) {
    const k = Math.random();
    x.fillStyle = k < 0.5 ? `rgba(120,92,48,${0.1 + k * 0.25})` : `rgba(255,240,205,${(k - 0.4) * 0.4})`;
    x.fillRect(Math.random() * 512, Math.random() * 512, 1 + k * 1.6, 1 + k * 1.6);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 4);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function setupGelaende(scene, a) {
  api = a || api;
  const g = new THREE.Group();
  scene.add(g);
  G = { scene, g, e: { ...F.NORM }, q: null, bau: new THREE.Group(), folge: false, tr: 1, ph: 0 };
  g.add(G.bau);
  const mk = (geo, m, x, y, z, p = g) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      p.add(o);
      return o;
    },
    holz = std('#ffdcb0', 0.75, 0, {
      map: tex('garten/wood_floor_deck_diff.webp', 0.5, 0.5, 1),
      normalMap: tex('garten/wood_floor_deck_nor.webp', 0.5, 0.5),
    }),
    dk = std('#23292d', 0.5, 0.3),
    ne = new THREE.MeshBasicMaterial({ color: NEON }),
    alu = std('#aab3b9', 0.3, 0.9);
  G.m = { holz, dk, ne, alu, mk };
  // Track: firm surface with a bright edge
  const bahn = (b, y, m) => {
    const P = [],
      I = [],
      n = 220;
    for (let i = 0; i <= n; i++) {
      const w = F.weg((i / n) * M.L);
      P.push(w.x - w.dz * b, y, w.z + w.dx * b, w.x + w.dz * b, y, w.z - w.dx * b);
      if (i < n) {
        const k = i * 2;
        I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const q = new THREE.BufferGeometry();
    q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    q.setIndex(I);
    q.computeVertexNormals();
    const o = new THREE.Mesh(q, m);
    o.receiveShadow = true;
    g.add(o);
    return o;
  };
  bahn(0.72, 0.003, new THREE.MeshBasicMaterial({ color: mix(NEON, 0.22, 0), side: THREE.DoubleSide }));
  bahn(0.68, 0.006, std('#6d5a45', 1, 0, { side: THREE.DoubleSide }));
  // Sand pit with dunes and a wooden frame
  {
    const [z0, z1] = M.sand,
      w = 1.3,
      d = z1 - z0,
      q = new THREE.PlaneGeometry(w, d, 40, 84);
    q.rotateX(-PI / 2);
    q.translate(M.X2, 0, (z0 + z1) / 2);
    const p = q.attributes.position;
    for (let i = 0; i < p.count; i++)
      p.setY(
        i,
        F.hoehe(cl(p.getX(i), M.X2 - M.BR + 0.001, M.X2 + M.BR - 0.001), cl(p.getZ(i), z0 + 0.001, z1 - 0.001), G.e) +
          0.012 +
          Math.random() * 0.004,
      );
    q.computeVertexNormals();
    const t = sandbild(),
      s = new THREE.Mesh(q, std('#ffffff', 1, 0, { map: t, bumpMap: t, bumpScale: 1.2 }));
    s.receiveShadow = true;
    g.add(s);
    for (const k of [-1, 1])
      mk(new RoundedBoxGeometry(0.08, 0.16, d + 0.16, 2, 0.012), holz, M.X2 + k * (w / 2 + 0.04), 0.05, (z0 + z1) / 2);
  }
  // Rock field, beams
  G.hind = new THREE.Group();
  g.add(G.hind);
  {
    const q = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 1), std('#ffffff', 0.95), F.STEINE.length),
      o = new THREE.Object3D(),
      c = new THREE.Color();
    F.STEINE.forEach((s, i) => {
      o.position.set(s.x, 0, s.z);
      o.rotation.set(0, s.w, 0);
      o.scale.set(s.r, s.h, s.r);
      o.updateMatrix();
      q.setMatrixAt(i, o.matrix);
      const k = 0.34 + ((i * 7) % 10) * 0.03;
      q.setColorAt(i, c.setRGB(k, k * 0.97, k * 0.9));
    });
    q.castShadow = q.receiveShadow = true;
    G.hind.add(q);
    const kb = mk(
      new THREE.BoxGeometry(1.3, 0.012, M.stein[1] - M.stein[0]),
      std('#8d8676', 1),
      M.X2,
      0.008,
      (M.stein[0] + M.stein[1]) / 2,
      G.hind,
    );
    kb.castShadow = false;
  }
  for (const z of M.balken) {
    const b = mk(new RoundedBoxGeometry(1.36, M.bh, 0.1, 3, 0.02), holz, M.X2, M.bh / 2, z, G.hind);
    for (const k of [-1, 1])
      mk(new RoundedBoxGeometry(0.05, M.bh + 0.01, 0.11, 2, 0.008), ne, M.X2 + k * 0.66, M.bh / 2, z, G.hind).castShadow = false;
  }
  // Start arch
  {
    const z = M.ZA - 0.25;
    for (const k of [-1, 1]) {
      mk(new RoundedBoxGeometry(0.07, 1.55, 0.07, 2, 0.012), dk, M.X1 + k * 0.84, 0.775, z);
      mk(new RoundedBoxGeometry(0.22, 0.03, 0.3, 2, 0.01), dk, M.X1 + k * 0.84, 0.015, z);
    }
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 150;
    const x = c.getContext('2d');
    x.fillStyle = NEON;
    x.fillRect(0, 0, 1024, 150);
    x.fillStyle = ON;
    x.font = '800 86px Inter, sans-serif';
    x.textAlign = 'center';
    x.fillText('TEST FIELD', 512, 106);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    mk(new RoundedBoxGeometry(1.76, 0.27, 0.05, 2, 0.015), dk, M.X1, 1.6, z);
    for (const k of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.245), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
      p.position.set(M.X1, 1.6, z + k * 0.027);
      if (k < 0) p.rotation.y = PI;
      g.add(p);
    }
  }
  // Display in the middle
  {
    const c = document.createElement('canvas');
    c.width = 1200;
    c.height = 680;
    G.cv = c;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    G.tx = t;
    const p = new THREE.Group();
    p.position.set(M.CX + 0.05, 1.18, -3.1);
    p.rotation.y = PI + 0.22;
    g.add(p);
    const f = new THREE.Mesh(new RoundedBoxGeometry(1.66, 0.97, 0.05, 3, 0.02), dk);
    f.castShadow = true;
    p.add(f);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 0.895), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
    s.position.z = 0.027;
    p.add(s);
    G.schirm = s;
    mk(new THREE.CylinderGeometry(0.028, 0.028, 0.75, 24), dk, 0, -0.82, -0.02, p);
    mk(new THREE.CylinderGeometry(0.2, 0.22, 0.025, 40), dk, 0, -1.165, -0.02, p);
  }
  // Paw prints in the sand
  {
    const q = new THREE.InstancedMesh(
        new THREE.CircleGeometry(0.034, 16).rotateX(-PI / 2),
        new THREE.MeshBasicMaterial({ color: '#5f4a26', transparent: true, opacity: 0.5, depthWrite: false }),
        220,
      ),
      o = new THREE.Object3D();
    o.scale.setScalar(0);
    o.updateMatrix();
    for (let i = 0; i < 220; i++) q.setMatrixAt(i, o.matrix);
    q.frustumCulled = false;
    q.renderOrder = 2;
    g.add(q);
    G.pf = q;
    G.pn = 0;
  }
  baue();
  tafel();
  loadRoom('lab')
    .then((r) => {
      hund(r);
      stelle(0);
      wake(4);
    })
    .catch((e) => console.error('Walking robot', e));
  window.__gel = {
    get G() {
      return G;
    },
    lauf,
    tick,
    F,
    baue,
  };
  return G;
}
// Ramp, platform and steps from the sliders
function baue() {
  const S = F.strecke(G.e),
    { holz, dk, ne, mk } = G.m,
    b = G.bau;
  b.traverse((o) => o.geometry && o.geometry.dispose());
  b.clear();
  const X = M.X1,
    w = M.BR * 2,
    H = S.H,
    l = Math.hypot(S.lr, H),
    an = Math.atan2(H, S.lr),
    rampe = (z0, z1, dir) => {
      const r = mk(
        new RoundedBoxGeometry(w, 0.035, l + 0.02, 2, 0.008),
        holz,
        X,
        H / 2 - 0.0175 * Math.cos(an),
        (z0 + z1) / 2 - 0.0175 * Math.sin(an) * dir,
        b,
      );
      r.rotation.x = an * dir;
      for (const k of [-1, 1]) {
        const e = mk(new THREE.BoxGeometry(0.018, 0.05, l), ne, X + k * (w / 2 + 0.009), H / 2 - 0.012, (z0 + z1) / 2, b);
        e.rotation.x = an * dir;
        e.castShadow = false;
      }
      for (let i = 1; i < Math.floor(l / 0.16); i++) {
        const k = i / Math.floor(l / 0.16),
          q = mk(new THREE.BoxGeometry(w - 0.06, 0.008, 0.018), dk, X, H * k + 0.003, z0 - S.lr * k * dir, b);
        q.rotation.x = an * dir;
        q.castShadow = false;
      }
    };
  rampe(S.z0, S.z1, 1);
  if (S.rad) rampe(S.zs, S.z2, -1);
  G.hind.visible = !S.rad;
  mk(new RoundedBoxGeometry(w, 0.04, M.PL + 0.01, 2, 0.008), holz, X, H - 0.02, (S.z1 + S.z2) / 2, b);
  for (const k of [-1, 1]) {
    for (const z of [S.z1 - 0.05, S.z2 + 0.05])
      mk(new THREE.BoxGeometry(0.05, H - 0.03, 0.05), dk, X + k * (w / 2 - 0.05), (H - 0.03) / 2, z, b);
    mk(new THREE.BoxGeometry(0.018, 0.05, M.PL), ne, X + k * (w / 2 + 0.009), H - 0.02, (S.z1 + S.z2) / 2, b).castShadow = false;
  }
  if (!S.rad)
    for (let i = 1; i < S.n; i++) {
      const y = H - i * S.st,
        z = S.z2 - (i - 0.5) * M.TR;
      mk(new RoundedBoxGeometry(w, y, M.TR + 0.002, 2, 0.006), i % 2 ? dk : holz, X, y / 2, z, b);
      mk(new THREE.BoxGeometry(w, 0.012, 0.02), ne, X, y - 0.004, z - M.TR / 2 + 0.012, b).castShadow = false;
    }
  G.S = S;
  wake(4);
}
// Copy the robot models from the lab and convert the colours for daylight
const BE = [],
  ff = new V3(Math.sin(DOG.yaw), 0, Math.cos(DOG.yaw)),
  uu = new V3(ff.z, 0, -ff.x),
  K = [-0.15, -0.2],
  FU = [0.1125, -0.239],
  L1 = Math.hypot(...K),
  L2 = Math.hypot(...FU),
  A1 = Math.atan2(K[1], K[0]),
  A2 = Math.atan2(FU[1], FU[0]),
  PFO = 0.031,
  HUF = 0.47;
function tag(s) {
  const mat = std('#ffffff', 0.5, 0.1, { vertexColors: true }),
    alt = new Map();
  s.traverse((o) => {
    if (!o.isMesh) return;
    const g0 = o.geometry;
    if (g0.attributes.tint) {
      let g = alt.get(g0);
      if (!g) {
        g = new THREE.BufferGeometry();
        for (const k of ['position', 'normal']) g.setAttribute(k, g0.attributes[k]);
        g.setIndex(g0.index);
        const t = g0.attributes.tint,
          c = new Float32Array(t.count * 3),
          C = new THREE.Color();
        for (let i = 0; i < t.count; i++) {
          C.setRGB(t.getX(i), t.getY(i), t.getZ(i), THREE.SRGBColorSpace);
          C.toArray(c, i * 3);
        }
        g.setAttribute('color', new THREE.BufferAttribute(c, 3));
        alt.set(g0, g);
      }
      o.geometry = g;
      o.material = mat;
    }
    o.castShadow = o.receiveShadow = true;
  });
}
function hund(r) {
  {
    const o = r.nodes.tele,
      w = r.nodes.tele_w,
      a = w.userData,
      u = o.userData;
    w.userData = {};
    o.userData = {};
    const t = o.clone(true);
    w.userData = a;
    o.userData = u;
    tag(t);
    const tw = t.getObjectByName('tele_w'),
      T = new THREE.Group(),
      k = new THREE.Group();
    tw.userData = a.wh ? { wh: tw.children.slice(0, 2) } : {};
    t.position.set(0, 0, 0);
    t.quaternion.identity();
    k.rotation.y = -TELE.yaw;
    k.add(t);
    T.add(k);
    T.rotation.order = 'YXZ';
    T.visible = false;
    G.g.add(T);
    G.T = T;
    G.tn = { tele: t, tele_w: tw };
  }
  const s = r.nodes.scout.clone(true),
    R = new THREE.Group();
  s.position.set(0, 0, 0);
  s.quaternion.identity();
  tag(s);
  R.rotation.order = 'YXZ';
  const k = new THREE.Group();
  k.position.y = -HUF;
  k.rotation.y = -DOG.yaw;
  k.add(s);
  R.add(k);
  G.g.add(R);
  G.R = R;
  G.k = k;
  G.hund = s;
  for (let i = 0; i < 4; i++) {
    const hp = s.getObjectByName('sc_h' + i),
      kn = s.getObjectByName('sc_k' + i),
      o = r.nodes['sc_h' + i].userData.home;
    hp.quaternion.identity();
    kn.quaternion.identity();
    BE[i] = { hp, kn, o: o.clone(), Fx: o.dot(ff), La: o.dot(uu), p: null, a: null, z: null };
  }
}
const DU = 0.6,
  LC = 0.46,
  sm = (x) => x * x * (3 - 2 * x),
  v0 = new V3(),
  q1 = new THREE.Quaternion(),
  q2 = new THREE.Quaternion(),
  mi = new THREE.Matrix4();
// Pick a foothold: a flat spot rather than an edge
function tritt(s, b) {
  const w = F.weg(s + b.Fx),
    x = w.x + w.dz * b.La,
    z = w.z - w.dx * b.La;
  let best = null,
    bw = 9;
  for (const d of [0, 0.035, -0.035, 0.07, -0.07, 0.11, -0.11]) {
    const X = x + w.dx * d,
      Z = z + w.dz * d,
      y = F.hoehe(X, Z, G.e, G.S),
      k = Math.max(...[-0.035, 0.035].map((q) => Math.abs(F.hoehe(X + w.dx * q, Z + w.dz * q, G.e, G.S) - y))),
      c = k + Math.abs(d) * 0.22;
    if (c < bw) {
      bw = c;
      best = new V3(X, y + PFO, Z);
    }
  }
  return best;
}
function stelle(dt) {
  if (!G.R) return;
  const rad = G.e.typ === 'tele';
  G.R.visible = !rad;
  G.T.visible = rad;
  if (rad) return rolle(dt);
  const s = G.q ? G.q.s : 0,
    v = G.q && G.q.an ? G.q.v : 0;
  if (v > 0.02) G.ph = (G.ph + (v * dt) / LC) % 1;
  let yv = 0,
    yh = 0,
    yl = 0,
    yr = 0;
  BE.forEach((b, i) => {
    const p = (G.ph + (i === 0 || i === 3 ? 0 : 0.5)) % 1;
    if (!b.p) b.p = tritt(s, b);
    if (v > 0.02) {
      if (p < DU) {
        if (b.a) {
          b.p.copy(b.z);
          b.a = null;
          if (F.boden(b.p.x, b.p.z, G.e, G.S)[0] === 'sand') druck(b.p);
        }
      } else {
        const k = (p - DU) / (1 - DU);
        if (!b.a) b.a = b.p.clone();
        if (k < 0.85 || !b.z) b.z = tritt(s + (1 - k) * (1 - DU) * LC + DU * LC * 0.5, b);
        const e = sm(k),
          mh = Math.max(b.a.y, b.z.y),
          x = b.a.x + (b.z.x - b.a.x) * e,
          z = b.a.z + (b.z.z - b.a.z) * e,
          gr = F.hoehe(x, z, G.e, G.S) + PFO;
        b.p.set(
          x,
          Math.max(
            b.a.y + (b.z.y - b.a.y) * e + Math.sin(PI * k) * (0.05 + Math.max(0, mh - Math.min(b.a.y, b.z.y)) * 0.55),
            gr + 0.02 * Math.sin(PI * k),
          ),
          z,
        );
      }
    } else if (b.a) {
      b.p.copy(b.z || b.a);
      b.a = null;
    }
    const y = (b.a ? (b.a.y + (b.z || b.a).y) / 2 : b.p.y) - PFO;
    if (b.Fx > 0) yv += y / 2;
    else yh += y / 2;
    if (b.La > 0) yl += y / 2;
    else yr += y / 2;
  });
  const w = F.weg(s),
    k = dt ? Math.min(1, dt * 9) : 1,
    nick = Math.atan2(yv - yh, 0.5),
    rol = Math.atan2(yl - yr, 0.43);
  G.yb = (G.yb ?? (yv + yh) / 2) + ((yv + yh) / 2 - (G.yb ?? 0)) * k;
  G.ni = (G.ni || 0) + (nick - (G.ni || 0)) * k;
  G.ro = (G.ro || 0) + (rol - (G.ro || 0)) * k;
  G.R.position.set(w.x, G.yb + HUF - 0.014 - 0.02 * Math.abs(G.ni) + (v > 0.02 ? Math.cos(G.ph * PI * 4) * 0.005 : 0), w.z);
  G.R.rotation.set(-G.ni, Math.atan2(w.dx, w.dz), G.ro * 0.8);
  G.R.updateMatrixWorld(true);
  mi.copy(G.hund.matrixWorld).invert();
  for (const b of BE) {
    v0.copy(b.p).applyMatrix4(mi.clone().multiply(G.g.matrixWorld)).sub(b.o);
    v0.y -= PFO - (0.47 - 0.439);
    const x = v0.dot(ff),
      l = v0.dot(uu),
      y = v0.y,
      r = Math.atan2(l, -y),
      yy = -Math.hypot(y, l),
      d0 = Math.hypot(x, yy),
      d = cl(d0, 0.12, L1 + L2 - 0.002),
      ta = Math.atan2(yy, x),
      al = Math.acos(cl((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)),
      a1 = ta - al,
      kx = Math.cos(a1) * L1,
      ky = Math.sin(a1) * L1,
      sx = (x * d) / d0,
      sy = (yy * d) / d0,
      a2 = Math.atan2(sy - ky, sx - kx),
      p1 = a1 - A1,
      p2 = a2 - A2 - p1;
    b.rest = Math.abs(d0 - d);
    q1.setFromAxisAngle(ff, r);
    q2.setFromAxisAngle(uu, -p1);
    b.hp.quaternion.copy(q1).multiply(q2);
    b.kn.quaternion.setFromAxisAngle(uu, -p2);
  }
}
function rolle(dt) {
  const s = G.q ? G.q.s : 0,
    v = G.q && G.q.an ? G.q.v : 0,
    w = F.weg(s),
    h_ = (d) => {
      const p = F.weg(s + d);
      return F.hoehe(p.x, p.z, G.e, G.S);
    },
    a = h_(F.RAD.halb),
    b = h_(-F.RAD.halb),
    n = G.q && G.q.an ? ((G.q.neig || 0) * PI) / 180 : G.q && G.q.fehl ? 1.35 : 0,
    k = dt ? Math.min(1, dt * (G.q && G.q.fehl ? 3 : 9)) : 1,
    w2 = F.weg(s + 0.05),
    dr = Math.atan2(w2.dx, w2.dz) - Math.atan2(w.dx, w.dz);
  G.ni = (G.ni || 0) + (n - (G.ni || 0)) * k;
  G.T.position.set(w.x, h_(0), w.z);
  G.T.rotation.set(G.ni, Math.atan2(w.dx, w.dz), 0);
  if (dt) teleStep(G.tn, v, (Math.atan2(Math.sin(dr), Math.cos(dr)) / 0.05) * v, dt);
}
function druck(p) {
  const o = new THREE.Object3D();
  o.position.set(p.x, p.y - PFO + 0.0165, p.z);
  o.updateMatrix();
  G.pf.setMatrixAt(G.pn++ % 220, o.matrix);
  G.pf.instanceMatrix.needsUpdate = true;
}
function tafel() {
  const q = G.q,
    c = G.cv,
    x = c.getContext('2d'),
    B_ = c.width,
    H = c.height,
    FT = (s, w = 600) => `${w} ${s}px Inter, sans-serif`;
  x.fillStyle = '#0c0f11';
  x.fillRect(0, 0, B_, H);
  x.textAlign = 'left';
  x.fillStyle = '#fff';
  x.font = FT(50, 760);
  x.fillText('Test field', 48, 84);
  x.textAlign = 'right';
  x.font = FT(34, 650);
  x.fillStyle = q && q.fehl ? '#ff9a3c' : NEON;
  x.fillText(q ? (q.fehl ? 'Stopped' : F.NAME[q.art]) : 'Ready', B_ - 48, 82);
  x.textAlign = 'left';
  [
    ['Torque', q ? nf(q.T) : '0', 'Nm'],
    ['Power', q ? nf(q.P) : '0', 'W'],
    ['Speed', q ? nf(q.v * 3.6, 1) : '0', 'km/h'],
    ['Climbed', q ? nf(q.hm, 2) : '0', 'm'],
  ].forEach(([a, b, e], i) => {
    const X = 48 + i * 284;
    x.fillStyle = '#8d999f';
    x.font = FT(28, 550);
    x.fillText(a, X, 150);
    x.fillStyle = i ? '#fff' : NEON;
    x.font = FT(74, 780);
    x.fillText(b, X, 228);
    const w = x.measureText(b).width;
    x.font = FT(30, 600);
    x.fillStyle = '#8d999f';
    x.fillText(e, X + w + 10, 228);
  });
  // Track profile with current position
  const L = 48,
    R_ = B_ - 48,
    O = 300,
    U = 560,
    S = G.S || F.strecke(G.e);
  x.fillStyle = '#171d20';
  x.beginPath();
  x.roundRect(L, O - 14, R_ - L, U - O + 28, 14);
  x.fill();
  const X = (s) => L + 16 + ((((s % M.L) + M.L) % M.L) / M.L) * (R_ - L - 32),
    Y = (y) => U - 14 - (y / 0.5) * (U - O - 40);
  x.beginPath();
  x.moveTo(X(0), U);
  for (let i = 0; i <= 420; i++) {
    const w = F.weg((i / 420) * M.L - 1e-6 * (i === 420));
    x.lineTo(L + 16 + (i / 420) * (R_ - L - 32), Y(F.hoehe(w.x, w.z, G.e, S)));
  }
  x.lineTo(R_ - 16, U);
  x.closePath();
  x.fillStyle = '#36424a';
  x.fill();
  if (q) {
    const w = F.weg(q.s),
      px = X(q.s),
      py = Y(F.hoehe(w.x, w.z, G.e, S));
    x.fillStyle = q.fehl ? '#ff9a3c' : NEON;
    x.beginPath();
    x.arc(px, py - 16, 15, 0, 7);
    x.fill();
  }
  x.font = FT(27, 600);
  x.fillStyle = '#c9d2d6';
  x.fillText(
    `${S.rad ? 'Balancing robot' : 'Walking robot'}, ramp ${nf(G.e.steig)}°${S.rad ? '' : `, steps ${nf(S.st * 100, 1)} cm`}, ${nf(G.e.kg)} kg payload${G.e.nass ? ', wet' : ''}`,
    L,
    632,
  );
  x.textAlign = 'right';
  x.fillText(q ? `Battery ${nf(q.Wh, 2)} Wh` : '', R_, 632);
  G.tx.needsUpdate = true;
}
function tick(dt) {
  if (G.q && G.q.an) {
    const n = Math.ceil((dt * G.tr) / 0.006),
      r = entwurf().r;
    for (let i = 0; i < n; i++) {
      const u = G.q.runde;
      F.schritt(G.q, (dt * G.tr) / n, r, kann, waerme);
      if (G.q.runde > u) {
        G.gut = G.q.runde;
        melde && melde();
      }
      if (!G.q.an) {
        toast(G.q.fehl);
        melde && melde();
        break;
      }
    }
  }
  stelle(dt * G.tr);
  if (G.folge && G.R) kam();
}
const kam = () => {
  const p = (G.e.typ === 'tele' ? G.T : G.R).position,
    w = F.weg(G.q ? G.q.s : 0),
    s = 1;
  view(
    new V3(p.x + w.dz * 1.5 * s - w.dx * 1.1, p.y + 0.55, p.z - w.dx * 1.5 * s - w.dz * 1.1),
    new V3(p.x + w.dx * 0.25, p.y - 0.12, p.z + w.dz * 0.25),
    27,
    { now: true },
  );
};
let nr = 0;
function lauf(v) {
  const my = ++nr;
  if (!v) {
    if (G.q) G.q.an = false;
    tafel();
    return;
  }
  G.q = F.start(G.e, entwurf().r);
  G.gut = 0;
  for (const b of BE) b.p = b.a = b.z = null;
  let n = 0,
    n2 = 0;
  animate((dt) => {
    if (my !== nr || W.name !== 'garten') return false;
    tick(Math.min(0.05, dt));
    if (!(++n % 4) || !G.q.an) tafel();
    wake(2);
    if (!G.q.an) {
      if (G.e.typ !== 'tele' || (n2 += dt) > 1.6) return false;
    }
  });
}
const neu = () => {
  nr++;
  G.q = null;
  G.gut = 0;
  for (const b of BE) b.p = b.a = b.z = null;
  G.yb = undefined;
  G.ni = G.ro = 0;
  baue();
  stelle(0);
  tafel();
  melde && melde();
  wake(3);
};
export async function openGelaende(a) {
  api = a;
  for (let i = 0; i < 80 && !(G && G.R); i++) await new Promise((r) => setTimeout(r, 100));
  if (!G || !G.R) return toast('The test field is still loading. Tap again in a moment.');
  const los = btn(
      '',
      () => {
        lauf(!(G.q && G.q.an));
        melde();
      },
      'neon',
    ),
    out = h('div', { style: 'display:grid;gap:12px', 'aria-live': 'polite' }),
    fk = btn('Camera follows', () => {
      G.folge = !G.folge;
      fk.setAttribute('aria-pressed', String(G.folge));
      if (G.folge) kam();
      else a.go && view(...HER);
    });
  const R = (t, k, x, y, s, f) =>
    slider(t, x, y, s, G.e[k], f, (v, fertig) => {
      if (!fertig) return;
      G.e[k] = v;
      neu();
    });
  melde = () => {
    const q = G.q,
      an = q && q.an;
    los.textContent = an ? 'Stop' : q && q.fehl ? 'Start again' : 'Start lap';
    const L = [];
    if (q && q.fehl) L.push(h('div.note.warn', {}, h('b', {}, 'Failed'), q.fehl + '.'));
    else if (G.gut)
      L.push(
        h(
          'div.note.ok',
          {},
          h('b', {}, G.gut === 1 ? 'Lap completed' : `${G.gut} laps completed`),
          `${nf(q.zeit / G.gut)} s per lap, ${nf(q.Wh / (q.s / M.L), 2)} Wh per lap.`,
        ),
      );
    if (q && (q.fehl || G.gut)) {
      const r = entwurf().r;
      L.push(
        h(
          'div.stats',
          {},
          stat(
            'Peak torque',
            nf(q.max) + ' Nm',
            G.e.typ === 'tele' ? `Wheel motor manages ${nf(G.e.rad)}` : `Actuator manages ${nf(r.Tp)}`,
          ),
          stat('Peak power', nf(q.pMax) + ' W'),
          stat('Start-up', q.anl ? nf(q.anl, 1) + ' s' : 'open', 'to target speed'),
        ),
        btn('Save result to record', () => {
          eintrag(G.e.typ === 'tele' ? 'robo' : 'scout', {
            k: 'test',
            ok: !q.fehl,
            txt: `Test field, ramp ${G.e.steig}°, ${G.S.rad ? '' : `steps ${nf(G.S.st * 100, 1)} cm, `}${nf(G.e.kg)} kg${G.e.nass ? ', wet' : ''}: ${q.fehl || `${G.gut} lap${G.gut > 1 ? 's' : ''} completed, ${nf(q.zeit / G.gut)} s per lap`}. At most ${nf(q.max)} Nm, ${nf(q.pMax)} W.`,
          });
          toast('Saved to record');
        }),
      );
    }
    out.replaceChildren(...L);
  };
  melde();
  const pan = a.panel({
    title: 'Test field',
    sub: 'Robots on ramp, sand and obstacles',
    tabs: [
      [
        '',
        () => {
          const tl_ = G.e.typ === 'tele';
          return [
            seg(
              [
                ['scout', 'Walking robot'],
                ['tele', 'Balancing robot'],
              ],
              G.e.typ,
              (v) => {
                G.e.typ = v;
                neu();
                pan.redo();
              },
            ),
            los,
            fk,
            out,
            R('Ramp angle', 'steig', 10, 35, 1, (v) => v + '°'),
            tl_ ? null : R('Number of steps', 'stufen', 2, 7, 1, (v) => `${v}, ${nf((M.HP / v) * 100, 1)} cm each`),
            ...(tl_
              ? [
                  R('Centre of mass above ground', 'sph', 0.15, 0.8, 0.05, (v) => nf(v * 100) + ' cm'),
                  R('Wheel motor', 'rad', 4, 40, 1, (v) => v + ' Nm per wheel'),
                  R('Robot weight', 'masse', 8, 40, 1, (v) => v + ' kg'),
                ]
              : []),
            R('Speed', 'v', 0.3, 1.4, 0.1, (v) => nf(v * 3.6, 1) + ' km/h'),
            R('Payload', 'kg', 0, 15, 1, (v) => v + ' kg'),
            (() => {
              const i = h('input', { type: 'checkbox', role: 'switch', 'aria-label': 'Wet ground' });
              i.checked = G.e.nass;
              i.onchange = () => {
                G.e.nass = i.checked;
                neu();
              };
              return h('label.fsw', {}, h('div', {}, h('b', {}, 'Wet ground'), h('small', {}, 'Less grip on the ramp')), i);
            })(),
            tl_
              ? h(
                  'p.dim',
                  {},
                  `Wheel size and height come from the 3D model. Set weight, centre of mass and motor until the real robot has been weighed. It balances on two wheels. The payload sits 90 cm up.`,
                )
              : btn('Change actuator', () => a.go('antrieb')),
            tl_
              ? null
              : h(
                  'p.dim',
                  {},
                  `With twelve actuators from your hardware design the robot weighs ${nf(7 + 12 * entwurf().r.m + G.e.kg)} kg.`,
                ),
            h(
              'details',
              {},
              h('summary', {}, 'Where the values come from'),
              h(
                'div',
                { style: 'display:grid;gap:8px;padding-top:10px' },
                tl_
                  ? rows([
                      ['Rolling resistance', '0.02 firm, 0.3 sand', 'Engineering ToolBox, loose sand 0.2 to 0.4'],
                      ['Grip', '0.6 dry, 0.45 wet', 'Rubber on concrete, the lower value each time'],
                      ['Assumptions', '20°, 70 %, 25 W', 'Largest lean while balancing, efficiency, electronics'],
                    ])
                  : rows([
                      [
                        'Power draw while standing',
                        nf(F.WERT.grund, 1) + ' W per kg',
                        'Boston Dynamics Spot: 605 Wh in 3 hours of standby',
                      ],
                      ['Cost of transport', nf(F.WERT.lauf, 1), 'ANYmal D 0.53 and Tytan 0.47, measured at the battery'],
                      ['Loose sand', '2.1 times', 'Pandolf, measured on humans'],
                      ['Rocks, steps, beams', '1.28 times', 'Voloshina 2013, measured on humans'],
                      ['Slope', '30°', 'Manufacturer figure for Spot and Unitree Go2 Air'],
                      ['Wet ground', nf(F.WERT.nass) + '°', 'Grip of rubber on wet concrete'],
                      ['Step', '16 cm', 'Manufacturer figure for Unitree Go2, legs of similar length'],
                    ]),
                h(
                  'p.dim',
                  {},
                  tl_
                    ? 'A test on the real robot is still needed.'
                    : 'Joint torque comes from the weight, leg length and knee angle of the model. Assumptions: 60 % efficiency when lifting, and sand and rock values measured on humans applied to the robot. A test on the real robot is still needed.',
                ),
              ),
            ),
          ];
        },
      ],
    ],
    close: () => {
      melde = null;
      G.folge = false;
      if (G.q) G.q.an = false;
      nr++;
      tafel();
      wake(2);
    },
  });
}
const HER = [new V3(5.6, 2.35, -8.6), new V3(8.35, 0.35, -1.9), 24];
