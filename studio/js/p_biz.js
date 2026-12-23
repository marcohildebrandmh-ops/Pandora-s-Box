// Shelf, packaging, project plan, flipchart, manufacturers, projects, robots
import { THREE, W, B, animate, wake, shadow, view } from './world.js';
import { h, nf, eur, btn, seg, slider, stat, rows, sel, toast } from './ui.js';
import * as D from './data.js';
import { dogStep, teleStep, DOG, TELE } from './robots.js';
import * as SC from './screens.js';
import { model, mesh, clear } from './things.js';
import { pack, BOARD, FILL } from '../core/pack.js';
import { writeSTL } from '../core/model.js';
import { akteTab, akten, eintrag, liste } from './akte.js';
import { arTeil, gruppe } from './ar.js';
import { P as DR } from './p_print.js';
import { MATERIALS } from '../core/slicer.js';
import { CONFIG, NEON, ON } from './brand.js';
const phases = (p) => {
  const w = h('div', { style: 'display:grid;gap:8px' }),
    dr = () => {
      const c = D.plan(p.id).ph;
      w.replaceChildren(
        h(
          'div.ph',
          {},
          D.PHASES.map((_, i) => h('i', { class: i < c ? 'on' : i === c ? 'cur' : '' })),
        ),
        h(
          'div',
          { style: 'display:flex;justify-content:space-between;align-items:center;gap:8px' },
          btn(
            '‹',
            () => {
              D.setPlan(p.id, { ph: Math.max(0, c - 1) });
              dr();
            },
            'sm',
          ),
          h('b', {}, D.PHASES[c] || 'done'),
          btn(
            '›',
            () => {
              D.setPlan(p.id, { ph: Math.min(8, c + 1) });
              dr();
            },
            'sm',
          ),
        ),
      );
    };
  dr();
  return w;
};
const needs = (p) =>
  h(
    'div.list',
    {},
    p.need.map((t, i) => {
      const id = p.id + '-' + i,
        c = h('input', { type: 'checkbox', style: 'width:24px;height:24px;flex:none;accent-color:var(--accent)' });
      c.checked = !!D.S.needs[id];
      c.onchange = () => D.setNeed(id, c.checked);
      return h('label.item', {}, c, h('div', {}, h('b', {}, t)));
    }),
  );
const costRows = (c) =>
  rows([
    ...c.lines.map(([n, g, e]) => [n, eur(e), nf(g) + ' g']),
    ['Power and machine', eur(c.strom + c.masch), nf(c.h, 1) + ' h printing'],
    ['Labour', eur(c.arbeit)],
    ['Manufacturing cost', eur(c.hk)],
    ['Development', eur(c.dev, 0), `one-off, spread over ${D.GDEF.qty} parts`],
    ['Suggested sales price', eur(c.vk), `${D.GDEF.margin} % margin, excl. VAT`],
  ]);
// Products
let spin = null,
  held = null;
export async function openShelf(api, id) {
  const R = api.R.studio,
    drop = () => {
      if (spin) spin();
      clear(held);
      held = null;
    };
  const list = () => {
    pick = null;
    return [
      h('p.dim', {}, 'Pick a part from the shelf. It goes onto the turntable.'),
      h(
        'div.list',
        {},
        D.PROD.map((p) => {
          const c = D.cost(p.id);
          return h(
            'button.item',
            { type: 'button', onclick: () => show(p.id) },
            h(
              'div',
              {},
              h('b', {}, p.t),
              h('small', {}, `${MATERIALS[p.mat]?.n || p.mat}, ${D.PHASES[D.plan(p.id).ph] || 'done'}`),
            ),
            h('em', {}, c ? eur(c.hk) : ''),
          );
        }),
      ),
    ];
  };
  let pick = null;
  const show = async (i) => {
    const p = D.find(i);
    if (!p) return;
    pick = i;
    let m;
    try {
      m = await model(i);
    } catch (e) {
      toast(e.message);
      return;
    }
    if (pick !== i) return;
    drop();
    const g = (held = mesh(m)),
      k = Math.min(1.6, 0.24 / Math.max(g.userData.h, g.userData.r * 2));
    g.scale.setScalar(k);
    g.position.copy(R.A.turn);
    const s = shadow(g.userData.r * 1.1, 0.4);
    s.position.y = 0.002;
    g.add(s);
    R.scene.add(g);
    const c = R.A.turn.clone();
    c.y += (g.userData.h * k) / 2;
    view(c.clone().add(B(0.42, -0.46, 0.28)), c, 34);
    spin = animate((dt) => {
      if (!held) return false;
      g.rotation.y += dt * 0.35;
    });
    const sz = m.box.hi.map((v, a) => nf(v - m.box.lo[a])).join(' × '),
      co = D.cost(i);
    api.panel({
      title: p.t,
      sub: `${m.note || sz + ' mm'}`,
      close: drop,
      tabs: [
        [
          'Overview',
          () => [
            h('h3', {}, 'Product maturity'),
            phases(p),
            h(
              'div.stats',
              {},
              stat('Size', sz, 'mm'),
              stat('Plastic', nf(co ? co.gr : m.vol) + ' g'),
              stat('Cost', co ? eur(co.hk) : 'open'),
            ),
            h(
              'div.acts',
              {},
              btn('Print', () => api.go('print', i), 'neon'),
              btn('Load test', () => api.go('utm', i)),
              btn('Pack', () => api.go('pack', i)),
            ),
            arTeil(async () => gruppe(await model(i))),
            h('h3', {}, 'Still to do'),
            needs(p),
            btn('Back to the shelf', () => {
              drop();
              api.go('shelf');
            }),
          ],
        ],
        [
          'Parts',
          () => [
            rows(
              m.parts.map((q, k) => [
                q.label || q.id,
                CONFIG.filament.find((f) => f.id === p.parts?.[k]?.filament)?.name || q.color,
              ]),
            ),
            btn('Save as STL', () => api.save(i + '.stl', writeSTL(m.parts), 'model/stl')),
          ],
        ],
        [
          'Cost',
          () => [
            co ? costRows(co) : h('p', {}, 'No costs yet.'),
            co && co.est ? h('div.note.warn', {}, 'Estimate, not yet based on real print data.') : null,
            co
              ? h(
                  'p.dim',
                  {},
                  `Injection moulding pays off from about ${nf(co.breakEven)} parts (mould about ${eur(co.tool, 0)}).`,
                )
              : null,
          ],
        ],
        [
          'Record',
          () =>
            akteTab(api, i, [
              (neu) =>
                btn(
                  'Save the current version',
                  () => {
                    const v = liste(i).filter((e) => e.k === 'stand').length + 1;
                    eintrag(i, {
                      k: 'stand',
                      v,
                      txt: `${D.PHASES[D.plan(i).ph] || 'done'}, ${sz} mm${co ? ', ' + eur(co.hk) + ' manufacturing cost' : ''}, print: ${nf(DR.opt.layer, 2)} mm, ${DR.opt.infill} % infill, ${DR.opt.walls} walls`,
                      opt: Object.fromEntries(Object.entries(DR.opt).filter(([, v]) => v != null)),
                    });
                    neu();
                  },
                  'neon',
                ),
            ]),
        ],
      ],
    });
  };
  if (id && D.PROD.some((p) => p.id === id)) return show(id);
  api.panel({ title: 'Product shelf', sub: `${D.PROD.length} 3D-printed products`, tabs: [['', list]], close: drop });
}
// Packaging
const PK = { id: D.PROD[0].id, board: 'B', fill: 'form', style: 'klapp', print: 'voll', pad: 40, qty: 100, col: 'accent' };
function art(w, hh, main, title) {
  const c = document.createElement('canvas'),
    s = 1000 / Math.max(w, hh);
  c.width = Math.max(64, w * s);
  c.height = Math.max(64, hh * s);
  const x = c.getContext('2d'),
    kraft = PK.print !== 'voll',
    bg = kraft ? '#c9a271' : { accent: NEON, black: '#15181a', white: '#f6f7f7' }[PK.col],
    fg = kraft || PK.col === 'white' ? '#111' : PK.col === 'black' ? NEON : ON;
  x.fillStyle = bg;
  x.fillRect(0, 0, c.width, c.height);
  if (PK.print !== 'ohne') {
    const r = Math.min(c.width, c.height);
    if (!kraft) {
      x.strokeStyle = fg;
      x.globalAlpha = 0.13;
      x.lineWidth = r * 0.006;
      const a = r * 0.09;
      for (let j = -1; j < c.height / (a * 1.5) + 1; j++)
        for (let i = -1; i < c.width / (a * 1.732) + 1; i++) {
          x.beginPath();
          for (let k = 0; k <= 6; k++) {
            const q = (k * Math.PI) / 3 + Math.PI / 6;
            x.lineTo(i * a * 1.732 + (j & 1 ? a * 0.866 : 0) + a * Math.cos(q), j * a * 1.5 + a * Math.sin(q));
          }
          x.stroke();
        }
      x.globalAlpha = 1;
    }
    if (main) {
      SC.drawLogo(x, c.width / 2, c.height * 0.42, r * 0.42, fg);
      x.fillStyle = fg;
      x.textAlign = 'center';
      x.font = `800 ${r * 0.085}px Inter`;
      x.fillText(title, c.width / 2, c.height * 0.42 + r * 0.33, c.width * 0.9);
      x.font = `600 ${r * 0.042}px Inter`;
      x.fillText(CONFIG.slogan, c.width / 2, c.height * 0.42 + r * 0.4, c.width * 0.9);
    } else SC.drawLogo(x, c.width / 2, c.height / 2, r * 0.55, fg);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, roughness: kraft ? 0.9 : 0.45 });
}
let PG = null,
  unP = null;
const wall = (w, hh, t, mat, inner) => {
  const r = Math.min(0.004, w / 4, hh / 4),
    s = new THREE.Shape(),
    a = w / 2,
    b = hh / 2;
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b);
  s.quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r);
  s.quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b);
  s.quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, -b + r);
  s.quadraticCurveTo(-a, -b, -a + r, -b);
  const g = new THREE.ExtrudeGeometry(s, {
      depth: t,
      bevelEnabled: true,
      bevelSize: 0.0006,
      bevelThickness: 0.0006,
      bevelSegments: 2,
    }),
    u = g.attributes.uv,
    p = g.attributes.position;
  for (let i = 0; i < u.count; i++) u.setXY(i, (p.getX(i) + a) / w, (p.getY(i) + b) / hh);
  const m = new THREE.Mesh(g, [mat, new THREE.MeshStandardMaterial({ color: '#c39a66', roughness: 0.95 })]);
  return m;
};
async function buildBox(api, r, m) {
  const R = api.R.studio,
    big = Math.max(...r.O) / 1000,
    k = Math.min(1, 0.34 / big),
    g = new THREE.Group(),
    [L, Wd, H] = r.O.map((v) => v / 1000),
    t = r.board.t / 1000,
    title = D.find(PK.id).t.toUpperCase(),
    top = art(L, Wd, 1, title),
    long = art(L, H, 0),
    short = art(Wd, H, 0),
    dark = new THREE.MeshStandardMaterial({ color: '#c39a66', roughness: 0.95 });
  const at = (o, x, y, z, ry = 0, rx = 0) => {
    o.position.set(x, y, z);
    o.rotation.set(rx, ry, 0);
    g.add(o);
    return o;
  };
  at(wall(L, H, t, long), 0, H / 2, Wd / 2 - t);
  at(wall(L, H, t, long), 0, H / 2, -Wd / 2 + t, Math.PI);
  at(wall(Wd, H, t, short), L / 2 - t, H / 2, 0, Math.PI / 2);
  at(wall(Wd, H, t, short), -L / 2 + t, H / 2, 0, -Math.PI / 2);
  at(wall(L, Wd, t, dark), 0, 0, 0, 0, -Math.PI / 2);
  const lid = new THREE.Group();
  lid.position.set(0, H, -Wd / 2);
  const lt = wall(L, Wd, t, top);
  lt.rotation.x = -Math.PI / 2;
  lt.position.set(0, 0, Wd / 2);
  lid.add(lt);
  g.add(lid);
  const prod = mesh(m),
    dims = m.box.hi.map((v, a) => v - m.box.lo[a]),
    hold = new THREE.Group();
  {
    const ord = [0, 1, 2].sort((a, b) => dims[b] - dims[a]),
      ax = new THREE.Matrix4(),
      e = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)],
      M3 = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)];
    ax.makeBasis(e[ord[0]], e[ord[2]], e[ord[1]]).transpose();
    if (ax.determinant() < 0) ((ax.elements[2] *= -1), (ax.elements[6] *= -1), (ax.elements[10] *= -1));
    const c = new THREE.Group();
    prod.position.y = -prod.userData.h / 2;
    c.add(prod);
    c.setRotationFromMatrix(ax);
    hold.add(c);
  }
  hold.position.y = H / 2;
  g.add(hold);
  const fillC = { form: '#e9e3d6', waben: '#d8b98a', tpu: NEON, none: null }[PK.fill];
  if (fillC) {
    const f = new THREE.Mesh(
      new THREE.ExtrudeGeometry(
        (() => {
          const s = new THREE.Shape(),
            a = L / 2 - 2 * t,
            b = Wd / 2 - 2 * t,
            h1 = new THREE.Path();
          s.moveTo(-a, -b);
          s.lineTo(a, -b);
          s.lineTo(a, b);
          s.lineTo(-a, b);
          s.closePath();
          const q = a - (PK.pad / 1000) * 0.8,
            w = b - (PK.pad / 1000) * 0.8,
            rr = Math.min(q, w) * 0.3;
          h1.moveTo(-q + rr, -w);
          h1.lineTo(q - rr, -w);
          h1.quadraticCurveTo(q, -w, q, -w + rr);
          h1.lineTo(q, w - rr);
          h1.quadraticCurveTo(q, w, q - rr, w);
          h1.lineTo(-q + rr, w);
          h1.quadraticCurveTo(-q, w, -q, w - rr);
          h1.lineTo(-q, -w + rr);
          h1.quadraticCurveTo(-q, -w, -q + rr, -w);
          s.holes.push(h1);
          return s;
        })(),
        { depth: H * 0.55, bevelEnabled: false },
      ),
      new THREE.MeshStandardMaterial({ color: fillC, roughness: 0.9 }),
    );
    f.rotation.x = -Math.PI / 2;
    f.position.y = t;
    g.add(f);
  }
  g.scale.setScalar(k);
  g.position.copy(R.A.turn);
  g.rotation.y = 0.25;
  const sh = shadow(Math.hypot(L, Wd) * 0.62, 0.5);
  sh.position.copy(R.A.turn);
  sh.scale.setScalar(k);
  R.scene.add(g, sh);
  return { g, lid, hold, sh, k, H, y0: R.A.turn.y };
}
const ZUL = 100; // shock in g that small electronics usually survive
export async function openPack(api, id) {
  if (id && D.PROD.some((p) => p.id === id)) PK.id = id;
  const out = h('div', { style: 'display:grid;gap:14px' });
  let r = null,
    tk = 0;
  const upd = async (re = true) => {
    const t = ++tk,
      m = await model(PK.id),
      c = D.cost(PK.id),
      sz = m.box.hi.map((v, i) => v - m.box.lo[i]);
    r = pack(sz, c ? c.gr : m.vol * 1.2, PK);
    if (t !== tk) return;
    if (re) {
      if (unP) unP();
      clear(PG && PG.g);
      clear(PG && PG.sh);
      PG = await buildBox(api, r, m);
      if (t !== tk) return;
      PG.lid.rotation.x = -1.95;
      PG.hold.position.y = PG.H * 1.75;
    }
    out.replaceChildren(
      h(
        'div.stats',
        {},
        stat('Box inside', r.I.join(' × '), 'mm'),
        stat('Cost per unit', eur(r.sum)),
        stat('Shipping weight', nf(r.gross) + ' g'),
      ),
      h('div.acts', {}, btn('Pack', close_, 'neon'), btn('Drop test 80 cm', drop_)),
      res,
    );
  };
  const res = h('div', { style: 'display:grid;gap:14px' });
  const close_ = () =>
    new Promise((ok) => {
      res.replaceChildren();
      const t0 = performance.now(),
        p = PG;
      if (unP) unP();
      unP = animate(() => {
        const t = (performance.now() - t0) / 1000,
          e = (x) => {
            x = Math.max(0, Math.min(1, x));
            return x * x * (3 - 2 * x);
          };
        p.hold.position.y = p.H * (1.75 - 1.23 * e(t / 1.2));
        p.lid.rotation.x = -1.95 * (1 - e((t - 1.1) / 1));
        if (t > 2.2) {
          ok();
          return false;
        }
      });
    });
  const drop_ = async () => {
    if (PG.lid.rotation.x < -0.01) await close_();
    const p = PG,
      H = 0.38,
      t0 = performance.now(),
      T_ = Math.sqrt((2 * H) / 9.81) * 2.2,
      e = 0.28;
    let done = 0;
    if (unP) unP();
    unP = animate(() => {
      let t = (performance.now() - t0) / 1000 - 0.5,
        y = 0,
        a = 0;
      if (t < -0.0) y = H * Math.min(1, (t + 0.5) * 2.2);
      else if (t < T_) {
        y = H * (1 - (t / T_) ** 2);
        a = (0.1 * t) / T_;
      } else {
        let u = t - T_,
          h0 = H * e * e,
          d = 2 * T_ * e,
          n = 0;
        while (u > d && n < 4) {
          u -= d;
          h0 *= e * e;
          d *= e;
          n++;
        }
        y = n < 4 ? h0 * (1 - ((2 * u) / d - 1) ** 2) : 0;
        a = 0.1 * Math.max(0, 1 - (t - T_) * 4);
        if (!done) {
          done = 1;
          const ok = r.g <= ZUL ? 1 : 0;
          res.replaceChildren(
            h(
              'div.note.' + (ok ? 'ok' : 'err'),
              {},
              h('b', {}, ok ? 'Survives the drop' : 'Padding too hard'),
              `${nf(r.g)} g on the product, about ${ZUL} g allowed (guide value for small electronics). Braking distance ${nf(r.stop, 1)} mm. ${ok ? '' : 'Choose more padding or a different insert.'}`,
            ),
          );
          res.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }
        if (t > T_ + 1.2) {
          p.g.position.y = p.y0;
          p.g.rotation.z = 0;
          return false;
        }
      }
      p.g.position.y = p.y0 + y;
      p.g.rotation.z = a;
    });
  };
  const opt = () => {
    const tick = (fn) => (v) => {
      fn(v);
      upd();
    };
    return [
      h(
        'label.fld',
        {},
        'Product',
        sel(
          D.PROD.map((p) => [p.id, p.t]),
          PK.id,
          tick((v) => {
            PK.id = v;
          }),
          'Product',
        ),
      ),
      seg(
        [
          ['accent', 'Accent'],
          ['black', 'Black'],
          ['white', 'White'],
        ],
        PK.col,
        tick((v) => {
          PK.col = v;
        }),
      ),
      seg(
        [
          ['voll', 'Full colour'],
          ['logo', 'Logo only'],
          ['ohne', 'No print'],
        ],
        PK.print,
        tick((v) => {
          PK.print = v;
        }),
      ),
      h(
        'div.two',
        {},
        h(
          'label.fld',
          {},
          'Board',
          sel(
            Object.entries(BOARD).map(([k, v]) => [k, v.n]),
            PK.board,
            tick((v) => {
              PK.board = v;
            }),
            'Board',
          ),
        ),
        h(
          'label.fld',
          {},
          'Insert',
          sel(
            Object.entries(FILL).map(([k, v]) => [k, v.n]),
            PK.fill,
            tick((v) => {
              PK.fill = v;
            }),
            'Insert',
          ),
        ),
      ),
      slider(
        'Padding',
        5,
        40,
        1,
        PK.pad,
        (v) => v + ' mm',
        (v, e) => {
          PK.pad = v;
          if (e) upd();
        },
      ),
      out,
    ];
  };
  const cost_ = () =>
    r
      ? [
          slider(
            'Run size',
            10,
            2000,
            10,
            PK.qty,
            (v) => v + ' units',
            (v, e) => {
              PK.qty = v;
              if (e) upd(false).then(() => pan.redo());
            },
          ),
          rows([...r.parts.map(([a, b, c]) => [a, eur(c), b]), ['Total per unit', eur(r.sum)]]),
          rows([
            ['Stacking', r.stack + ' boxes high'],
            ['On a Euro pallet', nf(r.perPallet) + ' units'],
            ['Shipping', r.ship ? `${r.ship[0]}, ${eur(r.ship[3])}` : 'Oversize'],
          ]),
          h('p.dim', {}, 'Material and postage prices are guide values. Check them before ordering.'),
        ]
      : [];
  await upd();
  const pan = api.panel({
    title: 'Packaging',
    sub: 'Design it, cost it, drop it',
    tabs: [
      ['Box', opt],
      ['Items & cost', cost_],
    ],
    close: () => {
      if (unP) unP();
      clear(PG && PG.g);
      clear(PG && PG.sh);
      PG = null;
    },
  });
}
// Project plan on the whiteboard
export async function openPlan(api, tab) {
  if (tab && SC.BOARDTABS.some((t) => t[0] === tab)) SC.board.tab = tab;
  const redraw = () => SC.redraw('disp_plan');
  redraw();
  const name = (id) => D.all().find((p) => p.id === id);
  const list = () => [
    h('p.dim', {}, 'Tap a tab or a bar on the board.'),
    h(
      'div.seg',
      { style: 'flex-wrap:wrap' },
      SC.BOARDTABS.map(([k, t]) =>
        h(
          'button',
          {
            type: 'button',
            'aria-pressed': SC.board.tab === k,
            onclick: () => {
              SC.board.tab = k;
              redraw();
              openPlan(api);
            },
          },
          t,
        ),
      ),
    ),
    SC.board.tab === 'offen'
      ? h(
          'div.list',
          {},
          D.openNeeds().map((n) =>
            h(
              'div.item',
              {},
              h('div', {}, h('b', {}, n.t), h('small', {}, n.p.t)),
              btn(
                'Done',
                () => {
                  D.setNeed(n.id, true);
                  openPlan(api);
                },
                'sm',
              ),
            ),
          ),
        )
      : h(
          'div.list',
          {},
          SC.boardList().map((p) =>
            h(
              'button.item',
              { type: 'button', onclick: () => edit(p.id) },
              h(
                'div',
                {},
                h('b', {}, p.t),
                h('small', {}, `Week ${D.kw(D.plan(p.id).start)} to week ${D.kw(D.plan(p.id).start + D.plan(p.id).w)}`),
              ),
              h('em', {}, D.PHASES[D.plan(p.id).ph] || 'done'),
            ),
          ),
        ),
  ];
  const edit = (id) => {
    const p = name(id),
      q = D.plan(id);
    api.panel({
      title: p.t,
      sub: 'Schedule and status',
      tabs: [
        [
          '',
          () => [
            phases(p),
            slider(
              'Start',
              -4,
              14,
              1,
              q.start,
              (v) => 'Week ' + D.kw(v),
              (v, e) => {
                if (e) D.setPlan(id, { start: v });
              },
            ),
            slider(
              'Duration',
              1,
              16,
              1,
              q.w,
              (v) => v + (v === 1 ? ' week' : ' weeks'),
              (v, e) => {
                if (e) D.setPlan(id, { w: v });
              },
            ),
            p.need ? h('h3', {}, 'Still to do') : null,
            p.need ? needs(p) : null,
            btn('Back to the list', () => openPlan(api)),
          ],
        ],
      ],
    });
  };
  api.extra.planTap = (hit) => {
    if (!hit || !hit.uv) return;
    const u = hit.uv.x,
      v = 1 - hit.uv.y;
    if (v < 0.1) {
      const t = SC.board.tabs.find((q) => u >= q[1] && u <= q[2]);
      if (t) {
        SC.board.tab = t[0];
        redraw();
        openPlan(api);
      }
      return;
    }
    const [y0, rh, ids] = SC.board.rows;
    if (SC.board.tab !== 'offen' && ids) {
      const i = Math.floor((v - y0) / rh);
      if (ids[i]) edit(ids[i]);
    }
  };
  api.extra.planEdit = edit;
  api.panel({
    title: 'Project plan',
    sub: 'The dates are a suggestion, change them here',
    tabs: [['', () => [btn('View the board large', () => api.board('disp_plan'), 'pri'), ...list()]]],
    close: () => {},
  });
}
// Flipchart: the numbers come from config.js > comparison
export async function openFlip(api) {
  const c = D.compare();
  api.panel({
    title: 'With and without AI',
    sub: 'What development costs, per product',
    tabs: [
      [
        '',
        () => [
          h(
            'div.stats.c2',
            {},
            stat('Saved per product', eur(c.costBefore - c.costAfter, 0)),
            stat('Your hours with AI', nf(c.after) + ' h'),
          ),
          h(
            'div.acts',
            {},
            btn('View the flipchart large', () => api.board('disp_flip'), 'pri'),
            btn('Cost per part', () => api.board('disp_tv')),
          ),
          h('h3', {}, 'Without AI'),
          rows([
            ...c.steps.map(([n, x]) => [n, nf(x) + ' h']),
            ['Total', eur(c.costBefore, 0), `${nf(c.before)} h at ${eur(c.rate, 0)}`],
          ]),
          h('h3', {}, 'With AI'),
          rows([['Total', eur(c.costAfter, 0), `${nf(c.after)} h plus the AI subscription`]]),
          h('p.dim', {}, 'These are example numbers. Enter your own in config.js under comparison.'),
        ],
      ],
    ],
  });
}
// Manufacturers and numbers
const MK = { id: D.PROD[0].id, qty: 50, mat: 'PA12 (SLS)', to: '' };
const SHOPS = [
  ['Craftcloud', 'Price comparison of many print services', 'https://craftcloud3d.com/'],
  ['Xometry', 'Printing, milling, injection moulding', 'https://xometry.eu/en/'],
  ['JLC3DP', '3D printing from China', 'https://jlc3dp.com/'],
  ['Protolabs', 'Injection moulding and prototypes', 'https://www.protolabs.com/'],
];
export async function openMake(api, id, qty) {
  const m = await import('./p_fertiger.js');
  m.setZahlen(zahlenTab);
  return m.openFertiger(api, id, qty);
}
const zahlenTab = (api) => [
  btn('View the numbers large', () => api.board('disp_tv'), 'pri'),
  h('h3', {}, 'Manufacturing cost per product'),
  h(
    'div.list',
    {},
    D.PROD.map((p) => {
      const c = D.cost(p.id);
      return h(
        'button.item',
        { type: 'button', onclick: () => api.go('shelf', p.id) },
        h('div', {}, h('b', {}, p.t), h('small', {}, D.PHASES[D.plan(p.id).ph] || 'done')),
        h('em', {}, c ? eur(c.hk) : ''),
      );
    }),
  ),
];
export async function openAnfrage(api, id, qty) {
  if (id && D.PROD.some((p) => p.id === id)) MK.id = id;
  if (+qty) MK.qty = +qty;
  const spec = async () => {
    const p = D.find(MK.id),
      m = await model(MK.id),
      sz = m.box.hi.map((v, i) => nf(v - m.box.lo[i], 1)).join(' x ');
    return {
      p,
      m,
      s: `Request for quote: ${p.t}\n\nHello,\n\nplease send a quote for the following part:\n\nPart: ${p.t} (${m.parts.length} pieces)\nDimensions: ${sz} mm\nVolume: ${nf(m.vol, 1)} cm³\nProcess and material: ${MK.mat}\nQuantity: ${MK.qty}\nTolerance: ±0.2 mm, fits ±0.1 mm\nFinish: ${/SLS|MJF/.test(MK.mat) ? 'dyed black, bead blasted' : 'to be agreed'}\n\nPlease state unit price, lead time and minimum order quantity. The STL file is attached.\n\nBest regards\n${CONFIG.name}\n`,
    };
  };
  const st = async () => {
    const { p, m } = await spec();
    api.save(`${p.id}-manufacturing.stl`, writeSTL(m.parts), 'model/stl');
  };
  const send = async () => {
    const { p, s } = await spec(),
      mcp = await api.use('mcp');
    try {
      if (!mcp) throw 0;
      await (
        await mcp.server('Gmail')
      ).create_draft({ ...(MK.to ? { to: [MK.to] } : {}), subject: `Request for quote: ${p.t}, ${MK.qty} units`, body: s });
      toast('Draft is in Gmail. Remember to attach the STL.');
    } catch {
      try {
        await navigator.clipboard.writeText(s);
        toast('Gmail did not work. The request has been copied.');
      } catch {
        api.save(`${p.id}-request.txt`, s, 'text/plain');
      }
    }
  };
  const A = () => {
    const c = D.cost(MK.id);
    return [
      h(
        'label.fld',
        {},
        'Product',
        sel(
          D.PROD.map((p) => [p.id, p.t]),
          MK.id,
          (v) => {
            MK.id = v;
            pan.redo();
          },
          'Product',
        ),
      ),
      h(
        'label.fld',
        {},
        'Process and material',
        sel(
          ['PA12 (SLS)', 'PA12 (MJF)', 'TPU 90A (SLS)', 'PETG (FDM)', 'ABS (injection moulding)', 'Aluminium 6061 (CNC)'].map(
            (x) => [x, x],
          ),
          MK.mat,
          (v) => {
            MK.mat = v;
          },
          'Material',
        ),
      ),
      slider(
        'Quantity',
        1,
        1000,
        1,
        MK.qty,
        (v) => v + ' units',
        (v) => {
          MK.qty = v;
        },
      ),
      h(
        'label.fld',
        {},
        'Manufacturer email',
        (() => {
          const i = h('input.txt', { type: 'email', placeholder: 'name@example.com', autocomplete: 'off' });
          i.value = MK.to;
          i.onchange = () => {
            MK.to = i.value.trim();
          };
          return i;
        })(),
      ),
      h('div.acts', {}, btn('Draft in Gmail', send, 'neon'), btn('Save STL', st)),
      h(
        'p.dim',
        {},
        `Nothing is sent, you check the draft yourself.${c ? ` Printed in-house, one unit costs ${eur(c.hk)}.` : ''}`,
      ),
      h('h3', {}, 'Upload directly'),
      h(
        'div.list',
        {},
        SHOPS.map(([n, t, l]) =>
          h(
            'a.item',
            { href: l, target: '_blank', rel: 'noopener', style: 'text-decoration:none;color:inherit' },
            h('div', {}, h('b', {}, n), h('small', {}, t)),
          ),
        ),
      ),
    ];
  };
  const pan = api.panel({ title: 'Request to manufacturers', sub: 'From prototype to series', tabs: [['', A]] });
}
const field = (l, v, on, area) =>
  h(
    'label.fld',
    {},
    l,
    (() => {
      const i = h(
        area ? 'textarea.txt' : 'input.txt',
        area ? { rows: '3', maxlength: '600' } : { type: 'text', maxlength: '120' },
      );
      i.value = v;
      i.onchange = () => on(i.value.trim());
      return i;
    })(),
  );
function newProj(api) {
  const q = { t: '', d: '' };
  api.panel({
    title: 'New project',
    sub: `Or tell ${CONFIG.assistant.name} what you are planning`,
    tabs: [
      [
        '',
        () => [
          field('Name', '', (v) => {
            q.t = v;
          }),
          field(
            'What is it about?',
            '',
            (v) => {
              q.d = v;
            },
            1,
          ),
          btn(
            'Create',
            () => {
              if (!q.t) {
                toast('Please enter a name.');
                return;
              }
              openOwn(api, D.addProj(q.t, q.d));
            },
            'neon',
          ),
          btn('Back', () => openProj(api)),
        ],
      ],
    ],
  });
}
export function openOwn(api, id) {
  const p = D.find(id);
  if (!p || !p.own) return openProj(api);
  let nu = '',
    sure = 0;
  const del = btn('Delete project', () => {
    if (!sure) {
      sure = 1;
      del.textContent = 'Really delete?';
      return;
    }
    D.dropProj(id);
    openProj(api);
  });
  const pan = api.panel({
    title: p.t,
    sub: 'Your project',
    tabs: [
      [
        'Status',
        () => {
          const p = D.find(id);
          return p
            ? [
                p.d ? h('p', {}, p.d) : null,
                phases(p),
                h('h3', {}, 'Still to do'),
                p.need.length ? needs(p) : h('p.dim', {}, 'No items yet.'),
                field('New item', '', (v) => {
                  nu = v;
                }),
                btn('Add', () => {
                  if (nu) {
                    D.addNeeds(id, [nu]);
                    nu = '';
                    pan.redo();
                  }
                }),
                btn('Back to the list', () => openProj(api)),
              ]
            : [];
        },
      ],
      ['Record', () => akteTab(api, id)],
      [
        'Notes',
        () => {
          const p = D.find(id);
          return p
            ? [
                ...p.notes.map((n) => h('div.note', {}, n)),
                p.notes.length ? null : h('p.dim', {}, `${CONFIG.assistant.name} notes down here what you discuss.`),
                field('Description', p.d, (v) => D.editProj(id, { d: v }), 1),
                del,
              ]
            : [];
        },
      ],
    ],
  });
}
export async function openProj(api, t) {
  api.panel({
    title: 'Open projects',
    sub: 'Production phases and what is still to do',
    tab: t === 'needs' ? 1 : 0,
    tabs: [
      [
        'Projects',
        () => [
          btn('View the board large', () => api.board('disp_board'), 'pri'),
          btn('New project', () => newProj(api), 'neon'),
          h(
            'div.list',
            {},
            D.all().map((p) =>
              h(
                'button.item',
                {
                  type: 'button',
                  onclick: () =>
                    p.own ? openOwn(api, p.id) : p.bom ? api.go({ robo: 'tele', scout: 'scout' }[p.id]) : api.go('shelf', p.id),
                },
                h(
                  'div',
                  {},
                  h('b', {}, p.t),
                  h('small', {}, D.PHASES[D.plan(p.id).ph] || 'done'),
                  h(
                    'div.ph',
                    { style: 'margin-top:6px' },
                    D.PHASES.map((_, i) => h('i', { class: i < D.plan(p.id).ph ? 'on' : i === D.plan(p.id).ph ? 'cur' : '' })),
                  ),
                ),
              ),
            ),
          ),
        ],
      ],
      [
        'To do',
        () => [
          h(
            'div.list',
            {},
            D.openNeeds().map((n) =>
              h(
                'div.item',
                {},
                h('div', {}, h('b', {}, n.t), h('small', {}, n.p.t)),
                btn(
                  'Done',
                  () => {
                    D.setNeed(n.id, true);
                    openProj(api);
                  },
                  'sm',
                ),
              ),
            ),
          ),
        ],
      ],
      ['Records', () => akten(api)],
    ],
  });
}
// Robots
let walk = null;
export async function openBot(api, id) {
  const p = D.find(id),
    n = api.R.lab.nodes;
  api.panel({
    title: p.t,
    sub: { scout: 'Four-legged robot with a camera', robo: 'Drives by itself, camera on top' }[id],
    tabs: [
      [
        'Overview',
        () => [
          h('h3', {}, 'Product maturity'),
          phases(p),
          h('div.stats.c2', {}, stat('Parts', p.bom.length), stat('Material cost', eur(D.botCost(p), 0), 'estimate')),
          h('h3', {}, 'Still to do'),
          needs(p),
        ],
      ],
      [{ scout: 'Walk', robo: 'Drive' }[id], () => (id === 'scout' ? scout(api) : drive(api))],
      [
        'Parts',
        () => [
          rows([...p.bom.map(([a, b]) => [a, eur(b, 0)]), ['Total', eur(D.botCost(p), 0)]]),
          h('p.dim', {}, 'Prices are estimates for a single unit.'),
        ],
      ],
    ],
    close: () => {
      if (walk) {
        walk();
        walk = null;
      }
      for (const k of ['scout', 'tele']) {
        const g = n[k];
        if (g) {
          g.position.copy(g.userData.home);
          g.rotation.y = 0;
        }
      }
      for (let i = 0; i < 4; i++) for (const k of ['sc_h', 'sc_k']) if (n[k + i]) n[k + i].rotation.x = 0;
      wake(3);
    },
  });
}
function pad(on) {
  const S = { f: 0, t: 0 },
    b = (t, f, r, l) => {
      const e = h('button', { type: 'button', 'aria-label': l }, t);
      e.onpointerdown = (x) => {
        x.preventDefault();
        S.f = f;
        S.t = r;
        on(S);
      };
      e.onpointerup =
        e.onpointerleave =
        e.onpointercancel =
          () => {
            S.f = S.t = 0;
            on(S);
          };
      return e;
    };
  return h(
    'div.pad',
    {},
    h('span'),
    b('▲', 1, 0, 'forward'),
    h('span'),
    b('◀', 0, 1, 'left'),
    b('▼', -1, 0, 'back'),
    b('▶', 0, -1, 'right'),
  );
}
function mover(api, node, spd, step, fwd) {
  const g = api.R.lab.nodes[node];
  let v = 0,
    w = 0,
    S = { f: 0, t: 0 },
    auto = 0,
    ph = 0;
  if (walk) walk();
  walk = animate((dt) => {
    if (W.name !== 'lab' || !g) return;
    if (auto) {
      auto += dt;
      const c = auto % 12;
      S = { f: c < 11 ? 0.8 : 0, t: c > 2 && c < 5 ? 0.75 : c > 7 && c < 10 ? 0.75 : 0 };
    }
    v += (S.f * spd - v) * Math.min(1, dt * 4);
    w += (S.t * 1.5 - w) * Math.min(1, dt * 6);
    g.rotation.y += w * dt;
    const a = g.rotation.y + fwd,
      x = g.position.x + Math.sin(a) * v * dt,
      z = g.position.z + Math.cos(a) * v * dt,
      ok = x > -3.6 && x < 2.2 && z > -2.2 && z < 3.1 && Math.hypot(x, z - 0.1) > 0.85;
    if (ok) {
      g.position.x = x;
      g.position.z = z;
    } else {
      v *= 0.3;
      if (auto) w += (1.6 - w) * Math.min(1, dt * 8);
    }
    ph += (Math.abs(v) + Math.abs(w) * 0.25) * dt;
    step(ph, Math.min(1, ((Math.abs(v) + Math.abs(w) * 0.3) / spd) * 1.5), v, dt, w);
  });
  return {
    set: (s) => {
      auto = 0;
      S = s;
    },
    auto: () => {
      auto = auto ? 0 : 0.01;
      if (!auto) S = { f: 0, t: 0 };
      return !!auto;
    },
  };
}
const follow = (api, k, o, lens) => {
  const g = api.R.lab.nodes[k],
    c = g.position.clone();
  c.y += 0.45;
  view(c.clone().add(B(...o)), c, lens);
};
function scout(api) {
  const n = api.R.lab.nodes,
    m = mover(api, 'scout', 0.55, (p, a, v, dt, w) => dogStep(n, v, w, dt), SCF),
    b = btn(
      'Walk on its own',
      () => {
        b.textContent = m.auto() ? 'Stop' : 'Walk on its own';
      },
      'neon',
    );
  return [
    h('p.dim', {}, 'Hold the arrows to steer.'),
    pad(m.set),
    b,
    btn('Follow with camera', () => follow(api, 'scout', [1.5, -1.6, 0.6], 30)),
  ];
}
export const SCF = DOG.yaw; // heading of the walking robot in the room
function drive(api) {
  const g = api.R.lab.nodes;
  const m = mover(api, 'tele', 0.8, (p, a, v, dt, w) => teleStep(g, v, w, dt), TELE.yaw),
    b = btn(
      'Drive a lap',
      () => {
        b.textContent = m.auto() ? 'Stop' : 'Drive a lap';
      },
      'neon',
    );
  return [
    h('p.dim', {}, 'Hold the arrows to drive.'),
    pad(m.set),
    b,
    h(
      'div.acts',
      {},
      btn('Follow with camera', () => follow(api, 'tele', [1.6, -1.9, 0.7], 30)),
    ),
  ];
}
