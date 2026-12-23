// Boards in full view: sharp, pinch to zoom, jump to the station to edit
import { h, $, btn } from './ui.js';
import * as SC from './screens.js';
import { THREE } from './world.js';
export const BOARDS = [
  ['disp_plan', 'Project plan', 'plan', SC.whiteboard, 2100, 1050],
  ['disp_board', 'Projects', 'proj', SC.projects, 1400, 850],
  ['disp_needs', 'To do', 'proj', SC.needs, 1400, 850],
  ['disp_tv', 'Costs', 'make', SC.counter, 1400, 788],
  ['disp_flip', 'Flipchart', 'flip', SC.paperFlip, 800, 1120],
  ['disp_pc', 'Vibe console', 'pc', SC.pc, 1280, 720],
];
const ALIAS = { disp_projects: 'disp_board', disp_led: 'disp_pc' };
export function openBoard(api, key) {
  key = ALIAS[key] || key;
  if (!BOARDS.some((b) => b[0] === key)) key = 'disp_board';
  const big = $('#big'),
    c = h('canvas'),
    st = h('div.bstage', {}, c),
    nav = h('div.btabs', { role: 'tablist' }),
    ed = btn(
      'Edit',
      () => {
        const s = cur[2];
        close();
        api.go(s, cur[0] === 'disp_needs' ? 'needs' : undefined);
      },
      'sm',
    );
  let cur = null,
    T = { x: 0, y: 0, k: 1 },
    dead = false;
  const live = SC.byName(key),
    draw = () => {
      if (!cur || dead) return;
      const [, , , f, W, H] = cur,
        k = Math.min(2.4, 4096 / W, Math.max(1.5, (devicePixelRatio || 1) * 1.6));
      c.width = W * k;
      c.height = H * k;
      const x = c.getContext('2d');
      x.scale(k, k);
      x.textBaseline = 'alphabetic';
      f(x, W, H);
    };
  const fit = () => {
      if (!cur) return;
      const r = st.getBoundingClientRect(),
        a = cur[4] / cur[5],
        w = Math.min(r.width - 24, (r.height - 24) * a);
      c.style.width = w + 'px';
      c.style.height = w / a + 'px';
    },
    put = () => {
      const r = st.getBoundingClientRect(),
        mx = Math.max(0, (c.offsetWidth * T.k - r.width) / 2 + 20),
        my = Math.max(0, (c.offsetHeight * T.k - r.height) / 2 + 20);
      T.x = Math.max(-mx, Math.min(mx, T.x));
      T.y = Math.max(-my, Math.min(my, T.y));
      c.style.transform = `translate(${T.x}px,${T.y}px) scale(${T.k})`;
    };
  const set = (k) => {
    cur = [...BOARDS.find((b) => b[0] === k)];
    const q = SC.byName(k) || (k === 'disp_board' && SC.byName('disp_projects'));
    if (q) {
      cur[4] = q.W;
      cur[5] = q.H;
    }
    T = { x: 0, y: 0, k: 1 };
    [...nav.children].forEach((b) => b.setAttribute('aria-selected', b.dataset.k === k));
    const s = nav.querySelector('[aria-selected=true]');
    if (s) s.scrollIntoView({ block: 'nearest', inline: 'center' });
    draw();
    fit();
    put();
  };
  const zoom = (f, X, Y) => {
    const r = st.getBoundingClientRect(),
      k = Math.max(1, Math.min(6, T.k * f)),
      a = X - r.left - r.width / 2,
      b = Y - r.top - r.height / 2;
    T.x = a - ((a - T.x) * k) / T.k;
    T.y = b - ((b - T.y) * k) / T.k;
    T.k = k;
    put();
  };
  const P = new Map();
  let mv = 0,
    d0 = 0,
    tap = 0;
  st.onpointerdown = (e) => {
    st.setPointerCapture(e.pointerId);
    P.set(e.pointerId, [e.clientX, e.clientY]);
    if (P.size === 1) mv = 0;
    d0 = 0;
  };
  st.onpointermove = (e) => {
    const p = P.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p[0],
      dy = e.clientY - p[1];
    mv += Math.abs(dx) + Math.abs(dy);
    P.set(e.pointerId, [e.clientX, e.clientY]);
    if (P.size === 2) {
      const [a, b] = [...P.values()],
        d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (d0) zoom(d / d0, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      d0 = d;
      T.x += dx / 2;
      T.y += dy / 2;
      put();
    } else {
      T.x += dx;
      T.y += dy;
      put();
    }
  };
  st.onpointerup = st.onpointercancel = (e) => {
    P.delete(e.pointerId);
    d0 = 0;
    if (e.type !== 'pointerup' || mv > 9 || P.size) return;
    const r = c.getBoundingClientRect(),
      u = (e.clientX - r.left) / r.width,
      v = (e.clientY - r.top) / r.height,
      t = performance.now();
    if (cur[0] === 'disp_plan' && u > 0 && u < 1 && v > 0 && v < 1) {
      if (v < 0.11) {
        const q = SC.board.tabs.find((q) => u >= q[1] && u <= q[2]);
        if (q) {
          SC.board.tab = q[0];
          SC.redraw('disp_plan');
          draw();
          return;
        }
      }
      const [y0, rh, ids] = SC.board.rows;
      if (SC.board.tab !== 'offen' && ids && u < 0.97) {
        const i = Math.floor((v - y0) / rh);
        if (ids[i]) {
          const id = ids[i];
          close();
          api.go('plan').then(() => api.extra.planEdit && api.extra.planEdit(id));
          return;
        }
      }
    }
    if (t - tap < 320) {
      zoom(T.k > 1.3 ? 0.01 : 2.4, e.clientX, e.clientY);
      tap = 0;
    } else tap = t;
  };
  st.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.0016), e.clientX, e.clientY);
  };
  const key_ = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
      const i = BOARDS.findIndex((b) => b[0] === cur[0]);
      if (e.key === 'ArrowRight') set(BOARDS[(i + 1) % BOARDS.length][0]);
      if (e.key === 'ArrowLeft') set(BOARDS[(i + BOARDS.length - 1) % BOARDS.length][0]);
    },
    rs = () => {
      fit();
      put();
    },
    close = () => {
      dead = true;
      removeEventListener('keydown', key_, true);
      removeEventListener('resize', rs);
      big.hidden = true;
      big.replaceChildren();
    };
  addEventListener('keydown', key_, true);
  addEventListener('resize', rs);
  BOARDS.forEach((b) => nav.append(h('button', { type: 'button', role: 'tab', 'data-k': b[0], onclick: () => set(b[0]) }, b[1])));
  big.replaceChildren(
    h('header', {}, nav, ed, h('button.x', { type: 'button', 'aria-label': 'Close', onclick: close }, '×')),
    st,
  );
  big.hidden = false;
  set(key);
  api.extra.boardClose = close;
}
