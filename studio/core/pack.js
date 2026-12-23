// Packaging calculator: folding box (FEFCO 0427, hinged lid) or shipping box (FEFCO 0201)
import { CONFIG } from '../config.js';
export const BOARD = {
  E: { n: 'E flute 1.5 mm', t: 1.5, g: 480, p: 0.72, ect: 3.6 },
  B: { n: 'B flute 3 mm', t: 3, g: 540, p: 0.78, ect: 4.8 },
  BC: { n: 'BC flute 6.5 mm', t: 6.5, g: 900, p: 1.35, ect: 8.2 },
  K: { n: 'Cardboard 350 g', t: 0.5, g: 350, p: 0.95, ect: 1.6 },
};
export const FILL = {
  form: { n: 'Moulded paper insert', p: 0.55, G: 45, d: 'die-cut, holds the part' },
  waben: { n: 'Honeycomb paper', p: 0.18, G: 60, d: 'wrapped, plastic-free' },
  tpu: { n: 'Printed TPU holders', p: 0.85, G: 30, d: 'four corners, printed in-house' },
  none: { n: 'No insert', p: 0, G: 250, d: 'box only' },
};
// Parcel sizes and postage (Germany, change for your country). Check prices before shipping
export const SHIP = [
  ['Large letter (documents)', [353, 250, 20], 0.5, 1.8],
  ['Maxi letter', [353, 250, 50], 1, 2.9],
  ['Small packet S', [350, 250, 100], 2, 4.2],
  ['Small packet M', [600, 300, 150], 2, 5.2],
  ['Parcel 5 kg', [1200, 600, 600], 5, 7.7],
  ['Parcel 10 kg', [1200, 600, 600], 10, 10.5],
  ['Parcel 20 kg', [1200, 600, 600], 20, 18.9],
];
export function pack(size, gram, o = {}) {
  o = { board: 'B', fill: 'form', pad: 12, qty: 100, style: 'klapp', print: 'voll', manual: 1, cable: 0, ...o };
  const b = BOARD[o.board],
    f = FILL[o.fill],
    s = size.slice().sort((x, y) => y - x),
    pad = o.fill === 'none' ? 3 : o.pad,
    extra = o.cable ? 14 : 0;
  const I = [s[0] + 2 * pad, s[1] + 2 * pad, s[2] + 2 * pad + extra].map((x) => Math.ceil(x / 5) * 5),
    O = I.map((x, i) => x + (i === 2 ? 3 : 2) * b.t),
    [L, W, H] = I;
  const flat = o.style === 'klapp' ? [L + 4 * H + 40, 2 * W + 3 * H + 30] : [2 * (L + W) + 40, W + H + 10],
    area = (flat[0] * flat[1]) / 1e6,
    waste = 1.18,
    boxG = area * b.g * (o.style === 'klapp' ? 0.82 : 0.95),
    fillA = f.p ? (L * W * 2) / 1e6 : 0;
  const parts = [
    ['Box, ' + b.n, `${L} × ${W} × ${H} mm inside`, area * waste * b.p + 0.12],
    [
      o.print === 'voll' ? 'Digital print outside, full area' : o.print === 'logo' ? 'Stamp or screen-printed logo' : 'No print',
      o.print === 'voll' ? `${area.toFixed(2)} m²` : '1 colour',
      o.print === 'voll' ? area * 2.4 : o.print === 'logo' ? 0.25 : 0,
    ],
    ['Cutting die, spread', `${o.qty} units`, (o.style === 'klapp' ? 240 : 0) / o.qty],
    [f.n, f.d, f.p + fillA * 0.9],
    ['Barcode label', '100 × 70 mm', 0.07],
  ];
  if (o.manual) parts.push(['Quick guide', 'A6, 4 pages', 0.14]);
  if (o.cable) parts.push(['USB-C charging cable', '50 cm', 0.75]);
  parts.push(['Tape or seal', '', 0.05], ['Packing, 3 minutes', `25 ${CONFIG.currency} per hour`, 1.25]);
  const gross = gram + boxG + f.G + (o.manual ? 8 : 0) + (o.cable ? 22 : 0),
    dims = O.slice().sort((x, y) => y - x),
    ship =
      SHIP.slice(1).find((q) => dims.every((d, i) => d <= q[1].slice().sort((x, y) => y - x)[i]) && gross / 1000 <= q[2]) || null,
    sum = parts.reduce((a, q) => a + q[2], 0);
  // Stacking load after McKee, drop test from the braking distance of the insert
  const Z = 2 * (O[0] + O[1]),
    bct = 5.876 * b.ect * Math.sqrt(Z * b.t),
    stack = Math.floor((bct * 0.35) / 9.81 / (gross / 1000)),
    Hf = 0.8,
    stop = { form: 0.4, waben: 0.55, tpu: 0.5, none: 0.12 }[o.fill] * pad + b.t * 0.5,
    gp = (2 * Hf * 1000) / stop;
  const pal = Math.floor(1200 / O[0]) * Math.floor(800 / O[1]),
    pal2 = Math.floor(1200 / O[1]) * Math.floor(800 / O[0]),
    perL = Math.max(pal, pal2),
    layers = Math.floor(1650 / O[2]);
  return {
    I,
    O,
    area,
    parts,
    sum,
    gross,
    ship,
    bct,
    stack,
    g: gp,
    stop,
    perPallet: perL * layers,
    board: b,
    fill: f,
    opt: o,
    flat,
  };
}
