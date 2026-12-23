// Record movements: smooth, reduce to a few support points, replay, export for real arms. Point: [t s, x, y, z m, open 0/1, rotation rad]
import { CONFIG } from '../config.js';
export const L1 = 0.6,
  L2 = 0.55,
  SH = 0.84,
  TL = 0.335,
  TOP = 0.74;
const cl = (x, a, b) => Math.max(a, Math.min(b, x));
export function gelenke(x, y, z, dreh = 0) {
  const w = Math.atan2(x, z),
    r = Math.hypot(x, z),
    dy = y + TL - SH,
    D = cl(Math.hypot(r, dy), 0.22, L1 + L2 - 0.004),
    a = Math.atan2(dy, r),
    q = a + Math.acos(cl((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1)),
    t2 = Math.atan2(Math.sin(a) * D - Math.sin(q) * L1, Math.cos(a) * D - Math.cos(q) * L1);
  return [w, q, t2 - q, -Math.PI / 2 - t2, 0, dreh - w].map((v) => (v * 180) / Math.PI);
}
export function glaette(R, pausen = false) {
  if (R.length < 3) return R.slice();
  let P = R.map((p, i) => {
    const q = p.slice();
    if (i && i < R.length - 1) {
      const h = Math.min(3, i, R.length - 1 - i);
      for (const a of [1, 2, 3, 5]) {
        let s = 0,
          g = 0;
        for (let k = -h; k <= h; k++) {
          const w = h + 1 - Math.abs(k);
          s += R[i + k][a] * w;
          g += w;
        }
        q[a] = s / g;
      }
    }
    return q;
  });
  if (pausen) {
    let ab = 0,
      still = 0;
    const O = [P[0]];
    for (let i = 1; i < P.length; i++) {
      const d = Math.hypot(P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2], P[i][3] - P[i - 1][3]),
        dt = P[i][0] - P[i - 1][0];
      still = d < 0.0006 && P[i][4] === P[i - 1][4] ? still + dt : 0;
      if (still > 0.45) {
        ab += dt;
        continue;
      }
      const q = P[i].slice();
      q[0] -= ab;
      O.push(q);
    }
    P = O;
  }
  // Support points: as few as possible, at most 2.5 mm deviation at the same time. Grip and release are kept
  const behalt = new Set([0, P.length - 1]);
  for (let i = 1; i < P.length; i++)
    if (P[i][4] !== P[i - 1][4]) {
      behalt.add(i - 1);
      behalt.add(i);
    }
  const F = [...behalt].sort((a, b) => a - b),
    teil = (a, b) => {
      let m = 0.0025,
        k = -1;
      for (let i = a + 1; i < b; i++) {
        const u = (P[i][0] - P[a][0]) / Math.max(1e-6, P[b][0] - P[a][0]),
          d =
            Math.hypot(...[1, 2, 3].map((c) => P[i][c] - P[a][c] - (P[b][c] - P[a][c]) * u)) +
            Math.abs(P[i][5] - P[a][5] - (P[b][5] - P[a][5]) * u) * 0.03;
        if (d > m) {
          m = d;
          k = i;
        }
      }
      if (k > 0) {
        behalt.add(k);
        teil(a, k);
        teil(k, b);
      }
    };
  for (let i = 1; i < F.length; i++) teil(F[i - 1], F[i]);
  const t0 = P[0][0];
  return [...behalt]
    .sort((a, b) => a - b)
    .map((i) => {
      const q = P[i];
      return [+(q[0] - t0).toFixed(2), +q[1].toFixed(4), +q[2].toFixed(4), +q[3].toFixed(4), q[4] ? 1 : 0, +q[5].toFixed(3)];
    });
}
export function bei(P, t) {
  const n = P.length;
  if (t <= P[0][0]) return P[0];
  if (t >= P[n - 1][0]) return P[n - 1];
  let a = 0,
    b = n - 1;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    P[m][0] <= t ? (a = m) : (b = m);
  }
  const u = (t - P[a][0]) / Math.max(1e-6, P[b][0] - P[a][0]);
  return P[a].map((v, i) => (i === 4 ? v : v + (P[b][i] - v) * u));
}
export const dauer = (P) => P[P.length - 1][0];
// Path from the end back to the start so that every cycle begins the same: lift, move across, lower
export function schliessen(P) {
  const a = P[P.length - 1],
    b = P[0],
    d = Math.hypot(a[1] - b[1], a[3] - b[3]),
    t = a[0];
  if (Math.hypot(d, a[2] - b[2]) < 0.012 && a[4] === b[4]) return P;
  if (d < 0.05) return [...P, [t + 0.5, ...b.slice(1)]];
  const h = Math.min(1.35, Math.max(a[2], b[2], TOP + 0.22) + 0.02),
    n = 6,
    O = [...P, [t + 0.6, a[1], h, a[3], 1, a[5]]],
    wa = Math.atan2(a[1], a[3]),
    wb = Math.atan2(b[1], b[3]),
    ra = Math.hypot(a[1], a[3]),
    rb = Math.hypot(b[1], b[3]),
    T = Math.max(0.5, d / 0.6);
  for (let i = 1; i <= n; i++) {
    const u = i / n,
      w = wa + (wb - wa) * u,
      r = ra + (rb - ra) * u;
    O.push([t + 0.6 + T * u, Math.sin(w) * r, h, Math.cos(w) * r, 1, a[5] + (b[5] - a[5]) * u]);
  }
  O.push([t + 1.2 + T, ...b.slice(1)]);
  return O;
}
export function kennwerte(P) {
  let weg = 0,
    v = 0;
  for (let i = 1; i < P.length; i++) {
    const d = Math.hypot(P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2], P[i][3] - P[i - 1][3]),
      dt = P[i][0] - P[i - 1][0];
    weg += d;
    if (dt > 0.04) v = Math.max(v, d / dt);
  }
  return { weg, v, t: dauer(P), n: P.length, griffe: P.filter((p, i) => i && P[i - 1][4] && !p[4]).length };
}
// Universal table: 20 rows per second, joint angles and gripper tip
export function csv(P) {
  const o = ['time_s,base_deg,shoulder_deg,elbow_deg,wrist1_deg,wrist2_deg,wrist3_deg,gripper_open,x_mm,y_mm,z_mm'],
    T = dauer(P),
    f = (v, n) => v.toFixed(n);
  for (let i = 0; i <= Math.ceil(T * 20); i++) {
    const t = Math.min(T, i / 20),
      p = bei(P, t);
    o.push(
      [
        f(t, 2),
        ...gelenke(p[1], p[2], p[3], p[5]).map((v) => f(v, 2)),
        p[4],
        f(p[3] * 1000, 1),
        f(p[1] * 1000, 1),
        f((p[2] - TOP) * 1000, 1),
      ].join(','),
    );
  }
  return '\ufeff' + o.join('\r\n');
}
// URScript for Universal Robots arms: gripper tip above the table, tool pointing straight down
export function urscript(P, name, runden = 1) {
  const f = (v) => (Math.abs(v) < 5e-5 ? 0 : v).toFixed(4),
    n =
      String(name)
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/[^\w]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 30) || 'path',
    K = Math.max(1, Math.round(runden)),
    o = [
      `# ${n}: recorded in ${CONFIG.name} ${CONFIG.labName}, ${P.length} points, ${dauer(P).toFixed(1)} s per cycle`,
      '# Before the first run: adjust table height, origin and gripper output, test slowly with a hand on the emergency stop',
      `def studio_${n}():`,
      '  table = p[0.0, 0.0, 0.0, 0.0, 0.0, 0.0]  # origin: arm axis at table height',
      '  speed = 0.25  # 1.0 = as recorded',
      '  def gripper(is_open):',
      '    set_digital_out(0, is_open == 0)',
      '    sleep(0.4)',
      '  end',
      '  cycle = 0',
      `  while cycle < ${K}:`,
    ];
  let g = -1;
  P.forEach((p, i) => {
    const w = p[5],
      h = w / 2,
      ax = Math.PI * Math.cos(h),
      ay = Math.PI * Math.sin(h),
      ziel = `pose_trans(table, p[${f(p[3])}, ${f(p[1])}, ${f(p[2] - TOP)}, ${f(ax)}, ${f(ay)}, 0.0000])`;
    if (!i) o.push(`    movej(${ziel}, a=0.6, v=0.4)`);
    else {
      const dt = Math.max(0.05, p[0] - P[i - 1][0]);
      if (Math.hypot(p[1] - P[i - 1][1], p[2] - P[i - 1][2], p[3] - P[i - 1][3]) > 0.0005 || Math.abs(p[5] - P[i - 1][5]) > 0.01)
        o.push(`    movel(${ziel}, a=0.6, v=0.2, t=${dt.toFixed(2)}/speed)`);
      else if (p[4] === P[i - 1][4]) o.push(`    sleep(${dt.toFixed(2)}/speed)`);
    }
    if (p[4] !== g) {
      g = p[4];
      o.push(`    gripper(${g})`);
    }
  });
  o.push('    cycle = cycle + 1', '    textmsg("Cycle ", cycle)', '  end', 'end', `studio_${n}()`);
  return o.join('\n') + '\n';
}
// Ready-made sequences for the test parts
export const TASTE = { x: 0, z: 0.66, h: 0.062, hub: 0.006 },
  SCHARNIER = { x: 0, z: 0.6, l: 0.13, h: 0.1 };
export function vorlage(art) {
  if (art === 'taste') {
    const { x, z, h } = TASTE,
      u = TOP + h;
    return [
      [0, x, u + 0.04, z, 0, 0],
      [0.5, x, u + 0.004, z, 0, 0],
      [0.75, x, u - 0.006, z, 0, 0],
      [1, x, u - 0.006, z, 0, 0],
      [1.25, x, u + 0.004, z, 0, 0],
      [1.7, x, u + 0.04, z, 0, 0],
    ];
  }
  const { x, z } = SCHARNIER,
    y = TOP + 0.05,
    r = 0.1,
    O = [],
    pkt = (g) => {
      const w = (g * Math.PI) / 180;
      return [x + Math.sin(w) * r, z + Math.cos(w) * r];
    };
  let t = 0;
  const zu = (g, h, dt) => {
    const [a, b] = pkt(g);
    t += dt;
    O.push([t, a, h, b, 0, 0]);
  };
  zu(-105, y, 0);
  for (let g = -90; g <= 65; g += 15) zu(g, y, 0.11);
  zu(65, y + 0.12, 0.35);
  zu(110, y + 0.12, 0.3);
  zu(110, y, 0.35);
  for (let g = 100; g >= -65; g -= 15) zu(g, y, 0.11);
  zu(-65, y + 0.12, 0.35);
  zu(-105, y + 0.12, 0.3);
  zu(-105, y, 0.35);
  return O;
}
