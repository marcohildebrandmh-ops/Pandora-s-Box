// Products, robots, projects and everything the user saves
import { toast } from './ui.js';
import { CONFIG } from '../config.js';
import { cost, compare, GDEF } from '../core/cost.js';
export { CONFIG };
export const PHASES = ['Idea', 'Concept', 'Design', 'Prototype', 'Test', 'Packaging', 'Production', 'Market'];
const item = (p, grp) => ({
  id: p.id,
  t: p.title,
  mat: p.material,
  ph: p.phase || 0,
  need: [...(p.todo || [])],
  bom: p.bom || [],
  parts: p.parts,
  grp,
});
export const PROD = CONFIG.products.map((p) => item(p, 'produkt'));
export const BOTS = CONFIG.robots.map((p) => item(p, 'geraet'));
export const all = () => [...PROD, ...BOTS, ...own()];
export const find = (id) => all().find((p) => p.id === id);
export const botCost = (b) => b.bom.reduce((s, q) => s + q[1], 0);
// Storage: the artifact database in Claude, otherwise this browser
export const S = {
  spool: { 0: 1000, 1: 1000, 2: 1000, 3: 1000 },
  set: {},
  plan: {},
  needs: {},
  proj: {},
  akte: {},
  teile: {},
  wege: {},
  fab: null,
  prints: 0,
};
// Own projects and extra to-dos for the products
export const own = () =>
  Object.entries(S.proj)
    .filter(([, d]) => d.t)
    .map(([id, d]) => ({ id, t: d.t, d: d.d || '', notes: d.notes || [], ph: 0, need: d.need || [], grp: 'eigen', own: true }))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
const BASE = Object.fromEntries([...PROD, ...BOTS].map((p) => [p.id, p.need]));
const mix = () =>
  [...PROD, ...BOTS].forEach((p) => {
    const d = S.proj[p.id];
    p.need = [...BASE[p.id], ...((d && d.need) || [])];
    p.notes = (d && d.notes) || [];
  });
let db = null;
const subs = new Set();
export const onStore = (f) => subs.add(f);
const tell = () => {
  mix();
  subs.forEach((f) => f());
};
const DEFPLAN = {};
[...PROD, ...BOTS].forEach((p, i) => {
  DEFPLAN[p.id] = { ph: p.ph, start: ((i * 2) % 7) - 3, w: 6 + ((i * 3) % 5) };
});
export const plan = (id) => ({ ...(DEFPLAN[id] || { ph: 0, start: 0, w: 6 }), ...(S.plan[id] || {}) });
const local = () => {
  try {
    localStorage.setItem('vibe-studio', JSON.stringify(S));
  } catch {}
};
export async function initStore(cl) {
  try {
    const q = JSON.parse(localStorage.getItem('vibe-studio') || 'null');
    if (q)
      for (const k in q)
        if (S[k] && typeof S[k] === 'object') Object.assign(S[k], q[k]);
        else S[k] = q[k];
  } catch {}
  db = cl ? await cl.use('db').catch(() => null) : null;
  tell();
  if (!db) return;
  try {
    db.collection('projects').onSnapshot(
      (s) => {
        if (!(s.metadata && s.metadata.fromCache)) S.proj = {};
        s.docs.forEach((d) => {
          S.proj[d.id] = d.data();
        });
        local();
        tell();
      },
      () => {},
    );
  } catch {}
  for (const c of ['teile', 'wege'])
    try {
      db.collection(c).onSnapshot(
        (s) => {
          if (!(s.metadata && s.metadata.fromCache)) S[c] = {};
          s.docs.forEach((d) => {
            S[c][d.id] = d.data();
          });
          local();
          tell();
        },
        () => {},
      );
    } catch {}
  for (const [c, f] of [
    [
      'plan',
      (id, d) => {
        S.plan[id] = d;
      },
    ],
    [
      'spool',
      (id, d) => {
        S.spool[id.slice(1)] = d.g;
      },
    ],
    [
      'needs',
      (id, d) => {
        S.needs[id] = d.done;
      },
    ],
    [
      'akte',
      (id, d) => {
        S.akte[id] = d;
      },
    ],
    [
      'settings',
      (id, d) => {
        if (id === 'main') Object.assign(S.set, d);
        if (id === 'fabrik') S.fab = d;
      },
    ],
  ])
    try {
      db.collection(c).onSnapshot(
        (s) => {
          s.docs.forEach((d) => f(d.id, d.data()));
          tell();
        },
        () => {},
      );
    } catch {}
}
const busy = {},
  next = {};
async function put(path, d) {
  local();
  tell();
  if (!db) return;
  if (busy[path]) {
    next[path] = d;
    return;
  }
  busy[path] = 1;
  try {
    await db.doc(path).set(d);
  } catch {
    toast('Not saved. Please check your connection.');
  }
  busy[path] = 0;
  if (next[path]) {
    const n = next[path];
    delete next[path];
    put(path, n);
  }
}
export const setPlan = (id, d) => {
  S.plan[id] = { ...plan(id), ...d };
  put('plan/' + id, S.plan[id]);
};
export const setSpool = (i, g) => {
  S.spool[i] = Math.max(0, Math.round(g * 10) / 10);
  put('spool/s' + i, { g: S.spool[i] });
};
const putProj = (id, d) => {
  S.proj[id] = d;
  put('projects/' + id, d);
};
export const addProj = (t, d = '', need = [], pl = {}) => {
  const id = 'p' + Date.now().toString(36);
  putProj(id, {
    t: String(t).slice(0, 60),
    d: String(d).slice(0, 600),
    need: need.map((x) => String(x).slice(0, 120)).slice(0, 30),
    notes: [],
  });
  setPlan(id, { ph: 0, start: Math.floor(nowW()), w: 6, ...pl });
  return id;
};
export const editProj = (id, f) => {
  const p = S.proj[id];
  if (p && p.t) putProj(id, { ...p, ...f });
};
export const addNeeds = (id, L) => {
  const p = S.proj[id] || {};
  putProj(id, { ...p, need: [...(p.need || []), ...L.map((x) => String(x).slice(0, 120))].slice(0, 60) });
};
export const addNote = (id, t) => {
  const p = S.proj[id] || {};
  putProj(id, { ...p, notes: [...(p.notes || []), String(t).slice(0, 400)].slice(-40) });
};
export const dropProj = async (id) => {
  const p = S.proj[id];
  if (!p || !p.t) return;
  delete S.proj[id];
  delete S.plan[id];
  local();
  tell();
  if (db)
    try {
      await db.doc('projects/' + id).delete();
      await db.doc('plan/' + id).delete();
    } catch {
      toast('Not deleted. Please check your connection.');
    }
};
export const setAkte = (id, L) => {
  S.akte[id] = { L };
  put('akte/' + id, S.akte[id]);
};
export const setTeil = (id, d) => {
  S.teile[id] = d;
  put('teile/' + id, d);
};
export const dropTeil = async (id) => {
  delete S.teile[id];
  local();
  tell();
  if (db)
    try {
      await db.doc('teile/' + id).delete();
    } catch {
      toast('Not deleted. Please check your connection.');
    }
};
export const setWeg = (id, d) => {
  S.wege[id] = d;
  put('wege/' + id, d);
};
export const dropWeg = async (id) => {
  delete S.wege[id];
  local();
  tell();
  if (db)
    try {
      await db.doc('wege/' + id).delete();
    } catch {
      toast('Not deleted. Please check your connection.');
    }
};
export const setNeed = (id, done) => {
  S.needs[id] = done;
  put('needs/' + id, { done });
};
export const setFab = (d) => {
  S.fab = d;
  put('settings/fabrik', d);
};
export const setSet = (d) => {
  Object.assign(S.set, d);
  put('settings/main', { ...S.set });
};
export const openNeeds = () =>
  all()
    .flatMap((p) => p.need.map((t, i) => ({ id: p.id + '-' + i, p, t })))
    .filter((n) => !S.needs[n.id]);
export const WEEK0 = (() => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
})();
export const kw = (i) => {
  const d = new Date(WEEK0);
  d.setDate(d.getDate() + i * 7);
  const t = new Date(d);
  t.setDate(t.getDate() + 3);
  const j = new Date(t.getFullYear(), 0, 4);
  return Math.round(((t - j) / 864e5 + (j.getDay() || 7) - 4) / 7) + 1;
};
export const nowW = () => (Date.now() - WEEK0) / 6048e5;
export { cost, compare, GDEF };
