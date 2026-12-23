// Test rigs: strength analysis (FEM), tensile and bending test to failure
import { THREE, animate, wake } from './world.js';
import { h, nf, btn, seg, slider, stat, sel, bar, run, chart, rows, toast } from './ui.js';
import { model, mesh, stressMesh, clear } from './things.js';
import { MAT, tensile, bending } from '../core/materials.js';
import { CASES, verdict } from '../core/fem.js';
import { printable } from './p_print.js';
import * as D from './data.js';
import { eintrag } from './akte.js';
import * as SC from './screens.js';
import { NEON } from './brand.js';
const matSel = (v, f, keys) =>
    sel(
      (keys || Object.keys(MAT)).map((k) => [k, MAT[k].n]),
      v,
      f,
      'Material',
    ),
  PR = ['TPU', 'PETG', 'PLA', 'ABS', 'PACF', 'PA12'];
const T = { id: D.PROD[0].id, kind: 'druck', F: 500, mat: 'PETG', infill: 15, N: 48, r: null, g: null };
function dropT() {
  clear(T.g);
  T.g = null;
}
const kgN = (F) => `${nf(F)} N (${nf(F / 9.81, F < 100 ? 1 : 0)} kg)`;
const verdictUI = (r, mat, F) => {
  const v = r.v,
    c = v.sf >= 2 ? 'ok' : v.sf >= 1 ? 'warn' : 'err';
  return [
    h(
      'div.note.' + c,
      {},
      h('b', {}, v.sf >= 2 ? 'Holds, with reserve' : v.sf >= 1 ? 'Holds, but only just' : 'Does not hold'),
      `Safety factor ${nf(v.sf, 1)}. ${v.mode === 'layers' ? 'First the layers split' : v.mode === 'yield' ? 'First it bends for good' : 'First it stays deformed'} at ${kgN(v.Fy)}.`,
    ),
    h(
      'div.stats',
      {},
      stat('Deflection', nf(r.umax, r.umax < 1 ? 2 : 1) + ' mm'),
      stat('Stress', nf(r.s99, 1) + ' MPa', 'limit ' + nf(MAT[mat].sy)),
      stat('Breaks at', nf(v.Fb / 9.81) + ' kg'),
    ),
    (() => {
      const b = btn('Save result to project log', () => {
        eintrag(T.id, {
          k: 'test',
          ok: v.sf >= 1,
          txt: `${CASES[T.kind].n} with ${kgN(F)}, ${MAT[mat].n}, ${T.infill}% infill: safety factor ${nf(v.sf, 1)}, deflection ${nf(r.umax, 1)} mm`,
        });
        b.disabled = true;
        b.textContent = 'Saved to project log';
      });
      return b;
    })(),
  ];
};
const heat = () =>
  h(
    'div',
    {},
    h('div', {
      style: 'height:12px;border-radius:6px;background:linear-gradient(90deg,#2454be,#2ca0be,#78c85a,#f5cd3c,#e63c28)',
    }),
    h(
      'div',
      { style: 'display:flex;justify-content:space-between', class: 'dim' },
      h('span', {}, 'Low stress'),
      h('span', {}, 'Limit'),
    ),
  );
export async function openUtm(api, id) {
  // Robots have no STL model, so they cannot be tested
  const parts = printable().filter((p) => !D.BOTS.some((q) => q.id === p.id)),
    next = parts.find((p) => p.id === id) || (!parts.some((p) => p.id === T.id) && parts[0]);
  if (next || !T.picked) {
    const p = next || parts.find((q) => q.id === T.id);
    T.id = p.id;
    T.mat = MAT[p.mat] ? p.mat : 'PETG';
    T.picked = true;
  }
  const R = api.R.studio,
    res = h('div', { style: 'display:grid;gap:14px' }),
    pb = bar();
  let tok = 0,
    unanim = null;
  const hd = R.nodes.utm_head;
  const place = (g, m) => {
    const s = Math.min(1, 0.26 / (g.userData.r * 2), 0.3 / g.userData.h);
    g.scale.setScalar(s);
    g.position.copy(R.A.utmBase);
    R.scene.add(g);
    if (hd) {
      const top = R.A.utmBase.y + g.userData.h * s;
      hd.userData.top = top;
      hd.position.y = hd.userData.home.y + Math.max(-0.33, top - R.A.utm_head.y + 0.012);
    }
    wake(3);
    return s;
  };
  const showM = async () => {
    const t = ++tok;
    try {
      const m = await model(T.id);
      if (t !== tok) return;
      dropT();
      T.g = mesh(m);
      place(T.g, m);
    } catch (e) {
      toast(e.message);
    }
  };
  const go = async () => {
    b.disabled = true;
    res.replaceChildren();
    pb.set(0.02, 'Building mesh');
    try {
      const m = await model(T.id);
      const r = await run(
        'fem',
        {
          parts: m.parts.map((q) => ({ pos: q.pos, idx: q.idx })),
          N: T.N,
          mat: T.mat,
          infill: T.infill,
          wall: 1.26,
          kind: T.kind,
          F: T.F,
        },
        (p, t) => pb.set(p, t),
      );
      pb.set(null);
      const sz = Math.max(...m.box.hi.map((v, i) => v - m.box.lo[i]));
      if (!isFinite(r.umax) || r.umax > sz * 3) throw new Error('The parts do not connect in the coarse mesh. Choose "Fine".');
      dropT();
      const g = (T.g = stressMesh(m, r, MAT[T.mat].sy)),
        s = place(g, m),
        k = Math.min(60, Math.max(1, (sz * 0.08) / Math.max(r.umax, 1e-3)));
      let vis = k,
        t0 = performance.now();
      if (unanim) unanim();
      let y0 = hd ? hd.position.y : 0;
      unanim = animate(() => {
        if (T.g !== g) return false;
        const a = Math.min(1, (performance.now() - t0) / 1600),
          q = 1 - (1 - a) ** 3;
        g.userData.def(vis * q);
        if (hd && T.kind !== 'zug') hd.position.y = y0 - ((r.umax * vis * q) / 1000) * s - 0.008 * q;
        if (a >= 1) return false;
      });
      res.replaceChildren(
        ...verdictUI(r, T.mat, T.F),
        heat(),
        slider(
          'Deflection magnified',
          1,
          Math.max(2, Math.round(k * 2)),
          1,
          Math.round(k),
          (v) => v + '×',
          (v) => {
            vis = v;
            g.userData.def(v);
          },
        ),
        h('p.dim', {}, `${nf(r.ne)} elements, ${nf(r.h, 1)} mm each. Calculated as one bonded unit.`),
      );
    } catch (e) {
      pb.set(null);
      res.replaceChildren(h('div.note.err', {}, e.message));
    }
    b.disabled = false;
  };
  const b = btn('Run test', go, 'pri'),
    mw = h(
      'label.fld',
      {},
      'Material',
      matSel(
        T.mat,
        (v) => {
          T.mat = v;
        },
        PR,
      ),
    );
  await showM();
  api.panel({
    title: 'Load test',
    sub: 'Real strength analysis on the 3D model',
    close: () => {
      tok++;
      if (unanim) unanim();
      dropT();
      if (hd) hd.position.copy(hd.userData.home);
      wake(3);
    },
    tabs: [
      [
        'Test',
        () => [
          h(
            'label.fld',
            {},
            'Part',
            sel(
              parts.map((p) => [p.id, p.t]),
              T.id,
              (v) => {
                openUtm(api, v);
              },
              'Part',
            ),
          ),
          h(
            'div',
            {},
            seg(
              Object.entries(CASES).map(([k, c]) => [k, c.n]),
              T.kind,
              (v) => {
                T.kind = v;
                d.textContent = CASES[v].d;
              },
            ),
          ),
          d,
          slider('Force', 10, 3000, 10, T.F, kgN, (v) => {
            T.F = v;
          }),
          mw,
          slider(
            'Infill',
            0,
            100,
            5,
            T.infill,
            (v) => v + '%',
            (v) => {
              T.infill = v;
            },
          ),
          seg(
            [
              [48, 'Fast'],
              [72, 'Fine'],
            ],
            T.N,
            (v) => {
              T.N = v;
            },
          ),
          b,
          pb,
          res,
        ],
      ],
    ],
  });
}
const d = h('p.dim', {}, CASES.druck.d);
// Material test
const M = { mat: 'PETG', art: 'zug', dir: 'XY', g: null };
function bone(mat) {
  const L = 0.15,
    N = 60,
    S = 24,
    m = new THREE.MeshStandardMaterial({
      color: MAT[mat].col,
      roughness: MAT[mat].cls === 'metall' ? 0.3 : 0.5,
      metalness: MAT[mat].cls === 'metall' ? 0.9 : 0,
      transparent: mat === 'GLAS',
      opacity: mat === 'GLAS' ? 0.55 : 1,
    }),
    mk = () => {
      const g = new THREE.BufferGeometry(),
        idx = [];
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * S * 3), 3));
      for (let i = 0; i < N; i++)
        for (let j = 0; j < S; j++) {
          const a = i * S + j,
            b = i * S + ((j + 1) % S);
          idx.push(a, a + S, b, b, a + S, b + S);
        }
      g.setIndex(idx);
      return new THREE.Mesh(g, m);
    },
    A = mk(),
    C = mk(),
    g = new THREE.Group();
  g.add(A, C);
  const w0 = (y) => {
    const a = Math.abs(y - 0.5) * L;
    return a < 0.03 ? 0.005 : a > 0.05 ? 0.01 : 0.005 + (0.005 * (1 - Math.cos(((a - 0.03) / 0.02) * Math.PI))) / 2;
  };
  g.userData.set = (e, neck, gap, soft) => {
    const st = (y) => {
        const a = Math.abs(y - 0.5) * L;
        return a < 0.034 ? 1 : 0;
      },
      ys = [0];
    for (let i = 1; i <= N * 2; i++) {
      const y = (i - 0.5) / (N * 2),
        loc = neck > 0 ? Math.exp(-((((y - 0.5) * L) / 0.008) ** 2)) : 0;
      ys.push(ys[i - 1] + (L / (N * 2)) * (1 + (st(y) ? e * (neck > 0 ? 0.35 + 3 * loc : 1) : 0)));
    }
    [A, C].forEach((me, h_) => {
      const p = me.geometry.attributes.position;
      for (let i = 0; i <= N; i++) {
        const k = h_ ? N + i : i,
          y = k / (N * 2),
          loc = neck > 0 ? Math.exp(-((((y - 0.5) * L) / 0.008) ** 2)) : 0,
          s = st(y) ? (1 / Math.sqrt(1 + e * (soft ? 1 : 0.4))) * (1 - 0.55 * neck * loc) : 1,
          w = w0(y) * s,
          t = 0.002 * s,
          end = (h_ ? i === 0 : i === N) && gap > 0,
          r = 0.0011 * s;
        for (let j = 0; j < S; j++) {
          const a = (j / S) * 2 * Math.PI,
            q = 4,
            c = Math.cos(a),
            z = Math.sin(a),
            f = (Math.abs(c) ** q + Math.abs(z) ** q) ** (-1 / q);
          p.setXYZ(i * S + j, z * f * t, ys[k] + (h_ ? gap : 0) + (end ? Math.sin(a * 3 + h_) * 0.0009 : 0), c * f * w);
        }
      }
      p.needsUpdate = true;
      me.geometry.computeVertexNormals();
      me.geometry.computeBoundingSphere();
    });
    wake();
    return ys[N * 2] - L;
  };
  return g;
}
function bar3(mat) {
  const L = 0.16,
    N = 60,
    S = 20,
    g = new THREE.Group(),
    m = new THREE.MeshStandardMaterial({ color: MAT[mat].col, roughness: 0.45, metalness: MAT[mat].cls === 'metall' ? 0.9 : 0 }),
    st = new THREE.MeshStandardMaterial({ color: '#aeb5ba', metalness: 1, roughness: 0.25 }),
    mk = () => {
      const q = new THREE.BufferGeometry(),
        idx = [];
      q.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * S * 3), 3));
      for (let i = 0; i < N; i++)
        for (let j = 0; j < S; j++) {
          const a = i * S + j,
            b = i * S + ((j + 1) % S);
          idx.push(a, b, a + S, b, b + S, a + S);
        }
      q.setIndex(idx);
      return new THREE.Mesh(q, m);
    },
    A = mk(),
    C = mk();
  g.add(A, C);
  const rol = (z, y) => {
      const q = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.03, 8, 24), st);
      q.rotation.z = Math.PI / 2;
      q.position.set(0, y, z);
      g.add(q);
      return q;
    },
    y0 = 0.05;
  for (const s of [-1, 1]) {
    rol(s * 0.064, y0 - 0.009);
    const p = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, y0 - 0.012, 6, 20), st);
    p.position.set(0, (y0 - 0.012) / 2, s * 0.064);
    g.add(p);
  }
  const top = rol(0, y0 + 0.009),
    stem = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.09, 6, 20), st);
  g.add(stem);
  g.userData.set = (w, broken) => {
    const a = 0.064;
    const f = (z) => {
      const q = Math.abs(z);
      return q < a ? -w * (1 - 1.5 * (q / a) ** 2 + 0.5 * (q / a) ** 3) : (w * 1.5 * (q - a)) / a;
    };
    [A, C].forEach((me, h_) => {
      const p = me.geometry.attributes.position;
      for (let i = 0; i <= N; i++) {
        const z = ((h_ ? i / N : i / N - 1) * L) / 2,
          y = broken ? -w * 1.1 * (1 - Math.abs(z) / a) - 0.004 * broken : f(z);
        for (let j = 0; j < S; j++) {
          const t = (j / S) * 2 * Math.PI,
            c = Math.cos(t),
            q = Math.sin(t),
            k = (c ** 4 + q ** 4) ** -0.25;
          p.setXYZ(i * S + j, c * k * 0.01, y0 + y + q * k * 0.004, z + (broken ? (h_ ? 1 : -1) * 0.0025 : 0));
        }
      }
      p.needsUpdate = true;
      me.geometry.computeVertexNormals();
    });
    top.position.y = y0 + 0.009 - w;
    stem.position.y = top.position.y + 0.055;
    wake();
  };
  return g;
}
let mtS = null;
const mtd = { p: 0, r: null };
const drawMt = (x, w, hh) => {
  x.fillStyle = '#0b0e10';
  x.fillRect(0, 0, w, hh);
  const r = mtd.r;
  x.fillStyle = '#fff';
  x.font = `700 ${hh * 0.09}px Inter`;
  x.fillText(MAT[M.mat].n, w * 0.05, hh * 0.13);
  if (!r) return;
  const P = r.pts,
    X = P.map((q) => q.dl ?? q.w),
    mx = Math.max(...X),
    my = r.Fmax * 1.1,
    n = Math.max(1, Math.round(mtd.p * (P.length - 1)));
  x.strokeStyle = NEON;
  x.lineWidth = hh * 0.014;
  x.beginPath();
  for (let i = 0; i <= n; i++) x[i ? 'lineTo' : 'moveTo'](w * (0.06 + (0.88 * X[i]) / mx), hh * (0.93 - (0.72 * P[i].F) / my));
  x.stroke();
  x.font = `800 ${hh * 0.13}px Inter`;
  x.textAlign = 'right';
  x.fillText(nf(P[n].F) + ' N', w * 0.95, hh * 0.15);
};
export async function openMt(api, mat, art) {
  if (MAT[mat]) M.mat = mat;
  if (art) M.art = art;
  const R = api.R.lab,
    res = h('div', { style: 'display:grid;gap:14px' }),
    hd = R.nodes.mt_head;
  if (!mtS) mtS = SC.screen(R, 'disp_mt', 800, drawMt);
  let un = null;
  const lo = R.A.mtLo.clone();
  const setup = () => {
    if (un) un();
    clear(M.g);
    mtd.r = null;
    mtd.p = 0;
    mtS.d();
    M.g = M.art === 'zug' ? bone(M.mat) : bar3(M.mat);
    M.g.position.copy(lo);
    if (M.art === 'zug') M.g.position.y += 0.005;
    R.scene.add(M.g);
    M.g.userData.set(0, 0, 0);
    if (hd) hd.position.copy(hd.userData.home);
    res.replaceChildren();
    wake(4);
  };
  const go = () => {
    setup();
    const zug = M.art === 'zug',
      r = zug ? tensile(M.mat, { dir: M.dir }) : bending(M.mat),
      P = r.pts,
      m = r.m,
      brk = zug || r.brk;
    mtd.r = r;
    const c = chart([{ p: P.map((q) => [zug ? q.dl : q.w, q.F]), c: '#101416' }], {
        t: 'Force over travel',
        x: 'Travel in mm',
        y: 'Force in N',
      }),
      live = stat('Force', '0 N'),
      l2 = stat(zug ? 'Elongation' : 'Deflection', '0 mm'),
      l3 = stat('State', 'elastic'),
      fin = h('div', { style: 'display:grid;gap:14px' });
    res.replaceChildren(h('div.stats', {}, live, l2, l3), c, fin);
    const t0 = performance.now(),
      dur = 5200,
      y0 = hd ? hd.userData.home.y : 0;
    let last = 0,
      done = 0;
    un = animate(() => {
      const t = (performance.now() - t0) / dur,
        k = Math.min(1, t),
        i = Math.min(P.length - 1, Math.round(k * (P.length - 1))),
        q = P[i];
      mtd.p = k;
      const after = Math.max(0, Math.min(1, (t - 1) * 9));
      if (zug) {
        const ex = M.g.userData.set(Math.min(q.e, 2.2), q.neck, brk && t > 1 ? 0.007 * after : 0, m.cls === 'gummi');
        if (hd) hd.position.y = y0 + ex + (t > 1 ? 0.007 * after : 0);
      } else {
        M.g.userData.set(q.w / 1000, t > 1 && r.brk ? 0.2 + after : 0);
      }
      if (performance.now() - last > 70 || t > 1) {
        last = performance.now();
        live.firstChild.textContent = nf(q.F) + ' N';
        const x = zug ? q.dl : q.w;
        l2.firstChild.textContent = nf(x, x < 10 ? 2 : 0) + ' mm';
        const ey = m.sy / m.E,
          e = zug ? q.e : q.er;
        l3.firstChild.textContent =
          t > 1 && brk ? 'broken' : e < ey ? 'elastic' : zug && q.neck > 0 ? 'necking' : 'bent for good';
        c.mark(x, q.F);
        mtS.d();
      }
      if (t > 1.15 && !done) {
        done = 1;
        fin.append(
          h(
            'div.note',
            {},
            h(
              'b',
              {},
              zug
                ? `Tears at ${nf(r.Fmax)} N (${nf(r.Fmax / 9.81)} kg)`
                : r.brk
                  ? `Breaks at ${nf(r.brk.F)} N`
                  : 'Does not break, only bends',
            ),
            zug
              ? m.cls === 'gummi'
                ? 'Stretches like rubber until it tears.'
                : m.cls === 'sproede'
                  ? 'Breaks suddenly, almost without warning.'
                  : 'Necks first, then tears in a ductile way.'
              : r.yield
                ? `From ${nf(r.yield.w, 1)} mm deflection it stays bent.`
                : '',
          ),
          rows([
            ['Tensile strength', nf(m.su) + ' MPa'],
            ['Stays deformed from', nf(m.sy) + ' MPa'],
            ['Elongation at break', nf(m.eu * 100, m.eu < 0.01 ? 2 : 0) + ' %'],
            ['Stiffness (Young’s modulus)', nf(m.E) + ' MPa'],
          ]),
          h('p.dim', {}, 'Typical data sheet values at 20 °C. Printed parts vary, so check against a real part.'),
        );
        return false;
      }
    });
  };
  const cmp = () => {
    const L = Object.keys(MAT)
        .map((k) => {
          const r = tensile(k);
          return [k, r.Fmax, r.dlBreak];
        })
        .sort((a, b) => b[1] - a[1]),
      mx = Math.log(L[0][1]);
    return [
      h('p.dim', {}, 'Same specimen, 10 × 4 mm. Force until it breaks.'),
      h(
        'div.list',
        {},
        L.map(([k, F, dl]) =>
          h(
            'button.item',
            {
              type: 'button',
              onclick: () => {
                M.mat = k;
                pan.set(0);
                setup();
                go();
              },
            },
            h(
              'div',
              {},
              h('b', {}, MAT[k].n),
              h('small', {}, `breaks after ${nf(dl, dl < 10 ? 1 : 0)} mm`),
              h('div', {
                style: {
                  height: '6px',
                  borderRadius: '3px',
                  background: '#101416',
                  marginTop: '5px',
                  width: Math.max(4, (Math.log(F) / mx) * 100 - 20) + '%',
                },
              }),
            ),
            h('em', {}, nf(F / 9.81) + ' kg'),
          ),
        ),
      ),
    ];
  };
  setup();
  const dirs = h(
    'div',
    {},
    seg(
      [
        ['XY', 'Along the layers'],
        ['Z', 'Across the layers'],
      ],
      M.dir,
      (v) => {
        M.dir = v;
      },
    ),
  );
  dirs.hidden = M.art !== 'zug';
  const pan = api.panel({
    title: 'Material test',
    sub: 'When it breaks and when it bends',
    close: () => {
      if (un) un();
      clear(M.g);
      M.g = null;
      if (hd) hd.position.copy(hd.userData.home);
    },
    tabs: [
      [
        'Experiment',
        () => [
          h(
            'label.fld',
            {},
            'Material',
            matSel(M.mat, (v) => {
              M.mat = v;
              setup();
            }),
          ),
          seg(
            [
              ['zug', 'Tensile test'],
              ['biegung', 'Bending test'],
            ],
            M.art,
            (v) => {
              M.art = v;
              dirs.hidden = v !== 'zug';
              setup();
            },
          ),
          dirs,
          btn('Start test', go, 'pri'),
          res,
        ],
      ],
      ['Comparison', cmp],
    ],
  });
  api.extra.mtGo = go;
}
