// All slicer settings (laid out and named as in PrusaSlicer), G-code view, 3MF project
import { h, $, btn, sel, toast } from './ui.js';
import { DEF, MATERIALS, START, END, prusaIni, heat } from '../core/slicer.js';
import * as D from './data.js';
import { CONFIG } from './brand.js';
const N = (k, t, u, mn, mx, st, tip) => ({ k, t, u, mn, mx, st, tip }),
  Q = (k, t, tip) => ({ k, t, bool: 1, tip }),
  L = (k, t, opts, tip) => ({ k, t, opts, tip }),
  X = (k, t, tip) => ({ k, t, text: 1, tip });
const GR = {
  Print: [
    [
      'Layers and walls',
      [
        N('layer', 'Layer height', 'mm', 0.06, 0.32, 0.01),
        N('layer1', 'First layer', 'mm', 0.1, 0.35, 0.01),
        N('walls', 'Walls', '', 1, 10, 1),
        N('top', 'Top layers', '', 0, 12, 1),
        N('bottom', 'Bottom layers', '', 0, 12, 1),
        L('seam', 'Seam position', [
          ['aligned', 'aligned'],
          ['rear', 'rear'],
          ['nearest', 'nearest'],
          ['random', 'random'],
        ]),
        Q('outerFirst', 'Outer wall first', 'More accurate sizes, slightly worse overhangs'),
        Q('vase', 'Vase mode', 'One wall, spiral without a seam'),
        N('fuzzy', 'Fuzzy surface', 'mm', 0, 0.6, 0.05, '0 = smooth'),
        N('xy', 'XY size compensation', 'mm', -0.5, 0.5, 0.01),
        N('foot', 'Elephant foot', 'mm', 0, 0.5, 0.01, 'Narrower first layer'),
      ],
    ],
    [
      'Infill',
      [
        N('infill', 'Infill density', '%', 0, 100, 1),
        L('pattern', 'Pattern', [
          ['gyroid', 'Gyroid'],
          ['grid', 'Grid'],
          ['tri', 'Triangles'],
          ['cubic', 'Cubic'],
          ['honey', 'Honeycomb'],
          ['line', 'Lines'],
          ['concentric', 'Concentric'],
        ]),
        L('solid', 'Top and bottom pattern', [
          ['lines', 'Lines'],
          ['concentric', 'Concentric'],
        ]),
        N('fillAngle', 'Infill angle', '°', 0, 180, 5),
        N('overlap', 'Overlap with the wall', '%', 0, 50, 1),
        Q('iron', 'Iron the top', 'The nozzle passes over once more to smooth it'),
        N('ironFlow', 'Ironing flow', '%', 0, 50, 1),
        N('ironGap', 'Ironing spacing', 'mm', 0.05, 0.4, 0.01),
      ],
    ],
    [
      'Skirt and brim',
      [
        N('skirts', 'Skirt loops', '', 0, 5, 1),
        N('skirtD', 'Skirt distance', 'mm', 1, 20, 0.5),
        N('brim', 'Brim width', 'mm', 0, 20, 0.5),
        N('brimGap', 'Gap between brim and part', 'mm', 0, 0.5, 0.01),
      ],
    ],
    [
      'Supports',
      [
        Q('support', 'Generate supports'),
        N('angle', 'Overhang from', '°', 20, 80, 1, 'Measured from vertical'),
        N('supGap', 'Line spacing', 'mm', 1, 6, 0.1),
        N('supXY', 'Side gap', 'mm', 0.1, 2, 0.05),
        N('supZ', 'Top gap', 'mm', 0, 0.6, 0.05),
        N('supIface', 'Dense interface layers', '', 0, 5, 1),
        Q('supPlate', 'From the build plate only'),
      ],
    ],
    [
      'Speed',
      [
        N('speed', 'Base speed', 'mm/s', 0, 600, 5, '0 = to suit the material'),
        N('vOuter', 'Outer wall', 'mm/s', 0, 600, 5, '0 = automatic'),
        N('vInner', 'Inner wall', 'mm/s', 0, 600, 5, '0 = automatic'),
        N('vFill', 'Infill', 'mm/s', 0, 600, 5, '0 = automatic'),
        N('vSolid', 'Top and bottom', 'mm/s', 0, 600, 5, '0 = automatic'),
        N('vSup', 'Supports', 'mm/s', 0, 600, 5, '0 = automatic'),
        N('v1', 'First layer', 'mm/s', 5, 150, 5),
        N('vTravel', 'Travel', 'mm/s', 50, 600, 10),
        N('acc', 'Acceleration', 'mm/s²', 300, 20000, 100),
      ],
    ],
    [
      'Line widths',
      [
        N('line', 'Default', 'mm', 0.3, 0.8, 0.01),
        N('wOuter', 'Outer wall', 'mm', 0, 0.8, 0.01, '0 = default'),
        N('wFill', 'Infill', 'mm', 0, 0.8, 0.01, '0 = default'),
        N('w1', 'First layer', 'mm', 0, 0.8, 0.01, '0 = default'),
      ],
    ],
    [
      'Multi-colour',
      [
        Q('tower', 'Wipe tower', 'Purges the nozzle after each colour change'),
        N('purge', 'Purge volume per change', 'mm³', 10, 300, 5),
        N('towerW', 'Tower width', 'mm', 15, 80, 1),
      ],
    ],
  ],
  Filament: [
    [
      'Temperature',
      [
        N('temp1', 'Nozzle, first layer', '°C', 0, 300, 1, '0 = same as nozzle'),
        N('temp', 'Nozzle', '°C', 0, 300, 1, '0 = to suit the material'),
        N('bed1', 'Bed, first layer', '°C', 0, 110, 1, '0 = same as bed'),
        N('bed', 'Bed', '°C', 0, 110, 1, '0 = to suit the material'),
      ],
    ],
    [
      'Filament',
      [
        N('flow', 'Flow', '×', 0.8, 1.2, 0.01),
        N('maxQ', 'Maximum flow rate', 'mm³/s', 0, 40, 0.5, '0 = to suit the material'),
        N('dia', 'Diameter', 'mm', 1.5, 2, 0.01),
        N('dens', 'Density', 'g/cm³', 0, 2, 0.01, '0 = to suit the material'),
        N('price', 'Price per kg', CONFIG.currency, 0, 200, 0.5, '0 = to suit the material'),
        N('waste', 'Waste', '%', 0, 30, 1),
      ],
    ],
    [
      'Cooling',
      [
        N('fan', 'Fan', '%', -1, 100, 1, '−1 = to suit the material'),
        N('fanOff', 'Fan off for first layers', '', 0, 10, 1),
        N('slowT', 'Minimum layer time', 's', 0, 60, 1, 'Small layers are printed more slowly'),
        N('vMin', 'Slowest speed', 'mm/s', 5, 60, 1),
      ],
    ],
  ],
  Printer: [
    [
      'Retraction',
      [
        N('retr', 'Length', 'mm', 0, 6, 0.1),
        N('retrV', 'Speed', 'mm/s', 10, 100, 1),
        N('hop', 'Z hop', 'mm', 0, 1, 0.05),
        N('retrMin', 'Only for travel over', 'mm', 0, 10, 0.5),
      ],
    ],
    [
      'Custom G-code',
      [
        X('startG', 'Start G-code', 'Placeholders: {temp1} {temp} {bed1} {bed} {tool}'),
        X('toolG', 'Colour change', 'Empty = T command only. Placeholder: {tool}'),
        X('endG', 'End G-code', 'Placeholder: {zend}'),
      ],
    ],
  ],
};
const ALL = Object.values(GR)
    .flat()
    .flatMap((g) => g[1]),
  PRE = {
    'Fine 0.12': { layer: 0.12, layer1: 0.2, walls: 3, top: 7, bottom: 5 },
    'Normal 0.20': { layer: 0.2, layer1: 0.2, walls: 3, top: 4, bottom: 3 },
    'Fast 0.28': { layer: 0.28, layer1: 0.28, walls: 2, top: 3, bottom: 3, infill: 10 },
    Strong: { layer: 0.2, layer1: 0.2, walls: 5, top: 6, bottom: 5, infill: 40, pattern: 'gyroid' },
    Smooth: { layer: 0.12, layer1: 0.2, iron: true, seam: 'rear', outerFirst: true, vOuter: 60 },
  };
export function openSet(api, P, done) {
  const big = $('#big'),
    o = {
      ...DEF,
      mat: P.opt.mat || (D.find(P.id) || {}).mat || 'PETG',
      ...Object.fromEntries(Object.entries(P.opt).filter(([, v]) => v != null)),
    };
  if (!MATERIALS[o.mat]) o.mat = 'PETG';
  let page = 'Print',
    q = '';
  const body = h('div.sbody'),
    nav = h('div.btabs', { role: 'tablist' }),
    find = h('input.txt', {
      type: 'search',
      placeholder: 'Search settings',
      'aria-label': 'Search settings',
      oninput: () => {
        q = find.value.trim().toLowerCase();
        draw();
      },
    });
  const own = () => (D.S.set.slicer && typeof D.S.set.slicer === 'object' ? D.S.set.slicer : {}),
    auto = (k) => {
      const H = heat(o),
        M = MATERIALS[o.mat];
      return {
        temp: H.temp,
        temp1: H.temp1,
        bed: H.bed,
        bed1: H.bed1,
        fan: H.fan,
        dens: M.d,
        price: M.price,
        maxQ: M.q,
        speed: M.v,
      }[k];
    };
  const field = (f) => {
    const ch = () => w.classList.toggle('mod', String(o[f.k]) !== String(DEF[f.k])),
      id = 'sf-' + f.k;
    let i;
    if (f.bool) {
      i = h('input', { type: 'checkbox', id });
      i.checked = !!o[f.k];
      i.onchange = () => {
        o[f.k] = i.checked;
        ch();
      };
    } else if (f.opts) {
      i = sel(
        f.opts,
        o[f.k],
        (v) => {
          o[f.k] = v;
          ch();
        },
        f.t,
      );
      i.id = id;
    } else if (f.text) {
      i = h('textarea', {
        id,
        rows: 6,
        spellcheck: false,
        placeholder: f.k === 'startG' ? START : f.k === 'endG' ? END : 'T{tool}',
      });
      i.value = o[f.k];
      i.oninput = () => {
        o[f.k] = i.value;
        ch();
      };
    } else {
      // text field, so that 1.5 and 1,5 both work; the decimal keypad has no minus sign
      i = h('input.num', { type: 'text', inputmode: f.mn < 0 ? 'text' : 'decimal', id });
      i.value = o[f.k];
      i.onchange = () => {
        const v = parseFloat(String(i.value).replace(',', '.'));
        o[f.k] = isFinite(v) ? Math.max(f.mn, Math.min(f.mx, v)) : DEF[f.k];
        i.value = o[f.k];
        ch();
        tipT();
      };
    }
    const tip = h('small'),
      tipT = () => {
        const a = auto(f.k),
          z = f.k === 'fan' ? -1 : 0;
        tip.textContent = a !== undefined && +o[f.k] === z ? `automatic: ${a} ${f.u}` : f.tip || '';
      };
    tipT();
    const w = h(
      'div.sf' + (f.text ? '.wide' : ''),
      {},
      h('label', { for: id }, h('b', {}, f.t), tip),
      h('div', {}, i, f.u ? h('span', {}, f.u) : null),
    );
    ch();
    return w;
  };
  const draw = () => {
    [...nav.children].forEach((b) => b.setAttribute('aria-selected', !q && b.dataset.k === page));
    const L = q ? [['Results', ALL.filter((f) => (f.t + ' ' + f.k + ' ' + (f.tip || '')).toLowerCase().includes(q))]] : GR[page];
    body.replaceChildren(
      ...L.map(([t, F]) =>
        h('section', {}, h('h3', {}, t), F.length ? h('div.sgrid', {}, F.map(field)) : h('p', {}, 'Nothing found.')),
      ),
    );
    body.scrollTop = 0;
  };
  Object.keys(GR).forEach((k) =>
    nav.append(
      h(
        'button',
        {
          type: 'button',
          role: 'tab',
          'data-k': k,
          onclick: () => {
            page = k;
            q = find.value = '';
            draw();
          },
        },
        k,
      ),
    ),
  );
  const pre = h('div', { style: 'display:contents' }),
    pdraw = () =>
      pre.replaceChildren(
        sel(
          [
            ['', 'Load profile'],
            ...Object.keys(PRE).map((k) => ['p:' + k, k]),
            ...Object.keys(own()).map((k) => ['o:' + k, 'Custom: ' + k]),
          ],
          '',
          (v) => {
            if (!v) return;
            const m = o.mat,
              S = v[0] === 'p' ? PRE[v.slice(2)] : own()[v.slice(2)];
            for (const k in o) delete o[k];
            Object.assign(o, DEF, { mat: m }, S);
            mat.value = o.mat;
            draw();
            pdraw();
            toast(v.slice(2) + ' loaded');
          },
          'Profile',
        ),
      ),
    mat = sel(
      Object.entries(MATERIALS).map(([k, v]) => [k, v.n]),
      o.mat,
      (v) => {
        o.mat = v;
        draw();
      },
      'Material',
    );
  pdraw();
  const nm = h('input.txt', { type: 'text', placeholder: 'Profile name', maxlength: '24', 'aria-label': 'Profile name' }),
    diff = () => Object.fromEntries(Object.entries(o).filter(([k, v]) => String(v) !== String(DEF[k]) || k === 'mat')),
    saveP = () => {
      const t = nm.value.trim();
      if (!t) {
        nm.focus();
        toast('Give the profile a name.');
        return;
      }
      D.setSet({ slicer: { ...own(), [t]: diff() } });
      nm.value = '';
      pdraw();
      toast(`Profile "${t}" saved`);
    };
  const close = (ok) => {
    big.hidden = true;
    big.replaceChildren();
    if (ok) {
      P.opt = { ...o };
      done && done();
      toast('Applied. Now slice again.');
    }
  };
  big.replaceChildren(
    h(
      'header',
      {},
      h('h2', {}, 'Slicer settings'),
      h('button.x', { type: 'button', 'aria-label': 'Close', onclick: () => close(0) }, '×'),
    ),
    h('div.sbar', {}, nav, mat, pre, find),
    body,
    h(
      'footer',
      {},
      nm,
      btn('Save profile', saveP),
      btn('For PrusaSlicer (.ini)', () => api.save('prusaslicer-profile.ini', prusaIni(o) + '\n', 'text/plain')),
      btn('Reset', () => {
        const m = o.mat;
        Object.assign(o, DEF, { mat: m });
        draw();
      }),
      btn('Apply', () => close(1), 'neon'),
    ),
  );
  big.hidden = false;
  draw();
}
// G-code line by line, layer selectable
export function openCode(P, txt, save) {
  const big = $('#big'),
    L = txt.split('\n'),
    st = [0];
  L.forEach((t, i) => {
    if (/^;\s*(LAYER_CHANGE|CHANGE_LAYER)/i.test(t)) st.push(i);
  });
  if (st.length < 2)
    L.forEach((t, i) => {
      if (/^;LAYER:/i.test(t)) st.push(i);
    });
  st.push(L.length);
  const n = st.length - 1,
    pre = h('pre.gc', { tabindex: '0' }),
    o = h('output'),
    r = h('input', { type: 'range', min: '0', max: String(n - 1), step: '1', 'aria-label': 'Layer' });
  const col = (t) => {
    const c = t.indexOf(';'),
      a = c >= 0 ? t.slice(0, c) : t,
      b = c >= 0 ? t.slice(c) : '',
      p = [];
    a.split(/(\s+)/).forEach((w, i) => p.push(i === 0 && w ? h('b', {}, w) : /^E/.test(w) ? h('i', {}, w) : w));
    if (b) p.push(h('em', {}, b));
    return p;
  };
  const show = (v) => {
    r.value = v;
    const a = st[v],
      e = Math.min(st[v + 1], a + 1500);
    o.textContent = v ? `Layer ${v} of ${n - 1}` : 'Start block';
    pre.replaceChildren(
      ...L.slice(a, e).flatMap((t, i) => [h('span', {}, String(a + i + 1)), ...col(t), '\n']),
      e < st[v + 1] ? `… ${st[v + 1] - e} more lines in this layer\n` : '',
    );
    pre.scrollTop = 0;
    if (v && P.tp && !P.job) P.tp.userData.set(v - 1);
  };
  r.oninput = () => show(+r.value);
  const close = () => {
    big.hidden = true;
    big.replaceChildren();
  };
  big.replaceChildren(
    h(
      'header',
      {},
      h('h2', {}, `G-code, ${L.length.toLocaleString(CONFIG.locale)} lines`),
      btn('Save', save, 'neon'),
      h('button.x', { type: 'button', 'aria-label': 'Close', onclick: close }, '×'),
    ),
    h(
      'div.gbar',
      {},
      btn('‹', () => show(Math.max(0, +r.value - 1)), 'sm'),
      r,
      btn('›', () => show(Math.min(n - 1, +r.value + 1)), 'sm'),
      o,
    ),
    pre,
  );
  big.hidden = false;
  show(Math.min(1, n - 1));
}
// 3MF with model and settings
const CT = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  }),
  crc = (d) => {
    let c = ~0;
    for (let i = 0; i < d.length; i++) c = CT[(c ^ d[i]) & 255] ^ (c >>> 8);
    return ~c >>> 0;
  };
export function zip(F) {
  const E = new TextEncoder(),
    out = [],
    cd = [];
  let off = 0,
    cs = 0;
  for (const [n, d0] of F) {
    const d = typeof d0 === 'string' ? E.encode(d0) : d0,
      nm = E.encode(n),
      c = crc(d),
      mk = (sig, ex) => {
        const b = new Uint8Array(ex ? 46 : 30),
          v = new DataView(b.buffer);
        v.setUint32(0, sig, true);
        let p = 4;
        if (ex) {
          v.setUint16(p, 20, true);
          p += 2;
        }
        v.setUint16(p, 20, true);
        v.setUint16(p + 2, 0x800, true);
        v.setUint16(p + 8, 0x5c21, true);
        v.setUint32(p + 10, c, true);
        v.setUint32(p + 14, d.length, true);
        v.setUint32(p + 18, d.length, true);
        v.setUint16(p + 22, nm.length, true);
        if (ex) v.setUint32(42, off, true);
        return b;
      };
    out.push(mk(0x04034b50), nm, d);
    const a = mk(0x02014b50, 1);
    cd.push(a, nm);
    cs += a.length + nm.length;
    off += 30 + nm.length + d.length;
  }
  const e = new Uint8Array(22),
    v = new DataView(e.buffer);
  v.setUint32(0, 0x06054b50, true);
  v.setUint16(8, F.length, true);
  v.setUint16(10, F.length, true);
  v.setUint32(12, cs, true);
  v.setUint32(16, off, true);
  return new Blob([...out, ...cd, e], { type: 'application/zip' });
}
export function proj3mf(parts, opt, name) {
  let lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (const q of parts)
    for (let i = 0; i < q.pos.length; i++) {
      lo[i % 3] = Math.min(lo[i % 3], q.pos[i]);
      hi[i % 3] = Math.max(hi[i % 3], q.pos[i]);
    }
  const d = [130 - (lo[0] + hi[0]) / 2, 130 - (lo[1] + hi[1]) / 2, -lo[2]],
    V = [],
    T = [],
    vol = [];
  let vo = 0,
    t0 = 0,
    f = (x) => +x.toFixed(4);
  for (const q of parts) {
    const map = new Map(),
      id = [];
    for (let i = 0; i < q.pos.length; i += 3) {
      const p = [0, 1, 2].map((a) => f(q.pos[i + a] + d[a])),
        k = p.join();
      let n = map.get(k);
      if (n === undefined) {
        n = vo + map.size;
        map.set(k, n);
        V.push(`<vertex x="${p[0]}" y="${p[1]}" z="${p[2]}"/>`);
      }
      id.push(n);
    }
    let c = 0;
    for (let i = 0; i < q.idx.length; i += 3) {
      const a = id[q.idx[i]],
        b = id[q.idx[i + 1]],
        e = id[q.idx[i + 2]];
      if (a === b || b === e || a === e) continue;
      T.push(`<triangle v1="${a}" v2="${b}" v3="${e}"/>`);
      c++;
    }
    vo += map.size;
    vol.push(
      `<volume firstid="${t0}" lastid="${t0 + c - 1}"><metadata type="volume" key="name" value="${String(q.label || q.id || 'Part').replace(/[<>&"]/g, '')}"/><metadata type="volume" key="extruder" value="${(q.tool || 0) + 1}"/></volume>`,
    );
    t0 += c;
  }
  return zip([
    [
      '[Content_Types].xml',
      '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>',
    ],
    [
      '_rels/.rels',
      '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>',
    ],
    [
      '3D/3dmodel.model',
      `<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:slic3rpe="http://schemas.slic3r.org/3mf/2017/06"><metadata name="slic3rpe:Version3mf">1</metadata><metadata name="Application">PrusaSlicer-2.7.2</metadata><resources><object id="1" type="model"><mesh><vertices>${V.join('')}</vertices><triangles>${T.join('')}</triangles></mesh></object></resources><build><item objectid="1" printable="1"/></build></model>`,
    ],
    [
      'Metadata/Slic3r_PE.config',
      '; Studio slicer\n\n' +
        prusaIni(opt)
          .split('\n')
          .map((t) => '; ' + t)
          .join('\n') +
        '\n',
    ],
    [
      'Metadata/Slic3r_PE_model.config',
      `<?xml version="1.0" encoding="UTF-8"?>\n<config><object id="1" instances_count="1"><metadata type="object" key="name" value="${name}"/>${vol.join('')}</object></config>`,
    ],
  ]);
}
