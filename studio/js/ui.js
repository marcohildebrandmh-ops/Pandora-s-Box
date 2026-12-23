import { CONFIG } from '../config.js';
// small building blocks for the UI
export const $ = (s, r = document) => r.querySelector(s);
export function h(tag, a = {}, ...kids) {
  const e = document.createElement(tag.split('.')[0] || 'div'),
    c = tag.split('.').slice(1).join(' ');
  if (c) e.className = c;
  for (const [k, v] of Object.entries(a || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k in e && k !== 'list' && typeof v !== 'string') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  add(e, kids);
  return e;
}
const add = (e, k) => k.flat(9).forEach((x) => x != null && x !== false && e.append(x.nodeType ? x : String(x)));
export const nf = (x, d = 0) =>
  Number(x || 0).toLocaleString(CONFIG.locale, { minimumFractionDigits: d, maximumFractionDigits: d });
export const eur = (x, d = 2) => nf(x, d) + ' ' + CONFIG.currency;
export const dur = (s) => {
  const m = Math.round(s / 60);
  return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min';
};
export const btn = (t, f, c = '') => h('button.btn' + (c ? '.' + c : ''), { type: 'button', onclick: f }, t);
export const seg = (opts, val, f) => {
  const w = h('div.seg', { role: 'group' });
  const set = (v) => {
    val = v;
    [...w.children].forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === String(v)));
  };
  for (const [v, t] of opts)
    w.append(
      h(
        'button',
        {
          type: 'button',
          'data-v': v,
          onclick: () => {
            set(v);
            f(v);
          },
        },
        t,
      ),
    );
  set(val);
  w.set = set;
  return w;
};
export const slider = (label, min, max, step, val, fmt, f) => {
  const o = h('output', {}, fmt(val)),
    i = h('input', { type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': label });
  i.value = val;
  i.oninput = () => {
    o.textContent = fmt(+i.value);
    f(+i.value, false);
  };
  i.onchange = () => f(+i.value, true);
  const w = h('label.sl', {}, h('span', {}, label), o, i);
  w.set = (v) => {
    i.value = v;
    o.textContent = fmt(v);
  };
  return w;
};
export const stat = (l, v, s) => h('div.stat', {}, h('b', {}, v), h('span', {}, l), s ? h('i', {}, s) : null);
export const rows = (L) =>
  h(
    'dl.rows',
    {},
    L.filter(Boolean).map(([a, b, c]) => h('div', {}, h('dt', {}, a, c ? h('small', {}, c) : null), h('dd', {}, b))),
  );
export const num = (v, f, o = {}) => {
  // text field, so that both 1.5 and 1,5 can be typed
  const i = h('input.num', {
    type: 'text',
    inputmode: 'decimal',
    step: o.step || 'any',
    min: o.min != null ? String(o.min) : null,
    'aria-label': o.label || 'Value',
  });
  i.value = v;
  i.onchange = () => {
    const x = parseFloat(i.value.replace(',', '.'));
    if (isFinite(x)) f(x);
  };
  return i;
};
export const sel = (opts, val, f, label) => {
  const s = h(
    'select',
    { 'aria-label': label || 'Selection', onchange: () => f(s.value) },
    opts.map(([v, t]) => h('option', { value: v }, t)),
  );
  s.value = val;
  return s;
};
export function chart(series, o) {
  // SVG lines with labelled axes
  const W = 340,
    H = o.h || 170,
    L = 44,
    B = 26,
    NS = 'http://www.w3.org/2000/svg',
    s = document.createElementNS(NS, 'svg'),
    el = (n, a, t) => {
      const e = document.createElementNS(NS, n);
      for (const k in a) e.setAttribute(k, a[k]);
      if (t != null) e.textContent = t;
      s.append(e);
      return e;
    };
  s.setAttribute('viewBox', `0 0 ${W} ${H}`);
  s.setAttribute('class', 'chart');
  s.setAttribute('role', 'img');
  s.setAttribute('aria-label', o.t);
  const mx = Math.max(...series.flatMap((q) => q.p.map((a) => a[0]))) || 1,
    my = Math.max(...series.flatMap((q) => q.p.map((a) => a[1]))) * 1.1 || 1,
    X = (x) => L + (x / mx) * (W - L - 10),
    Y = (y) => H - B - (y / my) * (H - B - 10),
    nice = (m) => {
      const e = 10 ** Math.floor(Math.log10(m / 3));
      return [1, 2, 5, 10].map((k) => k * e).find((q) => m / q <= 4) || e;
    };
  for (let y = 0, d = nice(my); y <= my; y += d) {
    el('line', { x1: L, x2: W - 8, y1: Y(y), y2: Y(y), class: 'gr' });
    el('text', { x: L - 6, y: Y(y) + 4, 'text-anchor': 'end' }, nf(y, d < 1 ? 1 : 0));
  }
  for (let x = 0, d = nice(mx); x <= mx; x += d)
    el('text', { x: X(x), y: H - 9, 'text-anchor': 'middle' }, nf(x, d < 0.1 ? 2 : d < 1 ? 1 : 0));
  el('text', { x: W - 8, y: H - 1, 'text-anchor': 'end', class: 'ax' }, o.x);
  el('text', { x: L, y: 9, class: 'ax' }, o.y);
  for (const q of series) {
    el('path', {
      d: 'M' + q.p.map((a) => X(a[0]).toFixed(1) + ' ' + Y(a[1]).toFixed(1)).join('L'),
      fill: 'none',
      stroke: q.c,
      'stroke-width': q.w || 2.4,
      'stroke-linejoin': 'round',
    });
  }
  const dot = el('circle', { r: 5, class: 'dot', cx: -20, cy: -20 });
  s.mark = (x, y) => {
    dot.setAttribute('cx', X(x));
    dot.setAttribute('cy', Y(y));
  };
  return s;
}
// background compute worker
let W_ = null,
  n = 0;
const wait = new Map();
export function run(job, a, onp) {
  if (!W_) {
    W_ = new Worker(new URL('../worker.js', import.meta.url), { type: 'module' });
    W_.onmessage = (e) => {
      const q = wait.get(e.data.id);
      if (!q) return;
      if (e.data.p !== undefined) return q.onp && q.onp(e.data.p, e.data.t);
      wait.delete(e.data.id);
      e.data.err ? q.no(new Error(e.data.err)) : q.ok(e.data.r);
    };
    W_.onerror = (e) => {
      for (const q of wait.values()) q.no(new Error('Compute worker: ' + (e.message || 'error')));
      wait.clear();
      W_ = null;
    };
  }
  return new Promise((ok, no) => {
    const id = ++n;
    wait.set(id, { ok, no, onp });
    W_.postMessage({ id, job, a });
  });
}
export const stopRun = () => {
  if (W_ && wait.size) {
    W_.terminate();
    W_ = null;
    for (const q of wait.values()) q.no(new Error('cancelled'));
    wait.clear();
  }
};
export function bar() {
  const f = h('i'),
    t = h('span'),
    w = h('div.bar', { hidden: true }, h('div', {}, f), t);
  w.set = (p, s) => {
    w.hidden = p == null;
    f.style.width = (p || 0) * 100 + '%';
    t.textContent = s || '';
  };
  return w;
}
let tt = 0;
export function toast(m) {
  const e = $('#toast');
  e.textContent = m;
  e.hidden = false;
  clearTimeout(tt);
  tt = setTimeout(() => {
    e.hidden = true;
  }, 3800);
}
