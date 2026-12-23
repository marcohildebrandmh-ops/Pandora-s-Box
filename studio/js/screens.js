// Screens, whiteboard and flipchart, drawn on canvas textures
import { THREE, wake } from './world.js';
import * as D from './data.js';
import { CONFIG, NEON, rgba, drawLogo } from './brand.js';
export { drawLogo };
import { nf, eur } from './ui.js';
const ink = '#f4f6f7',
  dim = '#8d979e',
  neon = NEON,
  bg = '#0b0e10',
  F = (s, w = 600) => `${w} ${s}px Inter, system-ui, sans-serif`,
  H = (s) => `700 ${s}px Caveat, cursive`;
const live = [];
export function screen(room, name, W, draw, o = {}) {
  const m = room.disp[name];
  if (!m) return null;
  const c = document.createElement('canvas'),
    H_ = Math.round((W * m.userData.h) / m.userData.w);
  c.width = W;
  c.height = H_;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  m.material = new THREE.MeshBasicMaterial({ map: t, toneMapped: false, color: o.tint || '#ffffff' });
  const q = {
    room,
    name,
    m,
    W,
    H: H_,
    draw,
    d() {
      const x = c.getContext('2d');
      x.save();
      x.textBaseline = 'alphabetic';
      x.textAlign = 'left';
      draw(x, W, H_);
      x.restore();
      t.needsUpdate = true;
      wake(2);
    },
  };
  live.push(q);
  q.d();
  return q;
}
export const byName = (n) => live.find((q) => q.name === n);
export const redraw = (n) => live.forEach((q) => (!n || q.name === n) && q.d());
D.onStore(() => redraw());
const fill = (x, W, Hh, c = bg) => {
  x.fillStyle = c;
  x.fillRect(0, 0, W, Hh);
};
const T = (x, t, a, b, f, c, al) => {
  x.font = f;
  x.fillStyle = c;
  x.textAlign = al || 'left';
  x.fillText(t, a, b);
};
const fit = (x, t, w) => {
  if (x.measureText(t).width <= w) return t;
  while (t.length > 3 && x.measureText(t + '…').width > w) t = t.slice(0, -1);
  return t + '…';
};
export const projects = (x, W, Hh) => {
  fill(x, W, Hh);
  T(x, 'Open projects', 50, 84, F(46, 700), ink);
  T(x, D.all().length + ' projects', W - 50, 84, F(28), neon, 'right');
  const L = D.all(),
    rh = (Hh - 140) / L.length;
  L.forEach((p, i) => {
    const y = 122 + i * rh,
      ph = D.plan(p.id).ph;
    x.font = F(24);
    T(x, fit(x, p.t, 330), 50, y + rh * 0.62, F(24), ink);
    const bw = (W - 610) / 8;
    for (let k = 0; k < 8; k++) {
      x.fillStyle = k < ph ? neon : k === ph ? rgba(0.4) : '#1d2327';
      x.beginPath();
      x.roundRect(400 + k * bw, y + rh * 0.3, bw - 6, rh * 0.36, 5);
      x.fill();
    }
    T(x, D.PHASES[ph] || 'Done', W - 50, y + rh * 0.62, F(22, 500), dim, 'right');
  });
};
export const needs = (x, W, Hh) => {
  fill(x, W, Hh);
  const N = D.openNeeds();
  T(x, 'Still to do', 50, 84, F(46, 700), ink);
  T(x, String(N.length), W - 50, 90, F(60, 700), neon, 'right');
  const n = 11,
    rh = (Hh - 150) / n;
  N.slice(0, n).forEach((q, i) => {
    const y = 130 + i * rh;
    x.strokeStyle = '#3a444a';
    x.lineWidth = 3;
    x.beginPath();
    x.roundRect(52, y + 12, 26, 26, 7);
    x.stroke();
    x.font = F(25);
    T(x, fit(x, q.t, W - 480), 100, y + 34, F(25), ink);
    T(x, q.p.t, W - 50, y + 34, F(22, 500), dim, 'right');
  });
  if (N.length > n) T(x, `and ${N.length - n} more`, 100, Hh - 14, F(20, 500), dim);
};
// Large numbers screen: cost of each product, straight from the calculation
export const counter = (x, W, Hh) => {
  fill(x, W, Hh);
  drawLogo(x, 88, 74, 76, neon);
  T(x, CONFIG.name, 146, 88, F(40, 800), ink);
  T(x, 'cost per part, estimate', W - 50, 86, F(26, 500), dim, 'right');
  const L = D.PROD.map((p) => [p.t, D.cost(p.id)]).filter((q) => q[1]),
    rh = Math.min(70, (Hh - 150) / Math.max(1, L.length)),
    mx = Math.max(1, ...L.map((q) => q[1].hk));
  L.forEach(([n, c], i) => {
    const y = 140 + i * rh;
    x.font = F(27);
    T(x, fit(x, n, 400), 50, y + rh * 0.62, F(27), ink);
    x.fillStyle = '#1d2327';
    x.beginPath();
    x.roundRect(480, y + rh * 0.3, W - 740, rh * 0.36, 6);
    x.fill();
    x.fillStyle = neon;
    x.beginPath();
    x.roundRect(480, y + rh * 0.3, Math.max(8, ((W - 740) * c.hk) / mx), rh * 0.36, 6);
    x.fill();
    T(x, eur(c.hk), W - 50, y + rh * 0.64, F(29, 700), ink, 'right');
  });
};
export const pc = (x, W, Hh) => {
  fill(x, W, Hh, '#0d1113');
  T(x, 'Vibe console', 44, 84, F(50, 750), ink);
  T(x, 'Describe a part in plain words and get a printable 3D model.', 44, 132, F(26, 500), dim);
  [
    ['Describe', '"A pipe clamp for a 25 mm tube, two screw holes"'],
    ['Check', 'See it in 3D, change the numbers'],
    ['Export', 'STL, 3MF and G-code'],
  ].forEach(([a, b], i) => {
    const y = 176 + i * 124;
    x.fillStyle = '#171d20';
    x.beginPath();
    x.roundRect(44, y, W - 88, 106, 18);
    x.fill();
    T(x, a, 76, y + 46, F(30, 750), neon);
    T(x, b, 76, y + 84, F(25, 500), ink);
  });
};
const wob = (x, a, b, c, d) => {
  const n = 7;
  x.beginPath();
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      j = Math.sin(a * 3 + i * 2.1 + b) * 1.3;
    x[i ? 'lineTo' : 'moveTo'](a + (c - a) * t + j, b + (d - b) * t + j);
  }
  x.stroke();
};
// Flipchart: with and without AI. The numbers come from config.js > comparison
export const paperFlip = (x, W, Hh) => {
  fill(x, W, Hh, '#fbfaf4');
  const c = D.compare(),
    blue = '#1b3f9c',
    red = '#c22a20',
    gn = '#3f7a12',
    bk = '#1c1f22',
    Y = (v) => (v * Hh) / 1120,
    line = (y, s = bk, w = 4) => {
      x.strokeStyle = s;
      x.lineWidth = w;
      wob(x, 46, y, W - 46, y - 3);
    },
    row = (y, a, b, s = bk, z = 46) => {
      T(x, a, 62, y, H(z), bk);
      T(x, b, W - 50, y, H(z + 6), s, 'right');
    };
  x.lineCap = 'round';
  T(x, 'With and without AI', 46, Y(98), H(78), bk);
  line(Y(118), blue, 5);
  T(x, 'classic, per product', 46, Y(190), H(56), red);
  c.steps.slice(0, 7).forEach(([n, h], i) => row(Y(242 + i * 48), n, nf(h) + ' h', bk, 42));
  const y0 = Math.min(7, c.steps.length) * 48 + 242;
  row(Y(y0 + 8), 'together', eur(c.costBefore, 0), red, 50);
  line(Y(y0 + 36));
  T(x, 'with AI, per product', 46, Y(y0 + 104), H(56), gn);
  row(Y(y0 + 156), 'your hours', nf(c.after) + ' h');
  row(Y(y0 + 208), 'together', eur(c.costAfter, 0), gn, 50);
  line(Y(y0 + 236));
  const y = Y(Math.min(1000, y0 + 372));
  T(x, 'difference', 62, y - Y(74), H(50), blue);
  T(x, eur(c.costBefore - c.costAfter, 0), W / 2, y, H(108), blue, 'center');
  T(x, 'Example numbers. Enter yours in config.js', W / 2, Y(1084), H(36), '#59636a', 'center');
};
export const BOARDTABS = [
  ['produkt', 'Products'],
  ['geraet', 'Robots'],
  ['eigen', 'New'],
  ['offen', 'To do'],
];
export const board = { tab: 'produkt', tabs: [], rows: [] };
export const boardList = () => (board.tab === 'produkt' ? D.PROD : board.tab === 'geraet' ? D.BOTS : D.own());
export const whiteboard = (x, W, Hh) => {
  // Gantt chart in marker style
  fill(x, W, Hh, '#fcfdfc');
  const bk = '#20242a',
    blue = '#1d49b4',
    red = '#d0261c',
    gn = '#2c8a2e';
  x.lineCap = 'round';
  T(x, 'Project plan', 56, 104, H(92), bk);
  x.strokeStyle = red;
  x.lineWidth = 6;
  wob(x, 56, 122, 400, 118);
  let tx = 560;
  board.tabs = [];
  for (const [k, t] of BOARDTABS) {
    x.font = H(52);
    const w = x.measureText(t).width;
    if (k === board.tab) {
      x.fillStyle = rgba(0.45);
      x.fillRect(tx - 14, 58, w + 28, 50);
    }
    T(x, t, tx, 100, H(52), k === board.tab ? bk : '#6a7378');
    board.tabs.push([k, (tx - 30) / W, (tx + w + 30) / W]);
    tx += w + 64;
  }
  if (board.tab === 'offen') {
    D.openNeeds()
      .slice(0, 26)
      .forEach((n, i) => {
        const c = i % 2,
          r = i >> 1,
          X = 60 + c * (W / 2 - 20),
          y = 196 + r * 58;
        x.strokeStyle = blue;
        x.lineWidth = 4;
        x.strokeRect(X, y - 26, 28, 28);
        x.font = H(44);
        T(x, fit(x, `${n.p.t}: ${n.t}`, W / 2 - 130), X + 46, y, H(44), bk);
      });
    return;
  }
  const L = boardList(),
    X0 = 470,
    w0 = -4,
    n = 20,
    cw = (W - X0 - 50) / n,
    Y0 = 200,
    rh = Math.min(94, (Hh - Y0 - 90) / Math.max(1, L.length));
  if (!L.length) T(x, 'Empty. Ask the assistant to create a project.', 60, Y0 + 70, H(56), blue);
  board.rows = [Y0 / Hh, rh / Hh, L.map((p) => p.id)];
  x.lineWidth = 2;
  for (let i = 0; i <= n; i++) {
    x.strokeStyle = '#ccd3d6';
    wob(x, X0 + i * cw, Y0 - 16, X0 + i * cw, Y0 + rh * L.length);
    if (i < n && i % 2 === 0) T(x, 'W' + D.kw(i + w0), X0 + i * cw + 4, Y0 - 24, H(34), blue);
  }
  L.forEach((p, i) => {
    const q = D.plan(p.id),
      y = Y0 + i * rh,
      a = X0 + (q.start - w0) * cw,
      b = Math.min(W - 50, a + q.w * cw),
      done = a + ((b - a) * q.ph) / 8;
    x.font = H(46);
    T(x, fit(x, p.t, X0 - 90), 60, y + rh * 0.66, H(46), bk);
    x.strokeStyle = [blue, gn, '#7a2fb0', '#d9780f'][i % 4];
    x.lineWidth = 4;
    x.strokeRect(a, y + rh * 0.22, b - a, rh * 0.52);
    x.save();
    x.beginPath();
    x.rect(a, y + rh * 0.22, done - a, rh * 0.52);
    x.clip();
    x.lineWidth = 5;
    for (let k = a - 60; k < done; k += 13) {
      x.beginPath();
      x.moveTo(k, y + rh * 0.76);
      x.lineTo(k + 40, y + rh * 0.2);
      x.stroke();
    }
    x.restore();
    T(x, D.PHASES[q.ph] || 'done', Math.min(b + 12, W - 190), y + rh * 0.62, H(38), x.strokeStyle);
  });
  const nx = X0 + (D.nowW() - w0) * cw;
  x.strokeStyle = red;
  x.lineWidth = 6;
  wob(x, nx, Y0 - 14, nx, Y0 + rh * L.length + 8);
  T(x, 'today', nx, Y0 + rh * L.length + 44, H(44), red, 'center');
  T(x, 'Hatched = done. Tap a bar to change it.', W - 50, Hh - 22, H(36), '#6a7378', 'right');
};
