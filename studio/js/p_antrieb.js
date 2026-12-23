// Actuator design: design a joint actuator, search variants, check in a fixed order, export the gears
import { THREE, W, B, animate, wake } from './world.js';
import { h, btn, seg, slider, toast, nf, rows, stat } from './ui.js';
import * as X from '../core/antrieb.js';
import { baue } from './antrieb3d.js';
import { hide } from './things.js';
import { panelMesh, save } from './main.js';
import * as D from './data.js';
import { arTeil } from './ar.js';
import { akteTab, eintrag, liste } from './akte.js';
import { CONFIG, NEON, mix } from './brand.js';
const ls = (k, v) => {
  try {
    if (v === undefined) return JSON.parse(localStorage.getItem(k));
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    return null;
  }
};
const E = { d: { ...X.START }, z: { ...X.ZIEL }, r: null, p: null };
{
  const q = ls('vibe-antrieb');
  if (q && q.d && Object.keys(X.START).every((k) => isFinite(q.d[k]))) {
    E.d = { ...X.START, ...q.d };
    E.z = { ...X.ZIEL, ...q.z };
  }
}
const gut = (q) => q && q.d && Object.keys(X.START).every((k) => isFinite(q.d[k]));
const neu = () => {
  E.r = X.rechne(E.d);
  E.p = X.pruefe(E.d, E.r, E.z);
};
neu();
export const entwurf = () => E;
// Design is also kept in the database so that all devices have the same state
E.at = (ls('vibe-antrieb') || {}).at || 0;
let ts = 0;
const sichern = () => {
  E.at = Date.now();
  ls('vibe-antrieb', { d: E.d, z: E.z, at: E.at });
  clearTimeout(ts);
  ts = setTimeout(() => D.setSet({ antrieb: { d: { ...E.d }, z: { ...E.z }, at: E.at } }), 900);
};
const abgleich = () => {
  const q = D.S.set.antrieb;
  if (gut(q) && q.at > E.at) {
    E.d = { ...X.START, ...q.d };
    E.z = { ...X.ZIEL, ...q.z };
    E.at = q.at;
    ls('vibe-antrieb', q);
    neu();
    if (tafel) {
      male();
      if (g) zeig();
    }
  }
};
setTimeout(() => {
  D.onStore(abgleich);
  abgleich();
});
export const lade = (d, z) => {
  E.d = { ...X.START, ...d };
  E.z = { ...X.ZIEL, ...z };
  neu();
  sichern();
};
let g = null,
  api = null,
  tafel = null,
  dreh = 0,
  zer = 0,
  zerS = 0,
  tok = 0,
  such = null;
const MS = 4;
function zeig() {
  const R = api.R.lab;
  if (g) weg();
  g = baue(E.d, E.r);
  g.scale.setScalar(MS);
  g.position.copy(R.A.turn);
  g.position.y += 0.012;
  g.rotation.y = -2.2;
  R.scene.add(g);
  g.userData.zerlegt(zer);
  g.userData.dreh(dreh);
  wake(3);
}
function weg() {
  if (!g) return;
  g.removeFromParent();
  g.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
  });
  g = null;
  wake(3);
}
let ti = 0;
const spaeter = () => {
  neu();
  sichern();
  male();
  clearTimeout(ti);
  ti = setTimeout(() => {
    if (api && g) zeig();
  }, 90);
};
const F = (s, w = 700) => `${w} ${s}px Inter, sans-serif`;
function schirm(R) {
  if (tafel) return;
  const p = panelMesh(R, 1.0, 0.62, B(-0.62, 0.92, 1.6), 0.3, 'antrieb'),
    c = document.createElement('canvas');
  c.width = 1200;
  c.height = 744;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  p.m.material = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
  const st = new THREE.MeshStandardMaterial({ color: '#c3cace', roughness: 0.3, metalness: 0.9 }),
    f = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.3, 24), st),
    b = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.19, 0.018, 48),
      new THREE.MeshStandardMaterial({ color: '#eef1f2', roughness: 0.35 }),
    );
  f.position.set(0, -0.95, -0.02);
  b.position.set(0, -1.59, -0.02);
  p.g.add(f, b);
  tafel = { p, c, t };
}
function male() {
  if (!tafel) return;
  const { c, t } = tafel,
    x = c.getContext('2d'),
    W_ = c.width,
    H = c.height,
    r = E.r,
    ok = E.p.every((q) => q.ok),
    n = E.p.filter((q) => !q.ok).length;
  x.fillStyle = '#0c0f11';
  x.fillRect(0, 0, W_, H);
  x.textAlign = 'left';
  x.fillStyle = '#fff';
  x.font = F(46, 800);
  x.fillText('Joint actuator', 48, 82);
  x.textAlign = 'right';
  x.fillStyle = ok ? NEON : '#ffb12e';
  x.font = F(32, 750);
  x.fillText(ok ? 'All checks passed' : n === 1 ? '1 check open' : n + ' checks open', W_ - 48, 80);
  x.textAlign = 'left';
  if (such) {
    // Search shown as a scatter plot
    const L = 96,
      R = W_ - 48,
      O = 156,
      U = H - 86,
      xm = [5, 75],
      ym = [20, 160],
      P = (q) => [
        L + ((Math.min(xm[1], q.x) - xm[0]) / (xm[1] - xm[0])) * (R - L),
        U - ((Math.min(ym[1], q.y) - ym[0]) / (ym[1] - ym[0])) * (U - O),
      ];
    x.strokeStyle = '#262d31';
    x.lineWidth = 2;
    x.fillStyle = '#8d989e';
    x.font = F(22, 550);
    for (let v = 20; v <= 160; v += 20) {
      const y = P({ x: 5, y: v })[1];
      x.beginPath();
      x.moveTo(L, y);
      x.lineTo(R, y);
      x.stroke();
      x.textAlign = 'right';
      x.fillText(v, L - 14, y + 8);
    }
    x.textAlign = 'center';
    for (let v = 10; v <= 70; v += 10) x.fillText(v, P({ x: v, y: 0 })[0], U + 32);
    x.fillText(`Heat at ${nf(E.z.last)} Nm continuous load (W)`, (L + R) / 2, H - 20);
    x.textAlign = 'left';
    x.fillText('Peak torque per weight (Nm/kg)', L + 12, O + 34);
    const fa = ['#59646b', '#b98a3a', NEON];
    for (const k of [0, 1, 2]) {
      x.fillStyle = x.strokeStyle = fa[k];
      x.lineWidth = 2.5;
      for (const q of such.L)
        if (q.a === k) {
          const [a, b] = P(q);
          if (k === 0) {
            x.beginPath();
            x.moveTo(a - 4, b - 4);
            x.lineTo(a + 4, b + 4);
            x.moveTo(a + 4, b - 4);
            x.lineTo(a - 4, b + 4);
            x.stroke();
          } else {
            x.beginPath();
            x.arc(a, b, k === 2 ? 5 : 4, 0, 7);
            k === 2 ? x.fill() : x.stroke();
          }
        }
    }
    const mk = (q, f, s) => {
      const [a, b] = P(q);
      x.fillStyle = f;
      x.strokeStyle = '#0c0f11';
      x.lineWidth = 4;
      x.beginPath();
      for (let i = 0; i < 10; i++) {
        const w = (i * Math.PI) / 5 - Math.PI / 2,
          e = i % 2 ? s * 0.45 : s;
        x[i ? 'lineTo' : 'moveTo'](a + Math.cos(w) * e, b + Math.sin(w) * e);
      }
      x.closePath();
      x.fill();
      x.stroke();
    };
    mk(such.start, '#ff5a3c', 20);
    if (such.best) mk(such.best, '#ffffff', 28);
    x.font = F(24, 650);
    [
      ['too big', fa[0]],
      ['fails a check', fa[1]],
      ['fits', fa[2]],
      ['start', '#ff5a3c'],
      ['best', '#fff'],
    ].reduce((a, [s, f]) => {
      x.fillStyle = f;
      x.beginPath();
      x.arc(a, 730 - 602, 8, 0, 7);
      x.fill();
      x.fillStyle = '#cfd6da';
      x.fillText(s, a + 18, 136);
      return a + 46 + x.measureText(s).width;
    }, L + 10);
  } else {
    const Z = [
      ['Peak torque', nf(r.Tp) + ' Nm'],
      ['Continuous torque', nf(r.Tdauer) + ' Nm'],
      ['Weight', nf(r.m, 2) + ' kg'],
      ['Nm per kg', nf(r.dichte)],
      ['Gear ratio', nf(r.i, 1) + ' : 1'],
      ['Heat at ' + nf(E.z.last) + ' Nm', nf(r.verlust(E.z.last)) + ' W'],
      ['Size', `Ø ${nf(r.Dh)} × ${nf(r.Lg)} mm`],
      ['Backlash, approx.', nf(r.spiel) + ' arcmin'],
    ];
    Z.forEach(([a, b], i) => {
      const q = 48 + (i % 2) * 370,
        y = 168 + Math.floor(i / 2) * 140;
      x.fillStyle = '#9aa5ab';
      x.font = F(26, 550);
      x.fillText(a, q, y);
      x.fillStyle = i < 1 ? NEON : '#fff';
      x.font = F(b.length > 11 ? 38 : 54, 800);
      x.fillText(b, q, y + 60);
    });
    // Gear mesh of sun and planet
    const cx = 990,
      cy = 440,
      R = 170;
    x.save();
    x.beginPath();
    x.arc(cx, cy, R, 0, 7);
    x.fillStyle = '#f5f7f7';
    x.fill();
    x.clip();
    const { Zs, Zp, m, pa } = E.d,
      rs = (m * Zs) / 2,
      rp = (m * Zp) / 2,
      s = R / (m * 3.1),
      w = dreh * r.i,
      z = (P, ox, w0, f) => {
        x.fillStyle = f;
        x.strokeStyle = '#101416';
        x.lineWidth = 3;
        x.beginPath();
        P.forEach(([a, b], i) => {
          const c0 = Math.cos(w0),
            s0 = Math.sin(w0),
            u = a * c0 - b * s0 + ox,
            v = a * s0 + b * c0;
          x[i ? 'lineTo' : 'moveTo'](cx + (u - rs) * s, cy - v * s);
        });
        x.closePath();
        x.fill();
        x.stroke();
      };
    const A =
      tafel.zz && tafel.zk === `${Zs},${Zp},${m},${pa}`
        ? tafel.zz
        : ((tafel.zk = `${Zs},${Zp},${m},${pa}`),
          (tafel.zz = [X.zahnrad(Zs, m, pa, r.j, false, 10), X.zahnrad(Zp, m, pa, r.j, false, 10)]));
    z(A[0], 0, w, '#c3cace');
    z(A[1], rs + rp, Math.PI + (-w * Zs - Math.PI) / Zp, mix(NEON, 0.6));
    x.restore();
    x.strokeStyle = NEON;
    x.lineWidth = 5;
    x.beginPath();
    x.arc(cx, cy, R, 0, 7);
    x.stroke();
    x.fillStyle = '#9aa5ab';
    x.font = F(24, 550);
    x.textAlign = 'center';
    x.fillText('Gear mesh', cx, 168);
    x.fillText(`Module ${nf(m, 2)}, ${nf(pa, 1)}°`, cx, 204);
    x.fillText(`Clearance ${nf(r.j, 3)} mm`, cx, 650);
    x.textAlign = 'left';
  }
  t.needsUpdate = true;
}
// Gears as STL in millimetres
function stl(P, H, lo) {
  const s = new THREE.Shape();
  P.forEach(([a, b], i) => (i ? s.lineTo(a, b) : s.moveTo(a, b)));
  s.closePath();
  if (lo) {
    const o = new THREE.Path();
    o.absarc(0, 0, lo, 0, 2 * Math.PI, true);
    s.holes.push(o);
  }
  return new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false, curveSegments: 64 });
}
function hohl(P, H, R) {
  const s = new THREE.Shape();
  s.absarc(0, 0, R, 0, 2 * Math.PI, false);
  const o = new THREE.Path();
  P.slice()
    .reverse()
    .forEach(([a, b], i) => (i ? o.lineTo(a, b) : o.moveTo(a, b)));
  s.holes.push(o);
  return new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false, curveSegments: 96 });
}
export function datei(L) {
  let n = 0;
  for (const [q] of L) n += q.attributes.position.count / 3;
  const b = new DataView(new ArrayBuffer(84 + n * 50));
  b.setUint32(80, n, true);
  let o = 84;
  const a = new THREE.Vector3(),
    c = new THREE.Vector3(),
    d = new THREE.Vector3(),
    e = new THREE.Vector3(),
    f = new THREE.Vector3();
  for (const [q, x, y] of L) {
    const p = q.attributes.position;
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i);
      c.fromBufferAttribute(p, i + 1);
      d.fromBufferAttribute(p, i + 2);
      e.subVectors(c, a);
      f.subVectors(d, a);
      e.cross(f).normalize();
      for (const v of [e, a, c, d]) {
        const s = v === e ? 0 : 1;
        b.setFloat32(o, v.x + x * s, true);
        b.setFloat32(o + 4, v.y + y * s, true);
        b.setFloat32(o + 8, v.z, true);
        o += 12;
      }
      o += 2;
    }
  }
  return b.buffer;
}
export function raeder(luft) {
  const { d, r } = E,
    j = r.j + luft,
    S = X.zahnrad(d.Zs, d.m, d.pa, j, false, 10),
    P = X.zahnrad(d.Zp, d.m, d.pa, j, false, 10),
    H = X.zahnrad(r.Zr, d.m, d.pa, j, true, 8),
    dp = d.m * (d.Zp + 2) + 4,
    L = [
      [hohl(H, d.b2, r.Dr / 2), 0, 0],
      [stl(S, d.b2, r.loch / 2), 0, 0],
    ];
  for (let i = 0; i < d.n; i++) L.push([stl(P, d.b2, d.m * d.Zp * 0.22), r.Dr / 2 + dp / 2 + 4, (i - (d.n - 1) / 2) * dp]);
  return L;
}
export async function openAntrieb(a) {
  api = a;
  hide();
  schirm(a.R.lab);
  tafel.p.g.visible = true;
  such = null;
  zeig();
  male();
  const my = ++tok;
  let ab = null,
    letzt = 0;
  animate((dt) => {
    if (my !== tok || W.name !== 'lab') {
      if (my === tok) weg();
      return false;
    }
    dreh += dt * 0.22;
    zer += (zerS - zer) * Math.min(1, dt * 5);
    if (g) {
      g.userData.dreh(dreh);
      g.userData.zerlegt(zer);
    }
    if (!such && performance.now() - letzt > 90) {
      letzt = performance.now();
      male();
    }
    if (such && such.lauf) schritt();
  });
  const pl = h('div', { style: 'display:grid;gap:8px' }),
    pruef = () => {
      let v = '';
      pl.replaceChildren(
        ...E.p.flatMap((q) => {
          const k = q.g !== v ? h('h3', {}, (v = q.g)) : null;
          return [
            k,
            h(
              'div.item',
              {},
              h('div', {}, h('b', {}, q.t), h('small', {}, q.ok ? q.s : `${q.s}. ${q.tip}.`)),
              h('em', { style: q.ok ? '' : 'color:#c03a1c;font-weight:750' }, (q.ok ? '✓ ' : '✕ ') + q.w),
            ),
          ].filter(Boolean);
        }),
      );
    };
  const SL = [
      ['Da', 60, 100, 1, (v) => nf(v) + ' mm'],
      ['Ls', 8, 34, 1, (v) => nf(v) + ' mm'],
      ['Jp', 20, 38, 1, (v) => nf(v) + ' A/mm²'],
      ['Zs', 11, 18, 1, (v) => nf(v)],
      ['Zp', 14, 26, 1, (v) => nf(v)],
      ['m', 0.7, 1.5, 0.05, (v) => nf(v, 2)],
      ['pa', 20, 28, 0.5, (v) => nf(v, 1) + '°'],
      ['n', 3, 5, 1, (v) => nf(v)],
      ['b1', 4, 9, 1, (v) => nf(v) + ' mm'],
      ['b2', 8, 22, 1, (v) => nf(v) + ' mm'],
    ],
    alle = {};
  const reg = (L) =>
      L.map(
        ([k, u, o, s, f]) =>
          (alle[k] = slider(X.NAMEN[k], u, o, s, E.d[k], f, (v) => {
            E.d[k] = +(+v).toFixed(3);
            such = null;
            spaeter();
            pruef();
          })),
      ),
    setz = () => {
      for (const k in alle) alle[k].set(E.d[k]);
      pruef();
    };
  const entw = () => [
    h('p', {}, 'Frameless motor with a two-stage planetary gearbox, cut open at the front. The values are on the screen.'),
    slider(
      'Explode',
      0,
      1,
      0.01,
      zerS,
      (v) => nf(v * 100) + ' %',
      (v) => {
        zerS = v;
        wake(2);
      },
    ),
    arTeil(async () => baue(E.d, E.r), 'View full size in AR'),
    h('h3', {}, 'Motor'),
    ...reg(SL.slice(0, 3)),
    h('h3', {}, 'Gearbox'),
    ...reg(SL.slice(3)),
    h('h3', {}, 'For the 3D printer'),
    h(
      'p.dim',
      {},
      'Output stage with ring gear, sun and planets as STL. With 0.15 mm more clearance for printing. Meant as a sample, not for full load.',
    ),
    h(
      'div.acts',
      {},
      btn('Gears as STL', () => {
        const L = raeder(0.15);
        save('gearbox.stl', datei(L), 'model/stl');
      }),
      btn('Back to the defaults', () => {
        E.d = { ...X.START };
        such = null;
        spaeter();
        setz();
      }),
    ),
  ];
  const info = h('p', { 'aria-live': 'polite' }),
    los = btn(
      'Start search',
      () => {
        if (such && such.lauf) {
          such.lauf = false;
          los.textContent = 'Continue search';
          return;
        }
        if (!such || such.L.length >= 2600) such = { L: [], best: null, start: X.bewerte(E.d, E.z), lauf: true };
        such.lauf = true;
        los.textContent = 'Stop';
      },
      'neon',
    ),
    nimm = btn(
      'Use the best',
      () => {
        if (!such || !such.best) return;
        E.d = { ...such.best.d };
        spaeter();
        such = null;
        male();
        pruef();
        a.panel(P(0));
        toast('Design applied');
      },
      'pri',
    );
  function schritt() {
    const s = such;
    for (let i = 0; i < 26 && s.L.length < 2600; i++) {
      const d = s.L.length < 1200 || !s.best ? X.zufall() : X.mutiere(s.best.d, s.L.length < 1900 ? 0.3 : 0.12),
        q = X.bewerte({ ...d, w0: E.d.w0 }, E.z);
      s.L.push(q);
      if (q.a === 2 && (!s.best || X.wert(q) > X.wert(s.best))) s.best = q;
    }
    if (s.L.length >= 2600) {
      s.lauf = false;
      los.textContent = 'Search again';
    }
    nimm.disabled = !s.best;
    const n = s.L.filter((q) => q.a === 2).length;
    info.textContent =
      `${nf(s.L.length)} actuators calculated, ${nf(n)} fit.` +
      (s.best ? ` Best: ${nf(s.best.T)} Nm at ${nf(s.best.m, 2)} kg and ${nf(s.best.x)} W heat.` : '');
    male();
  }
  const Zi = [
    ['T', 'Peak torque at least', 40, 180, 5, (v) => nf(v) + ' Nm'],
    ['D', 'Diameter at most', 75, 115, 1, (v) => nf(v) + ' mm'],
    ['L', 'Length at most', 65, 110, 1, (v) => nf(v) + ' mm'],
    ['M', 'Weight at most', 0.8, 2.5, 0.1, (v) => nf(v, 1) + ' kg'],
    ['last', 'Continuous load', 10, 60, 1, (v) => nf(v) + ' Nm'],
    ['spiel', 'Backlash at most', 8, 30, 1, (v) => nf(v) + ' arcmin'],
  ];
  const suche = () => {
    nimm.disabled = !(such && such.best);
    return [
      h('p', {}, `Calculates ${nf(2600)} actuators. Only those that fit the space and pass all checks count.`),
      ...Zi.map(([k, t, u, o, s, f]) =>
        slider(t, u, o, s, E.z[k], f, (v) => {
          E.z[k] = v;
          such = null;
          los.textContent = 'Start search';
          nimm.disabled = true;
          info.textContent = '';
          spaeter();
          pruef();
        }),
      ),
      h('div.acts', {}, los, nimm),
      info,
    ];
  };
  const plan = () => {
    pruef();
    return [
      h(
        'p',
        {},
        'The order is fixed: interfaces and assembly first, then manufacturing, strength and performance. The test plan never changes with the design.',
      ),
      pl,
      h('h3', {}, 'Matching controller'),
      rows([
        ['Processor', 'STM32G4'],
        ['Bus', 'CAN FD'],
        ['Angle sensors', '2, motor and output'],
        ['Peak current', nf(E.r.Ip) + ' A at 48 V'],
        ['Phase resistance', nf(E.r.R * 1e3) + ' mΩ'],
      ]),
      h(
        'div.acts',
        {},
        btn(`Ask ${CONFIG.assistant.name} to review`, () =>
          a.extra.ask(
            `Review my joint actuator critically and name the three biggest weak points. Values: ${nf(E.r.Tp)} Nm peak, ${nf(E.r.Tdauer)} Nm continuous, ${nf(E.r.m, 2)} kg, gear ratio ${nf(E.r.i, 1)}, module ${E.d.m}, sun ${E.d.Zs}, planet ${E.d.Zp}, ${E.d.n} planets, diameter ${nf(E.r.Dh)} mm, length ${nf(E.r.Lg)} mm, safety factor tooth root ${nf(E.r.sFuss, 1)}, flank ${nf(E.r.sFlanke, 1)}, backlash ${nf(E.r.spiel)} arcmin.`,
          ),
        ),
        btn('Test outdoors', () => a.go('gelaende'), 'neon'),
      ),
      h(
        'p.dim',
        {},
        'Estimate with common formulas for motor, tooth root, flank and heat. Before building, do a detailed calculation and make a sample.',
      ),
    ];
  };
  const P = (tab) => ({
    title: 'Actuator design',
    sub: 'Joint actuator for the robot arm',
    tab,
    tabs: [
      ['Design', entw],
      ['Search', suche],
      ['Test plan', plan],
      [
        'File',
        () =>
          akteTab(a, 'antrieb', [
            (nu) =>
              btn(
                'Save the current state',
                () => {
                  const v = liste('antrieb').filter((e) => e.k === 'antrieb').length + 1,
                    o = E.p.filter((q) => !q.ok).length;
                  eintrag('antrieb', {
                    k: 'antrieb',
                    v,
                    d: { ...E.d },
                    z: { ...E.z },
                    txt: `${nf(E.r.Tp)} Nm peak, ${nf(E.r.Tdauer)} Nm continuous, ${nf(E.r.m, 2)} kg, ${o ? o + (o === 1 ? ' check open' : ' checks open') : 'all checks passed'}`,
                  });
                  nu();
                },
                'neon',
              ),
          ]),
      ],
    ],
    close: () => {
      if (such) such.lauf = false;
      tok++;
      weg();
      tafel.p.g.visible = false;
      wake(3);
    },
  });
  a.panel(P(0));
}
