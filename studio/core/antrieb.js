// Joint actuator: frameless motor plus two-stage planetary gearbox. Estimate with common formulas, lengths in mm.
import { CONFIG } from '../config.js';
const PI = Math.PI,
  inv = (a) => Math.tan(a) - a,
  G = 9.81;
export const START = { Da: 80, Ls: 16, sp: 0.66, Zs: 12, Zp: 18, m: 1.1, pa: 25, n: 3, b1: 6, b2: 13, Jp: 30, w0: 16 };
export const ZIEL = { T: 100, D: 100, L: 90, last: 35, spiel: 20, M: 1.6 };
export const NAMEN = {
  Da: 'Stator outer',
  Ls: 'Lamination stack',
  Zs: 'Sun teeth',
  Zp: 'Planet teeth',
  m: 'Module',
  pa: 'Pressure angle',
  n: 'Planets',
  b1: 'Width stage 1',
  b2: 'Width stage 2',
  Jp: 'Peak current',
  w0: 'No-load at output',
};
const PP = 10,
  SL = 24,
  U = 48,
  B = 0.9,
  KW = 0.93,
  FILL = 0.42;
export function rechne(d) {
  const r = {},
    ro = d.Da / 2e3,
    rg = ro * d.sp,
    L = d.Ls / 1e3,
    yo = ((((B * PI * rg) / (2 * PP)) * 0.637) / 1.5) * 1.1,
    hs = Math.max(0.001, ro - yo - rg - 0.0008),
    As = PI * ((rg + 0.0008 + hs) ** 2 - (rg + 0.0008) ** 2) * 0.48,
    Ac = As * FILL,
    Le = (1.7 * 2 * PI * rg) / SL,
    Vc = Ac * (L + Le);
  const kT = ((rg * L * B * KW) / Math.SQRT2) * Ac * 1e6; // Nm per A/mm²
  const satt = 42,
    Tj = (J) => (kT * J) / (1 + (J / satt) ** 3) ** (1 / 3),
    rho = 1.72e-8 * (1 + 0.0039 * 80),
    Km = kT / Math.sqrt(rho * 1e12 * Vc);
  r.Zr = d.Zs + 2 * d.Zp;
  r.i1 = 1 + r.Zr / d.Zs;
  r.i = r.i1 ** 2;
  r.eta = 0.955 ** 2;
  r.Tm = Tj(d.Jp);
  r.Tp = r.Tm * r.i * r.eta;
  r.Km = Km;
  r.kT = kT;
  r.Jv = (T) => {
    const x = Math.min(0.985, T / (kT * satt));
    return (satt * x) / (1 - x ** 3) ** (1 / 3);
  };
  r.verlust = (Tout, Tw = 100) => {
    const J = r.Jv(Math.abs(Tout) / r.i / r.eta);
    return 1.72e-8 * (1 + 0.0039 * (Tw - 20)) * J * J * 1e12 * Vc;
  };
  r.w0 = d.w0;
  r.ke = (U * 0.55) / (d.w0 * r.i);
  r.R = (r.ke / Km) ** 2;
  r.Ip = r.Tm / r.ke;
  r.Tst = ((U * 0.55) / r.R) * r.ke * r.i * r.eta;
  // Gears: the output stage carries the most
  const c = Math.cos((d.pa * PI) / 180),
    rs = (d.m * d.Zs) / 2,
    Ft = (q) => ((q * 1e3) / rs / d.n) * 1.15,
    Y = 0.16 + 0.0048 * d.Zs + 0.0045 * (d.pa - 20),
    ZE = 190,
    ue = d.Zp / d.Zs,
    ZI = 2 / Math.sin((2 * d.pa * PI) / 180),
    T2 = r.Tp / r.i1 / 0.955,
    T1 = r.Tm;
  r.fuss = Math.max(Ft(T2) / (d.b2 * d.m * Y), Ft(T1) / (d.b1 * d.m * Y));
  r.flanke = ZE * Math.sqrt((((Math.max(Ft(T2) / d.b2, Ft(T1) / d.b1) / (2 * rs)) * (ue + 1)) / ue) * ZI);
  r.sFuss = 900 / r.fuss;
  r.sFlanke = (1900 / r.flanke) ** 1;
  r.Ft = Ft(T2);
  const j = 0.012 + 0.03 * d.m;
  r.j = j;
  r.rc = (d.m * (d.Zs + d.Zp)) / 2;
  r.spiel = ((2 * j) / (2 * r.rc * c)) * (1 + 1 / r.i1) * 3437.7;
  // Dimensions
  r.Dr = d.m * (r.Zr + 2.6) + 2 * Math.max(2.5, 2.2 * d.m);
  r.Dh = Math.max(d.Da, r.Dr) + 7;
  r.stapel = [
    ['Cover', 3],
    ['Controller', 10],
    ['End winding', 5],
    ['Lamination stack', d.Ls],
    ['End winding', 5],
    ['Partition', 3],
    ['Gear stage 1', d.b1],
    ['Carrier', 3],
    ['Gear stage 2', d.b2],
    ['Carrier', 3],
    ['Bearing', 8],
    ['Flange', 5],
  ];
  r.Lg = r.stapel.reduce((s, q) => s + q[1], 0);
  r.loch = 9;
  // Masses in kg
  const zy = (a, b, l, q) => ((PI * (a * a - b * b)) / 4) * l * q * 1e-9,
    M = (r.M = {});
  M.Kupfer = Vc * 8900;
  M.Blech = (PI * (ro * ro - rg * rg) - As) * L * 7650;
  const Dm = rg * 2e3 - 1.4;
  M.Magnete = zy(Dm, Dm - 6, d.Ls, 7500) * 0.86;
  M.Rotor = zy(Dm - 6, Dm - 11, d.Ls + 2, 7800) + zy(Dm - 8, 14, 3, 2700);
  const gb = d.b1 + d.b2,
    dp = d.m * d.Zp;
  M.Zahnraeder = zy(2 * rs, r.loch, gb + 6, 7850) + d.n * zy(dp, dp * 0.45, gb, 7850) + zy(r.Dr, d.m * r.Zr, gb + 2, 7850);
  M.Traeger = 2 * zy(d.m * (d.Zs + 2 * d.Zp) * 0.92, 14, 4, 2750);
  M.Gehaeuse = zy(r.Dh, r.Dh - 6, r.Lg - 5, 2700) * 1.12 + zy(r.Dh, 20, 6, 2700) + zy(r.Dh * 0.72, r.loch, 5, 2750);
  M.Lager = 0.00125 * r.Dh;
  M.Kleinteile = 0.075;
  r.m = Object.values(M).reduce((a, b) => a + b, 0);
  r.dichte = r.Tp / r.m;
  r.Cw = M.Kupfer * 390 + M.Blech * 250;
  r.Ch = (r.m - M.Kupfer - M.Blech * 0.6) * 700;
  r.Fl = PI * r.Dh * r.Lg * 1e-6 + ((PI * r.Dh * r.Dh) / 4) * 1e-6;
  r.Rwh = 0.0011 / (PI * d.Da * d.Ls * 1e-6) + 0.12;
  r.Rha = (h = 14, halter = 0.45) => 1 / (h * r.Fl * 1.35 + halter);
  r.dauer = (Tout, Tu = 25, h = 14) => {
    let T = 90;
    for (let k = 0; k < 25; k++) T = Math.min(400, Tu + r.verlust(Tout, T) * (r.Rwh + r.Rha(h)));
    return T;
  };
  r.Tdauer = (() => {
    let a = 0,
      b = r.Tp;
    for (let k = 0; k < 22; k++) {
      const q = (a + b) / 2;
      r.dauer(q) < 120 ? (a = q) : (b = q);
    }
    return a;
  })();
  r.JRot = (M.Magnete + M.Rotor) * (Dm / 2e3 - 0.004) ** 2 * r.i * r.i;
  return r;
}
// Torque the actuator still delivers at speed w and winding temperature Tw
export const kann = (r, w, Tw = 25) => {
  const k = Tw < 120 ? 1 : Math.max(0, 1 - (Tw - 120) / 30);
  return Math.max(0, Math.min(r.Tp, r.Tst * (1 - Math.abs(w) / r.w0))) * k;
};
export function waerme(r, s, T, dt, Tu, h, extra = 0) {
  const P = r.verlust(T, s.Tw) + Math.abs(T * (s.w || 0)) * 0.09 * 0.2,
    q = (s.Tw - s.Th) / r.Rwh;
  s.P = P;
  s.Tw += ((P - q) / r.Cw) * dt;
  s.Th += ((q + extra - (s.Th - Tu) / r.Rha(h)) / r.Ch) * dt;
}
// Test plan in fixed order: interfaces and assembly first, then manufacturing, performance last
export function pruefe(d, r, z) {
  const f = (x, n = 1) => x.toLocaleString(CONFIG.locale, { maximumFractionDigits: n, minimumFractionDigits: n }),
    L = [],
    add = (g, t, ok, w, s, tip) => L.push({ g, t, ok, w, s, tip }),
    wand = (d.m * (d.Zs - 2.5)) / 2 - r.loch / 2,
    MB = 8,
    dk = r.Dh * 0.56,
    Fs = (r.Tp * 2e3) / dk / MB,
    luft = 2 * r.rc * Math.sin(PI / d.n) - d.m * (d.Zp + 2);
  add(
    'Interfaces',
    'Cable fits through the hollow shaft',
    wand >= 1.4,
    `${f(wand)} mm wall`,
    'at least 1.4 mm beside a 9 mm hole',
    'Increase the module or the sun teeth',
  );
  add(
    'Interfaces',
    'Screws on the output flange hold',
    Fs < 1100,
    `${f(Fs, 0)} N per M4`,
    'at most 1,100 N through friction',
    'Increase the outer diameter',
  );
  add(
    'Interfaces',
    'Diameter fits the space',
    r.Dh <= z.D,
    `${f(r.Dh)} mm`,
    `at most ${f(z.D, 0)} mm`,
    'Reduce the stator or the tooth count',
  );
  add(
    'Assembly',
    'Length fits, counted layer by layer',
    r.Lg <= z.L,
    `${f(r.Lg)} mm`,
    `at most ${f(z.L, 0)} mm`,
    'Shorten the lamination stack or the face width',
  );
  add(
    'Assembly',
    'Planets do not touch',
    luft >= 0.8,
    `${f(luft)} mm gap`,
    'at least 0.8 mm',
    'Fewer planets or smaller planet gears',
  );
  add(
    'Assembly',
    'Gearbox can be assembled',
    (d.Zs + r.Zr) % d.n === 0,
    `(${d.Zs} + ${r.Zr}) : ${d.n}`,
    'must divide evenly',
    'Change a tooth count by one',
  );
  add('Manufacturing', 'Tooth size can be milled', d.m >= 0.8, `Module ${f(d.m, 2)}`, 'at least 0.80', 'Increase the module');
  add(
    'Manufacturing',
    'No undercut on the sun',
    d.Zs >= Math.ceil((2 / Math.sin((d.pa * PI) / 180) ** 2) * 0.98),
    `${d.Zs} teeth at ${f(d.pa, 1)}°`,
    `at least ${Math.ceil((2 / Math.sin((d.pa * PI) / 180) ** 2) * 0.98)}`,
    'Increase the pressure angle or tooth count',
  );
  add(
    'Manufacturing',
    'Ring gear has enough wall',
    r.Dr <= Math.max(d.Da, r.Dr) && (r.Dh - d.m * (r.Zr + 2.6)) / 2 >= 5,
    `${f((r.Dh - d.m * (r.Zr + 2.6)) / 2)} mm`,
    'at least 5 mm to the outside',
    'Increase the outer diameter',
  );
  add(
    'Strength',
    'Tooth root does not break',
    r.sFuss >= 1.4,
    `safety factor ${f(r.sFuss)}`,
    'at least 1.4',
    'Increase the face width or module',
  );
  add(
    'Strength',
    'Tooth flank withstands the contact pressure',
    r.sFlanke >= 1.1,
    `safety factor ${f(r.sFlanke)}`,
    'at least 1.1',
    'Increase the face width of stage 2',
  );
  const Tw = r.dauer(z.last);
  add(
    'Performance',
    'Stays cool enough under continuous load',
    Tw < 120,
    `${f(Tw, 0)} °C winding`,
    `at most 120 °C at ${f(z.last, 0)} Nm`,
    'Longer lamination stack',
  );
  add(
    'Performance',
    'Controller handles the current',
    r.Ip <= 110,
    `${f(r.Ip, 0)} A`,
    'at most 110 A at 48 V',
    'More gear ratio or less current',
  );
  add('Performance', 'Weight', r.m <= z.M, `${f(r.m, 2)} kg`, `at most ${f(z.M, 1)} kg`, 'Shorten the lamination stack');
  add(
    'Performance',
    'Backlash at the output',
    r.spiel <= z.spiel,
    `about ${f(r.spiel, 0)} arcmin`,
    `at most ${f(z.spiel, 0)}`,
    'Larger carrier radius, so more teeth',
  );
  add(
    'Performance',
    'Peak torque reached',
    r.Tp >= z.T,
    `${f(r.Tp, 0)} Nm`,
    `at least ${f(z.T, 0)} Nm`,
    'More current, larger stator or more gear ratio',
  );
  return L;
}
export const bewerte = (d, z) => {
  const r = rechne(d),
    p = pruefe(d, r, z),
    gross = r.Dh > z.D || r.Lg > z.L,
    ok = p.every((q) => q.ok);
  return { d, x: r.verlust(z.last), y: r.dichte, T: r.Tp, m: r.m, a: ok ? 2 : gross ? 0 : 1 };
};
const rd = (a, b, s) => Math.round((a + (b - a) * Math.random()) / s) * s;
export const zufall = () => ({
  Da: rd(60, 100, 1),
  Ls: rd(8, 34, 1),
  sp: rd(0.58, 0.74, 0.01),
  Zs: rd(11, 18, 1),
  Zp: rd(14, 26, 1),
  m: rd(0.7, 1.5, 0.05),
  pa: rd(20, 28, 0.5),
  n: rd(3, 5, 1),
  b1: rd(4, 9, 1),
  b2: rd(8, 22, 1),
  Jp: rd(20, 38, 1),
  w0: 16,
});
const GR = {
  Da: [60, 100, 1],
  Ls: [8, 34, 1],
  sp: [0.58, 0.74, 0.01],
  Zs: [11, 18, 1],
  Zp: [14, 26, 1],
  m: [0.7, 1.5, 0.05],
  pa: [20, 28, 0.5],
  n: [3, 5, 1],
  b1: [4, 9, 1],
  b2: [8, 22, 1],
  Jp: [20, 38, 1],
};
export const mutiere = (d, k) => {
  const o = { ...d };
  for (const q in GR)
    if (Math.random() < 0.4) {
      const [a, b, s] = GR[q];
      o[q] = +Math.min(b, Math.max(a, Math.round((d[q] + (Math.random() - 0.5) * (b - a) * k) / s) * s)).toFixed(3);
    }
  return o;
};
export const wert = (q) => q.y / Math.sqrt(Math.max(8, q.x) / 25);
// Involute tooth shape: points of a full gear. innen: tooth gap of the ring gear
export function zahnrad(z, m, pa, j = 0, innen = false, n = 6) {
  const a = (pa * PI) / 180,
    r = (m * z) / 2,
    rb = r * Math.cos(a),
    ra = r + m * (innen ? 1.2 : 1),
    rf = r - m * (innen ? 0.9 : 1.2),
    r0 = Math.max(rf, rb * 1.0005),
    P = [],
    half = (q) => PI / (2 * z) - ((innen ? -1 : 1) * j) / (4 * r) + inv(a) - inv(Math.acos(Math.min(1, rb / q)));
  for (let k = 0; k < z; k++) {
    const c = (2 * PI * k) / z,
      F = [];
    for (let i = 0; i <= n; i++) {
      const q = r0 + ((ra - r0) * i) / n;
      F.push([q, Math.max(0.0005, half(q))]);
    }
    if (rf < r0) F.unshift([rf, half(r0) + 0.012]);
    for (const [q, h] of F) P.push([q * Math.cos(c - h), q * Math.sin(c - h)]);
    for (const [q, h] of F.reverse()) P.push([q * Math.cos(c + h), q * Math.sin(c + h)]);
  }
  return P;
}
export { G };
