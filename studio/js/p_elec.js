// Electronics: breadboard with wiring, check, test run, part search, camera test
import { h, $, nf, eur, btn, seg, slider, rows, toast, stat } from './ui.js';
import { PARTS, check, sketch } from '../core/electronics.js';
import { CONFIG, NEON } from './brand.js';
const NS = 'http://www.w3.org/2000/svg',
  el = (n, a = {}, p) => {
    const e = document.createElementNS(NS, n);
    for (const k in a) e.setAttribute(k, a[k]);
    if (p) p.append(e);
    return e;
  };
const PRICE = {
  esp32: 6.5,
  cam: 7.5,
  xiao: 6,
  mpu: 3,
  fsr: 4.5,
  oled: 4,
  sonar: 2.2,
  servo: 2.8,
  vib: 0.8,
  res: 0.03,
  btn: 0.15,
  lipo: 6,
  tp: 1.2,
  ledr: 0.08,
  ledb: 0.08,
  ledy: 0.08,
  rgb: 0.25,
  relay: 2,
  pir: 2,
  pot: 0.5,
  joy: 1.6,
  ldr: 0.15,
  buzz: 0.6,
  dht: 2,
  water: 1.2,
  rfid: 3.5,
  keypad: 2.2,
  step: 3.8,
  fan: 1.8,
  npn: 0.08,
  dio: 0.05,
  ir: 1,
  psu: 2.5,
  bat: 3.5,
};
const COL = ['#d8221f', '#16191b', '#1d6fe0', '#1f9a4c', '#f0a11c', '#8a3fd0', '#e8d21c', '#e05a9a'];
let PJ = null,
  BBD = null,
  St = { parts: [], wires: [], n: 0 },
  undo = [],
  extra = [];
const pu = (n) => `parts/${n}.webp`;
const load = async () => {
  if (!PJ) [PJ, BBD] = await Promise.all(['parts/parts.json', 'parts/bb.json'].map((u) => fetch(u).then((r) => r.json())));
};
const rowAt = (g) => BBD.rows.find((r) => r[1] === g),
  rail = (r) => r[0].length === 2,
  holeOK = (r, c) => r && c >= 0 && c < BBD.nc && (!rail(r) || !(c % 6 === 5 || c < 1 || c > 61)),
  hx = (c) => BBD.x0 + c * BBD.p,
  hy = (g) => -BBD.y0 + g * BBD.p;
const netName = (r, c) =>
  rail(r) ? r[0] : ('ABCDE'.includes(r[0]) ? 'a' : 'FGHIJ'.includes(r[0]) ? 'f' : 'KLMNO'.includes(r[0]) ? 'k' : 'p') + c;
const rot = (x, y, a) => {
  const q = (a * Math.PI) / 180,
    c = Math.round(Math.cos(q) * 1e6) / 1e6,
    s = Math.round(Math.sin(q) * 1e6) / 1e6;
  return [x * c - y * s, x * s + y * c];
};
const pinPos = (p, i) => {
  const q = PJ[p.type].pins[i],
    [x, y] = rot(q[1], -q[2], p.r);
  return [p.x + x, p.y + y];
};
const holeNear = (x, y, d = 1.4) => {
  const c = Math.round((x - BBD.x0) / BBD.p),
    g = Math.round((y + BBD.y0) / BBD.p),
    r = rowAt(g);
  return holeOK(r, c) && Math.hypot(hx(c) - x, hy(g) - y) < d ? { r, c, g } : null;
};
const plugged = (p) =>
  PJ[p.type].pins.map((_, i) => {
    const [x, y] = pinPos(p, i);
    return holeNear(x, y, 0.5);
  });
const endPos = (e) => {
  if (e[0] === 'h') {
    const [, g, c] = e.split(':');
    return [hx(+c), hy(+g)];
  }
  const [id, i] = e.split('.'),
    p = St.parts.find((q) => q.id === id);
  return p ? pinPos(p, +i) : [0, 0];
};
const endNet = (e) => {
  if (e[0] === 'h') {
    const [, g, c] = e.split(':');
    return 'n:' + netName(rowAt(+g), +c);
  }
  return e;
};
const evaluate = () => {
  const ps = St.parts.map((p) => ({ id: p.id, type: p.type, pins: PJ[p.type].pins })),
    ws = St.wires.map((w) => ({ a: endNet(w.a), b: endNet(w.b) })),
    occ = {},
    bad = [];
  for (const p of St.parts)
    plugged(p).forEach((q, i) => {
      if (q) {
        ws.push({ a: p.id + '.' + i, b: 'n:' + netName(q.r, q.c) });
        const k = q.g + ':' + q.c;
        if (occ[k] && occ[k] !== p.id) bad.push(k);
        occ[k] = p.id;
      }
    });
  const r = check(ps, ws);
  if (bad.length) {
    r.msg.unshift({ lvl: 'err', t: 'Two legs share one hole', h: 'Move one of the parts.' });
    r.ok = false;
  }
  return r;
};
const snap = (p) => {
  const [x, y] = pinPos(p, 0),
    H = holeNear(x, y, 6);
  if (!H) return;
  const ox = p.x,
    oy = p.y;
  let best = null;
  for (let dg = -2; dg <= 2; dg++)
    for (let dc = -1; dc <= 1; dc++) {
      const c = H.c + dc,
        g = H.g + dg;
      if (!rowAt(g)) continue;
      p.x = ox + hx(c) - x;
      p.y = oy + hy(g) - y;
      const pl = plugged(p),
        n = pl.filter(Boolean).length / pl.length,
        d = Math.hypot(p.x - ox, p.y - oy),
        nets = new Set(pl.filter(Boolean).map((q) => netName(q.r, q.c))).size,
        sc = n * 100 + nets * 2 - d;
      if (!best || sc > best[0]) best = [sc, p.x, p.y];
    }
  if (best) {
    p.x = best[1];
    p.y = best[2];
  }
};
const NEW = (type, x = 0, y = 0, r) => {
  const p = { id: 'b' + ++St.n, type, x, y, r: r ?? (['esp32', 'xiao', 'cam'].includes(type) ? 90 : 0) };
  St.parts.push(p);
  return p;
};
const at = (type, pin, row, col, r) => {
  const p = NEW(type, 0, 0, r),
    i = PJ[type].pins.findIndex((q) => q[0] === pin),
    [x, y] = pinPos(p, i);
  p.x = hx(col) - x;
  p.y = hy(BBD.rows.find((q) => q[0] === row)[1]) - y;
  return p;
};
const free = (net, nearX) => {
  const occ = new Set([
    ...St.parts.flatMap((p) =>
      plugged(p)
        .filter(Boolean)
        .map((q) => q.g + ':' + q.c),
    ),
    ...St.wires
      .flatMap((w) => [w.a, w.b])
      .filter((e) => e[0] === 'h')
      .map((e) => e.slice(2)),
  ]);
  let b = null;
  for (const r of BBD.rows)
    for (let c = 0; c < BBD.nc; c++) {
      if (!holeOK(r, c) || netName(r, c) !== net || occ.has(r[1] + ':' + c)) continue;
      const under = St.parts.some((p) => {
          const q = PJ[p.type],
            s = p.r % 180 ? [q.h, q.w] : [q.w, q.h];
          return Math.abs(hx(c) - p.x) < s[0] / 2 - 1 && Math.abs(hy(r[1]) - p.y) < s[1] / 2 - 1;
        }),
        d = Math.abs(hx(c) - nearX) + (under ? 60 : 0);
      if (!b || d < b[0]) b = [d, `h:${r[1]}:${c}`];
    }
  return b && b[0] < 59 ? b[1] : null;
};
const wire = (a, b, col) => {
  const f = (e) => {
      if (Array.isArray(e)) {
        const [p, n] = e,
          i = PJ[p.type].pins.findIndex((q, k) => q[0] === n && (e[2] == null || k >= e[2])),
          H = plugged(p)[i];
        return (H && free(netName(H.r, H.c), hx(H.c))) || p.id + '.' + i;
      }
      return null;
    },
    A = f(a),
    B = f(b),
    xa = A ? endPos(A)[0] : 0;
  St.wires.push({ a: A || free(a, B ? endPos(B)[0] : 0), b: B || free(b, xa), c: col });
};
const hor = (type, row, col) => {
  const p = NEW(type, 0, 0, 90),
    [x0, y0] = pinPos(p, 0),
    [x1] = pinPos(p, 1),
    i = x1 > x0 ? 0 : 1,
    [x, y] = pinPos(p, i);
  p.x += hx(col) - x;
  p.y += hy(BBD.rows.find((q) => q[0] === row)[1]) - y;
  p.left = PJ[type].pins[i][0];
  return p;
};
const EX = {
  blink: [
    'Blinking LED',
    () => {
      const e = at('esp32', '3V3', 'G', 24),
        r = hor('res', 'A', 27),
        l = at('ledr', '+', 'C', 38);
      wire([e, '23'], [r, r.left], COL[2]);
      wire([l, '-'], 't-', COL[1]);
      wire([e, 'GND'], 't-', COL[1]);
    },
  ],
  klima: [
    'Climate on the display',
    () => {
      const e = at('esp32', '3V3', 'G', 24),
        d = at('dht', 'S', 'P', 36, 0),
        o = at('oled', PJ.oled.pins[0][0], 'P', 48, 0);
      wire([e, '3V3'], 'b+', COL[0]);
      wire([e, 'GND'], 'b-', COL[1]);
      for (const q of [d, o]) {
        wire([q, 'VCC'], 'b+', COL[0]);
        wire([q, 'GND'], 'b-', COL[1]);
      }
      wire([e, '19'], [d, 'S'], COL[4]);
      wire([e, '21'], [o, 'SDA'], COL[2]);
      wire([e, '22'], [o, 'SCL'], COL[3]);
    },
  ],
  wasser: [
    'Water guard',
    () => {
      const e = at('esp32', '3V3', 'G', 24),
        z = at('buzz', '+', 'A', 40, 0),
        w = NEW('water', 112, 10, 0);
      wire([e, '3V3'], 't+', COL[0]);
      wire([e, 'GND'], 't-', COL[1]);
      wire([w, 'VCC'], 't+', COL[0]);
      wire([w, 'GND'], 't-', COL[1]);
      wire([e, '34'], [w, 'S'], COL[4]);
      wire([e, '23'], [z, '+'], COL[2]);
      wire([z, '-'], 't-', COL[1]);
    },
  ],
  luft: [
    'Fan with potentiometer',
    () => {
      const e = at('esp32', '3V3', 'G', 24),
        f = NEW('fan', 112, -14, 0),
        n = at('npn', 'E', 'P', 46, 0),
        p = at('pot', 'A', 'P', 34, 0);
      wire([e, '5V'], 'b+', COL[0]);
      wire([e, 'GND'], 'b-', COL[1]);
      wire([e, '3V3'], [p, 'A'], COL[4]);
      wire([p, 'B'], 'b-', COL[1]);
      wire([p, 'W'], [e, '34'], COL[3]);
      wire([n, 'E'], 'b-', COL[1]);
      wire([f, '+'], 'b+', COL[0]);
      wire([f, '-'], [n, 'C'], COL[1]);
      const r = hor('res', 'C', 34),
        dd = hor('dio', 'B', 48);
      wire([e, '23'], [r, 'A'], COL[2]);
      wire([r, 'B'], [n, 'B'], COL[2]);
      wire([dd, 'K'], [f, '+'], COL[0]);
      wire([dd, 'A'], [f, '-'], COL[1]);
    },
  ],
};
export async function openElec(api, tab) {
  try {
    await load();
  } catch {
    toast('The parts could not be loaded');
    return;
  }
  const start = (k) => {
    bench(api, k);
  };
  const list = () => {
    const m = {};
    St.parts.forEach((p) => {
      m[p.type] = (m[p.type] || 0) + 1;
    });
    const L = Object.entries(m),
      s = L.reduce((a, [k, n]) => a + PRICE[k] * n, 0) + (L.length ? 5 : 0) + extra.reduce((a, q) => a + (q.price || 0), 0);
    return L.length + extra.length
      ? [
          rows([
            ...L.map(([k, n]) => [`${n}× ${PARTS[k].n}`, eur(PRICE[k] * n)]),
            L.length ? ['Breadboard and wires', eur(5)] : null,
            ...extra.map((q) => [q.name, q.price ? eur(q.price) : 'unknown', q.shop]),
            ['Total', eur(s)],
          ]),
          h('p.dim', {}, 'All part prices are estimates.'),
        ]
      : [h('p', {}, 'Nothing here yet. Put parts on the breadboard or search for some online.')];
  };
  api.panel({
    title: 'Electronics',
    sub: 'ESP32, sensors and motors on the breadboard',
    tab: { suche: 1, kamera: 2 }[tab] || 0,
    tabs: [
      [
        'Breadboard',
        () => [
          btn(St.parts.length ? 'Open breadboard' : 'Empty breadboard', () => start(), 'neon'),
          h('h3', {}, 'Ready-made circuits'),
          h(
            'div.list',
            {},
            Object.entries(EX).map(([k, [n]]) =>
              h(
                'button.item',
                { type: 'button', onclick: () => start(k) },
                h(
                  'div',
                  {},
                  h('b', {}, n),
                  h(
                    'small',
                    {},
                    {
                      blink: 'LED and resistor',
                      klima: 'DHT11 and OLED',
                      wasser: 'Water sensor and buzzer',
                      luft: 'Motor, transistor, potentiometer',
                    }[k],
                  ),
                ),
              ),
            ),
          ),
        ],
      ],
      ['Find parts', () => search(api)],
      ['Camera', () => camTest(api)],
      ['Parts list', list],
    ],
  });
}
// Workbench
function bench(api, exKey) {
  const big = $('#big'),
    svg = el('svg', { class: 'wb', role: 'application', 'aria-label': 'Breadboard' }),
    side = h('div.side'),
    tray = h('div.tray');
  let vb = ['wasser', 'luft'].includes(exKey) ? [-90, -66, 228, 132] : [-90, -60, 180, 120],
    sel_ = null,
    from = null,
    col = 0,
    sim = null,
    vals = {
      regler: 0.5,
      licht: 0.6,
      wasser: 0.1,
      temp: 22,
      feuchte: 48,
      cm: 60,
      druck: 0.1,
      stoss: 1,
      jx: 0.5,
      jy: 0.5,
      bewegung: 0,
      gedrueckt: 0,
    },
    res = null,
    view = 'check';
  const save = () => {
      undo.push(JSON.stringify(St));
      if (undo.length > 40) undo.shift();
    },
    setVB = () => svg.setAttribute('viewBox', vb.join(' '));
  setVB();
  const gB = el('g', {}, svg),
    gP = el('g', {}, svg),
    gW = el('g', {}, svg),
    gH = el('g', { 'pointer-events': 'none' }, svg),
    im = (href, w, hh, p) => {
      const i = el('image', { x: -w / 2, y: -hh / 2, width: w, height: hh, preserveAspectRatio: 'none' }, p);
      i.setAttribute('href', href);
      return i;
    };
  el('rect', { x: -BBD.w / 2 + 1, y: -BBD.h / 2 + 2, width: BBD.w - 1, height: BBD.h, rx: 3, fill: '#1014162e' }, gB);
  im(pu('bb'), BBD.w + 3, BBD.h + 3, gB);
  const path = (a, b) => {
    const [x0, y0] = a,
      [x1, y1] = b,
      d = Math.hypot(x1 - x0, y1 - y0),
      s = Math.min(26, 5 + d * 0.2);
    return `M${x0} ${y0}C${x0 + (x1 - x0) * 0.12} ${y0 - s} ${x1 - (x1 - x0) * 0.12} ${y1 - s} ${x1} ${y1}`;
  };
  const draw = () => {
    gP.replaceChildren();
    gW.replaceChildren();
    gH.replaceChildren();
    for (const p of St.parts) {
      const q = PJ[p.type],
        g = el('g', { transform: `translate(${p.x} ${p.y}) rotate(${p.r})`, 'data-p': p.id, style: 'cursor:grab' }, gP),
        s = im(pu(p.type), q.w, q.h, g);
      s.style.filter = 'drop-shadow(.8px 1.2px 1px #0007)';
      if (sel_ === p.id)
        el(
          'rect',
          { x: -q.w / 2, y: -q.h / 2, width: q.w, height: q.h, rx: 2, fill: 'none', stroke: '#2b6bff', 'stroke-width': 0.8 },
          g,
        );
      p.fx = el('g', {}, g);
    }
    St.wires.forEach((w, i) => {
      const a = endPos(w.a),
        b = endPos(w.b),
        g = el('g', { 'data-w': i, style: 'cursor:pointer' }, gW),
        d = path(a, b);
      el('path', { d, fill: 'none', stroke: 'transparent', 'stroke-width': 5 }, g);
      el(
        'path',
        { d, fill: 'none', stroke: '#0004', 'stroke-width': 1.7, transform: 'translate(.7 1.1)', 'stroke-linecap': 'round' },
        g,
      );
      el(
        'path',
        { d, fill: 'none', stroke: sel_ === 'w' + i ? '#2b6bff' : w.c, 'stroke-width': 1.35, 'stroke-linecap': 'round' },
        g,
      );
      el('path', { d, fill: 'none', stroke: '#fff5', 'stroke-width': 0.35, transform: 'translate(-.2 -.3)' }, g);
      for (const [x, y] of [a, b]) el('rect', { x: x - 1, y: y - 1, width: 2, height: 2, rx: 0.4, fill: '#16191b' }, g);
    });
    if (from) ring(endPos(from), '#2b6bff');
  };
  const ring = ([x, y], c, t) => {
    el('circle', { cx: x, cy: y, r: 1.9, fill: 'none', stroke: c, 'stroke-width': 0.8 }, gH);
    if (t) {
      const g = el('g', { transform: `translate(${x} ${y - 11})` }, gH),
        w = t.length * 1.95 + 5;
      el('rect', { x: -w / 2, y: -4, width: w, height: 7, rx: 2, fill: '#101416' }, g);
      const e = el('text', { 'text-anchor': 'middle', y: 1.2, fill: '#fff', style: 'font:600 3.6px Inter' }, g);
      e.textContent = t;
    }
  };
  const nm = (e) => {
    if (e[0] === 'h') {
      const [, g, c] = e.split(':'),
        r = rowAt(+g);
      return rail(r)
        ? (r[0][1] === '+' ? 'Plus' : 'Minus') + ' rail'
        : `Hole ${'ABCDEFGHIJ'['ABCDEFGHIJ'.includes(r[0]) ? 'ABCDEFGHIJ'.indexOf(r[0]) : 'KLMNOPQRST'.indexOf(r[0])].toLowerCase()}${+c + 1}`;
    }
    const [id, i] = e.split('.'),
      p = St.parts.find((q) => q.id === id);
    return `${PARTS[p.type].n} ${PJ[p.type].pins[i][0]}`;
  };
  const pt = (e) => {
    const m = svg.getScreenCTM().inverse(),
      q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return [q.x, q.y];
  };
  const target = (x, y, d) => {
    let b = null;
    for (const p of St.parts) {
      const pl = plugged(p);
      PJ[p.type].pins.forEach((_, i) => {
        const [a, c] = pinPos(p, i),
          l = Math.hypot(a - x, c - y);
        if (l < (pl[i] ? 1.3 : d) && (!b || l < b[0])) b = [l, p.id + '.' + i];
      });
    }
    const H = holeNear(x, y, 2);
    if (H && !b) {
      const inP = St.parts.some((p) => {
        const q = PJ[p.type],
          s = p.r % 180 ? [q.h, q.w] : [q.w, q.h];
        return Math.abs(x - p.x) < s[0] / 2 - 0.6 && Math.abs(y - p.y) < s[1] / 2 - 0.6;
      });
      if (!inP) b = [0, `h:${H.g}:${H.c}`];
    }
    return b && b[1];
  };
  const ps = new Map();
  let drag = null,
    pin = 0;
  svg.onpointerdown = (e) => {
    svg.setPointerCapture(e.pointerId);
    ps.set(e.pointerId, [e.clientX, e.clientY]);
    if (ps.size > 1) {
      drag = null;
      pin = 0;
      from = null;
      draw();
      return;
    }
    const [x, y] = pt(e),
      t = target(x, y, 2.4),
      g = e.target.closest('[data-p],[data-w]');
    if (t) {
      if (from && from !== t) {
        join(from, t);
        return;
      }
      drag = { k: 'wire', a: t, x, y, m: 0 };
      return;
    }
    if (g && g.dataset.p) {
      const p = St.parts.find((q) => q.id === g.dataset.p);
      save();
      drag = { k: 'part', p, dx: p.x - x, dy: p.y - y, m: 0 };
      return;
    }
    if (g) {
      sel_ = 'w' + g.dataset.w;
      from = null;
      draw();
      tools();
      drag = null;
      return;
    }
    drag = { k: 'pan', cx: e.clientX, cy: e.clientY, v: vb.slice(), m: 0 };
  };
  svg.onpointermove = (e) => {
    if (!ps.has(e.pointerId)) {
      if (e.pointerType === 'mouse') {
        const [x, y] = pt(e),
          t = target(x, y, 2.4);
        gH.replaceChildren();
        if (from) ring(endPos(from), '#2b6bff');
        if (t) ring(endPos(t), '#101416', nm(t));
      }
      return;
    }
    ps.set(e.pointerId, [e.clientX, e.clientY]);
    if (ps.size === 2) {
      const [a, b] = [...ps.values()],
        l = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pin) {
        const c = pt({ clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 });
        zoom(pin / l, c);
      }
      pin = l;
      return;
    }
    if (!drag) return;
    const [x, y] = pt(e);
    drag.m++;
    if (drag.k === 'pan') {
      const s = vb[2] / svg.clientWidth,
        k = Math.max(s, vb[3] / svg.clientHeight);
      vb[0] = drag.v[0] - (e.clientX - drag.cx) * k;
      vb[1] = drag.v[1] - (e.clientY - drag.cy) * k;
      setVB();
    }
    if (drag.k === 'part') {
      drag.p.x = x + drag.dx;
      drag.p.y = y + drag.dy;
      draw();
    }
    if (drag.k === 'wire' && Math.hypot(x - drag.x, y - drag.y) > 1.5) {
      drag.go = 1;
      const t = target(x, y, 3);
      drag.t = t;
      gH.replaceChildren();
      el('path', { d: path(endPos(drag.a), t ? endPos(t) : [x, y]), fill: 'none', stroke: COL[col], 'stroke-width': 1.4 }, gH);
      ring(endPos(drag.a), '#2b6bff');
      if (t && t !== drag.a) ring(endPos(t), '#17803d', nm(t));
    }
  };
  svg.onpointerup = svg.onpointercancel = (e) => {
    ps.delete(e.pointerId);
    pin = 0;
    const g = drag;
    drag = null;
    if (!g) return;
    if (g.k === 'part') {
      if (g.m < 3) {
        undo.pop();
        sel_ = g.p.id;
      } else {
        snap(g.p);
        sel_ = g.p.id;
      }
      from = null;
      draw();
      tools();
      upd();
    }
    if (g.k === 'wire') {
      if (g.go && g.t && g.t !== g.a) join(g.a, g.t);
      else if (!g.go) {
        from = g.a;
        sel_ = null;
        draw();
        ring(endPos(from), '#2b6bff', nm(from));
        tools();
      } else draw();
    }
    if (g.k === 'pan' && g.m < 3) {
      sel_ = null;
      from = null;
      draw();
      tools();
    }
  };
  const zoom = (f, c) => {
    const n = Math.max(50, Math.min(420, vb[2] * f)),
      k = n / vb[2];
    vb = [c[0] - (c[0] - vb[0]) * k, c[1] - (c[1] - vb[1]) * k, n, vb[3] * k];
    setVB();
  };
  svg.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(e.deltaY * 0.001), pt(e));
  };
  const join = (a, b) => {
    save();
    St.wires.push({ a, b, c: COL[col] });
    col = (col + 1) % COL.length;
    from = null;
    draw();
    tools();
    upd();
  };
  const del = () => {
    if (!sel_) return;
    save();
    if (/^w\d/.test(sel_)) St.wires.splice(+sel_.slice(1), 1);
    else {
      St.parts = St.parts.filter((p) => p.id !== sel_);
      St.wires = St.wires.filter((w) => ![w.a, w.b].some((e) => e.startsWith(sel_ + '.')));
    }
    sel_ = null;
    draw();
    tools();
    upd();
  };
  const tb = h('div.acts', { style: 'flex-wrap:nowrap;overflow-x:auto' }),
    tools = () => {
      const isP = sel_ && !/^w\d/.test(sel_);
      tb.replaceChildren(
        ...[
          isP
            ? btn(
                'Rotate',
                () => {
                  save();
                  const p = St.parts.find((q) => q.id === sel_);
                  p.r = (p.r + 90) % 360;
                  snap(p);
                  draw();
                  upd();
                },
                'sm',
              )
            : null,
          sel_ ? btn('Delete', del, 'sm') : null,
          btn(
            'Undo',
            () => {
              if (undo.length) {
                St = JSON.parse(undo.pop());
                sel_ = from = null;
                draw();
                tools();
                upd();
              }
            },
            'sm',
          ),
          btn('−', () => zoom(1.25, [vb[0] + vb[2] / 2, vb[1] + vb[3] / 2]), 'sm'),
          btn('+', () => zoom(0.8, [vb[0] + vb[2] / 2, vb[1] + vb[3] / 2]), 'sm'),
          btn(
            'Clear',
            () => {
              save();
              St = { parts: [], wires: [], n: St.n };
              sel_ = from = null;
              draw();
              tools();
              upd();
            },
            'sm',
          ),
        ].filter(Boolean),
      );
    };
  const upd = () => {
    res = evaluate();
    if (sim) {
      cancelAnimationFrame(sim);
      sim = null;
    }
    side_();
  };
  const SL = {
    pot: ['regler', 'Potentiometer', 0, 1, (v) => nf(v * 100) + '%'],
    ldr: ['licht', 'Light', 0, 1, (v) => nf(v * 100) + '%'],
    water: ['wasser', 'Water level', 0, 1, (v) => nf(v * 100) + '%'],
    sonar: ['cm', 'Distance', 2, 200, (v) => nf(v) + ' cm'],
    fsr: ['druck', 'Pressure', 0, 1, (v) => nf(v * 100) + '%'],
    mpu: ['stoss', 'Shock', 0, 8, (v) => nf(v, 1) + ' g'],
  };
  const side_ = () => {
    const c = [
      seg(
        [
          ['check', 'Check'],
          ['code', 'Program'],
        ],
        view,
        (v) => {
          view = v;
          side_();
        },
      ),
    ];
    if (view === 'code')
      c.push(
        h('pre', {}, sketch(res)),
        btn('Save as .ino', () => api.save('circuit.ino', sketch(res), 'text/plain')),
        h('p.dim', {}, 'Generated from your wiring. Open it in the Arduino IDE and upload.'),
      );
    else {
      c.push(
        res.ok
          ? h('div.note.ok', {}, h('b', {}, 'The circuit works'), `Current draw about ${nf(res.cur)} mA`)
          : h(
              'div.note' + (res.msg.some((m) => m.lvl === 'err') ? '.err' : ''),
              {},
              h(
                'b',
                {},
                !St.parts.length
                  ? 'Pick a part on the left'
                  : res.msg.some((m) => m.lvl === 'err')
                    ? 'Something would break like this'
                    : 'Not finished yet',
              ),
              !St.parts.length ? 'Then draw wires: tap a hole or pin, then tap the target.' : '',
            ),
      );
      c.push(...res.msg.map((m) => h('div.note.' + { err: 'err', warn: 'warn', info: '' }[m.lvl], {}, h('b', {}, m.t), m.h)));
      const go = btn(
        sim ? 'Stop' : 'Test run',
        () => {
          if (sim) {
            cancelAnimationFrame(sim);
            sim = null;
            St.parts.forEach((p) => p.fx.replaceChildren());
            side_();
          } else {
            t0 = performance.now();
            sim = requestAnimationFrame(loop);
            side_();
          }
        },
        'neon',
      );
      go.disabled = !res.ok;
      c.push(go);
      if (sim) {
        for (const u of res.use) {
          const s = SL[u.type];
          if (s)
            c.push(
              slider(s[1], s[2], s[3], (s[3] - s[2]) / 100, vals[s[0]], s[4], (v) => {
                vals[s[0]] = v;
              }),
            );
        }
        if (res.use.some((u) => u.type === 'dht'))
          c.push(
            slider(
              'Temperature',
              -5,
              45,
              0.5,
              vals.temp,
              (v) => nf(v, 1) + ' °C',
              (v) => {
                vals.temp = v;
              },
            ),
            slider(
              'Humidity',
              10,
              95,
              1,
              vals.feuchte,
              (v) => v + '%',
              (v) => {
                vals.feuchte = v;
              },
            ),
          );
        if (res.use.some((u) => u.type === 'joy'))
          c.push(
            slider(
              'Joystick X',
              0,
              1,
              0.01,
              vals.jx,
              (v) => nf(v * 100) + '%',
              (v) => {
                vals.jx = v;
              },
            ),
          );
        if (res.use.some((u) => u.type === 'btn')) {
          const b = btn('Hold the button', () => {});
          b.onpointerdown = () => {
            vals.gedrueckt = 1;
          };
          b.onpointerup = b.onpointerleave = () => {
            vals.gedrueckt = 0;
          };
          c.push(b);
        }
        if (res.use.some((u) => u.type === 'pir'))
          c.push(
            btn('Trigger motion', () => {
              vals.bewegung = 1;
              setTimeout(() => {
                vals.bewegung = 0;
              }, 2500);
            }),
          );
        c.push(mon);
      }
    }
    side.replaceChildren(...c);
  };
  const mon = h('pre', { style: 'max-height:130px' });
  let t0 = 0,
    ang = 0,
    lt = 0,
    sa = 0,
    st = 0;
  const loop = () => {
    const t = performance.now() - t0,
      dt = Math.min(0.05, (t - lt) / 1000);
    lt = t;
    const H = (k) => res.use.some((u) => u.type === k),
      v = vals,
      u = St.parts,
      big_ = (k) => u.filter((p) => p.type === k);
    let on = H('btn')
      ? v.gedrueckt
      : H('fsr')
        ? v.druck * 4095 > 500
        : H('mpu')
          ? v.stoss > 2
          : H('sonar')
            ? v.cm < 30
            : Math.floor(t / 500) % 2;
    const glow = (p, x, y, c, r = 7) => {
        const g = el('circle', { cx: x, cy: y, r, fill: c, opacity: 0.55 }, p.fx);
        g.style.filter = 'blur(2px)';
        g.style.mixBlendMode = 'screen';
        el('circle', { cx: x, cy: y, r: 2, fill: '#fff', opacity: 0.8 }, p.fx);
      },
      tx = (p, x, y, s, z, c = '#dff6ff', a = 'start') => {
        const e = el('text', { x, y, fill: c, 'text-anchor': a, style: `font:600 ${z}px ui-monospace,monospace` }, p.fx);
        e.textContent = s;
      };
    u.forEach((p) => p.fx.replaceChildren());
    if (on && H('led'))
      for (const [k, c] of [
        ['ledr', '#ff3a28'],
        ['ledb', '#3a7dff'],
        ['ledy', '#ffc930'],
      ])
        big_(k).forEach((p) => glow(p, 0, -8, c));
    const w = t / 700;
    if (H('rgb'))
      big_('rgb').forEach((p) =>
        glow(p, 0, -8, `rgb(${[0, 2.1, 4.2].map((q) => Math.round(127 + 127 * Math.sin(w + q))).join(',')})`),
      );
    const L = [];
    if (H('dht')) L.push(`${v.temp.toFixed(1)} C  ${v.feuchte}%`);
    if (H('pot')) L.push('Knob ' + Math.round(v.regler * 4095));
    if (H('water')) L.push('Water ' + Math.round(v.wasser * 4095));
    if (H('sonar')) L.push(`Distance ${v.cm.toFixed(1)} cm`);
    if (H('ldr')) L.push('Light ' + Math.round(v.licht * 4095));
    if (H('mpu')) L.push(`Acceleration ${v.stoss.toFixed(2)} g`);
    if (H('fsr')) L.push('Pressure ' + Math.round(v.druck * 4095));
    if (H('joy')) L.push(`Joystick ${Math.round(v.jx * 4095)}`);
    if (v.bewegung) L.push('Motion');
    if (H('oled'))
      big_('oled').forEach((p) => {
        tx(p, -10.5, -3, CONFIG.labName, 3.6);
        tx(p, -10.5, 3.5, L[0] || 'ready', 2.3);
      });
    const buz = H('buzz') && (H('btn') ? v.gedrueckt : H('water') ? v.wasser * 4095 > 800 : t % 1000 < 60);
    if (buz)
      big_('buzz').forEach((p) =>
        [8, 10.5, 13].forEach((r, i) =>
          el(
            'circle',
            {
              cx: 0,
              cy: -3,
              r: r + ((t / 60 + i) % 2),
              fill: 'none',
              stroke: '#2b6bff',
              'stroke-width': 0.6,
              opacity: 0.7 - i * 0.2,
            },
            p.fx,
          ),
        ),
      );
    const mo = H('vib') ? (H('pot') ? v.regler : Math.floor(t / 1000) % 2) : 0;
    ang += mo * dt * 1500;
    if (ang)
      big_('fan').forEach((p) => {
        el('circle', { cx: 0, cy: -6, r: 17.5, fill: '#ffd21c', opacity: mo ? 0.22 : 0 }, p.fx);
        for (let k = 0; k < 4; k++)
          el(
            'ellipse',
            {
              cx: 0,
              cy: -9.5,
              rx: 5,
              ry: 7.5,
              fill: '#f4c414',
              opacity: 0.9,
              transform: `translate(0 -6) rotate(${ang + k * 90})`,
            },
            p.fx,
          );
        el('circle', { cx: 0, cy: -6, r: 3.4, fill: '#d6a90c' }, p.fx);
      });
    if (H('relay'))
      big_('relay').forEach((p) => {
        if (H('btn') ? v.gedrueckt : H('pir') ? v.bewegung : Math.floor(t / 2000) % 2) glow(p, 9, 13, '#ff3a28', 3.4);
      });
    if (H('servo')) {
      sa = H('pot') ? v.regler * 180 - 90 : 60 * Math.sin(t / 600);
      big_('servo').forEach((p) =>
        el(
          'rect',
          {
            x: -2,
            y: -13,
            width: 4,
            height: 13,
            rx: 2,
            fill: '#fff',
            stroke: '#9aa',
            'stroke-width': 0.3,
            transform: `translate(6.5 -3) rotate(${sa})`,
          },
          p.fx,
        ),
      );
    }
    if (H('step')) {
      st += dt * (H('joy') ? (v.jx - 0.5) * 400 : 60);
      big_('step').forEach((p) =>
        el('rect', { x: -0.6, y: -4, width: 1.2, height: 4, fill: '#101416', transform: `translate(0 -30) rotate(${st})` }, p.fx),
      );
    }
    if (!loop.m || t - loop.m > 400 || t < loop.m) {
      loop.m = t;
      mon.textContent = (
        mon.textContent.split('\n').slice(-5).join('\n') +
        '\n' +
        (L.join('   ') || (on ? 'LED on' : 'LED off'))
      ).trim();
    }
    sim = $('#big').hidden ? null : requestAnimationFrame(loop);
  };
  Object.keys(PJ)
    .filter((k) => PARTS[k])
    .forEach((k) =>
      tray.append(
        h(
          'button',
          {
            type: 'button',
            onclick: () => {
              save();
              const p = NEW(k, vb[0] + vb[2] / 2 + (St.n % 4) * 6 - 9, vb[1] + vb[3] / 2 + (St.n % 3) * 6 - 6);
              snap(p);
              sel_ = p.id;
              draw();
              tools();
              upd();
            },
          },
          h('img', { src: pu(k), alt: '', loading: 'lazy' }),
          PARTS[k].n,
        ),
      ),
    );
  if (exKey) {
    save();
    St = { parts: [], wires: [], n: St.n };
    EX[exKey][1]();
  }
  big.replaceChildren(
    h(
      'header',
      {},
      h('h2', {}, 'Breadboard'),
      tb,
      h(
        'button.x',
        {
          type: 'button',
          'aria-label': 'Close',
          onclick: () => {
            if (sim) cancelAnimationFrame(sim);
            sim = null;
            big.hidden = true;
            openElec(api);
          },
        },
        '×',
      ),
    ),
    h('div.bench', {}, tray, svg, side),
  );
  big.hidden = false;
  draw();
  tools();
  upd();
}
export async function openExample(api, k) {
  await api.go('elec');
  await load();
  if (EX[k]) bench(api, k);
}
// Search for parts online
export async function findParts(api, q) {
  const s = await api.use('sample');
  if (!s) throw new Error(`${CONFIG.assistant.name} can only search when the studio is opened in claude.ai.`);
  const L = await s.limits().catch(() => ({}));
  if (!L.webSearch) throw new Error('Web search is not available here.');
  const r = await s(
    `Search the web for parts that can be bought for: "${q}". Only list products whose page you saw in the search results. Answer with JSON only: [{"name":"","shop":"","price":number in ${CONFIG.currency} or null,"link":"https://…","why":"12 words at most, in ${CONFIG.assistant.language}","specs":"key data, in ${CONFIG.assistant.language}"}], 6 entries at most. Give a price only if a source states it.`,
    { webSearch: true, cache: false },
  );
  const m = r.text.match(/\[[\s\S]*\]/);
  if (!m) throw new Error('No matching results. Describe the part in more detail.');
  return JSON.parse(m[0]).filter((x) => /^https:\/\//.test(x.link || ''));
}
function search(api) {
  const out = h('div.list'),
    i = h('input.txt', { type: 'search', placeholder: 'Camera for computer vision', 'aria-label': 'Search for a part' }),
    go = async () => {
      const q = i.value.trim() || i.placeholder;
      b.disabled = true;
      out.replaceChildren(h('p.dim', {}, `${CONFIG.assistant.name} is searching. This can take up to a minute.`));
      try {
        const L = await findParts(api, q);
        out.replaceChildren(
          ...(L.length
            ? L.map((p) =>
                h(
                  'div.item',
                  {},
                  h(
                    'div',
                    {},
                    h('b', {}, p.name),
                    h('small', {}, `${p.shop}${p.specs ? ', ' + p.specs : ''}`),
                    h('small', {}, p.why),
                    h(
                      'div.acts',
                      { style: 'margin-top:7px' },
                      h('a.btn.sm', { href: p.link, target: '_blank', rel: 'noopener' }, 'View'),
                      btn(
                        'Add to parts list',
                        () => {
                          extra.push(p);
                          toast('Added to the parts list');
                        },
                        'sm',
                      ),
                    ),
                  ),
                  h('em', {}, typeof p.price === 'number' ? '~' + eur(p.price) : 'Price unknown'),
                ),
              )
            : [h('p', {}, 'Nothing found. Describe the part in more detail.')]),
        );
      } catch (e) {
        out.replaceChildren(h('div.note.err', {}, e.message));
      }
      b.disabled = false;
    },
    b = btn('Search', go, 'pri');
  i.onkeydown = (e) => {
    if (e.key === 'Enter') go();
  };
  return [
    h('p.dim', {}, `Describe what it should do. ${CONFIG.assistant.name} searches for real parts online.`),
    i,
    b,
    out,
    h('p.dim', {}, 'Prices are estimates. Check price and availability in the shop.'),
  ];
}
// Camera test: frame rate, sharpness, brightness, motion
export function camTest(api) {
  const v = h('video', { playsInline: true, muted: true, autoplay: true }),
    c = h('canvas'),
    w = h('div.camw', { hidden: true }, v, c),
    out = h('div.stats'),
    info = h('div'),
    b = btn('Start camera', () => (st ? stop() : go()), 'pri');
  let st = null,
    fl = null;
  const stop = () => {
    if (st) st.getTracks().forEach((t) => t.stop());
    st = null;
    w.hidden = true;
    out.replaceChildren();
    b.textContent = 'Start camera';
  };
  const go = async () => {
    try {
      const con = { video: { facingMode: fc, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false };
      st = await navigator.mediaDevices.getUserMedia(con);
    } catch (e) {
      info.replaceChildren(
        h(
          'div.note.err',
          {},
          h('b', {}, 'Camera not available'),
          'Allow access and start again. The camera does not work in the Claude app, so open the studio in a browser.',
        ),
      );
      return;
    }
    info.replaceChildren();
    v.srcObject = st;
    await v.play().catch(() => {});
    w.hidden = false;
    b.textContent = 'Stop camera';
    const k = document.createElement('canvas'),
      W = 96,
      H = 54;
    k.width = W;
    k.height = H;
    const x = k.getContext('2d', { willReadFrequently: true });
    let pr = null,
      n = 0,
      t0 = performance.now(),
      fps = 0,
      box = null;
    const loop = () => {
      if (!st || !v.isConnected) {
        stop();
        return;
      }
      x.drawImage(v, 0, 0, W, H);
      const d = x.getImageData(0, 0, W, H).data,
        g = new Float32Array(W * H);
      let br = 0,
        lp = 0;
      for (let i = 0; i < W * H; i++) {
        g[i] = 0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2];
        br += g[i];
      }
      let a = [W, H, 0, 0],
        m = 0;
      for (let y = 1; y < H - 1; y++)
        for (let X = 1; X < W - 1; X++) {
          const i = y * W + X,
            l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - W] - g[i + W];
          lp += l * l;
          if (pr && Math.abs(g[i] - pr[i]) > 22) {
            m++;
            a = [Math.min(a[0], X), Math.min(a[1], y), Math.max(a[2], X), Math.max(a[3], y)];
          }
        }
      pr = g;
      n++;
      const t = performance.now();
      box = m > 25 ? (box ? box.map((q, i) => q + (a[i] - q) * 0.4) : a) : null;
      c.width = v.videoWidth || 640;
      c.height = v.videoHeight || 360;
      const y = c.getContext('2d');
      if (box) {
        y.strokeStyle = NEON;
        y.lineWidth = c.width / 160;
        y.beginPath();
        y.roundRect(
          (box[0] / W) * c.width,
          (box[1] / H) * c.height,
          ((box[2] - box[0]) / W) * c.width,
          ((box[3] - box[1]) / H) * c.height,
          14,
        );
        y.stroke();
      }
      if (t - t0 > 500) {
        fps = (n * 1000) / (t - t0);
        n = 0;
        t0 = t;
        const sh = lp / W / H,
          B_ = br / W / H;
        out.replaceChildren(
          stat('Resolution', `${v.videoWidth}×${v.videoHeight}`),
          stat('Frames/s', nf(fps)),
          stat('Brightness', nf(B_ / 2.55) + '%', B_ < 50 ? 'too dark' : B_ > 215 ? 'too bright' : 'good'),
          stat('Sharpness', sh > 120 ? 'sharp' : sh > 40 ? 'medium' : 'blurry'),
          stat('Motion', nf((m / W / H) * 100) + '%'),
          stat('Detected', box ? 'Motion' : 'still'),
        );
      }
      requestAnimationFrame(loop);
    };
    loop();
  };
  let fc = 'environment';
  return [
    h(
      'p.dim',
      {},
      'Tests the camera of this device: picture, sharpness, frame rate and motion detection. The picture stays on the device.',
    ),
    seg(
      [
        ['environment', 'Rear camera'],
        ['user', 'Front camera'],
      ],
      fc,
      (q) => {
        fc = q;
        if (st) {
          stop();
          go();
        }
      },
    ),
    b,
    info,
    w,
    out,
  ];
}
