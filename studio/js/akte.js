// Project record: versions, real prints, tests and notes per product. Stored via data.js
import { h, btn, nf, dur, stat, rows, toast } from './ui.js';
import * as D from './data.js';
import * as M from '../core/mass.js';
import { CONFIG } from './brand.js';
const T = (at) =>
    new Date(at).toLocaleDateString(CONFIG.locale, { day: '2-digit', month: '2-digit' }) +
    ', ' +
    new Date(at).toLocaleTimeString(CONFIG.locale, { hour: '2-digit', minute: '2-digit' }),
  sg = (v, n = 2) => (v > 0 ? '+' : v < 0 ? '−' : '±') + nf(Math.abs(v), n);
export const titel = (id) =>
  (D.find(id) || {}).t || (D.S.teile[id] || {}).t || { antrieb: 'Joint actuator', mess: 'Calibration angle' }[id] || id;
export const liste = (id) => (D.S.akte[id] || {}).L || [];
export const eintrag = (id, e) => {
  const at = Math.max(Date.now(), ...liste(id).map((q) => q.at + 1));
  D.setAkte(id, [...liste(id), { at, ...e }].slice(-60));
  return at;
};
export const laeufe = (mat) =>
  Object.values(D.S.akte)
    .flatMap((a) => (a.L || []).filter((e) => e.k === 'druck' && e.mat === mat))
    .sort((a, b) => a.at - b.at);
export const korr = (mat) =>
  M.ausgleich(laeufe(mat).map((e) => ({ soll: e.soll, ist: e.ist, k: e.kor, gs: e.gs, gi: e.gi, ts: e.ts, ti: e.ti })));
export const korrText = (k) =>
  [
    k.s !== 1 ? `length ${sg((k.s - 1) * 100)} %` : '',
    k.z !== 1 ? `height ${sg((k.z - 1) * 100)} %` : '',
    k.xy ? `contour ${sg(k.xy, 3)} mm` : '',
    k.g !== 1 ? `weight ${sg((k.g - 1) * 100, 0)} %` : '',
    k.t !== 1 ? `time ${sg((k.t - 1) * 100, 0)} %` : '',
  ]
    .filter(Boolean)
    .join(', ') || 'no correction needed';
const ART = {
  druck: 'Real print',
  stand: 'Version',
  antrieb: 'Design',
  test: 'Test',
  qc: 'Inspection',
  angebot: 'Quote',
  notiz: 'Note',
};
const zeile = (id, e, api, neu) => {
  const kopf = ART[e.k] || e.k,
    inn = [];
  if (e.k === 'druck') {
    inn.push(
      rows([
        ...['Width', 'Depth', 'Height'].map((t, i) =>
          e.ist[i] > 0 ? [t, `${nf(e.ist[i], 2)} mm`, `target ${nf(e.soll[i], 2)}, ${sg(e.ist[i] - e.soll[i])} mm`] : null,
        ),
        e.gi ? ['Weight', nf(e.gi, 1) + ' g', `calculated ${nf(e.gs, 1)} g`] : null,
        e.ti ? ['Time', dur(e.ti), `calculated ${dur(e.ts)}`] : null,
      ]),
    );
    if (e.kor) inn.push(h('small', {}, 'Printed with correction: ' + korrText(e.kor)));
  }
  if (e.k === 'stand') inn.push(h('small', {}, e.txt));
  if (e.k === 'angebot') inn.push(h('small', {}, e.txt));
  if (e.k === 'qc' && e.rueck) inn.push(h('p', {}, 'Feedback: ' + e.rueck));
  if (e.k === 'test' || e.k === 'qc')
    inn.push(h('small', { style: `color:${e.ok ? '#3d6b00' : '#b3261e'};font-weight:650` }, e.txt));
  if (e.k === 'notiz') inn.push(h('p', {}, e.txt));
  if (e.k === 'antrieb') inn.push(h('small', {}, e.txt));
  if (e.k === 'antrieb' || (e.k === 'stand' && e.opt))
    inn.push(
      btn(
        'Load this version',
        async () => {
          if (e.k === 'antrieb') {
            (await import('./p_antrieb.js')).lade(e.d, e.z);
            api.go('antrieb');
          } else {
            const P = (await import('./p_print.js')).P;
            P.opt = { ...e.opt };
            api.go('print', id);
          }
          toast('Version loaded');
        },
        'sm',
      ),
    );
  let s = 0;
  const x = btn(
    'Delete',
    () => {
      if (!s) {
        s = 1;
        x.textContent = 'Really delete?';
        return;
      }
      D.setAkte(
        id,
        liste(id).filter((q) => q.at !== e.at),
      );
      neu();
    },
    'sm',
  );
  return h(
    'details.akt',
    {},
    h('summary', {}, h('b', {}, kopf + (e.v ? ' ' + e.v : '')), h('small', {}, T(e.at))),
    h('div', { style: 'display:grid;gap:8px' }, ...inn, x),
  );
};
export function akteTab(api, id, extra = []) {
  const w = h('div', { style: 'display:grid;gap:12px' }),
    neu = () => {
      const L = liste(id),
        i = h('input.txt', { type: 'text', placeholder: 'Add a note', maxlength: '400', 'aria-label': 'Note' });
      w.replaceChildren(
        ...extra.map((f) => f(neu)),
        h(
          'form',
          {
            style: 'display:flex;gap:8px',
            onsubmit: (e) => {
              e.preventDefault();
              const t = i.value.trim();
              if (!t) return;
              eintrag(id, { k: 'notiz', txt: t });
              neu();
            },
          },
          i,
          btn('Save', () => i.form.requestSubmit(), 'pri'),
        ),
        ...(L.length
          ? [
              h(
                'div.list',
                {},
                L.slice()
                  .reverse()
                  .map((e) => zeile(id, e, api, neu)),
              ),
              btn('Record as spreadsheet', () => csv(api, id)),
            ]
          : [h('p.dim', {}, 'Still empty. Versions, real prints, tests and notes are collected here.')]),
      );
    };
  neu();
  return [w];
}
export function csv(api, id) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`,
    z = (v) => (v ? String(v) : ''),
    L = liste(id).map((e) =>
      [
        T(e.at),
        ART[e.k] || e.k,
        e.v || '',
        e.txt || '',
        e.mat || '',
        ...[0, 1, 2].flatMap((i) => (e.soll ? [z(e.soll[i]), z(e.ist[i])] : ['', ''])),
        z(e.gs),
        z(e.gi),
        z(e.ts && (e.ts / 60).toFixed(0)),
        z(e.ti && (e.ti / 60).toFixed(0)),
      ]
        .map(q)
        .join(','),
    );
  api.save(
    `record-${titel(id).replace(/[^\p{L}\p{N}_-]+/gu, '-')}.csv`,
    '\ufeff' +
      [
        'Date,Type,Number,Text,Material,Target X,Actual X,Target Y,Actual Y,Target Z,Actual Z,Grams calculated,Grams actual,Minutes calculated,Minutes actual',
        ...L,
      ].join('\r\n'),
    'text/csv',
  );
}
export const openAkte = (api, id) =>
  api.panel({ title: 'Record: ' + titel(id), sub: 'Versions, prints, tests', tabs: [['', () => akteTab(api, id)]] });
export const akten = (api) => {
  const L = Object.entries(D.S.akte)
    .filter(([, a]) => a.L && a.L.length)
    .sort((a, b) => b[1].L.at(-1).at - a[1].L.at(-1).at);
  return L.length
    ? [
        h(
          'div.list',
          {},
          L.map(([id, a]) =>
            h(
              'button.item',
              { type: 'button', onclick: () => openAkte(api, id) },
              h(
                'div',
                {},
                h('b', {}, titel(id)),
                h('small', {}, `${a.L.length} ${a.L.length === 1 ? 'entry' : 'entries'}, last ${T(a.L.at(-1).at)}`),
              ),
            ),
          ),
        ),
      ]
    : [h('p.dim', {}, 'No record yet. It starts with the first saved version or the first real print.')];
};
// Log a real print: s is the sliced part
export function openMess(api, s) {
  const { id, mat, soll, kor, gs, ts } = s,
    F = [],
    feld = (l, d, e) => {
      const i = h('input.num', { type: 'text', inputmode: 'decimal', autocomplete: 'off', placeholder: d, 'aria-label': l });
      F.push(i);
      return h('label.mess', {}, h('span', {}, l), i, h('em', {}, e));
    },
    wert = (i) => {
      const v = parseFloat(String(F[i].value).replace(',', '.'));
      return isFinite(v) && v > 0 ? v : 0;
    },
    out = h('div', { 'aria-live': 'polite', style: 'display:grid;gap:10px' });
  let trotz = false;
  const sich = () => {
    const ist = [0, 1, 2].map(wert),
      gi = wert(3),
      ti = wert(4) * 60;
    if (!ist.some(Boolean) && !gi && !ti) {
      out.replaceChildren(h('div.note.warn', {}, 'Enter at least one value.'));
      return;
    }
    const A = M.auffaellig(soll, ist);
    if (A.length && !trotz) {
      trotz = true;
      out.replaceChildren(
        h(
          'div.note.warn',
          {},
          h('b', {}, 'Please measure again'),
          `${A.map((i) => ['Width', 'Depth', 'Height'][i]).join(' and ')} differs a lot. If the value is right, tap "Save" again.`,
        ),
      );
      return;
    }
    eintrag(id, {
      k: 'druck',
      mat,
      soll: soll.map((v) => +v.toFixed(2)),
      ist,
      gs: +gs.toFixed(2),
      gi,
      ts: Math.round(ts),
      ti: Math.round(ti),
      ...(kor ? { kor } : {}),
    });
    const k = korr(mat),
      e = ist.map((v, i) => (v ? Math.abs(v - soll[i]) : null)).filter((v) => v !== null);
    out.replaceChildren(
      h(
        'div.note.ok',
        {},
        h('b', {}, 'Saved'),
        e.length ? `Largest deviation ${nf(Math.max(...e), 2)} mm.` : 'Weight and time have been saved.',
      ),
      h('p', {}, `Correction for the next print in ${mat}: ${korrText(k)}.`),
      h(
        'div.acts',
        {},
        btn(
          'Slice again with correction',
          async () => {
            const m = await import('./p_print.js');
            m.P.s = null;
            m.P.kor = true;
            api.go('print', id);
          },
          'neon',
        ),
        btn('View record', () => openAkte(api, id)),
      ),
    );
  };
  api.panel({
    title: 'Log a real print',
    sub: `${titel(id)}, ${mat}`,
    tabs: [
      [
        '',
        () => [
          h('p', {}, 'Measure the cold part with a calliper at its outermost points. Empty fields are ignored.'),
          feld('Width X', nf(soll[0], 2), 'mm'),
          feld('Depth Y', nf(soll[1], 2), 'mm'),
          feld('Height Z', nf(soll[2], 2), 'mm'),
          feld('Weight', nf(gs, 1), 'g'),
          feld('Print time', nf(ts / 60), 'min'),
          btn('Save', sich, 'neon'),
          out,
          h(
            'p.dim',
            {},
            'Most accurate with the calibration angle 100 × 50 × 20 mm: two different lengths separate shrinkage from line width.',
          ),
        ],
      ],
    ],
  });
}
