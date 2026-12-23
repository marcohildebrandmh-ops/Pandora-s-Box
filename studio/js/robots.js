// Robot drive and gait: wheels turn about their own axle, the walking robot places its paws without sliding
import { THREE } from './world.js';
const norm = (x, z) => {
    const l = Math.hypot(x, z);
    return new THREE.Vector3(x / l, 0, z / l);
  },
  Y = new THREE.Vector3(0, 1, 0);
export const TELE = { u: norm(0.231, -0.123), half: 0.1309, R: 0.0985, yaw: Math.atan2(0.123, 0.231) };
function split(g) {
  // split the axle part into left wheel, right wheel and the fixed rest
  const t = g.tele_w,
    m = t.children.find((q) => q.isMesh),
    P = m.geometry.attributes.position,
    I = m.geometry.index.array,
    L = [[], [], []],
    v = new THREE.Vector3();
  m.updateMatrix();
  for (let i = 0; i < I.length; i += 3) {
    v.fromBufferAttribute(P, I[i]).applyMatrix4(m.matrix);
    const k = v.y > 0.4 ? 2 : v.x * TELE.u.x + v.z * TELE.u.z > 0 ? 1 : 0;
    L[k].push(I[i], I[i + 1], I[i + 2]);
  }
  const mk = (ix) => {
    const q = m.geometry.clone();
    q.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1));
    const a = new THREE.Mesh(q, m.material),
      w = new THREE.Group();
    a.position.copy(m.position);
    w.add(a);
    t.add(w);
    return w;
  };
  const W_ = [mk(L[0]), mk(L[1])];
  mk(L[2]);
  m.removeFromParent();
  return W_;
}
export function teleStep(g, v, w, dt) {
  const t = g.tele_w.userData;
  t.wh ||= split(g);
  t.a ||= [0, 0];
  for (let i = 0; i < 2; i++) {
    t.a[i] += ((v + w * TELE.half * (i ? -1 : 1)) * dt) / TELE.R;
    t.wh[i].quaternion.setFromAxisAngle(TELE.u, t.a[i]);
  }
  t.ln = (t.ln || 0) + (((v - (t.v0 || 0)) / Math.max(dt, 0.008)) * 0.035 - (t.ln || 0)) * Math.min(1, dt * 5);
  t.v0 = v;
  g.tele.rotation.order = 'YXZ';
  return t.a;
}
// leg dimensions from the model (metres): forward, up
export const DOG = { yaw: 0.663 };
const K = [-0.15, -0.2],
  F = [0.1125, -0.239],
  L1 = Math.hypot(...K),
  L2 = Math.hypot(...F),
  A1 = Math.atan2(K[1], K[0]),
  A2 = Math.atan2(F[1], F[0]),
  X0 = K[0] + F[0],
  Y0 = K[1] + F[1],
  DU = 0.6,
  LC = 0.34,
  f = new THREE.Vector3(Math.sin(DOG.yaw), 0, Math.cos(DOG.yaw)),
  u = new THREE.Vector3(f.z, 0, -f.x),
  q1 = new THREE.Quaternion(),
  q2 = new THREE.Quaternion();
const sm = (x) => x * x * (3 - 2 * x);
export function dogStep(n, v, w, dt) {
  const s = n.scout,
    o = s.userData;
  o.ph ||= 0;
  o.a ||= 0;
  const sp = Math.max(Math.abs(v), Math.abs(w) * 0.3);
  o.ph = (o.ph + (sp * dt) / LC) % 1;
  const moving = sp > 0.02;
  o.a += ((moving ? 1 : 0) - o.a) * Math.min(1, dt * 9);
  const bob = (Math.cos(o.ph * Math.PI * 4) * 0.006 - 0.012) * o.a;
  s.position.y = s.userData.home.y + bob;
  const out = [];
  for (let i = 0; i < 4; i++) {
    const hp = n['sc_h' + i],
      kn = n['sc_k' + i];
    if (!hp) continue;
    const h = hp.userData.home,
      Fx = h.x * f.x + h.z * f.z,
      La = h.x * u.x + h.z * u.z,
      vf = v - w * La,
      vl = w * Fx,
      p = (o.ph + (i === 0 || i === 3 ? 0 : 0.5)) % 1,
      T = sp > 0.001 ? (DU * LC) / sp : 0;
    let k,
      lift = 0;
    if (p < DU) k = 0.5 - p / DU;
    else {
      const t = (p - DU) / (1 - DU);
      k = -0.5 + sm(t);
      lift = Math.sin(Math.PI * t) ** 1.2 * 0.055;
    }
    const x = X0 + k * vf * T * o.a,
      l = k * vl * T * o.a,
      y = Y0 - bob + lift * o.a,
      r = Math.atan2(l, -y),
      yy = -Math.hypot(y, l),
      d = Math.min(L1 + L2 - 0.002, Math.hypot(x, yy)),
      ta = Math.atan2(yy, x),
      al = Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)),
      a1 = ta - al,
      kx = Math.cos(a1) * L1,
      ky = Math.sin(a1) * L1,
      a2 = Math.atan2(yy - ky, x - kx),
      p1 = a1 - A1,
      p2 = a2 - A2 - p1;
    q1.setFromAxisAngle(f, r);
    q2.setFromAxisAngle(u, -p1);
    hp.quaternion.copy(q1).multiply(q2);
    if (kn) kn.quaternion.setFromAxisAngle(u, -p2);
    out.push({ i, st: p < DU });
  }
  return out;
}
