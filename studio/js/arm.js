// Robot arm: six joints with the actuator from the design station. Runs a program, follows a finger or copies your own arm
import { THREE, W, B, animate, wake, shadow, view } from './world.js';
import { h, $, btn, seg, slider, toast, nf } from './ui.js';
import { tone } from './sound.js';
import { NEON, mix } from './brand.js';
import { load, stamp } from './mp.js';
import { kann, waerme } from '../core/antrieb.js';
import { entwurf } from './p_antrieb.js';
import { panelMesh } from './main.js';
import { CONFIG } from '../config.js';
import * as SP from './arm_spur.js';
const PI = Math.PI,
  L1 = 0.6,
  L2 = 0.55,
  SH = 0.84,
  TL = 0.335,
  TOP = 0.74,
  V3 = THREE.Vector3,
  BAS = B(1.42, 2.05, 0),
  cl = (x, a, b) => Math.max(a, Math.min(b, x)),
  DIM = mix(NEON, 0.3, 0);
let A = null,
  api = null;
const std = (color, roughness = 0.35, metalness = 0.05) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
export function bauen(room) {
  const g = new THREE.Group();
  g.position.copy(BAS);
  room.scene.add(g);
  if (room.nodes.arm1) room.nodes.arm1.visible = false;
  const M = {
      w: std('#c9d0d4', 0.4),
      h: std('#343b40', 0.42, 0.25),
      k: std('#1b2024', 0.45, 0.3),
      s: std('#aab3b9', 0.28, 0.95),
      n: new THREE.MeshBasicMaterial({ color: NEON }),
      g: std('#2b3136', 0.8),
      sc: std('#59636a', 0.3, 0.9),
    },
    grp = (p, x = 0, y = 0, z = 0) => {
      const q = new THREE.Group();
      q.position.set(x, y, z);
      p.add(q);
      return q;
    };
  const rund = (r, l, e = 0.008) => {
    const P = [
      [0, 0],
      [r - e, 0],
    ];
    for (let i = 1; i <= 5; i++) {
      const a = ((i / 5) * PI) / 2;
      P.push([r - e + Math.sin(a) * e, e - Math.cos(a) * e]);
    }
    for (let i = 0; i <= 5; i++) {
      const a = ((i / 5) * PI) / 2;
      P.push([r - e + Math.cos(a) * e, l - e + Math.sin(a) * e]);
    }
    P.push([0, l]);
    return new THREE.LatheGeometry(
      P.map((q) => new THREE.Vector2(...q)),
      56,
    );
  };
  // Joint housing: body, seam, light ring, cover with screws. The axis points along +y of the part
  const gelenk = (p, r, l, o = {}) => {
    const q = grp(p),
      add = (geo, m, y) => {
        const e = new THREE.Mesh(geo, m);
        e.position.y = y;
        q.add(e);
        return e;
      };
    add(rund(r, l), M.h, 0);
    add(new THREE.CylinderGeometry(r + 0.0006, r + 0.0006, 0.003, 56, 1, true), M.k, l * 0.2);
    if (o.led !== 0) add(new THREE.CylinderGeometry(r + 0.001, r + 0.001, 0.005, 56, 1, true), M.n, l * 0.27);
    if (o.deckel !== 0) {
      add(rund(r * 0.8, 0.007, 0.003), M.k, l - 0.001);
      add(rund(r * 0.3, 0.003, 0.001), M.s, l + 0.005);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 2 * PI,
          s = add(new THREE.CylinderGeometry(r * 0.055, r * 0.055, 0.003, 12), M.sc, l + 0.0065);
        s.position.x = Math.cos(a) * r * 0.6;
        s.position.z = Math.sin(a) * r * 0.6;
      }
    }
    return q;
  };
  const rohr = (p, r1, r2, y0, y1) => {
    const P = [];
    for (let i = 0; i <= 16; i++) {
      const k = i / 16,
        e = Math.max(0, 1 - Math.min(k, 1 - k) * 7);
      P.push(new THREE.Vector2((r1 + (r2 - r1) * k) * (1 + 0.1 * e * e), y0 + (y1 - y0) * k));
    }
    p.add(new THREE.Mesh(new THREE.LatheGeometry(P, 48), M.w));
    for (const y of [y0 + (y1 - y0) * 0.1, y0 + (y1 - y0) * 0.9]) {
      const e = new THREE.Mesh(new THREE.CylinderGeometry(r1 * 1.045, r1 * 1.045, 0.003, 48, 1, true), M.k);
      const k = (y - y0) / (y1 - y0),
        q = (r1 + (r2 - r1) * k) * 1.025;
      e.scale.set(q / (r1 * 1.045), 1, q / (r1 * 1.045));
      e.position.y = y;
      p.add(e);
    }
  };
  const quer = (q, x, dir = 1) => {
    q.rotation.z = (-PI / 2) * dir;
    q.position.x = x;
    return q;
  };
  // Axis 1: foot, fixed on the plinth, the tower turns above it
  const fu = grp(g, 0, 0.62);
  fu.add(new THREE.Mesh(rund(0.118, 0.022, 0.006), M.s));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * 2 * PI,
      s = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 6), M.sc);
    s.position.set(Math.cos(a) * 0.106, 0.025, Math.sin(a) * 0.106);
    fu.add(s);
  }
  gelenk(grp(fu, 0, 0.02), 0.092, 0.075, { deckel: 0 });
  const q1 = grp(g, 0, 0.715);
  q1.add(new THREE.Mesh(rund(0.09, 0.07, 0.01), M.w));
  {
    const n = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.088, 0.07, 48), M.w);
    n.position.y = 0.085;
    q1.add(n);
  }
  quer(gelenk(q1, 0.088, 0.165), -0.09).position.y = SH - 0.715;
  {
    const c = quer(gelenk(q1, 0.088, 0.012, { led: 0 }), -0.088, -1);
    c.position.y = SH - 0.715;
  }
  // Axis 2: shoulder and upper arm, offset to the side like on real lightweight arms
  const q2 = grp(q1, 0, SH - 0.715),
    ob = grp(q2, 0.138, 0);
  quer(gelenk(ob, 0.086, 0.118), -0.06);
  rohr(ob, 0.058, 0.05, 0.06, L1 - 0.05);
  quer(gelenk(ob, 0.07, 0.112), -0.056).position.y = L1;
  // Axis 3: elbow and forearm
  const q3 = grp(q2, 0, L1),
    ua = q3;
  quer(gelenk(ua, 0.069, 0.118, { led: 0 }), 0.078, -1);
  rohr(ua, 0.045, 0.038, 0.05, L2 - 0.035);
  quer(gelenk(ua, 0.05, 0.1), -0.05).position.y = L2;
  // Axes 4 to 6: wrist
  const q4 = grp(q3, 0, L2),
    q5 = grp(q4, 0, -0.085),
    q6 = grp(q5, 0, -0.06);
  {
    const a = quer(gelenk(q4, 0.049, 0.02, { led: 0 }), 0.052);
    a.position.y = 0;
    const n = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.07, 40), M.w);
    n.position.y = -0.05;
    q4.add(n);
  }
  {
    const a = gelenk(q5, 0.045, 0.096);
    a.rotation.x = PI / 2;
    a.position.z = -0.046;
  }
  {
    const a = gelenk(q6, 0.042, 0.05, { deckel: 0 });
    a.position.y = -0.022;
    const f = new THREE.Mesh(rund(0.036, 0.008, 0.002), M.s);
    f.position.y = -0.03;
    q6.add(f);
  }
  // Parallel gripper with linkage and rubber jaws
  const kasten = (p, x, y, z, m, a, b, c, r = 0.006) => {
    const s = new THREE.Shape(),
      X = x / 2 - r,
      Z = z / 2 - r;
    s.absarc(X, Z, r, 0, PI / 2);
    s.absarc(-X, Z, r, PI / 2, PI);
    s.absarc(-X, -Z, r, PI, 1.5 * PI);
    s.absarc(X, -Z, r, 1.5 * PI, 2 * PI);
    const e = new THREE.Mesh(
      new THREE.ExtrudeGeometry(s, {
        depth: y - 0.004,
        bevelEnabled: true,
        bevelSize: 0.002,
        bevelThickness: 0.002,
        bevelSegments: 3,
        curveSegments: 6,
      }),
      m,
    );
    e.rotation.x = -PI / 2;
    e.position.set(a, b - y / 2 + 0.002, c);
    p.add(e);
    return e;
  };
  const gr = grp(q6, 0, -0.03);
  kasten(gr, 0.086, 0.062, 0.062, M.k, 0, -0.032, 0, 0.012);
  kasten(gr, 0.132, 0.018, 0.036, M.k, 0, -0.07, 0, 0.005);
  kasten(gr, 0.1, 0.004, 0.063, M.n, 0, -0.05, 0, 0.012);
  const fi = [-1, 1].map((s) => {
    const f = grp(gr, s * 0.05, -0.08);
    kasten(f, 0.02, 0.03, 0.034, M.s, 0, -0.008, 0, 0.003);
    kasten(f, 0.012, 0.078, 0.026, M.k, s * 0.004, -0.054, 0, 0.003);
    kasten(f, 0.006, 0.042, 0.024, M.g, -s * 0.005, -0.071, 0, 0.002);
    return f;
  });
  // Half-round work table
  const ti = grp(g),
    s = new THREE.Shape(),
    w0 = PI * 1.12,
    w1 = PI * 1.88;
  s.absarc(0, 0, 1.06, w0, w1, false);
  s.absarc(0, 0, 0.4, w1, w0, true);
  s.closePath();
  const pl = new THREE.Mesh(
    new THREE.ExtrudeGeometry(s, {
      depth: 0.026,
      bevelEnabled: true,
      bevelSize: 0.006,
      bevelThickness: 0.005,
      bevelSegments: 4,
      curveSegments: 64,
    }),
    std('#f4f6f6', 0.3),
  );
  pl.rotation.x = -PI / 2;
  pl.position.y = TOP - 0.031;
  ti.add(pl);
  {
    const kante = new THREE.Shape();
    kante.absarc(0, 0, 1.07, w0, w1, false);
    kante.absarc(0, 0, 1.064, w1, w0, true);
    const e = new THREE.Mesh(new THREE.ExtrudeGeometry(kante, { depth: 0.006, bevelEnabled: false, curveSegments: 64 }), M.n);
    e.rotation.x = -PI / 2;
    e.position.y = TOP - 0.02;
    ti.add(e);
  }
  for (const a of [PI * 1.17, PI * 1.5, PI * 1.83]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, TOP - 0.05, 24), M.s),
      f = new THREE.Mesh(rund(0.075, 0.012, 0.004), M.s),
      x = Math.cos(a) * 0.92,
      z = -Math.sin(a) * 0.92,
      sh = shadow(0.17, 0.3);
    b.position.set(x, (TOP - 0.05) / 2 + 0.01, z);
    f.position.set(x, 0, z);
    sh.position.set(x, 0.004, z);
    ti.add(b, f, sh);
  }
  const zi = new THREE.Mesh(
    new THREE.RingGeometry(0.092, 0.102, 48),
    new THREE.MeshBasicMaterial({ color: DIM, side: THREE.DoubleSide }),
  );
  zi.rotation.x = -PI / 2;
  zi.position.y = TOP + 0.002;
  g.add(zi);
  return { g, q1, q2, q3, q4, q5, q6, fi, gr, M, zi, ti };
}
// Parts to grab. top: grip height above the bottom of the part
function teil(typ, kg) {
  const g = new THREE.Group();
  if (typ === 'gewicht') {
    const r = 0.045 + 0.0022 * Math.sqrt(kg) * 6,
      d = 0.05 + kg * 0.0016,
      m = std('#23292d', 0.5, 0.4),
      P = [
        [0, 0],
        [r - 0.006, 0],
        [r, 0.006],
        [r, d - 0.006],
        [r - 0.006, d],
        [0.02, d],
        [0.013, d + 0.012],
        [0.013, d + 0.035],
        [0.024, d + 0.042],
        [0.024, d + 0.056],
        [0.016, d + 0.062],
        [0, d + 0.062],
      ];
    g.add(
      new THREE.Mesh(
        new THREE.LatheGeometry(
          P.map((q) => new THREE.Vector2(...q)),
          56,
        ),
        m,
      ),
    );
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = NEON;
    x.font = '800 74px Inter, sans-serif';
    x.textAlign = 'center';
    x.fillText(nf(kg, kg % 1 ? 1 : 0), 128, 226);
    x.font = '700 30px Inter, sans-serif';
    x.fillText('kg', 128, 46);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const e = new THREE.Mesh(new THREE.CircleGeometry(r - 0.006, 40), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    e.rotation.x = -PI / 2;
    e.position.y = d + 0.0015;
    g.add(e);
    g.userData = { kg, top: d + 0.05, br: 0.048, r };
  } else {
    const a = 0.062,
      m = std(typ === 'neon' ? NEON : '#eef1f2', 0.4),
      e = new THREE.Mesh(new THREE.BoxGeometry(a, a, a), m);
    e.position.y = a / 2;
    g.add(e);
    g.userData = { kg: 0.3, top: a * 0.75, br: a, r: a * 0.7 };
  }
  return g;
}
const J = [
  ['Rotate', 0],
  ['Shoulder', 1],
  ['Elbow', 2],
];
export function setupArm(a, room) {
  api = a;
  A = bauen(room);
  Object.assign(A, {
    room,
    ist: new V3(0, 1.12, 0.62),
    v: new V3(),
    soll: new V3(0, 1.12, 0.62),
    auf: 1,
    aufS: 1,
    dreh: 0,
    drehS: 0,
    halt: null,
    L: [],
    kg: 3,
    th: { Tw: 25, Th: 25 },
    tau: [0, 0],
    max: [1, 1],
    modus: 'aus',
    schritt: 0,
    t: 0,
    zitter: 0,
    msg: 'Ready',
  });
  teileNeu();
  const p = panelMesh(room, 0.92, 0.52, B(0.42, 2.35, 1.5), 0.3, 'arm');
  A.schirm = p.m;
  A.pg = p.g;
  p.g.visible = false;
  p.g.scale.setScalar(1.3);
  p.g.position.y = 1.72;
  p.g.position.x -= 0.12;
  const c = document.createElement('canvas');
  c.width = 1104;
  c.height = 624;
  A.cv = c;
  A.tx = new THREE.CanvasTexture(c);
  A.tx.colorSpace = THREE.SRGBColorSpace;
  A.tx.anisotropy = 8;
  p.m.material = new THREE.MeshBasicMaterial({ map: A.tx, toneMapped: false });
  {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.04, 24), A.M.s),
      b = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.018, 48), A.M.w);
    f.position.set(0, -0.79, -0.02);
    b.position.set(0, -1.313, -0.02);
    p.g.add(f, b);
  }
  stelle();
  tafel();
  window.__arm = {
    get A() {
      return A;
    },
    tick,
    folge,
    kamAus,
    hand: handsIn,
    start: modus,
  };
}
function teileNeu() {
  if (A.halt) A.halt = null;
  for (const t of A.L) t.removeFromParent();
  A.L = [
    ['gewicht', -0.58, 0.5],
    ['neon', 0.1, 0.74],
    ['weiss', 0.26, 0.62],
  ].map(([k, x, z]) => {
    const t = teil(k, A.kg);
    t.position.set(x, TOP, z);
    t.userData.vy = 0;
    A.g.add(t);
    return t;
  });
  A.zi.position.set(0.6, TOP + 0.002, 0.5);
  wake(3);
}
// Inverse kinematics: gripper tip to joint angles, the tool stays vertical
export function winkel(p) {
  const w = Math.atan2(p.x, p.z),
    rr = Math.hypot(p.x, p.z),
    dy = p.y + TL - SH,
    D = cl(Math.hypot(rr, dy), 0.22, L1 + L2 - 0.004),
    a = Math.atan2(dy, rr),
    b = Math.acos(cl((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)),
    q = a + b,
    ex = Math.cos(q) * L1,
    ey = Math.sin(q) * L1,
    wx = Math.cos(a) * D,
    wy = Math.sin(a) * D,
    t2 = Math.atan2(wy - ey, wx - ex);
  return { w, t1: PI / 2 - q, t2: PI / 2 - t2, ex, wx };
}
function stelle() {
  const k = winkel(A.ist),
    z = A.zitter ? Math.sin(performance.now() / 14) * 0.004 * A.zitter : 0;
  A.q1.rotation.y = k.w;
  A.q2.rotation.x = k.t1 + z;
  A.q3.rotation.x = k.t2 - k.t1;
  A.q4.rotation.x = -k.t2 - z;
  A.q6.rotation.y = A.dreh - k.w;
  const o = 0.012 + A.auf * 0.042;
  A.fi[0].position.x = -o;
  A.fi[1].position.x = o;
  return k;
}
function lasten(k, kg) {
  const { r } = entwurf(),
    g = 9.81,
    m = r.m,
    W_ = m * 2.1 + 0.9;
  return [
    g * ((1.5 * k.ex) / 2 + m * k.ex + (1.1 * (k.ex + k.wx)) / 2 + (W_ + kg) * k.wx),
    g * ((1.1 * (k.wx - k.ex)) / 2 + (W_ + kg) * (k.wx - k.ex)),
  ];
}
const zuViel = (kg, p) => {
  const { r } = entwurf(),
    t = lasten(winkel(p), kg)[0],
    m = kann(r, 0, A.th.Tw);
  return t > m * 0.97 ? [t, m] : null;
};
const grenze = (p) => {
  const w = Math.atan2(p.x, p.z),
    rr = cl(Math.hypot(p.x, p.z), 0.43, 0.98),
    b = A.halt ? A.halt.userData.top : 0.012;
  p.x = Math.sin(cl(w, -1.12, 1.12)) * rr;
  p.z = Math.cos(cl(w, -1.12, 1.12)) * rr;
  p.y = cl(p.y, TOP + b, 1.42);
  return p;
};
function greif() {
  if (A.halt || A.pr) return;
  let b = null,
    bd = 0.075;
  const tip = A.ist;
  for (const t of A.L) {
    const u = t.userData,
      d = Math.hypot(t.position.x - tip.x, t.position.z - tip.z) + Math.max(0, Math.abs(t.position.y + u.top - tip.y) - 0.035);
    if (d < bd) {
      bd = d;
      b = t;
    }
  }
  if (!b) return;
  A.halt = b;
  A.off = b.rotation.y - A.dreh;
  ton(660);
}
function los() {
  if (!A.halt) return;
  A.halt.userData.vy = 0;
  A.halt = null;
  ton(420);
}
const ton = (f) => {
  const q = !A.leise && tone();
  if (!q) return;
  const o = q.c.createOscillator(),
    g = q.c.createGain(),
    t = q.c.currentTime;
  o.frequency.value = f;
  g.gain.setValueAtTime(0.05, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  o.connect(g);
  g.connect(q.out);
  o.start(t);
  o.stop(t + 0.13);
};
// Program: picks up the weight and puts it down left and right in turn
function programm(dt) {
  const t = A.L[0],
    u = t.userData,
    nah = (x, y, z, e = 0.012) => {
      A.soll.set(x, y, z);
      return A.ist.distanceTo(A.soll) < e && A.v.length() < 0.05;
    };
  A.t += dt;
  switch (A.schritt) {
    case 0:
      A.aufS = 1;
      if (nah(t.position.x, TOP + u.top + 0.2, t.position.z)) weiter();
      break;
    case 1:
      if (nah(t.position.x, t.position.y + u.top, t.position.z, 0.006)) weiter();
      break;
    case 2:
      A.aufS = 0;
      if (A.t > 0.5) {
        greif();
        weiter();
      }
      break;
    case 3:
      A.weg = [A.ist.x, A.ist.z];
      if (A.halt && zuViel(u.kg, new V3(A.ist.x, TOP + u.top + 0.2, A.ist.z))) {
        schwer(dt, 1);
        break;
      }
      if (nah(A.weg[0], TOP + u.top + 0.24, A.weg[1])) {
        A.zx = A.zi.position.x;
        weiter();
      }
      break;
    case 4: {
      const w0 = Math.atan2(A.ist.x, A.ist.z),
        w1 = Math.atan2(A.zx, 0.5),
        dw = cl(w1 - w0, -0.5, 0.5);
      if (Math.abs(w1 - w0) > 0.03) {
        A.soll.set(Math.sin(w0 + dw) * 0.781, TOP + u.top + 0.24, Math.cos(w0 + dw) * 0.781);
      } else if (nah(A.zx, TOP + u.top + 0.24, 0.5)) weiter();
      break;
    }
    case 5:
      if (nah(A.zx, TOP + u.top + 0.001, 0.5, 0.006)) weiter();
      break;
    case 6:
      A.aufS = 1;
      if (A.t > 0.45) {
        los();
        weiter();
      }
      break;
    case 7:
      if (nah(A.zx, TOP + u.top + 0.22, 0.5)) {
        A.zi.position.x *= -1;
        A.runden = (A.runden || 0) + 1;
        A.schritt = 0;
        A.t = 0;
      }
      break;
  }
}
const weiter = () => {
  A.schritt++;
  A.t = 0;
};
function schwer(dt, prog) {
  A.zitter = 1;
  A.st = (A.st || 0) + dt;
  if (A.st > 1.3) {
    const z = zuViel(A.halt.userData.kg, new V3(A.ist.x, TOP + A.halt.userData.top + 0.2, A.ist.z)) || [0, 0];
    A.msg = `Too heavy: needs ${nf(z[0])} Nm, can do ${nf(z[1])} Nm`;
    toast(A.msg);
    A.st = 0;
    A.zitter = 0;
    los();
    A.aufS = 1;
    if (A.modus === 'spur') {
      SP.abbruch(A.msg);
      modus('aus');
    } else if (prog) modus('aus');
    A.sperr = 1.2;
    A.soll.y = TOP + 0.35;
  }
}
function tick(dt) {
  dt = Math.min(dt, 0.04);
  if (A.modus === 'programm') programm(dt);
  if (cam.st) erkenne();
  if (A.modus === 'spur' && A.halt && zuViel(A.halt.userData.kg, new V3(A.ist.x, TOP + A.halt.userData.top + 0.2, A.ist.z))) {
    A.v.set(0, 0, 0);
    schwer(dt);
  } else if (A.modus === 'spur') {
    const p = A.spur.schritt(dt);
    if (!p) modus('aus');
    else {
      A.v.set(p[1] - A.ist.x, p[2] - A.ist.y, p[3] - A.ist.z).divideScalar(Math.max(dt, 1e-4));
      A.ist.set(p[1], p[2], p[3]);
      const q = A.spur.bald(0.3);
      A.soll.set(q[1], q[2], q[3]);
      A.aufS = p[4];
      A.dreh = A.drehS = p[5];
    }
  }
  A.sperr = Math.max(0, (A.sperr || 0) - dt);
  // Hand or finger: closing grabs, opening lets go
  if (A.modus === 'hand' || A.modus === 'finger' || A.modus === 'spur') {
    if (A.aufS < 0.5 && !A.halt && A.auf < 0.5 && !A.sperr) greif();
    if (A.aufS > 0.5 && A.halt) los();
    if (A.modus === 'spur') A.zitter = A.st ? 1 : 0;
    else if (
      A.halt &&
      A.ist.y < TOP + A.halt.userData.top + 0.02 &&
      A.soll.y > A.ist.y + 0.015 &&
      zuViel(A.halt.userData.kg, new V3(A.ist.x, TOP + A.halt.userData.top + 0.2, A.ist.z))
    ) {
      schwer(dt);
      A.soll.copy(A.ist);
    } else if (!A.st) A.zitter = 0;
    else A.st = Math.max(0, A.st - dt * 0.5);
  }
  const s = grenze(A.soll),
    kg = A.halt ? A.halt.userData.kg : 0,
    vm = A.modus === 'hand' ? 1.5 : 0.62 - Math.min(0.25, kg * 0.012),
    a = A.modus === 'hand' ? 12 : 3.2,
    d = s.clone().sub(A.ist),
    l = d.length(),
    wv = Math.min(vm, Math.sqrt(2 * a * 0.7 * l), l * 9);
  d.setLength(l > 1e-5 ? wv : 0);
  if (A.modus !== 'spur') {
    A.v.lerp(d, Math.min(1, dt * a * 2.2));
    A.ist.addScaledVector(A.v, dt);
    grenze(A.ist);
  }
  const zu = A.halt ? cl((A.halt.userData.br / 2 - 0.009) / 0.042, 0, 1) : 0,
    zi = A.aufS < 0.5 ? zu : 1;
  A.auf += cl(zi - A.auf, -dt * 3.2, dt * 3.2);
  A.dreh += (A.drehS - A.dreh) * Math.min(1, dt * 7);
  const k = stelle();
  if (A.halt) {
    const u = A.halt.userData;
    A.halt.position.set(A.ist.x, A.ist.y - u.top, A.ist.z);
    A.halt.rotation.y = A.dreh + A.off;
  }
  for (const t of A.L)
    if (t !== A.halt) {
      const u = t.userData,
        rr = Math.hypot(t.position.x, t.position.z),
        bo = rr > 0.4 && rr < 1.06 ? TOP : 0;
      if (t.position.y > bo) {
        u.vy -= 9.81 * dt;
        t.position.y = Math.max(bo, t.position.y + u.vy * dt);
        if (t.position.y === bo) {
          if (u.vy < -0.4) ton(150);
          u.vy = 0;
        }
      }
    }
  SP.nachTick();
  if (A.rec) A.rec(dt);
  const { r } = entwurf(),
    T = lasten(k, kg),
    be = 1 + cl(A.v.y, -0.6, 0.6) * 0.12;
  A.tau[0] += (T[0] * be - A.tau[0]) * Math.min(1, dt * 8);
  A.tau[1] += (T[1] * be - A.tau[1]) * Math.min(1, dt * 8);
  if (A.zitter) A.tau[0] = kann(r, 0, A.th.Tw);
  A.mx = kann(r, 0, A.th.Tw);
  A.th.w = A.v.length() / 0.8;
  waerme(r, A.th, A.tau[0], dt * (A.modus === 'spur' ? 1 : 6), 24, 12);
  A.zi.material.color.set(
    Math.hypot(A.L[0].position.x - A.zi.position.x, A.L[0].position.z - A.zi.position.z) < 0.02 ? NEON : DIM,
  );
  if (!A.leise && !((A.n = (A.n || 0) + 1) % 3)) tafel();
  wake(2);
}
const F = (s, w = 700) => `${w} ${s}px Inter, sans-serif`;
function tafel() {
  const c = A.cv,
    x = c.getContext('2d'),
    W_ = c.width,
    H = c.height,
    { r } = entwurf();
  x.fillStyle = '#0c0f11';
  x.fillRect(0, 0, W_, H);
  x.textAlign = 'left';
  x.fillStyle = '#fff';
  x.font = F(44, 800);
  x.fillText('Robot arm', 44, 74);
  x.font = F(26, 550);
  x.fillStyle = '#9aa5ab';
  x.fillText(
    {
      aus: A.msg,
      programm: `Program running, cycle ${(A.runden || 0) + 1}`,
      finger: 'Finger control',
      hand: cam.txt,
      spur: SP.titel(),
    }[A.modus],
    44,
    114,
  );
  const bx = 44,
    by = 146,
    bw = 560,
    bh = 434;
  x.save();
  x.beginPath();
  x.roundRect(bx, by, bw, bh, 24);
  x.clip();
  x.fillStyle = '#171c1f';
  x.fillRect(bx, by, bw, bh);
  if (cam.st && cam.v.videoWidth) {
    const s = Math.max(bw / cam.v.videoWidth, bh / cam.v.videoHeight),
      w = cam.v.videoWidth * s,
      q = cam.v.videoHeight * s;
    x.save();
    x.translate(bx + bw / 2, by + bh / 2);
    x.scale(-1, 1);
    x.drawImage(cam.v, -w / 2, -q / 2, w, q);
    x.restore();
    x.fillStyle = 'rgba(8,12,14,.3)';
    x.fillRect(bx, by, bw, bh);
    const M = (p) => [bx + bw / 2 - (p.x - 0.5) * w, by + bh / 2 + (p.y - 0.5) * q],
      P = cam.P,
      li = (L, f, b) => {
        x.strokeStyle = f;
        x.lineWidth = b;
        x.lineCap = x.lineJoin = 'round';
        x.beginPath();
        L.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...M(p)));
        x.stroke();
      };
    if (P) {
      li([P[12], P[14], P[16]], NEON, 12);
      li([P[11], P[13], P[15]], '#fff', 6);
      for (const i of [12, 14, 16]) {
        x.fillStyle = '#101416';
        x.beginPath();
        x.arc(...M(P[i]), 10, 0, 7);
        x.fill();
        x.strokeStyle = NEON;
        x.lineWidth = 4;
        x.stroke();
      }
      const g = (p, t) => {
        const [a, b] = M(p);
        x.font = F(24, 750);
        const m = x.measureText(t).width;
        x.fillStyle = '#101416d9';
        x.beginPath();
        x.roundRect(a - m / 2 - 14, b - 72, m + 28, 40, 12);
        x.fill();
        x.fillStyle = '#fff';
        x.textAlign = 'center';
        x.fillText(t, a, b - 43);
        x.textAlign = 'left';
      };
      g(P[16], 'leads');
      g(P[15], cam.faust ? 'grips' : 'open');
    }
    if (cam.H)
      for (const L of cam.H)
        for (const B_ of [
          [0, 1, 2, 3, 4],
          [0, 5, 6, 7, 8],
          [9, 10, 11, 12],
          [13, 14, 15, 16],
          [0, 17, 18, 19, 20],
          [5, 9, 13, 17],
        ])
          li(
            B_.map((i) => L[i]),
            '#ffffffcc',
            3,
          );
  } else {
    // Side view with the real angles
    const k = winkel(A.ist),
      s = 232,
      ox = bx + 160,
      oy = by + bh - 24,
      m = (a, b) => [ox + a * s, oy - b * s],
      pt = [m(0, 0.62), m(0, SH), m(k.ex, SH + Math.sin(PI / 2 - k.t1) * L1), m(k.wx, A.ist.y + TL), m(k.wx, A.ist.y)];
    x.strokeStyle = '#2b3338';
    x.lineWidth = 6;
    x.beginPath();
    x.moveTo(...m(0.4, TOP));
    x.lineTo(...m(1.06, TOP));
    x.stroke();
    x.fillStyle = '#2b3338';
    x.fillRect(ox - 46, m(0, 0.62)[1], 92, 0.62 * s);
    x.strokeStyle = '#eef1f2';
    x.lineWidth = 20;
    x.lineCap = x.lineJoin = 'round';
    x.beginPath();
    pt.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...p));
    x.stroke();
    for (const [i, t] of [
      [1, Math.round(90 - k.t1 * 57.3)],
      [2, Math.round((k.t2 - k.t1) * 57.3)],
      [3, Math.round(180 - k.t2 * 57.3)],
    ]) {
      x.fillStyle = NEON;
      x.beginPath();
      x.arc(...pt[i], 13, 0, 7);
      x.fill();
      x.fillStyle = '#fff';
      x.font = F(26, 700);
      x.fillText(t + '°', pt[i][0] + 24, pt[i][1] - 18);
    }
  }
  SP.malen(x, [bx, by, bw, bh]);
  x.restore();
  const rx = 648,
    rw = W_ - rx - 44;
  x.fillStyle = '#9aa5ab';
  x.font = F(24, 600);
  x.fillText('Load on gripper', rx, 172);
  x.fillStyle = NEON;
  x.font = F(84, 800);
  x.fillText(`${nf(A.halt ? A.halt.userData.kg : 0, A.halt && A.halt.userData.kg % 1 ? 1 : 0)} kg`, rx, 250);
  [
    ['Shoulder', A.tau[0]],
    ['Elbow', A.tau[1]],
  ].forEach(([t, v], i) => {
    const y = 296 + i * 96,
      k = v / (A.mx || r.Tp);
    x.fillStyle = '#fff';
    x.font = F(26, 650);
    x.fillText(t, rx, y);
    x.textAlign = 'right';
    x.fillText(`${nf(v)} of ${nf(A.mx || r.Tp)} Nm`, rx + rw, y);
    x.textAlign = 'left';
    x.fillStyle = '#242b2f';
    x.beginPath();
    x.roundRect(rx, y + 16, rw, 22, 11);
    x.fill();
    x.fillStyle = k > 0.92 ? '#ff5a3c' : k > 0.7 ? '#ffb12e' : NEON;
    x.beginPath();
    x.roundRect(rx, y + 16, Math.max(22, rw * cl(k, 0, 1)), 22, 11);
    x.fill();
  });
  x.fillStyle = '#9aa5ab';
  x.font = F(24, 600);
  x.fillText('Shoulder winding', rx, 512);
  x.fillStyle = '#fff';
  x.font = F(52, 800);
  x.fillText(`${nf(A.th.Tw)} °C`, rx, 568);
  x.textAlign = 'right';
  x.fillStyle = '#9aa5ab';
  x.font = F(22, 550);
  x.fillText(A.modus === 'spur' ? (A.tempo > 1 ? `Time lapse ${A.tempo} ×` : '') : 'Time lapse 6 ×', rx + rw, 566);
  A.tx.needsUpdate = true;
}
// Camera: the right arm leads, the left hand grips. Runs only on this device
const cam = {
  st: null,
  v: null,
  P: null,
  H: null,
  faust: false,
  cl: 0,
  txt: 'Starting camera',
  lt: 0,
  lv: -1,
  n: 0,
  pose: null,
  hand: null,
};
export function kamAus() {
  if (!cam.st) return;
  cam.st.getTracks().forEach((t) => t.stop());
  cam.st = null;
  cam.v.srcObject = null;
  cam.P = cam.H = null;
  cam.txt = 'Camera off';
  if (A && A.modus === 'hand') modus('aus');
}
async function kamAn() {
  import('./hand.js').then((m) => m.stop());
  try {
    cam.st = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
  } catch (e) {
    toast(
      e && e.name === 'NotAllowedError'
        ? 'Allow the camera, then start again.'
        : 'No camera here. It does not work in the Claude app, but it does in a browser.',
    );
    return false;
  }
  cam.v ||= h('video', { muted: true, playsInline: true, autoplay: true });
  cam.v.muted = true;
  cam.v.srcObject = cam.st;
  await cam.v.play().catch(() => {});
  cam.txt = `${CONFIG.assistant.name} is learning your arm …`;
  Promise.all([
    load('pose').then((p) => {
      cam.pose = p;
    }),
    load('hand').then((p) => {
      cam.hand = p;
    }),
  ])
    .then(() => {
      cam.txt = 'Show both arms';
    })
    .catch((e) => {
      console.warn(e);
      const ohne = /pose\.bin/.test(e.message);
      cam.txt = ohne ? 'Pose model is missing' : 'Tracking does not load here';
      toast(
        ohne ? 'Arm tracking needs the pose model. Add it as hand/pose.bin.' : 'Tracking does not load here. Please try again.',
      );
    });
  return true;
}
function erkenne() {
  const n = performance.now(),
    v = cam.v;
  if (!cam.pose || v.readyState < 2 || v.currentTime === cam.lv || n - cam.lt < 34) return;
  cam.lt = n;
  cam.lv = v.currentTime;
  try {
    if (cam.hand && ++cam.n % 3 === 0) {
      const r = cam.hand.detectForVideo(v, stamp());
      handsIn(r.landmarks || [], r.worldLandmarks);
    } else {
      const r = cam.pose.detectForVideo(v, stamp());
      folge(r.landmarks && r.landmarks[0], r.worldLandmarks && r.worldLandmarks[0]);
    }
  } catch (e) {
    console.warn(e);
    cam.pose = null;
    cam.txt = 'Tracking has stopped. Please restart.';
  }
}
// Map the arm pose to the robot, mirrored: right stays right, forward means towards you
export function folge(P, Q) {
  const n = performance.now();
  if (!P || !Q || Math.min(P[12].visibility ?? 1, P[16].visibility ?? 1) < 0.4) {
    if (n - (cam.da || 0) > 900) {
      cam.P = null;
      if (cam.pose) cam.txt = 'Show both arms, stepping back helps';
    }
    return;
  }
  cam.da = n;
  cam.P = P;
  cam.txt = cam.faust ? 'Left hand is gripping' : 'Right arm leads, left fist grips';
  const s = Q[12],
    w = Q[16],
    e = Q[14],
    al = Math.max(0.4, Math.hypot(e.x - s.x, e.y - s.y, e.z - s.z) + Math.hypot(w.x - e.x, w.y - e.y, w.z - e.z)),
    dx = -(w.x - s.x) / al,
    dy = -(w.y - s.y) / al,
    dz = -(w.z - s.z) / al,
    k = cam.f ? 0.4 : 1;
  cam.f ||= new V3();
  cam.f.lerp(new V3(dx, dy, dz), k);
  const f = cam.f,
    wi = cl(f.x * 1.45, -1.12, 1.12),
    rr = cl(0.44 + cl(f.z, 0, 0.85) * 0.66, 0.43, 0.98);
  if (A.modus === 'hand') A.soll.set(Math.sin(wi) * rr, cl(TOP + 0.02 + (f.y + 0.62) * 0.56, TOP, 1.42), Math.cos(wi) * rr);
}
export function handsIn(L, Wl) {
  cam.H = L;
  if (!cam.P || !L.length) return;
  const nah = (i) => {
      let b = -1,
        bd = 0.22;
      L.forEach((q, k) => {
        const d = Math.hypot(q[0].x - cam.P[i].x, q[0].y - cam.P[i].y);
        if (d < bd) {
          bd = d;
          b = k;
        }
      });
      return b;
    },
    li = nah(15),
    re = nah(16);
  if (li >= 0 && li !== re) {
    const Q = (Wl && Wl[li]) || L[li],
      d = (a, b) => Math.hypot(Q[a].x - Q[b].x, Q[a].y - Q[b].y, (Q[a].z || 0) - (Q[b].z || 0)),
      cu = [8, 12, 16, 20].reduce((s, f) => s + d(f, 0), 0) / 4 / (d(0, 9) || 1),
      c = cl((1.75 - cu) / 0.85, 0, 1);
    cam.cl += (c - cam.cl) * 0.6;
    if (cam.cl > 0.6) cam.faust = true;
    else if (cam.cl < 0.4) cam.faust = false;
    if (A.modus === 'hand') A.aufS = cam.faust ? 0 : 1;
  }
  if (re >= 0) {
    const q = L[re],
      w = -Math.atan2(q[17].y - q[5].y, q[17].x - q[5].x),
      z = Math.atan2(Math.sin(w * 2), Math.cos(w * 2)) / 2;
    A.drehS = cl(z, -0.8, 0.8);
  }
}
let lauf = null,
  melde = null;
export async function modus(m) {
  if (m !== 'hand' && cam.st) {
    A.modus = m;
    kamAus();
  }
  if (m === 'hand' && !cam.st) {
    if (!(await kamAn())) m = 'aus';
  }
  A.modus = m;
  A.schritt = 0;
  A.t = 0;
  A.st = 0;
  A.zitter = 0;
  if (m !== 'programm' && m !== 'hand') A.drehS = 0;
  if (m === 'aus' && A.halt) {
    A.soll.y = TOP + A.halt.userData.top + 0.001;
  }
  if (m === 'programm') {
    los();
    const t = A.L[0];
    if (t.position.y < TOP) teileNeu();
  }
  if (A.msg.startsWith('Too heavy') && m !== 'aus') A.msg = 'Ready';
  if (melde) melde();
  tafel();
  wake(3);
}
export function openArm(a) {
  api = a;
  A.pg.visible = true;
  if (!lauf)
    lauf = animate((dt) => {
      if (W.name !== 'lab') {
        if (cam.st) kamAus();
        A.modus = 'aus';
        lauf = null;
        return false;
      }
      if (!lauf) return false;
      if (A.modus === 'spur' && A.tempo > 1) {
        const g = Math.min(0.05, dt) * A.tempo,
          n = Math.ceil(g / 0.025);
        A.leise = true;
        for (let i = 0; i < n - 1 && A.modus === 'spur'; i++) tick(g / n);
        A.leise = false;
        tick(g / n);
      } else tick(dt);
    });
  const an = h('div.list'),
    M = [
      ['programm', 'Program', 'Lifts the weight from left to right and back'],
      ['hand', 'With my arm', 'Right arm leads, left fist grips'],
      ['finger', 'With a finger', 'Sliders and grip button'],
    ],
    gb = btn(
      'Grip',
      () => {
        A.aufS = A.aufS < 0.5 ? 1 : 0;
        gb.textContent = A.aufS < 0.5 ? 'Release' : 'Grip';
      },
      'neon',
    ),
    pol = { w: 0, r: 0.62 },
    setz = () => {
      A.soll.x = Math.sin(pol.w) * pol.r;
      A.soll.z = Math.cos(pol.w) * pol.r;
    };
  const regler = () => {
      const f = h('div', { style: 'display:grid;gap:10px' });
      pol.w = Math.atan2(A.soll.x, A.soll.z);
      pol.r = Math.hypot(A.soll.x, A.soll.z);
      gb.textContent = A.aufS < 0.5 ? 'Release' : 'Grip';
      f.append(
        slider(
          'Rotate',
          -60,
          60,
          1,
          Math.round((pol.w * 180) / PI),
          (v) => v + '°',
          (v) => {
            pol.w = (v * PI) / 180;
            setz();
          },
        ),
        slider(
          'Back and forth',
          0.44,
          0.97,
          0.01,
          +pol.r.toFixed(2),
          (v) => nf(v * 100) + ' cm',
          (v) => {
            pol.r = v;
            setz();
          },
        ),
        slider(
          'Height above table',
          0,
          60,
          1,
          Math.round(Math.max(0, A.soll.y - TOP) * 100),
          (v) => v + ' cm',
          (v) => {
            A.soll.y = TOP + v / 100 + (A.halt ? 0 : 0.012);
          },
        ),
        gb,
      );
      return f;
    },
    fing = h('div', { hidden: true });
  melde = () => {
    [...an.children].forEach((b, i) => b.setAttribute('aria-pressed', A.modus === M[i][0]));
    const z = A.modus === 'finger';
    if (z && fing.hidden) fing.replaceChildren(regler());
    fing.hidden = !z;
  };
  an.append(
    ...M.map(([k, t, d]) =>
      h(
        'button.item',
        { type: 'button', onclick: () => modus(A.modus === k ? 'aus' : k) },
        h('div', {}, h('b', {}, t), h('small', {}, d)),
      ),
    ),
  );
  melde();
  const { r } = entwurf(),
    wx = () => {
      let k = 0;
      while (k < 60 && !zuViel(k + 0.5, new V3(0, TOP + 0.3, 0.78))) k += 0.5;
      return k;
    };
  a.panel({
    title: 'Robot arm',
    sub: 'Six joints with your actuator',
    tabs: [
      [
        'Control',
        () => (
          SP.schluss(),
          [
            an,
            fing,
            slider(
              'Weight',
              1,
              30,
              0.5,
              A.kg,
              (v) => nf(v, v % 1 ? 1 : 0) + ' kg',
              (v, fertig) => {
                A.kg = v;
                if (fertig) {
                  modus('aus');
                  teileNeu();
                }
              },
            ),
            h(
              'p.dim',
              {},
              `With the current actuator (${nf(r.Tp)} Nm) the arm lifts up to about ${nf(wx(), 1)} kg at mid table.`,
            ),
            h(
              'div.acts',
              {},
              btn('Change actuator', () => a.go('antrieb')),
              btn('Reset parts', () => {
                modus('aus');
                teileNeu();
              }),
            ),
          ]
        ),
      ],
      ['Record', () => SP.tab(A, { modus, los, tafel, ton, api: a, sieht: () => !!cam.P }, regler)],
    ],
    close: () => {
      SP.schluss();
      modus('aus');
      melde = null;
      A.pg.visible = false;
      wake(3);
      setTimeout(() => {
        if (lauf && api && !document.querySelector('#panel:not([hidden])')) {
          lauf = null;
        }
      }, 2500);
    },
  });
  if (A.modus === 'aus') modus('programm');
}
