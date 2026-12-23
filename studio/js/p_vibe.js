// Vibe console: describe it, Claude builds a printable part (solids with Manifold)
import { h, nf, btn, stat, toast } from './ui.js';
import * as D from './data.js';
import { addModel, model, mesh, clear, setQuelle } from './things.js';
import { addOwn, P, SPOOLS } from './p_print.js';
import { CONFIG } from './brand.js';
import { arTeil, gruppe } from './ar.js';
import { openAkte } from './akte.js';
import { writeSTL } from '../core/model.js';
let MF = null,
  n = 0,
  last = null;
async function kernel() {
  if (MF) return MF;
  const M = (await import('../lib/manifold.js')).default,
    w = await M({ locateFile: () => new URL('../lib/manifold.wasm', import.meta.url).href });
  w.setup();
  return (MF = w);
}
const LANG = CONFIG.assistant.language;
const HOW = `You are a CAD designer for 3D printing (build volume 260 mm, 0.4 mm nozzle). Answer ONLY with JSON: {"name":"short name in ${LANG}","text":"one sentence in ${LANG}: what it is, dimensions","material":"PETG|TPU|PLA","parts":[{"color":1,"k":NODE}]}.
"color" is the number of the spool: ${SPOOLS.map(([n, c], i) => `${i + 1} = ${n} (${c})`).join(', ')}.
NODE (unit mm, Z up, centred in X/Y, sits on z=0, angles in degrees):
{"t":"box","s":[x,y,z],"r":corner radius} rounded box, always round the edges; {"t":"cyl","h":height,"d":diameter,"d2":top, optional,"r":edge radius}; {"t":"sphere","d":}; {"t":"hex","h":,"w":width across flats,"r":}; {"t":"poly","p":[[x,y],…],"h":}; {"t":"rev","p":[[radius,z],…]} solid of revolution; {"t":"tube","h":,"d":outer,"i":inner}.
Combine: {"t":"add|cut|and|hull","k":[NODE,…]} (cut subtracts all further nodes from the first). Every node may have: "at":[x,y,z], "rot":[x,y,z], "grid":[nx,ny,dx,dy] to repeat.
Rules: walls from 1.6 mm, screw hole M3 = 3.4, M4 = 4.5, clearance 0.25. Holes a little longer than the material. Flat on the print bed, without supports if possible. Round visible edges (r from 1.5).`;
export function build(w, k, depth = 0) {
  const { Manifold: M, CrossSection: C } = w,
    N = 64,
    num = (x, d) => {
      x = +x;
      return isFinite(x) ? Math.max(-400, Math.min(400, x)) : d;
    },
    pos = (x, d) => Math.max(0.2, num(x, d));
  if (depth > 12 || !k) throw new Error('The plan is nested too deeply');
  let m;
  const rx = (sec, hh, r) => {
    r = Math.min(r || 0, hh / 2 - 0.05);
    if (!(r > 0.2)) return M.extrude(sec, hh);
    const L = [],
      S = 5;
    for (let i = 0; i <= S; i++) {
      const a = ((i / S) * Math.PI) / 2,
        ins = r * (1 - Math.sin(a)),
        z = r * (1 - Math.cos(a));
      L.push([ins, z]);
    }
    const out = [];
    for (let i = 0; i < S; i++) {
      const [a, z] = L[i],
        z1 = L[i + 1][1],
        b = (L[i][0] + L[i + 1][0]) / 2,
        s = sec.offset(-b, 'Round', 2, N),
        dz = Math.max(0.02, z1 - z);
      out.push(M.extrude(s, dz + 0.01).translate(0, 0, z), M.extrude(s, dz + 0.01).translate(0, 0, hh - z1 - 0.01));
    }
    out.push(M.extrude(sec, hh - 2 * r + 0.02).translate(0, 0, r - 0.01));
    return M.union(out);
  };
  switch (k.t) {
    case 'box': {
      const [x, y, z] = (k.s || [10, 10, 10]).map((v) => pos(v, 10)),
        r = Math.min(Math.max(0, num(k.r, 0)), x / 2 - 0.05, y / 2 - 0.05);
      let s = C.square([x - 2 * r, y - 2 * r], true);
      if (r > 0.05) s = s.offset(r, 'Round', 2, N);
      m = rx(s, z, Math.min(r, 2.5));
      break;
    }
    case 'cyl': {
      const d = pos(k.d, 10),
        hh = pos(k.h, 10);
      m =
        k.d2 != null
          ? M.cylinder(hh, d / 2, Math.max(0.01, num(k.d2, d) / 2), N * 1.5)
          : rx(C.circle(d / 2, N * 1.5), hh, Math.min(num(k.r, 0), d / 2 - 0.1));
      break;
    }
    case 'sphere':
      m = M.sphere(pos(k.d, 10) / 2, N * 1.5);
      break;
    case 'hex':
      m = rx(C.circle(pos(k.w, 10) / Math.sqrt(3), 6), pos(k.h, 5), num(k.r, 0));
      break;
    case 'poly':
      m = M.extrude(new C([k.p.map((q) => [num(q[0], 0), num(q[1], 0)])], 'NonZero'), pos(k.h, 5));
      break;
    case 'rev':
      m = M.revolve(new C([k.p.map((q) => [Math.max(0, num(q[0], 0)), num(q[1], 0)])], 'NonZero'), N * 1.5);
      break;
    case 'tube': {
      const hh = pos(k.h, 10);
      m = M.cylinder(hh, pos(k.d, 10) / 2, -1, N * 1.5).subtract(
        M.cylinder(hh + 2, pos(k.i, 6) / 2, -1, N * 1.5).translate(0, 0, -1),
      );
      break;
    }
    case 'add':
    case 'cut':
    case 'and':
    case 'hull': {
      const L = (k.k || []).slice(0, 80).map((q) => build(w, q, depth + 1));
      if (!L.length) throw new Error('empty node');
      m =
        k.t === 'add'
          ? M.union(L)
          : k.t === 'cut'
            ? L.length > 1
              ? L[0].subtract(M.union(L.slice(1)))
              : L[0]
            : k.t === 'and'
              ? M.intersection(L)
              : M.hull(L);
      break;
    }
    default:
      throw new Error('Unknown shape: ' + k.t);
  }
  if (k.rot) m = m.rotate(k.rot.map((v) => num(v, 0)));
  if (k.grid) {
    const [a, b, x, y] = k.grid.map((v) => num(v, 1)),
      L = [];
    for (let i = 0; i < Math.min(40, a); i++)
      for (let j = 0; j < Math.min(40, b); j++) L.push(m.translate((i - (a - 1) / 2) * x, (j - (b - 1) / 2) * y, 0));
    m = M.union(L);
  }
  if (k.at) m = m.translate(k.at.map((v) => num(v, 0)));
  return m;
}
export async function realize(plan, id0) {
  const w = await kernel(),
    parts = [];
  let vol = 0;
  (plan.parts || []).slice(0, 4).forEach((t, i) => {
    const m = build(w, t.k),
      g = m.getMesh(),
      np = g.numProp,
      nv = g.vertProperties.length / np;
    vol += m.volume();
    if (!nv) throw new Error('The part is empty.');
    const pos = new Float32Array(nv * 3);
    for (let v = 0; v < nv; v++) for (let a = 0; a < 3; a++) pos[v * 3 + a] = g.vertProperties[v * np + a];
    parts.push({
      id: 'teil' + (i + 1),
      label: plan.name,
      color: (SPOOLS[Math.round(+t.color) - 1] || SPOOLS[0])[1],
      pos,
      idx: Uint32Array.from(g.triVerts),
    });
  });
  if (!parts.length) throw new Error('No part in the plan.');
  let z = 1e9;
  parts.forEach((p) => {
    for (let i = 2; i < p.pos.length; i += 3) z = Math.min(z, p.pos[i]);
  });
  parts.forEach((p) => {
    for (let i = 2; i < p.pos.length; i += 3) p.pos[i] -= z;
  });
  const id = id0 || 'vibe-' + Date.now().toString(36) + ++n,
    m = addModel(id, { id, title: plan.name, parts, plates: [] });
  addOwn(id, plan.name, ['PETG', 'TPU', 'PLA'].includes(plan.material) ? plan.material : 'PETG');
  if (!id0)
    D.setTeil(id, {
      t: String(plan.name || 'Part').slice(0, 60),
      mat: plan.material || 'PETG',
      plan: JSON.stringify(plan),
      at: Date.now(),
    });
  return { id, m, vol, plan };
}
// Own parts from the database: the plan is only built when the part is needed
export function ladeTeile() {
  const f = () => {
    for (const [id, d] of Object.entries(D.S.teile))
      if (d.plan && !P.own.some((q) => q.id === id)) {
        addOwn(id, d.t, d.mat);
        setQuelle(id, async () => (await realize(JSON.parse(d.plan), id)).m);
      }
    P.own = P.own.filter((q) => !q.id.startsWith('vibe-') || D.S.teile[q.id]);
  };
  D.onStore(f);
  f();
}
export async function create(api, wish) {
  const s = await api.use('sample');
  if (!s) throw new Error(`${CONFIG.assistant.name} can only design when the studio is opened inside claude.ai.`);
  let err = '';
  for (let i = 0; i < 2; i++) {
    const q =
        HOW +
        (last ? `\nPrevious plan, in case the request is a change: ${JSON.stringify(last.plan)}` : '') +
        `\nRequest: ${wish}` +
        (err ? `\nThe last attempt failed: ${err}. Correct it.` : ''),
      r = await s(q, { cache: false }),
      a = r.text.indexOf('{'),
      b = r.text.lastIndexOf('}');
    try {
      if (a < 0) throw new Error('no JSON');
      const o = await realize(JSON.parse(r.text.slice(a, b + 1)));
      last = o;
      return o;
    } catch (e) {
      err = e.message;
    }
  }
  throw new Error('The part could not be built: ' + err);
}
let g3 = null;
async function show(api, o) {
  clear(g3);
  g3 = mesh(await model(o.id));
  const R = api.R.studio,
    b = R.A.turn;
  const k = Math.min(1, 0.22 / Math.max(g3.userData.h, g3.userData.r * 2));
  g3.scale.setScalar(k);
  g3.position.copy(b);
  R.scene.add(g3);
  const { view, B } = await import('./world.js');
  const c = b.clone().add(new b.constructor(0, (g3.userData.h * k) / 2, 0));
  view(c.clone().add(B(0.38, -0.42, 0.3)), c, 32);
}
const EXA = [
  'Holder for a small camera on a 20 mm tube',
  'Box with a lid, 60 mm, honeycomb in the lid',
  'Cable clip for the desk, two colours',
];
export async function openPc(api, tab, wish) {
  const out = h('div', { style: 'display:grid;gap:14px' }),
    i = h('textarea', { rows: 3, placeholder: EXA[0], 'aria-label': 'Describe a part' });
  if (wish) i.value = wish;
  const res = (o) => {
    const { lo, hi } = o.m.box;
    out.replaceChildren(
      h('div.note.ok', {}, h('b', {}, o.plan.name), o.plan.text || ''),
      h(
        'div.stats',
        {},
        stat('Size', hi.map((v, k) => nf(v - lo[k])).join('×'), 'mm'),
        stat('Volume', nf(o.vol / 1000, 1) + ' cm³'),
        stat('Material', o.plan.material || 'PETG'),
      ),
      h(
        'div.acts',
        {},
        btn('Print', () => api.go('print', o.id), 'neon'),
        btn('Test', () => api.go('utm', o.id)),
        btn('STL', () => api.save(o.plan.name.replace(/[^\p{L}\p{N}_-]+/gu, '-') + '.stl', writeSTL(o.m.parts), 'model/stl')),
      ),
      arTeil(async () => gruppe(await model(o.id))),
      btn('History', () => openAkte(api, o.id)),
      h('p.dim', {}, 'To change it, just type above, for example "10 mm taller".'),
    );
    show(api, o);
  };
  const go = async () => {
      const q = i.value.trim() || i.placeholder;
      b.disabled = true;
      out.replaceChildren(h('p.dim', {}, `${CONFIG.assistant.name} is designing it, usually in under a minute.`));
      try {
        res(await create(api, q));
        i.value = '';
      } catch (e) {
        out.replaceChildren(h('div.note.err', {}, e.message));
      }
      b.disabled = false;
    },
    b = btn('Build', go, 'neon');
  const vibe = () => {
    if (last) setTimeout(() => res(last));
    return [
      h('p', {}, 'Describe a part. It becomes a real 3D model, ready to print.'),
      i,
      h(
        'div.chips',
        { style: 'padding:0' },
        EXA.map((t) =>
          h(
            'button',
            {
              type: 'button',
              onclick: () => {
                i.value = t;
              },
            },
            t,
          ),
        ),
      ),
      b,
      out,
      eigene(),
    ];
  };
  const eigene = () => {
    const w = h('div', { style: 'display:grid;gap:8px' }),
      dr = () => {
        const L = Object.entries(D.S.teile).sort((a, b) => b[1].at - a[1].at);
        w.replaceChildren(
          ...(L.length
            ? [
                h('h3', {}, 'Your parts'),
                h(
                  'div.list',
                  {},
                  L.map(([id, d]) => {
                    let s = 0;
                    const x = btn(
                      '×',
                      () => {
                        if (!s) {
                          s = 1;
                          x.textContent = 'Delete?';
                          return;
                        }
                        D.dropTeil(id);
                        dr();
                      },
                      'sm',
                    );
                    x.setAttribute('aria-label', 'Delete ' + d.t);
                    return h(
                      'div.item',
                      {},
                      h(
                        'button.lnk',
                        {
                          type: 'button',
                          onclick: async () => {
                            try {
                              last = await realize(JSON.parse(d.plan), id);
                              res(last);
                              out.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                            } catch (e) {
                              toast('The part could not be loaded: ' + e.message);
                            }
                          },
                        },
                        h('b', {}, d.t),
                        h('small', {}, d.mat + ', ' + new Date(d.at).toLocaleDateString(CONFIG.locale)),
                      ),
                      x,
                    );
                  }),
                ),
              ]
            : []),
        );
      };
    dr();
    return w;
  };
  api.panel({
    title: 'Studio computer',
    sub: 'Vibe console',
    tabs: [['Vibe console', vibe]],
    close: () => {
      clear(g3);
      g3 = null;
    },
  });
}
export const vibeCreate = async (api, wish) => {
  await api.go('pc', 'vibe', wish);
  const o = await create(api, wish);
  await openPc(api, 'vibe');
  const { lo, hi } = o.m.box;
  return {
    id: o.id,
    name: o.plan.name,
    masse_mm: hi.map((v, k) => Math.round(v - lo[k])),
    volumen_cm3: +(o.vol / 1000).toFixed(1),
  };
};
