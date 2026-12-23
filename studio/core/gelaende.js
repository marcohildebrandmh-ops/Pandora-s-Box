// Test field: a loop with ramp, steps, sand, rocks and beams. Ground height, path and the maths for the walking robot.
export const NORM = { typ: 'scout', steig: 18, stufen: 4, v: 0.9, kg: 3, nass: false, masse: 18, sph: 0.35, rad: 14 };
export const RAD = { R: 0.0985, halb: 0.143, hoch: 1.39 }; // balancing robot: wheel radius, half depth and height from the 3D model
const G = 9.81,
  PI = Math.PI,
  CX = 8.45,
  R = 1.7,
  ZA = 1.1,
  ZE = -4.1,
  LG = ZA - ZE,
  HP = 0.42,
  PL = 0.8,
  TR = 0.27,
  BR = 0.62,
  cl = (x, a, b) => Math.max(a, Math.min(b, x));
export const MASS = {
  CX,
  R,
  ZA,
  ZE,
  HP,
  PL,
  TR,
  BR,
  X1: CX - R,
  X2: CX + R,
  L: 2 * LG + 2 * PI * R,
  sand: [-3.95, -1.3],
  stein: [-1.2, 0.05],
  balken: [0.3, 0.62, 0.94],
  bh: 0.075,
};
export const MAXST = 0.16; // the leg cannot climb higher steps
const zufall = (
  (s) => () =>
    (s = (s * 16807) % 2147483647) / 2147483647
)(1931);
export const STEINE = Array.from({ length: 46 }, () => {
  const r = 0.05 + zufall() * 0.085;
  return {
    x: MASS.X2 + (zufall() - 0.5) * 1.16,
    z: MASS.stein[0] + 0.06 + zufall() * (MASS.stein[1] - MASS.stein[0] - 0.12),
    r,
    h: 0.02 + r * 0.52 * (0.6 + zufall() * 0.6),
    w: zufall() * 6,
  };
});
// position and direction after s metres
export function weg(s) {
  const { L } = MASS,
    u = ((s % L) + L) % L,
    B = PI * R;
  if (u < LG) return { x: CX - R, z: ZA - u, dx: 0, dz: -1 };
  if (u < LG + B) {
    const a = (u - LG) / R;
    return { x: CX - R * Math.cos(a), z: ZE - R * Math.sin(a), dx: Math.sin(a), dz: -Math.cos(a) };
  }
  if (u < 2 * LG + B) return { x: CX + R, z: ZE + u - LG - B, dx: 0, dz: 1 };
  const a = (u - 2 * LG - B) / R;
  return { x: CX + R * Math.cos(a), z: ZA + R * Math.sin(a), dx: -Math.sin(a), dz: Math.cos(a) };
}
export function strecke(e) {
  const rad = e.typ === 'tele',
    H = rad ? 0.25 : HP,
    n = Math.round(e.stufen),
    tan = Math.tan((e.steig * PI) / 180),
    lr = H / tan,
    zs = ZE + 0.12,
    z2 = rad ? zs + lr : zs + (n - 1) * TR,
    z1 = z2 + PL,
    z0 = z1 + lr;
  return { n, H, rad, st: HP / n, lr, zs, z2, z1, z0, tan };
}
export function boden(x, z, e, S = strecke(e)) {
  const M = MASS,
    a = Math.abs(x - M.X1) < BR,
    b = Math.abs(x - M.X2) < BR;
  if (a && z < S.z0 && z > S.zs) {
    if (z > S.z1) return ['rampe', (S.z0 - z) * S.tan];
    if (z > S.z2) return ['podest', S.H];
    if (S.rad) return ['rampe', (z - S.zs) * S.tan];
    const k = Math.ceil((S.z2 - z) / TR);
    return ['stufe', HP - k * S.st];
  }
  if (b) {
    if (z > M.sand[0] && z < M.sand[1]) {
      const k = Math.min(1, (z - M.sand[0]) / 0.35, (M.sand[1] - z) / 0.35);
      return ['sand', k * (0.045 + 0.042 * Math.sin(z * 5.2 + Math.sin(x * 3) * 0.5) + 0.012 * Math.sin(x * 9 + z * 4))];
    }
    if (S.rad) return ['wiese', 0];
    if (z >= M.stein[0] && z <= M.stein[1]) {
      let h = 0.015;
      for (const q of STEINE) {
        const d = ((x - q.x) ** 2 + (z - q.z) ** 2) / q.r ** 2;
        if (d < 1) h = Math.max(h, q.h * Math.sqrt(1 - d));
      }
      return ['stein', h];
    }
    for (const q of M.balken) if (Math.abs(z - q) < 0.05) return ['balken', M.bh];
    if (z > M.balken[0] - 0.2 && z < M.balken[2] + 0.2) return ['holz', 0.01];
  }
  return ['wiese', 0];
}
export const hoehe = (x, z, e, S) => boden(x, z, e, S)[1];
// Energy: factor on the walking share. Values measured on humans (Pandolf: firm path 1.1, loose sand 2.1; Voloshina 2013: uneven ground 1.28), not yet measured on the robot.
const ART = {
  wiese: [1.1, 1],
  rampe: [1, 0.8],
  podest: [1, 0.8],
  stufe: [1.28, 0.45],
  sand: [2.1, 0.65],
  stein: [1.28, 0.5],
  balken: [1.28, 0.55],
  holz: [1, 0.65],
}; // factor, speed chosen by the controller
export const NAME = {
  wiese: 'Path',
  rampe: 'Ramp',
  podest: 'Platform',
  stufe: 'Steps',
  sand: 'Sand',
  stein: 'Rock field',
  balken: 'Beams',
  holz: 'Beams',
};
export const WERT = {
  grund: 605 / 3 / 32.5,
  lauf: 0.5,
  steigen: 0.6,
  trocken: 30,
  nass: (Math.atan((Math.tan((30 * PI) / 180) * 0.6) / 0.725) * 180) / PI,
}; // W per kg standing, cost of transport, lifting efficiency, slope limit
// Leg of the walking robot in metres: thigh, shank, foot to hip, hip height, wheelbase
export const BEIN = { L1: 0.25, L2: Math.hypot(0.1125, 0.239), x0: -0.0375, h: 0.439, rad: 0.5, duty: 0.6 };
// Peak joint torque standing on one leg: force times horizontal lever to knee and hip
export function moment(F, hub, schritt_) {
  let m = 0;
  const { L1, L2, x0, h } = BEIN;
  for (let k = -0.5; k <= 0.5; k += 0.125) {
    const x = x0 + k * schritt_,
      y = -(h - hub),
      d = Math.min(L1 + L2 - 0.002, Math.hypot(x, y)),
      a = Math.atan2(y, x) - Math.acos(cl((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)),
      kx = Math.cos(a) * L1,
      f = Math.sin((k + 0.5) * PI);
    m = Math.max(m, F * f * Math.abs(x - kx), F * f * Math.abs(x));
  }
  return m;
}
// r: actuator from the hardware design. The robot weighs 7 kg plus twelve actuators
export const start = (e, r) => ({
  e: { ...e },
  S: strecke(e),
  s: 0,
  v: 0,
  t: 0,
  hm: 0,
  Wh: 0,
  P: 0,
  T: 0,
  max: 0,
  pMax: 0,
  w: 0,
  Tw: 25,
  Th: 25,
  runde: 0,
  fehl: '',
  an: true,
  m: e.typ === 'tele' ? e.masse + e.kg : 7 + 12 * r.m + e.kg,
  art: 'wiese',
});
export function schritt(q, dt, r, kann, waerme) {
  if (q.an && q.e.typ === 'tele') return rollen(q, dt);
  if (!q.an) return q;
  const e = q.e,
    W = (d) => weg(q.s + d),
    hv = (d) => {
      const p = W(d);
      return hoehe(p.x, p.z, e, q.S);
    },
    p = W(0),
    art = boden(p.x, p.z, e, q.S)[0],
    A = ART[art];
  q.art = art;
  q.t += dt;
  const st = (hv(0.28) - hv(-0.28)) / 0.56,
    win = Math.atan(st),
    ziel = e.v * A[1] * (win > 0.1 ? 1 - Math.min(0.45, win * 0.6) : 1),
    ax = cl((ziel - q.v) * 3.2, -2.2, 1.6),
    v = (q.v = Math.max(0, q.v + ax * dt)),
    F = q.m * G;
  q.grad = (win * 180) / PI;
  // load shifts to the back on slopes and when starting; peak force of one leg at a trot (half sine, 60 % stance)
  const last = cl(0.5 + (BEIN.h / BEIN.rad) * (Math.abs(st) + Math.max(0, ax) / G) * 0.5, 0.5, 0.95),
    Fb = (F * last * PI) / (4 * BEIN.duty),
    hub = art === 'stufe' ? q.S.st / 2 : art === 'balken' ? MASS.bh / 2 : art === 'stein' ? 0.035 : 0;
  q.T = moment(Fb, hub, 0.27 * Math.min(1, v / 0.5));
  q.w = v / BEIN.h;
  const grenz = (q.grenz = kann(r, q.w, q.Tw));
  q.max = Math.max(q.max, q.T);
  q.P =
    q.m * WERT.grund +
    F * v * (WERT.lauf * A[0] + Math.max(0, Math.sin(win)) / WERT.steigen) +
    Math.max(0, q.m * ax * v) / WERT.steigen;
  q.pMax = Math.max(q.pMax, q.P);
  q.Wh += (q.P * dt) / 3600;
  const c = { Tw: q.Tw, Th: q.Th, w: q.w };
  waerme(r, c, q.T * 0.55, dt, 22, 14);
  q.Tw = c.Tw;
  q.Th = c.Th;
  if (!q.anl && v > e.v * 0.93 * A[1]) q.anl = q.t;
  const h0 = hv(0),
    s0 = q.s;
  q.s += v * dt;
  q.hm += Math.max(0, hv(0) - h0);
  const g = e.nass ? WERT.nass : WERT.trocken;
  if (art === 'rampe' && e.steig > g)
    q.fehl = `Slips on the ramp: ${Math.round(e.steig)}° is too steep${e.nass ? ' when wet' : ''}, the limit is ${Math.floor(g)}°`;
  else if (q.S.st > MAXST && art === 'stufe')
    q.fehl = `Step too high: ${Math.round(q.S.st * 100)} cm, the leg manages ${Math.round(MAXST * 100)} cm`;
  else if (q.T > grenz)
    q.fehl = `Motor at its limit: needs ${Math.round(q.T)} Nm, manages ${Math.round(grenz)} Nm (${NAME[art]})`;
  if (q.fehl) {
    q.an = false;
    q.v = 0;
  }
  const L = MASS.L;
  if (Math.floor(q.s / L) > Math.floor(s0 / L)) {
    q.runde++;
    q.zeit = q.t;
  }
  return q;
}
// Rolling resistance (Engineering ToolBox): firm path 0.02, loose sand 0.2 to 0.4. Rubber grip: dry 0.6, wet 0.45 (lower values for concrete)
export const ROLL = { wiese: 0.02, rampe: 0.015, podest: 0.015, sand: 0.3, eta: 0.7, ruhe: 25, lehn: 20 };
function rollen(q, dt) {
  const e = q.e,
    W = (d) => weg(q.s + d),
    hv = (d) => {
      const p = W(d);
      return hoehe(p.x, p.z, e, q.S);
    },
    p = W(0),
    art = boden(p.x, p.z, e, q.S)[0];
  q.art = art;
  q.t += dt;
  const st = (hv(RAD.halb) - hv(-RAD.halb)) / (2 * RAD.halb),
    win = Math.atan(st),
    ziel = e.v * (art === 'sand' ? 0.6 : 1),
    F = q.m * G,
    cr = ROLL[art] || 0.02,
    mu = e.nass ? 0.45 : 0.6;
  q.grad = (win * 180) / PI;
  // Balances on two wheels: the whole weight drives, the body leans against slope and rolling resistance
  const hs = (e.masse * e.sph + e.kg * 0.9) / q.m,
    ax = cl((ziel - q.v) * 3, -1.2, 1.2),
    Z_ = F * (Math.sin(win) + cr * Math.cos(win)) + q.m * ax;
  q.hs = hs;
  const ln = (Z_ * RAD.R + q.m * ax * hs) / (F * hs);
  q.neig = (Math.asin(cl(ln, -1, 1)) * 180) / PI;
  q.nMax = Math.max(q.nMax || 0, Math.abs(q.neig));
  q.T = (Math.abs(Z_) * RAD.R) / 2;
  q.grenz = e.rad;
  q.max = Math.max(q.max, q.T);
  q.v = Math.max(0, q.v + ax * dt);
  q.w = q.v / RAD.R;
  q.P = ROLL.ruhe + (Math.max(0, Z_) * q.v) / ROLL.eta;
  q.pMax = Math.max(q.pMax, q.P);
  q.Wh += (q.P * dt) / 3600;
  if (!q.anl && q.v > e.v * 0.93) q.anl = q.t;
  const h0 = hv(0),
    s0 = q.s;
  q.s += q.v * dt;
  q.hm += Math.max(0, hv(0) - h0);
  const w = Math.round(e.steig);
  if (q.T > e.rad)
    q.fehl = `Wheel motor at its limit: needs ${Math.round(q.T)} Nm, manages ${Math.round(e.rad)} Nm (${NAME[art]})`;
  else if (Z_ > (art === 'sand' ? 0.6 : mu) * F * Math.cos(win))
    q.fehl = `Wheels spin: ${w}° ramp${e.nass ? ' when wet' : ''}, grip is enough up to ${Math.floor((Math.atan(mu - cr) * 180) / PI)}°`;
  else if (Math.abs(q.neig) > ROLL.lehn)
    q.fehl = `Loses balance: would have to lean ${Math.round(Math.abs(q.neig))}°, the controller handles ${ROLL.lehn}° (${NAME[art]})`;
  if (q.fehl) {
    q.an = false;
    q.v = 0;
  }
  const L = MASS.L;
  if (Math.floor(q.s / L) > Math.floor(s0 / L)) {
    q.runde++;
    q.zeit = q.t;
  }
  return q;
}
