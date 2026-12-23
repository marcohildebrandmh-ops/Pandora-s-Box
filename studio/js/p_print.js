// Printer: slice, view toolpaths, print with a filament counter per spool
import { THREE, W, animate, wake, view, shadow } from './world.js';
import { h, nf, eur, dur, btn, seg, slider, stat, rows, sel, bar, run, stopRun, toast } from './ui.js';
import { model, addModel, toolpath, clear, mesh } from './things.js';
import { MATERIALS, TYPES, PRINTER, area, gcode, readG } from '../core/slicer.js';
import { openSet, openCode, proj3mf } from './p_slice.js';
import { parseSTL, writeSTL, bbox, volume } from '../core/model.js';
import { korr, korrText, openMess, openAkte } from './akte.js';
import { skaliere, messwinkel } from '../core/mass.js';
import { arTeil, gruppe } from './ar.js';
import { setQuelle } from './things.js';
import * as D from './data.js';
import { setupSpools, follow, level, spin } from './spools.js';
import * as SC from './screens.js';
import { CONFIG, NEON, col } from './brand.js';
export const SPOOLS = CONFIG.filament.slice(0, 4).map((f) => [f.name, col(f.color)]);
// Spool with the same colour, otherwise the closest one
const spoolOf = (c) => {
  const v = (x) => new THREE.Color(x),
    a = v(c).convertLinearToSRGB(),
    d = SPOOLS.map((s) => {
      const b = v(s[1]).convertLinearToSRGB();
      return (a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2;
    });
  return d.indexOf(Math.min(...d));
};
export const P = {
  id: D.PROD[0].id,
  plate: 0,
  opt: { layer: 0.2, layer1: 0.2, infill: 15, walls: 3, pattern: 'gyroid', support: false, brim: 0 },
  s: null,
  tp: null,
  mode: 'art',
  job: null,
  own: [],
  kor: true,
};
export const addOwn = (id, t, mat) => {
  if (!P.own.some((q) => q.id === id)) P.own.push({ id, t, mat: mat || 'PETG', own: 1 });
};
addOwn('mess', 'Test angle 100 × 50 × 20 mm', 'PETG');
setQuelle('mess', () => {
  const q = messwinkel(),
    parts = [{ id: 'winkel', label: 'Test angle', color: NEON, ...q }];
  return { id: 'mess', title: 'Test angle', parts, plates: [], vol: volume(q.pos, q.idx) / 1000, box: bbox(parts) };
});
export const printable = () => [...D.PROD, ...P.own];
const matOf = (id) => {
  const p = printable().find((q) => q.id === id);
  return p && MATERIALS[p.mat] ? p.mat : 'PETG';
};
let api,
  ui = {},
  scr = null,
  tick = null;
const N = () => api.R.studio.nodes;
function head(x, y, z) {
  const n = N(),
    d = z / 1000 - 0.06,
    g = n.gantry,
    hd = n.head,
    b = n.bed;
  if (g) {
    g.position.y = g.userData.home.y + d;
  }
  if (hd) {
    hd.position.y = hd.userData.home.y + d;
    hd.position.x = hd.userData.home.x + (x - 130) / 1000;
  }
  if (b) b.position.z = b.userData.home.z + (y - 130) / 1000;
  follow();
  wake();
}
export const park = () => head(130, 130, P.s ? Math.max(60, P.s.z[P.s.n - 1] + 25) : 60);
function prep(s) {
  // Use per layer and spool, time per layer
  const M = { ...MATERIALS[s.opt.mat] },
    o = s.opt,
    Q = 1 + o.waste / 100,
    kd = ((o.dens || M.d) / 1000) * Q,
    g = new Float64Array((s.n + 1) * 4),
    t = new Float64Array(s.n + 1);
  for (let l = 0; l < s.n; l++) {
    for (let q = 0; q < 4; q++) g[(l + 1) * 4 + q] = g[l * 4 + q];
    for (let i = s.start[l]; i < s.start[l + 1]; i++)
      g[(l + 1) * 4 + s.tool[i]] +=
        Math.hypot(s.seg[i * 4 + 2] - s.seg[i * 4], s.seg[i * 4 + 3] - s.seg[i * 4 + 1]) * area(s, s.typ[i], l) * kd;
    t[l + 1] = t[l] + s.layerTime[l] + 0.4;
  }
  if (s.gT)
    for (let q = 0; q < 4; q++) {
      const e = g[s.n * 4 + q];
      if (e > 0) for (let l = 0; l <= s.n; l++) g[l * 4 + q] *= s.gT[q] / e;
    }
  s.g = g;
  s.t = t;
  s.total = [0, 1, 2, 3].map((q) => g[s.n * 4 + q]);
  s.gm = ((o.dens || M.d) * Math.PI * o.dia ** 2) / 4;
}
const used = () => {
  const j = P.job,
    s = P.s;
  if (!j || !s) return [0, 0, 0, 0];
  return [0, 1, 2, 3].map((q) => {
    const a = s.g[j.l * 4 + q],
      b = s.g[(j.l + 1) * 4 + q];
    return a + (b - a) * j.f;
  });
};
const drawScreen = (x, w, hh) => {
  x.fillStyle = '#0b0e10';
  x.fillRect(0, 0, w, hh);
  const j = P.job,
    F = (s, b = 600) => `${b} ${s}px Inter, sans-serif`;
  x.fillStyle = '#fff';
  x.font = F(hh * 0.11, 700);
  x.fillText(j ? j.name : CONFIG.printer.name, w * 0.06, hh * 0.2);
  x.fillStyle = NEON;
  x.font = F(hh * 0.3, 800);
  x.fillText(j ? Math.floor(j.p * 100) + ' %' : 'ready', w * 0.06, hh * 0.56);
  x.fillStyle = '#9aa5ab';
  x.font = F(hh * 0.09);
  if (j) {
    const g = used().reduce((a, b) => a + b, 0);
    x.fillText(`${nf(g, 1)} g · layer ${j.l + 1}/${P.s.n}`, w * 0.06, hh * 0.74);
    x.fillText(dur(P.s.t[P.s.n] * (1 - j.p)) + ' left', w * 0.06, hh * 0.88);
  } else x.fillText('4 spools loaded', w * 0.06, hh * 0.74);
};
function setTP() {
  clear(P.tp);
  P.tp = null;
  if (!P.s) return;
  P.tp = toolpath(
    P.s,
    SPOOLS.map((q) => q[1]),
    P.mode,
  );
  N().bed.add(P.tp);
}
async function slice() {
  const o = { ...P.opt, mat: P.opt.mat || matOf(P.id) };
  ui.bar.set(0.02, 'Loading model');
  ui.go.disabled = true;
  ui.res.replaceChildren();
  try {
    const m = await model(P.id),
      pl = m.plates && m.plates.length ? m.plates[P.plate] : null,
      parts = (pl ? pl.parts : m.parts).map((q) => ({ pos: q.pos, idx: q.idx, color: q.color, tool: spoolOf(q.color) })),
      b = bbox(parts),
      sz = b.hi.map((v, i) => v - b.lo[i]);
    if (sz.some((v) => v > 260))
      throw new Error(
        `Does not fit on the bed: ${sz.map((v) => Math.round(v)).join(' × ')} mm. The limit is 260 mm in each direction.`,
      );
    abort(true);
    const K = P.kor ? korr(o.mat) : null;
    if (K) {
      for (const q of parts) q.pos = skaliere(q.pos, K);
      o.xy = +((+o.xy || 0) + K.xy).toFixed(3);
      if (K.g !== 1) o.dens = +((+o.dens || MATERIALS[o.mat].d) * K.g).toFixed(4);
    }
    const s = await run('slice', { parts, opt: o }, (p, t) => ui.bar.set(p, t));
    if (K && K.t !== 1) {
      s.layerTime = s.layerTime.map((v) => v * K.t);
      s.stats.time *= K.t;
      s.stats.hours *= K.t;
      s.stats.cost = s.stats.costMat + s.stats.costRun * K.t;
    }
    s.kor = K;
    s.soll = sz;
    s.pid = P.id;
    s.mat = o.mat;
    prep(s);
    P.s = s;
    setTP();
    ui.bar.set(null);
    result();
    park();
  } catch (e) {
    ui.bar.set(null);
    if (!/abgebrochen|cancel|abort/i.test(e.message)) ui.res.replaceChildren(h('div.note.err', {}, e.message));
  }
  ui.go.disabled = false;
}
const spoolUI = (vals, need) =>
  h(
    'div.spools',
    {},
    SPOOLS.map(([n, c], i) => {
      const have = D.S.spool[i] ?? 1000,
        u = vals[i],
        full = Math.max(1000, have);
      return h(
        'div.spool',
        {},
        h('i', { style: `--c:${c}` }),
        h('b', {}, n),
        h('output', {}, u > 0.005 || (need && need[i] > 0) ? `−${nf(u, 1)} g` : ''),
        h(
          'div',
          {},
          h('u', { style: { width: (Math.max(0, have - u) / full) * 100 + '%' } }),
          h('s', { style: { width: (Math.min(u, have) / full) * 100 + '%' } }),
        ),
        h('small.dim', { style: { gridColumn: '2/-1' } }, `${nf(Math.max(0, have - u))} g left on the spool`),
      );
    }),
  );
function result() {
  const s = P.s,
    S = s.stats,
    prev = slider(
      'Layer',
      1,
      s.n,
      1,
      s.n,
      (v) => `${v} of ${s.n}`,
      (v) => {
        if (!P.job) P.tp.userData.set(v - 1);
      },
    ),
    short = SPOOLS.map((q, i) => (s.total[i] > (D.S.spool[i] ?? 1000) ? q[0] : null)).filter(Boolean);
  ui.res.replaceChildren(
    ...[
      h(
        'div.stats',
        {},
        stat('Weight', nf(S.grams, 1) + ' g'),
        stat('Print time', dur(S.time)),
        stat('Cost', eur(S.cost)),
        stat('Filament', nf(S.meters, 1) + ' m'),
        stat('Layers', S.layers),
        stat('Colour changes', S.swaps),
      ),
      short.length
        ? h('div.note.warn', {}, h('b', {}, 'Not enough on the spool: ' + short.join(', ')), 'The print stops when it is empty.')
        : null,
      seg(
        [
          ['art', 'Line types'],
          ['farbe', 'Print colours'],
        ],
        P.mode,
        (v) => {
          P.mode = v;
          setTP();
          if (P.job) P.tp.userData.set(P.job.l, P.job.f);
          leg.hidden = v !== 'art';
        },
      ),
      prev,
      h(
        'div.acts',
        {},
        btn(
          'Print',
          () => {
            start();
          },
          'neon',
        ),
        btn('G-code', saveG),
        btn('View G-code', () => openCode(P, gcode(P.s, P.id), saveG)),
      ),
      s.raw ? null : h('div.acts', {}, btn('PrusaSlicer project', save3), btn('STL', saveSTL)),
      s.raw ? null : korrUI(s),
      S.noTower
        ? h('div.note.warn', {}, h('b', {}, 'No room for the wipe tower'), 'Colours will mix at each colour change.')
        : null,
    ].filter(Boolean),
  );
  const C = [NEON, '#5fa0f0', '#ff963c', '#ebeef0', '#aa78e6', '#96a0a5', '#ff5a8c', '#5ac8be'],
    leg = h('div.leg', {}, TYPES.map((t, i) => (S.len[i] > 0 ? h('span', { style: `--c:${C[i]}` }, t) : null)).filter(Boolean));
  leg.hidden = P.mode !== 'art';
  prev.before(leg);
}
const messen = () =>
  openMess(api, { id: P.s.pid, mat: P.s.mat, soll: P.s.soll, kor: P.s.kor, gs: P.s.stats.grams, ts: P.s.stats.time });
const korrUI = (s) => {
  const k = s.kor || korr(s.mat);
  return h(
    'div',
    { style: 'display:grid;gap:8px' },
    k
      ? h(
          'div.note',
          {},
          h('b', {}, s.kor ? `Compensated after ${k.n} ${k.n === 1 ? 'measurement' : 'measurements'}` : 'No compensation'),
          s.kor
            ? korrText(k) + '. The STL includes length and height; the contour offset is in the G-code and PrusaSlicer project.'
            : 'There are measurements for this material.',
        )
      : null,
    h(
      'div.acts',
      {},
      btn('Log a real print', messen),
      k
        ? btn(s.kor ? 'Without compensation' : 'With compensation', () => {
            P.kor = !s.kor;
            slice();
          })
        : null,
      btn('History', () => openAkte(api, s.pid)),
    ),
  );
};
const fname = () => (P.s && P.s.fname ? P.s.fname : `${P.id}-${P.plate + 1}`),
  saveG = () => api.save(fname() + '.gcode', gcode(P.s, P.id), 'text/plain');
async function save3() {
  const m = await model(P.id),
    pl = m.plates && m.plates.length ? m.plates[P.plate].parts : m.parts;
  api.save(
    fname() + '.3mf',
    proj3mf(
      pl.map((q) => ({ ...q, pos: skaliere(q.pos, P.s.kor), tool: spoolOf(q.color) })),
      P.s.opt,
      P.id,
    ),
    'model/3mf',
  );
}
async function loadG(F) {
  try {
    abort(true);
    const s = readG(await F.text());
    s.fname = F.name.replace(/\.(gcode|gco|g)$/i, '');
    s.name = s.fname;
    prep(s);
    P.s = s;
    setTP();
    result();
    park();
    toast(`${s.n} layers read`);
  } catch (e) {
    toast(e.message);
  }
}
async function saveSTL() {
  const m = await model(P.id),
    pl = m.plates && m.plates.length ? m.plates[P.plate].parts : m.parts;
  api.save(
    `${P.id}-plate-${P.plate + 1}.stl`,
    writeSTL(P.s && P.s.kor ? pl.map((q) => ({ ...q, pos: skaliere(q.pos, P.s.kor) })) : pl),
    'model/stl',
  );
}
function start() {
  if (!P.s) return;
  const p = printable().find((q) => q.id === P.id);
  if (P.mode !== 'farbe') {
    P.mode = 'farbe';
    setTP();
  }
  follow(true);
  P.job = { name: P.s.name || (p ? p.t : P.id), te: 0, l: 0, f: 0, p: 0, sp: 300, on: true, paid: [0, 0, 0, 0] };
  view_();
  if (!tick) {
    tick = 1;
    animate(step);
  }
  ui.pan && ui.pan.set(1);
}
export const isPrinting = () =>
  P.job && P.job.p < 1
    ? {
        name: P.job.name,
        prozent: Math.floor(P.job.p * 100),
        gramm: +used()
          .reduce((a, b) => a + b, 0)
          .toFixed(1),
      }
    : null;
let lu = 0,
  bk = 0;
function step(dt) {
  const j = P.job,
    s = P.s;
  if (!j || !s) {
    tick = null;
    return false;
  }
  if (!j.on) return;
  j.te = Math.min(s.t[s.n], j.te + dt * j.sp);
  while (j.l < s.n - 1 && s.t[j.l + 1] <= j.te) j.l++;
  j.f = Math.min(1, (j.te - s.t[j.l]) / Math.max(1e-6, s.t[j.l + 1] - s.t[j.l]));
  j.p = j.te / s.t[s.n];
  const a = s.start[j.l],
    n = s.start[j.l + 1] - a,
    i = Math.min(a + n - 1, a + Math.floor(j.f * n));
  if (W.name === 'studio') {
    P.tp.userData.set(j.l, j.f);
    const k = i * 4,
      u = (j.f * n) % 1;
    if (n > 0) head(s.seg[k] + (s.seg[k + 2] - s.seg[k]) * u, s.seg[k + 1] + (s.seg[k + 3] - s.seg[k + 1]) * u, s.z[j.l]);
    spin(s.tool[i], dt * 1.6);
  }
  const U = used(),
    out = U.findIndex((g, q) => g > (D.S.spool[q] ?? 1000) + 0.01);
  if (out >= 0) {
    j.on = false;
    toast(`Spool ${SPOOLS[out][0]} is empty. Please change it.`);
    book(U);
  }
  if (performance.now() - bk > 15000) {
    bk = performance.now();
    book(U);
  }
  if (performance.now() - lu > 200 || j.p >= 1) {
    lu = performance.now();
    scr && scr.d();
    live();
    level(U.map((g, q) => g - j.paid[q]));
  }
  if (j.p >= 1) {
    book(U);
    j.on = false;
    D.S.prints++;
    park();
    follow(false);
    shine();
    toast(
      `${j.name} is finished. ${nf(
        U.reduce((x, y) => x + y, 0),
        1,
      )} g used.`,
    );
    view_();
    tick = null;
    return false;
  }
}
function book(U) {
  const j = P.job;
  U.forEach((g, q) => {
    const d = g - j.paid[q];
    if (d > 0.005) {
      D.setSpool(q, (D.S.spool[q] ?? 1000) - d);
      j.paid[q] = g;
    }
  });
}
// Finished part: the camera moves in, then it lies on the workbench
let bench = null;
const near = () => {
  const b = N().bed,
    c = b.getWorldPosition(new THREE.Vector3());
  c.y += Math.min(0.05, P.s.z[P.s.n - 1] / 2000);
  const k = Math.max(0.3, Math.min(0.62, 0.24 + P.s.z[P.s.n - 1] / 500));
  view(c.clone().add(new THREE.Vector3(k * 0.62, k * 0.78, k)), c, 34);
};
const shine = () => {
  if (W.name !== 'studio') return;
  N().bed.position.z = N().bed.userData.home.z + 0.085;
  P.tp && P.tp.userData.set(P.s.n - 1);
  near();
};
async function take() {
  clear(P.tp);
  P.tp = null;
  clear(bench);
  bench = null;
  const id = P.id,
    raw = P.s && P.s.raw;
  if (!raw)
    try {
      const m = await model(id),
        pl = m.plates && m.plates.length ? m.plates[P.plate].parts : m.parts,
        g = mesh({ parts: pl, box: bbox(pl) }),
        s = shadow(g.userData.r * 1.2, 0.5);
      s.position.y = 0.0015;
      g.add(s);
      const a = api.R.studio.A.printer;
      const kk = Math.min(1, 0.15 / g.userData.r);
      g.scale.setScalar(kk);
      g.position.set(a.x + 0.42 + g.userData.r * kk * 0.5, a.y + 0.001, a.z + 0.2);
      g.rotation.y = -0.5;
      bench = g;
      api.R.studio.scene.add(g);
      view(g.position.clone().add(new THREE.Vector3(-0.12, 0.34, 0.5)), g.position.clone(), 34);
      toast('It is on the workbench');
    } catch {}
  P.job = null;
  P.s = null;
  ui.res && ui.res.replaceChildren();
  scr.d();
  view_();
}
export function abort(silent) {
  follow(false);
  if (!P.job) return;
  if (P.job.p < 1) book(used());
  P.job = null;
  if (P.s && P.tp) P.tp.userData.set(P.s.n - 1);
  scr && scr.d();
  if (!silent) {
    park();
    view_();
  }
}
function live() {
  const j = P.job;
  if (!ui.live || !ui.live.isConnected || !j) return;
  const U = used(),
    g = U.reduce((a, b) => a + b, 0),
    s = P.s,
    M = MATERIALS[s.opt.mat];
  ui.live.replaceChildren(
    h(
      'div.stats',
      {},
      stat('Used', nf(g, 1) + ' g'),
      stat('Filament', nf(g / s.gm, 2) + ' m'),
      stat('Material', eur((g / 1000) * M.price)),
      stat('Layer', `${j.l + 1}/${s.n}`),
      stat('Progress', Math.floor(j.p * 100) + ' %'),
      stat('Time left', dur(s.t[s.n] - j.te)),
    ),
    spoolUI(
      U.map((q, i) => q - j.paid[i]),
      s.total,
    ),
  );
}
function view_() {
  if (ui.pan && ui.pan.tab() === 1) ui.pan.redo();
}
const tabPrint = () => {
  const j = P.job;
  if (!j)
    return [
      h('p', {}, P.s ? 'The toolpaths are ready. Start the print.' : 'First choose a part and slice it.'),
      P.s ? btn('Print', start, 'neon') : btn('Go to slicer', () => ui.pan.set(0), 'pri'),
      h('h3', {}, 'Spools'),
      spoolUI([0, 0, 0, 0]),
    ];
  ui.live = h('div', { style: 'display:grid;gap:14px' });
  setTimeout(live);
  const done = j.p >= 1;
  if (done)
    return [
      h('div.note.ok', {}, h('b', {}, j.name + ' is finished'), `${nf(P.s.stats.grams, 1)} g taken off the stock.`),
      ui.live,
      h('div.acts', {}, btn('Take off the bed', take, 'pri'), btn('Print again', start)),
      P.s.raw ? null : btn('Log a real print', messen),
    ].filter(Boolean);
  const pb = btn(j.on ? 'Pause' : 'Resume', () => {
    if (!j.on && [0, 1, 2, 3].some((q) => P.s.total[q] - j.paid[q] > 0 && (D.S.spool[q] ?? 0) <= 0)) {
      toast('Change the empty spool first');
      return;
    }
    j.on = !j.on;
    pb.textContent = j.on ? 'Pause' : 'Resume';
  });
  return [
    h('b', {}, j.name),
    ui.live,
    h(
      'div',
      {},
      h('p.dim', { style: 'margin-bottom:6px' }, 'Time-lapse'),
      seg(
        [
          [1, 'Real time'],
          [60, '60×'],
          [300, '300×'],
          [2000, '2000×'],
        ],
        j.sp,
        (v) => {
          j.sp = v;
        },
      ),
    ),
    h(
      'div.acts',
      {},
      btn('Camera to bed', near),
      pb,
      btn('Cancel', () => abort()),
    ),
  ];
};
const tabRolls = () => {
  const w = h('div', { style: 'display:grid;gap:14px' }),
    d = () =>
      w.replaceChildren(
        spoolUI([0, 0, 0, 0]),
        ...SPOOLS.map(([n], i) => {
          const inp = h('input.num', { type: 'text', inputmode: 'decimal', 'aria-label': n + ' grams' });
          inp.value = Math.round(D.S.spool[i] ?? 1000);
          inp.onchange = () => {
            const v = parseFloat(inp.value.replace(',', '.'));
            if (isFinite(v)) D.setSpool(i, v);
            d();
          };
          return h(
            'div',
            { style: 'display:flex;gap:8px;align-items:center' },
            h('b', { style: 'flex:1' }, n),
            inp,
            h('span', {}, 'g'),
            btn(
              'New spool',
              () => {
                D.setSpool(i, 1000);
                if (P.job) P.job.paid = P.job.paid;
                d();
              },
              'sm',
            ),
          );
        }),
      );
  d();
  return [h('p.dim', {}, 'Every print is subtracted here. Enter the real weight left.'), w];
};
export async function openPrint(a, id, plate) {
  api = a;
  if (id && printable().some((q) => q.id === id)) {
    if (id !== P.id) {
      P.id = id;
      P.plate = 0;
      P.opt.mat = null;
    }
  }
  if (plate != null) P.plate = +plate || 0;
  if (!scr) scr = SC.screen(api.R.studio, 'disp_screen', 480, drawScreen);
  const tabSlice = () => {
    ui.bar = bar();
    ui.res = h('div', { style: 'display:grid;gap:14px' });
    ui.go = btn('Slice', slice, 'pri');
    const pl = h('div'),
      plates = () =>
        model(P.id)
          .then((m) => {
            const n = m.plates ? m.plates.length : 0;
            pl.replaceChildren(
              n > 1
                ? h(
                    'label.fld',
                    {},
                    'Build plate',
                    sel(
                      m.plates.map((q, i) => [
                        i,
                        `Plate ${i + 1}: ${q.parts.map((z) => z.label || z.id).join(', ')}`.slice(0, 60),
                      ]),
                      P.plate,
                      (v) => {
                        P.plate = +v;
                        P.s = null;
                        ui.res.replaceChildren();
                      },
                      'Build plate',
                    ),
                  )
                : '',
            );
          })
          .catch((e) => {
            pl.replaceChildren(h('div.note.err', {}, e.message));
          });
    plates();
    const mats = () =>
        sel(
          Object.entries(MATERIALS).map(([k, v]) => [k, `${v.n}, ${v.t} °C`]),
          P.opt.mat || matOf(P.id),
          (v) => {
            P.opt.mat = v;
          },
          'Material',
        ),
      mw = h('label.fld', {}, 'Material', mats()),
      f = h('input', {
        type: 'file',
        accept: '.stl',
        hidden: true,
        onchange: async () => {
          const F = f.files[0];
          if (!F) return;
          try {
            const q = parseSTL(await F.arrayBuffer()),
              nid =
                'stl-' +
                F.name
                  .replace(/\.stl$/i, '')
                  .replace(/[^\w-]+/g, '-')
                  .slice(0, 30);
            addModel(nid, {
              id: nid,
              title: F.name,
              parts: [{ id: 'teil', label: F.name, color: NEON, pos: q.pos, idx: q.idx }],
              plates: [],
            });
            addOwn(nid, F.name.replace(/\.stl$/i, ''));
            openPrint(api, nid);
          } catch (e) {
            toast('Could not read the STL: ' + e.message);
          }
        },
      });
    const fg = h('input', {
      type: 'file',
      accept: '.gcode,.gco,.g,text/plain',
      hidden: true,
      onchange: () => fg.files[0] && loadG(fg.files[0]),
    });
    if (P.s) setTimeout(result);
    return [
      h(
        'label.fld',
        {},
        'Part',
        sel(
          printable().map((p) => [p.id, p.t]),
          P.id,
          (v) => {
            P.id = v;
            P.plate = 0;
            P.s = null;
            P.opt.mat = null;
            mw.replaceChildren('Material', mats());
            ui.res.replaceChildren();
            plates();
          },
          'Part',
        ),
      ),
      pl,
      mw,
      seg(
        [
          [0.12, 'Fine 0.12'],
          [0.2, 'Normal 0.2'],
          [0.28, 'Fast 0.28'],
        ],
        P.opt.layer,
        (v) => {
          P.opt.layer = +v;
        },
      ),
      slider(
        'Infill',
        0,
        100,
        5,
        P.opt.infill,
        (v) => v + ' %',
        (v) => {
          P.opt.infill = v;
        },
      ),
      slider(
        'Walls',
        1,
        8,
        1,
        P.opt.walls,
        (v) => String(v),
        (v) => {
          P.opt.walls = v;
        },
      ),
      seg(
        [
          ['gyroid', 'Gyroid'],
          ['grid', 'Grid'],
          ['cubic', 'Cubic'],
          ['honey', 'Honeycomb'],
        ],
        P.opt.pattern,
        (v) => {
          P.opt.pattern = v;
        },
      ),
      seg(
        [
          [0, 'No supports'],
          [1, 'With supports'],
        ],
        +P.opt.support,
        (v) => {
          P.opt.support = !!+v;
        },
      ),
      h(
        'div.acts',
        {},
        btn('All settings', () =>
          openSet(api, P, () => {
            mw.replaceChildren('Material', mats());
            if (ui.pan) ui.pan.redo();
          }),
        ),
        btn('Load STL', () => f.click()),
        btn('Load G-code', () => fg.click()),
      ),
      f,
      fg,
      ui.go,
      ui.bar,
      arTeil(async () => gruppe(await model(P.id))),
      ui.res,
    ];
  };
  ui.pan = api.panel({
    title: CONFIG.printer.name,
    sub: `Build volume ${PRINTER.bed.join(' × ')} mm, 4 colours`,
    tabs: [
      ['Slicer', tabSlice],
      ['Print', tabPrint],
      ['Spools', tabRolls],
    ],
    tab: P.job ? 1 : 0,
    close: () => {
      ui.pan = null;
    },
  });
}
export async function printNow(a, id, opt = {}) {
  await a.go('print', id);
  Object.assign(P.opt, opt);
  await slice();
  if (P.s) start();
  return P.s
    ? { gramm: +P.s.stats.grams.toFixed(1), stunden: +P.s.stats.hours.toFixed(1), kosten: +P.s.stats.cost.toFixed(2) }
    : { fehler: 'Slicing failed' };
}
