// Production planning: spreads orders over printers, counts manual work only in working hours and finds the bottleneck.
// All times in hours from midnight of the start day. Runs in the browser and in Node.
export const NORM = {
  n: 6,
  robo: true,
  linie: true,
  leute: 1,
  ab: 8,
  std: 8,
  sa: false,
  wechsel: 5,
  ruest: 20,
  mont: 10,
  pruef: 2,
  pack: 3,
  aus: 5,
};
const TAG = 24,
  EPS = 1e-6;
// National public holidays (Germany, change for your country). Easter after Gauss/Butcher
function ostern(j) {
  const a = j % 19,
    b = Math.floor(j / 100),
    c = j % 100,
    d = b >> 2,
    e = b % 4,
    f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30,
    i = c >> 2,
    k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451),
    n = h + l - 7 * m + 114;
  return new Date(j, Math.floor(n / 31) - 1, (n % 31) + 1);
}
export function feiertag(d) {
  const k = (d.getMonth() + 1) * 100 + d.getDate();
  if ([101, 501, 1003, 1225, 1226].includes(k)) return true;
  const o = ostern(d.getFullYear()),
    t = Math.round(
      (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(o.getFullYear(), o.getMonth(), o.getDate())) / 864e5,
    );
  return [-2, 1, 39, 50].includes(t);
}
export const tagVon = (t0, i) => new Date(t0.getFullYear(), t0.getMonth(), t0.getDate() + i);
export function kalender(t0, s) {
  const memo = new Map(),
    offen = (i) => {
      let v = memo.get(i);
      if (v === undefined) {
        const d = tagVon(t0, i),
          w = d.getDay();
        v = w !== 0 && (w !== 6 || s.sa) && !feiertag(d);
        memo.set(i, v);
      }
      return v;
    },
    A = s.ab,
    E = Math.min(24, s.ab + s.std);
  // next moment when somebody is there
  const naechst = (t) => {
    for (let g = 0; g < 4000; g++) {
      const i = Math.floor(t / TAG + EPS),
        h = t - i * TAG;
      if (offen(i) && h < E - EPS) return i * TAG + Math.max(h, A);
      t = (i + 1) * TAG;
    }
    return t;
  };
  const plus = (t, d) => {
    t = naechst(t);
    for (let g = 0; g < 4000; g++) {
      const i = Math.floor(t / TAG + EPS),
        r = i * TAG + E - t;
      if (d <= r + EPS) return t + d;
      d -= r;
      t = naechst((i + 1) * TAG);
    }
    return t;
  };
  const stunden = (a, b) => {
    let s = 0;
    for (let i = Math.floor(a / TAG); i * TAG < b; i++)
      if (offen(i)) s += Math.max(0, Math.min(b, i * TAG + E) - Math.max(a, i * TAG + A));
    return s;
  };
  return { offen, naechst, plus, stunden };
}
// Order: { id, p (product), z (units), fertig (done), f (due date yyyy-mm-dd), k (units per plate) }; teil(p) returns { h, farben, gramm }
export function plane(auftraege, einst, teil, jetzt = new Date()) {
  const s = { ...NORM, ...einst },
    t0 = tagVon(jetzt, 0),
    start = (jetzt - t0) / 36e5,
    K = kalender(t0, s),
    hand = (s.mont + (s.linie ? 0 : s.pruef + s.pack)) / 60;
  const tage = (f) => {
    const [j, m, d] = String(f).split('-').map(Number);
    return Math.round((Date.UTC(j, m - 1, d) - Date.UTC(t0.getFullYear(), t0.getMonth(), t0.getDate())) / 864e5);
  };
  const A = auftraege.map((a, i) => {
    const q = teil(a.p) || { h: 1, farben: '', gramm: 0 },
      rest = Math.max(0, Math.round(a.z) - Math.round(a.fertig || 0)),
      roh = Math.ceil(rest / (1 - Math.min(0.5, s.aus / 100)) - EPS),
      k = Math.max(1, Math.round(a.k || 1));
    return {
      ...a,
      i,
      rest,
      roh,
      k,
      h: q.h,
      farben: q.farben,
      gramm: q.gramm * roh,
      bis: a.f ? (tage(a.f) + 1) * TAG : Infinity,
      jobs: [],
      ende: start,
      druck: start,
    };
  });
  const reihe = A.filter((a) => a.rest > 0).sort((a, b) => a.bis - b.bis || a.i - b.i),
    M = Array.from({ length: Math.max(1, s.n) }, () => ({ t: start, farben: null, a: null, voll: 0 })),
    jobs = [];
  for (const a of reihe)
    for (let r = a.roh; r > 0; r -= a.k) {
      const st = Math.min(a.k, r),
        d = st * a.h;
      let b = -1,
        bs = Infinity;
      // A person changes the material. Empty printers and equal colours start at once.
      M.forEach((m, i) => {
        const t = m.farben !== null && m.farben !== a.farben ? K.plus(m.t, s.ruest / 60) : m.t,
          w = t + (m.a === a.id ? 0 : 1e-4);
        if (w < bs - EPS) {
          bs = w;
          b = i;
        }
      });
      const m = M[b],
        von = m.farben !== null && m.farben !== a.farben ? K.plus(m.t, s.ruest / 60) : m.t,
        bis = von + d,
        j = { a: a.id, p: a.p, m: b, von, bis, st };
      m.t = j.raus = s.robo ? bis + s.wechsel / 60 : K.plus(bis, s.wechsel / 60);
      m.farben = a.farben;
      m.a = a.id;
      m.voll += d;
      jobs.push(j);
      a.jobs.push(j);
      a.druck = Math.max(a.druck, bis);
    }
  // Manual work in the order the parts arrive
  const H = Array(Math.max(1, s.leute)).fill(start),
    nach = Object.fromEntries(A.map((a) => [a.id, a])),
    fertig = [];
  let handH = 0;
  for (const j of [...jobs].sort((a, b) => a.raus - b.raus)) {
    const a = nach[j.a];
    for (let q = 0; q < j.st; q++) {
      let i = 0;
      H.forEach((t, k) => {
        if (t < H[i]) i = k;
      });
      const e = hand > 0 ? K.plus(Math.max(H[i], j.raus), hand) : j.raus;
      if (hand > 0) H[i] = e;
      handH += hand;
      fertig.push({ t: e, a: a.id, p: a.p });
      a.ende = Math.max(a.ende, e);
    }
  }
  fertig.sort((a, b) => a.t - b.t);
  const ende = Math.max(start, ...A.map((a) => a.ende)),
    dEnde = Math.max(start, ...jobs.map((j) => j.bis)),
    dauer = Math.max(EPS, dEnde - start),
    druckH = jobs.reduce((x, j) => x + j.bis - j.von, 0);
  for (const a of A) {
    a.spaet = a.rest && a.ende > a.bis ? Math.floor(a.ende / TAG - EPS) + 1 - a.bis / TAG : 0;
  }
  const nutzD = jobs.length ? druckH / (dauer * M.length) : 0,
    da = K.stunden(start, Math.max(start + EPS, ende)),
    nutzH = da > 0 ? Math.min(1, handH / (da * H.length)) : 0;
  return {
    s,
    t0,
    start,
    ende,
    A,
    jobs,
    fertig,
    M: M.map((m) => m.voll),
    druckH,
    handH,
    nutzD,
    nutzH,
    roh: A.reduce((x, a) => x + a.roh, 0),
    rest: A.reduce((x, a) => x + a.rest, 0),
    spaet: Math.max(0, ...A.map((a) => a.spaet)),
    eng: nutzH > nutzD ? 'hand' : 'druck',
    K,
  };
}
// Smallest change that makes everything on time. Otherwise the change that saves the most time.
export function rat(P, auftraege, einst, teil, jetzt) {
  if (!P.jobs.length) return null;
  const s = P.s,
    V = [];
  if (!s.robo) V.push([{ robo: true }, 'a robot removes the parts']);
  if (!s.linie) V.push([{ linie: true }, 'checking and packing on the line']);
  for (let n = s.n + 1; n <= 12; n++) V.push([{ n }, `${n} printers`]);
  for (let l = s.leute + 1; l <= 4; l++) V.push([{ leute: l }, `${l} people at the workbench`]);
  if (!s.sa) V.push([{ sa: true }, 'work on Saturdays']);
  const L = V.map(([d, t]) => ({ d, t, P: plane(auftraege, { ...einst, ...d }, teil, jetzt) }));
  if (P.spaet) {
    const g = L.find((q) => !q.P.spaet);
    if (g) return { ...g, passt: true };
  }
  const b = L.filter((q) => q.d.n === undefined || q.d.n === s.n + 1)
    .filter((q) => q.d.leute === undefined || q.d.leute === s.leute + 1)
    .sort((a, b) => a.P.ende - b.P.ende)[0];
  return b && P.ende - b.P.ende > 2 ? { ...b, passt: false, spart: P.ende - b.P.ende } : null;
}
// What happens at time t: printers, finished parts and queue
export function stand(P, t) {
  const D = P.M.map(() => null);
  for (const j of P.jobs)
    if (j.von <= t && j.raus > t)
      D[j.m] = { ...j, k: Math.min(1, (t - j.von) / Math.max(EPS, j.bis - j.von)), wartet: t >= j.bis };
  const f = {};
  let n = 0;
  for (const q of P.fertig) {
    if (q.t > t) break;
    f[q.a] = (f[q.a] || 0) + 1;
    n++;
  }
  const g = P.jobs.reduce((x, j) => x + (j.raus <= t ? j.st : 0), 0);
  return { D, f, n, lager: g - n };
}
const zwei = (x) => String(x).padStart(2, '0');
export const datum = (P, t) => {
  const d = tagVon(P.t0, Math.floor(t / TAG + EPS)),
    m = Math.round((t - Math.floor(t / TAG + EPS) * TAG) * 60);
  return {
    d,
    h: `${zwei(Math.min(23, Math.floor(m / 60)))}:${zwei(m >= 1440 ? 59 : m % 60)}`,
    t: `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]} ${d.getDate()} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getMonth()]}`,
  };
};
export function csv(P, name) {
  const q = (v) => `"${String(v).replace(/"/g, '""')}"`,
    z = (t) => {
      const d = datum(P, t);
      return `${d.d.getFullYear()}-${zwei(d.d.getMonth() + 1)}-${zwei(d.d.getDate())} ${d.h}`;
    },
    L = ['Printer,Order,Units on the plate,Start,Print done,Hours'];
  for (const j of [...P.jobs].sort((a, b) => a.m - b.m || a.von - b.von))
    L.push([j.m + 1, q(name(j.p)), j.st, z(j.von), z(j.bis), (j.bis - j.von).toFixed(2)].join(','));
  L.push('', 'Order,Units open,Units printed incl. scrap,Due date,Finished,Days late,Grams');
  for (const a of P.A)
    L.push([q(name(a.p)), a.rest, a.roh, a.f || '', a.rest ? z(a.ende) : 'done', a.spaet, Math.round(a.gramm)].join(','));
  return '\ufeff' + L.join('\r\n');
}
