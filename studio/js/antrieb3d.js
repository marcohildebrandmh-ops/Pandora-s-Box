// 3D model of the actuator from its dimensions: one quarter is cut away, the gears turn with the real ratio
import { THREE } from './world.js';
import { zahnrad } from '../core/antrieb.js';
import { NEON } from './brand.js';
const PI = Math.PI,
  C0 = PI * 0.5,
  C1 = 2 * PI; // visible range, the front quarter is missing
const mat = (color, roughness = 0.4, metalness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
export function baue(d, r, voll = false) {
  const g = new THREE.Group(),
    M = {
      geh: mat('#24292d', 0.42, 0.55),
      eisen: mat('#8d969c', 0.45, 0.75),
      cu: mat('#c8743a', 0.32, 0.85),
      magA: mat('#dfe4e8', 0.25, 0.9),
      magB: mat('#59636b', 0.25, 0.9),
      stahl: mat('#8b959b', 0.3, 0.95),
      dunkel: mat('#4e575d', 0.3, 0.9),
      alu: mat('#9ea8ae', 0.38, 0.85),
      neon: mat(NEON, 0.45, 0),
      pcb: mat('#14342a', 0.6, 0.1),
      chip: mat('#111416', 0.5, 0.1),
      gold: mat('#d9b24a', 0.28, 0.95),
      schraube: mat('#3a4147', 0.3, 0.9),
      rad: mat('#c9a24b', 0.34, 0.9),
    },
    a0 = voll ? 0 : C0,
    a1 = voll ? C1 : C1,
    teile = [],
    K = 0.001;
  const lage = (y, ex) => {
    const q = new THREE.Group();
    q.position.y = y * K;
    q.userData = { y: y * K, ex };
    g.add(q);
    teile.push(q);
    return q;
  };
  const ex = (s, h, m, p, y = 0, seg = 48) => {
    const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: seg }), m);
    o.rotation.x = -PI / 2;
    o.position.y = y * K;
    o.scale.setScalar(K);
    p.add(o);
    return o;
  };
  const ring = (ri, ro, h, m, p, y = 0, b0 = a0, b1 = a1) => {
    const s = new THREE.Shape(),
      ganz = b1 - b0 > 6.28;
    if (ganz) {
      s.absarc(0, 0, ro, 0, 2 * PI, false);
      if (ri > 0) {
        const o = new THREE.Path();
        o.absarc(0, 0, ri, 0, 2 * PI, true);
        s.holes.push(o);
      }
    } else {
      s.absarc(0, 0, ro, b0, b1, false);
      if (ri > 0) s.absarc(0, 0, ri, b1, b0, true);
      else s.lineTo(0, 0);
      s.closePath();
    }
    return ex(s, h, m, p, y);
  };
  const poly = (P) => {
      const s = new THREE.Shape();
      P.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
      s.closePath();
      return s;
    },
    loch = (s, q, x = 0, y = 0) => {
      const o = new THREE.Path();
      o.absarc(x, y, q, 0, 2 * PI, true);
      s.holes.push(o);
      return s;
    },
    sicht = (a) => {
      a = ((a % (2 * PI)) + 2 * PI) % (2 * PI);
      return a > a0 + 0.02 && a < a1 - 0.02;
    };
  const Dh = r.Dh / 2,
    ro = d.Da / 2,
    rg = ro * d.sp,
    W = 3,
    S = r.stapel;
  let y = 0;
  const Y = S.map((q) => {
    const o = y;
    y += q[1];
    return o;
  });
  // Housing with cooling fins at the motor
  const boden = lage(0, -3.2);
  ring(8, Dh, 3, M.geh, boden);
  const mantel = lage(3, 0),
    hm = r.Lg - 8,
    ym = 10,
    mo = 10 + d.Ls;
  ring(Dh - W, Dh - 1.6, hm, M.geh, mantel);
  ring(Dh - 1.6, Dh, 5, M.geh, mantel);
  for (let q = 7; q < ym + mo; q += 4) ring(Dh - 1.6, Dh, 2, M.geh, mantel, q);
  ring(Dh - 1.6, Dh, hm - ym - mo - 1, M.geh, mantel, ym + mo + 1);
  ring(Dh, Dh + 0.25, 2.2, M.neon, mantel, ym + mo + 6);
  // Controller
  const reg = lage(Y[1] + 2, -2.2);
  ring(9, Dh - W - 2, 1.6, M.pcb, reg);
  {
    const box = (w, h, t, a, q, m) => {
        if (!sicht(a)) return;
        const o = new THREE.Mesh(new THREE.BoxGeometry(w * K, h * K, t * K), m);
        o.position.set(Math.cos(a) * q * K, (1.6 + h / 2) * K, -Math.sin(a) * q * K);
        o.rotation.y = a;
        reg.add(o);
      },
      R = Dh - W - 9;
    for (let i = 0; i < 12; i++) box(5.5, 1.1, 6, C0 + 0.2 + i * 0.39, R, i % 2 ? M.chip : M.schraube);
    for (let i = 0; i < 20; i++) box(2.2, 1.6, 1.4, C0 + 0.1 + i * 0.235, R - 8, M.cu);
    box(8, 1.2, 8, PI * 1.1, R - 17, M.chip);
    box(5, 1, 5, PI * 1.55, R - 17, M.chip);
    box(7, 6, 9, PI * 0.72, R + 2, M.chip);
    ring(9.5, 13, 0.3, M.gold, reg, 1.6);
  }
  // Motor
  const st = lage(Y[3], -1.1),
    yo = Math.max(2, (ro - rg) * 0.16),
    SL = 24;
  ring(ro - yo, ro, d.Ls, M.eisen, st);
  for (let i = 0; i < SL; i++) {
    const a = ((i + 0.5) / SL) * 2 * PI;
    if (!sicht(a)) continue;
    const w = (2 * PI * rg) / SL,
      l = ro - yo - rg - 0.8,
      z = new THREE.Mesh(new THREE.BoxGeometry(l * K, d.Ls * K, w * 0.42 * K), M.eisen),
      c = new THREE.Mesh(new THREE.BoxGeometry(l * 0.8 * K, (d.Ls + 7) * K, w * 1.02 * K), M.cu),
      q = rg + 0.8 + l / 2;
    for (const o of [z, c]) {
      o.position.set(Math.cos(a) * q * K, (d.Ls / 2) * K, -Math.sin(a) * q * K);
      o.rotation.y = a;
      st.add(o);
    }
    z.position.x -= Math.cos(a) * 0.4 * K;
    z.position.z += Math.sin(a) * 0.4 * K;
    z.scale.set(1.08, 1, 1);
  }
  const rot = lage(Y[3], -0.2);
  for (let i = 0; i < 20; i++)
    ring(rg - 3.7, rg - 0.7, d.Ls, i % 2 ? M.magA : M.magB, rot, 0, (i / 20) * 2 * PI + 0.02, ((i + 1) / 20) * 2 * PI - 0.02);
  ring(rg - 6, rg - 3.7, d.Ls + 2, M.dunkel, rot, -1, 0, 2 * PI);
  ring(r.loch / 2 + 2, rg - 6, 3, M.alu, rot, d.Ls - 2, 0, 2 * PI);
  const zw = lage(Y[5], 0.4);
  ring((d.m * d.Zs) / 2 + 5, Dh - W, 3, M.geh, zw);
  ring((d.m * d.Zs) / 2 + 1.5, (d.m * d.Zs) / 2 + 5, 3, M.stahl, zw);
  // Ring gear of both stages
  const hr = lage(Y[6], 1.6),
    H = d.b1 + 3 + d.b2,
    HP = zahnrad(r.Zr, d.m, d.pa, r.j, true, 4).map(([a, b]) => {
      const w = d.Zp % 2 ? 0 : PI / r.Zr;
      return [a * Math.cos(w) - b * Math.sin(w), a * Math.sin(w) + b * Math.cos(w)];
    });
  {
    const s = new THREE.Shape(),
      P = HP.filter(([a, b]) => voll || sicht(Math.atan2(b, a))).sort(
        (a, b) => ((Math.atan2(a[1], a[0]) + 2 * PI) % (2 * PI)) - ((Math.atan2(b[1], b[0]) + 2 * PI) % (2 * PI)),
      ),
      R = r.Dr / 2,
      geordnet = voll
        ? HP
        : HP.concat(HP)
            .slice(
              ((i) => i)(
                HP.findIndex(([a, b]) => {
                  const w = (Math.atan2(b, a) + 2 * PI) % (2 * PI);
                  return w > a0 + 0.02;
                }),
              ),
            )
            .slice(0, P.length);
    if (voll) {
      s.absarc(0, 0, R, 0, 2 * PI, false);
      const o = new THREE.Path();
      HP.slice()
        .reverse()
        .forEach(([a, b], i) => (i ? o.lineTo(a, b) : o.moveTo(a, b)));
      s.holes.push(o);
    } else {
      s.absarc(0, 0, R, a0, a1, false);
      geordnet.reverse().forEach(([a, b]) => s.lineTo(a, b));
      s.closePath();
    }
    ex(s, H, M.dunkel, hr);
    if (Dh - W - R > 1) ring(R, Dh - W, H, M.geh, hr);
  }
  const SZ = loch(poly(zahnrad(d.Zs, d.m, d.pa, r.j)), r.loch / 2),
    PZ = loch(poly(zahnrad(d.Zp, d.m, d.pa, r.j)), d.m * d.Zp * 0.22),
    stufen = [];
  for (const [i, y0, b, e] of [
    [0, Y[6], d.b1, 1.2],
    [1, Y[8], d.b2, 2.2],
  ]) {
    const s = lage(y0, e),
      son = new THREE.Group(),
      tr = new THREE.Group(),
      pl = [];
    s.add(son, tr);
    ex(SZ, b + (i ? 3 : 4), M.stahl, son, i ? -1 : -4);
    for (let k = 0; k < d.n; k++) {
      const a = (k / d.n) * 2 * PI,
        p = new THREE.Group();
      p.position.set(Math.cos(a) * r.rc * K, 0, -Math.sin(a) * r.rc * K);
      ex(PZ, b, M.rad, p);
      ring(0, d.m * d.Zp * 0.2, b + 3, M.stahl, p, -0.5, 0, 2 * PI);
      tr.add(p);
      pl.push([p, a]);
    }
    ring(r.loch / 2 + 1, r.rc + d.m * d.Zp * 0.3, 2.4, i ? M.alu : M.geh, tr, b + 0.3, 0, 2 * PI);
    stufen.push({ son, tr, pl });
  }
  const la = lage(Y[10], 3.2);
  ring(Dh * 0.66, Dh * 0.74, 7, M.stahl, la);
  ring(Dh * 0.8, Dh - W, 7, M.stahl, la);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 2 * PI;
    if (!sicht(a)) continue;
    const o = new THREE.Mesh(new THREE.SphereGeometry(Dh * 0.042 * K, 16, 12), M.magA);
    o.position.set(Math.cos(a) * Dh * 0.77 * K, 3.5 * K, -Math.sin(a) * Dh * 0.77 * K);
    la.add(o);
  }
  const ab = lage(Y[10], 4.4),
    rad = Dh * 0.66;
  ring(r.loch / 2, rad, 13, M.alu, ab);
  ring(rad - 1, rad + 1.2, 1.4, M.neon, ab, 11.8);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * 2 * PI;
    if (!sicht(a)) continue;
    ring(0, 2.6, 0.4, M.schraube, ab, 13, 0, 2 * PI).position.add(
      new THREE.Vector3(Math.cos(a) * r.Dh * 0.28 * K, 0, -Math.sin(a) * r.Dh * 0.28 * K),
    );
  }
  const wel = lage(2, 0);
  ring(r.loch / 2 - 1.2, r.loch / 2 - 0.1, r.Lg + 1, M.stahl, wel, 0, 0, 2 * PI);
  const deck = lage(Y[11] + 1, 3.8);
  ring(rad + 1.6, Dh, 4, M.geh, deck);
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.5) / 10) * 2 * PI;
    if (sicht(a))
      ring(0, 1.9, 0.6, M.schraube, deck, 4, 0, 2 * PI).position.add(
        new THREE.Vector3(Math.cos(a) * (Dh - 3) * K, 0, -Math.sin(a) * (Dh - 3) * K),
      );
  }
  g.userData = {
    teile,
    M,
    h: r.Lg * K,
    dreh: (w) => {
      const i1 = r.i1,
        a1_ = w * i1,
        am = a1_ * i1;
      rot.rotation.y = am;
      [
        [am, a1_],
        [a1_, w],
      ].forEach(([s, t], k) => {
        const q = stufen[k];
        q.son.rotation.y = s;
        q.tr.rotation.y = t;
        for (const [p, a] of q.pl) {
          const f = a + t,
            z = f + PI + ((f - s) * d.Zs - PI) / d.Zp;
          p.rotation.y = z - t;
        }
      });
      ab.rotation.y = 0;
    },
    zerlegt: (k) => {
      for (const t of teile) t.position.y = t.userData.y + t.userData.ex * k * 0.028;
    },
  };
  g.userData.dreh(0);
  return g;
}
