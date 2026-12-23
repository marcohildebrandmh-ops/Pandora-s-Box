// Stations, navigation and rooms
import { THREE, W, B, loadRoom, setRoom, view, hit, onPick, project, setOverlay, animate, wake, size, cast } from './world.js';
import { $, h, toast, stopRun } from './ui.js';
import * as WK from './walk.js';
import { openBoard } from './boards.js';
import * as D from './data.js';
import * as SC from './screens.js';
import { CONFIG, NEON, applyCss, logoReady } from './brand.js';
import { setupSigns } from './signs.js';
import { loadAll } from './things.js';
import { initAssistant } from './assistant.js';
import { setupSpools } from './spools.js';
import { setupProps } from './props.js';
applyCss();
const cl = window.claude || null;
export const api = {
  cl,
  R: {},
  go,
  panel,
  closePanel,
  save,
  use: (n) => (cl ? cl.use(n).catch(() => null) : Promise.resolve(null)),
  B,
  extra: {},
};
const mod = {
  print: () => import('./p_print.js'),
  test: () => import('./p_test.js'),
  elec: () => import('./p_elec.js'),
  biz: () => import('./p_biz.js'),
  vibe: () => import('./p_vibe.js'),
  garten: () => import('./garten.js'),
  antrieb: () => import('./p_antrieb.js'),
  arm: () => import('./arm.js'),
  gel: () => import('./gelaende.js'),
  fert: () => import('./p_fertiger.js'),
  fabrik: () => import('./p_fabrik.js'),
};
const call =
  (m, f, ...pre) =>
  async (...a) =>
    (await mod[m]())[f](api, ...pre, ...a);
// Stations. r: room, n: name in the dock, c: [camera, target, lens in mm] and s: marker, both in metres (Z up), l: label, f: opens the panel
export const ST = {
  print: {
    r: 'studio',
    n: 'Printer',
    c: [[0.62, 1.22, 1.5], [0.12, 2.18, 1.16], 36],
    s: [0.12, 2.05, 1.5],
    l: '3D printer',
    f: call('print', 'openPrint'),
  },
  pc: {
    r: 'studio',
    n: 'Vibe console',
    c: [[-2.62, 1.3, 1.42], [-2.36, 2.4, 1.12], 27],
    s: [-2.2, 2.2, 1.36],
    l: 'Vibe console',
    f: call('vibe', 'openPc'),
  },
  elec: {
    r: 'studio',
    n: 'Electronics',
    c: [[-2.3, 0.62, 1.32], [-3.2, 0.7, 0.86], 28],
    s: [-3.1, 0.7, 1.0],
    l: 'Breadboard',
    f: call('elec', 'openElec'),
  },
  shelf: {
    r: 'studio',
    n: 'Shelf',
    c: [[-1.0, -1.5, 1.45], [-3.4, -1.55, 1.2], 26],
    s: [-3.25, -1.6, 1.5],
    l: 'Products',
    f: call('biz', 'openShelf'),
  },
  utm: {
    r: 'studio',
    n: 'Load test',
    c: [[2.05, 0.5, 1.45], [3.24, 1.25, 1.22], 32],
    s: [3.2, 1.24, 1.55],
    l: 'Load test',
    f: call('test', 'openUtm'),
  },
  pack: {
    r: 'studio',
    n: 'Packaging',
    c: [[-1.05, -1.72, 1.42], [-1.75, -0.95, 1.08], 30],
    s: [3.1, -1.17, 1.2],
    l: 'Packaging',
    f: call('biz', 'openPack'),
  },
  plan: {
    r: 'studio',
    n: 'Project plan',
    c: [[1.35, 0.2, 1.62], [1.35, -2.9, 1.6], 25],
    s: [1.35, -2.85, 2.35],
    l: 'Project plan',
    f: call('biz', 'openPlan'),
  },
  flip: {
    r: 'studio',
    n: 'Flipchart',
    c: [[-1.25, 0.35, 1.5], [-1.52, 1.72, 1.42], 34],
    s: [-1.52, 1.7, 1.8],
    l: 'With and without AI',
    f: call('biz', 'openFlip'),
  },
  make: {
    r: 'studio',
    n: 'Costs',
    c: [[1.6, 0.1, 1.75], [3.5, -1.15, 1.75], 26],
    s: [3.5, -1.15, 1.95],
    l: 'Costs and manufacturers',
    f: call('biz', 'openMake'),
  },
  proj: {
    r: 'lab',
    n: 'Projects',
    c: [[-2.2, -0.6, 1.7], [-3.0, 3.0, 1.75], 24],
    s: [-3.0, 2.95, 2.45],
    l: 'Projects',
    f: call('biz', 'openProj'),
  },
  mt: {
    r: 'lab',
    n: 'Material test',
    c: [[1.95, -1.55, 1.4], [3.25, -0.15, 0.98], 46],
    s: [3.25, -0.15, 1.5],
    l: 'Material test',
    f: call('test', 'openMt'),
  },
  arm: {
    r: 'lab',
    n: 'Robot arm',
    c: [[1.2, -0.35, 1.7], [1.1, 2.0, 1.13], 24],
    s: [1.42, 1.9, 1.75],
    l: 'Robot arm',
    f: call('arm', 'openArm'),
  },
  antrieb: {
    r: 'lab',
    n: 'Actuator design',
    c: [[0.32, -1.95, 1.68], [-0.22, 0.1, 1.3], 30],
    s: [0, -0.1, 1.2],
    l: 'Actuator design',
    f: call('antrieb', 'openAntrieb'),
  },
  scout: {
    r: 'lab',
    n: 'Walking robot',
    c: [[-0.2, -2.9, 1.1], [-1.7, -0.9, 0.55], 32],
    s: [-1.75, -1.25, 0.75],
    l: 'Walking robot',
    f: call('biz', 'openBot', 'scout'),
  },
  tele: {
    r: 'lab',
    n: 'Balancing robot',
    c: [[-0.75, -0.55, 1.15], [-1.45, 1.25, 0.72], 28],
    s: [-1.45, 1.25, 1.42],
    l: 'Balancing robot',
    f: call('biz', 'openBot', 'robo'),
  },
  gelaende: {
    r: 'garten',
    n: 'Test field',
    c: [[5.6, 8.6, 2.35], [8.35, 1.9, 0.35], 24],
    s: [8.45, 1.6, 1.75],
    l: 'Test field',
    f: call('gel', 'openGelaende'),
  },
  planung: {
    r: 'fabrik',
    n: 'Orders',
    c: [[2.9, -0.9, 1.75], [3.5, 3.4, 2.05], 25],
    s: [3.55, 3.3, 3.2],
    l: 'Production plan',
    f: call('fabrik', 'openFabrik', 0),
  },
  farm: {
    r: 'fabrik',
    n: 'Printers',
    c: [[-1.9, -0.7, 1.75], [-2.6, 2.6, 1.0], 25],
    s: [-2.65, 2.6, 2.0],
    l: 'Printer rack',
    f: call('fabrik', 'openFabrik', 1),
  },
  linie: {
    r: 'fabrik',
    n: 'Robot line',
    c: [[1.7, -2.2, 1.85], [2.35, 1.3, 0.95], 24],
    s: [2.0, 1.0, 1.85],
    l: 'Robot line',
    f: call('fabrik', 'openFabrik', 2),
  },
  fertiger: {
    r: 'fabrik',
    n: 'Manufacturer',
    c: [[-1.75, 0.05, 1.78], [-2.95, -3.0, 1.42], 25],
    s: [-3.0, -3.1, 2.55],
    l: 'Manufacturer',
    f: call('biz', 'openMake'),
  },
  lager: {
    r: 'fabrik',
    n: 'Material',
    c: [[-2.6, -1.5, 1.6], [-5.2, -1.7, 1.05], 26],
    s: [-5.1, -1.8, 2.15],
    l: 'Material',
    f: call('fabrik', 'openFabrik', 3),
  },
};
export const NAME = { studio: 'Workshop', lab: 'Lab', fabrik: 'Factory', garten: 'Test field' };
// Start view of each room
const OV = {
  studio: [[1.15, -2.75, 1.75], [-0.15, 1.6, 1.12], 21],
  lab: [[0.9, -3.75, 1.72], [-0.1, 2.2, 1.32], 19],
  fabrik: [[0.55, -3.05, 1.9], [0.05, 2, 1.2], 18],
  garten: [[3.4, 9.6, 1.9], [8.2, 1.4, 0.55], 21],
};
const V = (a) => B(...a);
const look = (c, now, fp) => view(V(c[0]), V(c[1]), c[2], { now, fp });
const joy = WK.stickUI();
let cur = null,
  closeF = null,
  loading = null;
export const curStation = () => cur;
function layout() {
  document.body.classList.toggle('pan', !$('#panel').hidden);
  const w = innerWidth,
    hh = innerHeight,
    p = !$('#panel').hidden,
    pw = $('#panel').offsetWidth + 24,
    narrow = w <= 760;
  W.free = !p ? { x: 0, w: 1, y: 0, h: 1 } : narrow ? { x: 0, w: 1, y: 0.06, h: 0.42 } : { x: 0, w: 1 - pw / w, y: 0, h: 1 };
  size();
}
addEventListener('resize', layout);
export function panel({ title, sub, tabs, close, tab = 0 }) {
  const P = $('#panel'),
    T = $('#ptabs'),
    body = $('#pbody');
  $('#pt').textContent = title;
  $('#ps').textContent = sub || '';
  $('#ps').hidden = !sub;
  P.hidden = false;
  closeF = close || null;
  T.replaceChildren();
  let i0 = -1;
  const set = (i) => {
    if (i === i0) return;
    i0 = i;
    [...T.children].forEach((b, k) => b.setAttribute('aria-selected', k === i));
    body.replaceChildren(...[tabs[i][1]()].flat(9).filter(Boolean));
    body.scrollTop = 0;
  };
  if (tabs.length > 1) tabs.forEach(([t], i) => T.append(h('button', { type: 'button', role: 'tab', onclick: () => set(i) }, t)));
  set(Math.min(tab, tabs.length - 1));
  layout();
  return {
    set,
    body,
    redo: () => {
      const i = i0;
      i0 = -1;
      set(i);
    },
    tab: () => i0,
  };
}
export function closePanel(home = false) {
  const was = cur;
  if (closeF) {
    const f = closeF;
    closeF = null;
    f();
  }
  stopRun();
  $('#panel').hidden = true;
  cur = null;
  dock();
  layout();
  if (home) look(OV[W.name], false, true);
  else if (was) WK.stand();
}
export async function go(id, ...a) {
  if (id && id.includes(':')) {
    const [x, y] = id.split(':');
    return go(x, y);
  }
  const s = ST[id];
  if (!s) return;
  if (closeF) {
    const f = closeF;
    closeF = null;
    f();
  }
  stopRun();
  $('#big').hidden = true;
  await room(s.r, false);
  look(s.c);
  cur = id;
  dock();
  try {
    await s.f(...a);
  } catch (e) {
    console.error(e);
    toast('This station could not be loaded: ' + e.message);
  }
}
function dock() {
  const d = $('#dock');
  d.replaceChildren(
    h('button', { type: 'button', 'aria-current': !cur, onclick: () => closePanel(true) }, 'Overview'),
    ...Object.entries(ST)
      .filter(([, s]) => s.r === W.name)
      .map(([k, s]) => h('button', { type: 'button', 'aria-current': k === cur, onclick: () => go(k) }, s.n)),
  );
  joy.hidden = !!cur;
  const c = d.querySelector('[aria-current=true]');
  if (c) d.scrollLeft = c.offsetLeft - d.clientWidth / 2 + c.offsetWidth / 2;
}
export async function room(n, home = true) {
  document.querySelectorAll('[data-room]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.room === n));
  if (W.name === n) return;
  if (!api.R[n]) {
    if (!W.room) {
    } else {
      $('#load').hidden = false;
      $('#load').style.opacity = 1;
      $('#load p').textContent = 'Loading: ' + NAME[n];
    }
    const r = await loadRoom(n, (p) => {
      $('.lb i').style.width = 5 + p * 95 + '%';
    });
    api.R[n] = r;
    (({ lab: setupLab, studio: setupStudio, fabrik: setupFabrik })[n] || (() => {}))(r);
  }
  setRoom(api.R[n]);
  if (api.R[n].an) api.R[n].an();
  cur = null;
  dock();
  spots();
  if (home) look(OV[n], true, true);
  setTimeout(() => {
    $('#load').style.opacity = 0;
    setTimeout(() => {
      $('#load').hidden = true;
    }, 450);
  }, 80);
  if (cl && cl.hot)
    try {
      cl.hot.data = { room: n };
    } catch {}
}
import('./p_vibe.js').then((m) => m.ladeTeile()).catch((e) => console.warn(e));
// Markers in the room
let SP = [];
function spots() {
  const b = $('#spots');
  b.replaceChildren();
  SP = Object.entries(ST)
    .filter(([, s]) => s.r === W.name && s.s)
    .map(([k, s]) => {
      const e = h(
        'button.spot',
        { type: 'button', onclick: () => go(k, ...(s.a || [])), 'aria-label': s.l },
        h('i'),
        h('span', {}, s.l),
      );
      b.append(e);
      return { e, p: V(s.s), k };
    });
  wake(3);
}
setOverlay(() => {
  const pl = [];
  for (const s of SP) {
    const q = project(s.p),
      hide = !q.ok || cur;
    if (hide) {
      s.e.style.display = 'none';
      continue;
    }
    s.e.style.display = '';
    const w = (s.w ||= s.e.offsetWidth);
    let y = q.y - 22;
    for (const o of pl) if (Math.abs(o.y - y) < 40 && q.x - 22 < o.x + o.w && q.x + w > o.x) y = o.y - 42;
    pl.push({ x: q.x - 22, y, w });
    s.e.style.transform = `translate(${Math.round(q.x - 22)}px,${Math.round(y)}px)`;
  }
  api.extra.overlay && api.extra.overlay();
});
const TAPB = { plan: 'disp_plan', flip: 'disp_flip', make: 'disp_tv', proj: 'disp_board' };
api.board = (k) => openBoard(api, k);
onPick.f = (id, e, o) => {
  if (id && cur && api.extra.tippen && api.extra.tippen(id, e, o)) return;
  if (!id) {
    if (!cur) WK.tapFloor(e);
    return;
  }
  if (id.startsWith('room:')) return room(id.slice(5)).catch((e) => toast(e.message));
  if (id.startsWith('board:')) return openBoard(api, id.slice(6));
  if (!cur && TAPB[id]) return openBoard(api, TAPB[id]);
  if (id === 'plan' && cur === 'plan') return api.extra.planTap && api.extra.planTap(cast(e, [api.boardMesh]));
  const [a, b] = id.split(':');
  if (a === 'product') {
    go('shelf', b);
    return;
  }
  if (cur !== a) go(a, b);
};
export function panelMesh(room, w, hh, pos, ry, id) {
  // flat screen with a rounded frame
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.y = ry;
  const r = 0.018,
    o = new THREE.Shape(),
    a = w / 2 + 0.022,
    b = hh / 2 + 0.022;
  o.moveTo(-a + r, -b);
  o.lineTo(a - r, -b);
  o.absarc(a - r, -b + r, r, -Math.PI / 2, 0);
  o.lineTo(a, b - r);
  o.absarc(a - r, b - r, r, 0, Math.PI / 2);
  o.lineTo(-a + r, b);
  o.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI);
  o.lineTo(-a, -b + r);
  o.absarc(-a + r, -b + r, r, Math.PI, 1.5 * Math.PI);
  const f = new THREE.Mesh(
    new THREE.ExtrudeGeometry(o, {
      depth: 0.02,
      bevelEnabled: true,
      bevelSize: 0.004,
      bevelThickness: 0.004,
      bevelSegments: 4,
      curveSegments: 10,
    }),
    new THREE.MeshStandardMaterial({ color: '#c9ced2', metalness: 0.9, roughness: 0.32 }),
  );
  g.add(f);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }));
  m.position.z = 0.0255;
  m.userData = { w, h: hh, pick: id };
  g.add(m);
  room.scene.add(g);
  g.updateMatrixWorld(true);
  return { g, m };
}
const boardHits = (r, L) =>
  L.forEach((k) => {
    const m = r.disp[k];
    if (m) {
      m.userData.pick = 'board:' + k;
      m.updateWorldMatrix(true, false);
      r.hits.push(m);
    }
  });
function setupStudio(r) {
  const H = (id, c, s) => hit(r, id, V(c), [s[0], s[2], s[1]]);
  H('print', [0.12, 2.2, 1.25], [0.62, 0.6, 0.85]);
  H('pc', [-2.2, 2.2, 1.1], [1, 0.5, 0.55]);
  H('elec', [-3.1, 0.7, 0.95], [0.8, 1.1, 0.4]);
  H('utm', [3.24, 1.24, 1.3], [0.5, 0.6, 1]);
  H('pack', [3.18, -1.17, 1.05], [0.8, 1.2, 0.5]);
  H('flip', [-1.52, 1.75, 1.35], [0.75, 0.3, 1.1]);
  H('make', [3.56, -1.15, 1.86], [0.12, 1.35, 0.8]);
  H('shelf', [-3.4, -1.6, 1.2], [0.45, 1.6, 2]);
  SC.screen(r, 'disp_pc', 1280, SC.pc);
  SC.screen(r, 'disp_tv', 1400, SC.counter);
  SC.screen(r, 'disp_flip', 800, SC.paperFlip);
  SC.screen(r, 'disp_board', 1100, SC.projects);
  boardHits(r, ['disp_board', 'disp_tv', 'disp_flip', 'disp_pc']);
  if (r.disp.disp_poster) r.disp.disp_poster.visible = false;
  const q = panelMesh(r, 2.7, 1.35, V([1.35, -2.93, 1.6]), Math.PI, 'plan');
  q.g.rotation.y = 0;
  q.g.position.copy(V([1.35, -2.93, 1.6]));
  q.g.rotation.y = Math.PI;
  q.g.updateMatrixWorld(true);
  r.disp.disp_plan = api.boardMesh = q.m;
  r.hits.push(q.m);
  SC.screen(r, 'disp_plan', 2100, SC.whiteboard);
  {
    // View from the window
    const t = new THREE.TextureLoader().load('media/view.webp', () => wake(3));
    t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 8.6), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
    m.rotation.y = Math.PI / 2;
    m.position.copy(V([-7.2, -0.2, 2.3]));
    r.scene.add(m);
  }
  setupSpools(r);
  setupProps(r);
  setupSigns(r);
}
function setupLab(r) {
  import('./arm.js').then((m) => m.setupArm(api, r)).catch((e) => console.error(e));
  const H = (id, c, s) => hit(r, id, V(c), [s[0], s[2], s[1]]);
  H('mt', [3.25, -0.15, 1], [0.6, 0.7, 1.5]);
  H('antrieb', [0, -0.1, 1.1], [0.9, 0.9, 0.6]);
  H('scout', [-1.75, -1.25, 0.4], [0.7, 1, 0.8]);
  H('tele', [-1.45, 1.25, 0.7], [0.5, 0.5, 1.4]);
  H('proj', [-3.02, 2.98, 1.78], [2.8, 0.15, 1.7]);
  H('proj', [3.02, 2.98, 1.78], [2.8, 0.15, 1.7]);
  SC.screen(r, 'disp_projects', 1400, SC.projects);
  SC.screen(r, 'disp_needs', 1400, SC.needs);
  boardHits(r, ['disp_projects', 'disp_needs']);
  setupSigns(r);
}
function setupFabrik(r) {
  setupSigns(r);
  import('./p_fertiger.js').then((m) => m.setupStation(api, r, panelMesh, hit)).catch((e) => console.error(e));
  import('./fabrik.js')
    .then((m) => m.setupFabrik(api, r))
    .catch((e) => {
      console.error(e);
      toast('The factory could not be loaded completely: ' + e.message);
    });
}
api.room = room;
export async function save(name, data, type = 'application/octet-stream') {
  const d = await api.use('downloads'),
    blob = data instanceof Blob ? data : new Blob([data], { type });
  if (d) {
    try {
      await d.save({ filename: name, data: blob });
      toast(name + ' saved');
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  const a = h('a', { download: name });
  a.href = URL.createObjectURL(blob);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2e4);
  toast('Downloading ' + name);
}
api.save = save;
api.ST = ST;
document.title = CONFIG.name;
document.querySelectorAll('[data-brand]').forEach((e) => (e.textContent = CONFIG.name));
logoReady.then(async () => {
  const { logoCanvas } = await import('./brand.js');
  for (const id of ['logo', 'logo2']) {
    const c = logoCanvas(NEON, 128);
    if (c) $('#' + id).src = c.toDataURL();
  }
  SC.redraw();
});
document.querySelectorAll('[data-room]').forEach((b) => {
  b.onclick = () => {
    if (b.dataset.room === W.name) {
      closePanel(true);
      return;
    }
    closePanel(false);
    room(b.dataset.room).catch((e) => toast(e.message));
  };
});
$('#px').onclick = () => closePanel();
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('#panel').hidden && $('#big').hidden) closePanel();
});
(async () => {
  try {
    await Promise.all([document.fonts.load('700 40px Caveat'), document.fonts.load('700 40px Inter')]);
  } catch {}
  const st = D.initStore(cl).catch(() => {}),
    [n, id] = location.hash.slice(1).split('-'),
    hot = cl && cl.hot && cl.hot.data && cl.hot.data.room;
  await Promise.race([st, new Promise((r) => setTimeout(r, 1500))]);
  try {
    await loadAll();
    await room(NAME[n] ? n : NAME[hot] ? hot : 'studio');
    if (id && ST[id]) go(id);
  } catch (e) {
    console.error(e);
    $('#load p').textContent = 'The room could not be loaded (' + e.message + '). Please reload the page.';
    return;
  }
  initAssistant(api);
  api.toast = toast;
  import('./hand.js').then((m) => m.initHand(api)).catch((e) => console.warn(e));
  window.__lab = { api, ST, W, D, WK };
})();
