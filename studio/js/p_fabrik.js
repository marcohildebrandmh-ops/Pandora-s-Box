// Factory panel: orders, hall, run, material
import { h, $, btn, seg, slider, sel, num, rows, nf, eur, toast } from './ui.js';
import { CONFIG } from './brand.js';
import * as D from './data.js';
import * as F from '../core/fabrik.js';
import * as X from './fabrik.js';
const { Z } = X,
  tg = (n) => (n === 1 ? '1 day' : nf(n) + ' days');
const urteil = (kurz) => {
  const P = Z.P,
    w = h('div', { style: 'display:grid;gap:8px' }),
    r = Z.rat;
  if (!P.rest) {
    w.append(h('div.note', {}, 'Everything is made. Add a new order.'));
    return w;
  }
  const e = F.datum(P, P.ende);
  w.append(
    h(
      'div.note' + (P.spaet ? '.warn' : '.ok'),
      {},
      P.spaet
        ? `${P.A.filter((a) => a.spaet).length === 1 ? 'One order is' : 'Orders are'} up to ${tg(P.spaet)} late. All done on ${e.t}`
        : `On time. All done on ${e.t} at ${e.h}.`,
    ),
  );
  if (r && !(kurz && !P.spaet))
    w.append(
      h(
        'p',
        { style: 'margin:0' },
        r.passt ? `To be on time: ${r.t}.` : `Biggest gain: ${r.t}. Then all is done on ${F.datum(r.P, r.P.ende).t}.`,
      ),
      btn(
        'Apply',
        () => {
          X.setze(null, { ...X.einst(), ...r.d });
          toast(r.t);
        },
        'sm',
      ),
    );
  return w;
};
export async function openFabrik(api, tab = 0) {
  for (let i = 0; i < 100 && !Z.R; i++) await new Promise((r) => setTimeout(r, 100));
  if (!Z.R) return toast('The hall is still loading. Please tap again in a moment.');
  X.rechne();
  let offen = null,
    zeig = null;
  const E = () => X.einst(),
    se = (d) => X.setze(null, { ...E(), ...d });
  const auf = () => {
    const w = h('div', { style: 'display:grid;gap:12px' }),
      A = () => X.auftraege().map((a) => ({ ...a })),
      sp = (L) => X.setze(L);
    zeig = (nurZeit) => {
      if (nurZeit) return;
      const P = Z.P;
      w.replaceChildren(
        urteil(1),
        h(
          'div.list',
          {},
          P.A.map((a) => {
            const q = X.auftraege().find((b) => b.id === a.id),
              z = (d) => sp(A().map((b) => (b.id === a.id ? { ...b, ...d } : b))),
              auf_ = offen === a.id;
            return h(
              'div.fauf',
              {},
              h(
                'button.item',
                {
                  type: 'button',
                  'aria-expanded': String(auf_),
                  onclick: () => {
                    offen = auf_ ? null : a.id;
                    zeig();
                  },
                },
                h('i', { style: `background:${X.farbe(a.id)}` }),
                h(
                  'div',
                  {},
                  h('b', {}, `${nf(a.z)} × ${X.name(a.p)}`),
                  h(
                    'small',
                    { style: a.spaet ? 'color:#a34700;font-weight:650' : '' },
                    q.ext
                      ? 'made externally'
                      : !a.rest
                        ? 'done'
                        : `done ${F.datum(P, a.ende).t}` +
                          (a.spaet
                            ? `, ${tg(a.spaet)} late`
                            : a.f
                              ? `, due ${new Date(a.f + 'T00:00').toLocaleDateString(CONFIG.locale, { day: 'numeric', month: 'short' })}`
                              : ''),
                  ),
                ),
              ),
              auf_
                ? h(
                    'div.fed',
                    {},
                    h(
                      'label.mess',
                      {},
                      h('span', {}, 'Quantity'),
                      num(q.z, (v) => z({ z: Math.max(1, Math.min(5000, Math.round(v))) }), {
                        min: 1,
                        step: 1,
                        label: 'Quantity',
                      }),
                      h('em', {}, 'pcs'),
                    ),
                    h(
                      'label.mess',
                      {},
                      h('span', {}, 'Already done'),
                      num(q.fertig || 0, (v) => z({ fertig: Math.max(0, Math.min(q.z, Math.round(v))) }), {
                        min: 0,
                        step: 1,
                        label: 'Already done',
                      }),
                      h('em', {}, 'pcs'),
                    ),
                    h(
                      'label.mess',
                      {},
                      h('span', {}, 'Per print plate'),
                      num(q.k || 1, (v) => z({ k: Math.max(1, Math.min(50, Math.round(v))) }), {
                        min: 1,
                        step: 1,
                        label: 'Units per print plate',
                      }),
                      h('em', {}, 'pcs'),
                    ),
                    h(
                      'label.mess',
                      {},
                      h('span', {}, 'Due date'),
                      (() => {
                        const i = h('input.txt', { type: 'date', 'aria-label': 'Due date' });
                        i.value = q.f || '';
                        i.onchange = () => z({ f: i.value || null });
                        return i;
                      })(),
                    ),
                    h('p.dim', { style: 'margin:0' }, `One part takes ${nf(a.h, 1)} hours to print.`),
                    h(
                      'div.acts',
                      {},
                      btn('Print in the workshop', () => api.go('print', a.p), 'sm'),
                      btn(
                        q.ext ? 'Print in-house again' : 'Make externally',
                        () => {
                          z({ ext: !q.ext });
                          if (!q.ext) {
                            toast('Removed from your print plan');
                          }
                        },
                        'sm',
                      ),
                      q.ext ? btn('Price and check', () => api.go('fertiger', a.p, a.z), 'sm') : null,
                      (() => {
                        let s = 0;
                        const x = btn(
                          'Delete',
                          () => {
                            if (!s) {
                              s = 1;
                              x.textContent = 'Really delete?';
                              return;
                            }
                            offen = null;
                            sp(A().filter((b) => b.id !== a.id));
                          },
                          'sm',
                        );
                        return x;
                      })(),
                    ),
                  )
                : null,
            );
          }),
        ),
        btn(
          'New order',
          () => {
            const id = 'a' + Date.now().toString(36),
              d = new Date();
            d.setDate(d.getDate() + 14);
            offen = id;
            sp([
              ...(X.beispiel() ? [] : A()),
              {
                id,
                p: neu.value,
                z: 10,
                f: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
              },
            ]);
          },
          'neon',
        ),
        h('label', { style: 'display:grid;gap:6px' }, h('span.dim', {}, 'Product for the new order'), neu),
        X.beispiel() ? h('p.dim', {}, 'These are sample orders. They disappear with your first order.') : null,
      );
    };
    const neu = sel(X.teile(), D.PROD[0].id, () => {}, 'Product');
    zeig();
    return [w];
  };
  const halle = () => {
    const w = h('div', { style: 'display:grid;gap:14px' }),
      u = h('div'),
      e = E(),
      ja = (t, k, d) =>
        h(
          'label.fsw',
          {},
          h('div', {}, h('b', {}, t), h('small', {}, d)),
          (() => {
            const i = h('input', { type: 'checkbox', role: 'switch', 'aria-label': t });
            i.checked = !!E()[k];
            i.onchange = () => se({ [k]: i.checked });
            return i;
          })(),
        ),
      sl = (t, a, b, s, k, f) =>
        slider(t, a, b, s, e[k], f, (v, fertig) => {
          if (fertig) se({ [k]: v });
        });
    const regler = () => {
      const q = E();
      w.replaceChildren(
        u,
        slider(
          'Printers',
          1,
          12,
          1,
          q.n,
          (v) => String(v),
          (v) => {
            if (v !== E().n) se({ n: v });
          },
        ),
        ja('Robot removes parts', 'robo', 'Keeps printing at night and at weekends'),
        ja('Check and pack on the line', 'linie', 'Camera and second robot instead of manual work'),
        slider(
          'People at the workbench',
          1,
          4,
          1,
          q.leute,
          (v) => String(v),
          (v, f) => {
            if (f) se({ leute: v });
          },
        ),
        slider(
          'Working hours per day',
          4,
          16,
          1,
          q.std,
          (v) => `${v} h, from ${q.ab}:00`,
          (v, f) => {
            if (f) se({ std: Math.min(v, 24 - q.ab) });
          },
        ),
        ja('Work on Saturdays', 'sa', 'Public holidays stay free'),
        h(
          'details',
          {},
          h('summary', {}, 'Change assumptions'),
          h(
            'div',
            { style: 'display:grid;gap:8px;padding-top:10px' },
            [
              ['mont', 'Assembly per part', 'min'],
              ['pruef', 'Checking by hand', 'min'],
              ['pack', 'Packing by hand', 'min'],
              ['ruest', 'Filament change', 'min'],
              ['wechsel', 'Plate change', 'min'],
              ['aus', 'Scrap', '%'],
            ].map(([k, t, ein]) =>
              h(
                'label.mess',
                {},
                h('span', {}, t),
                num(q[k], (v) => se({ [k]: Math.max(0, Math.min(k === 'aus' ? 50 : 600, v)) }), { min: 0, label: t }),
                h('em', {}, ein),
              ),
            ),
          ),
        ),
      );
    };
    let auftr = '';
    zeig = (z) => {
      if (z) return;
      u.replaceChildren(urteil());
      const s = JSON.stringify(E());
      if (s !== auftr) {
        auftr = s;
        for (const i of w.querySelectorAll('input[role=switch]')) {
          const k = { 'Robot removes parts': 'robo', 'Check and pack on the line': 'linie', 'Work on Saturdays': 'sa' }[
            i.getAttribute('aria-label')
          ];
          i.checked = !!E()[k];
        }
        const S = [...w.querySelectorAll('.sl')];
        S[0].set(E().n);
        S[1].set(E().leute);
      }
    };
    regler();
    zeig();
    return [w];
  };
  const ablauf = () => {
    const u = h('div'),
      b = btn(
        '',
        () => {
          X.schalte(!laeuft());
          zeig();
        },
        'neon',
      ),
      laeuft = () => Z.an && Z.t < Z.P.ende;
    zeig = () => {
      const P = Z.P,
        s = F.stand(P, Z.t),
        d = F.datum(P, Z.t),
        n = s.D.filter((q) => q && !q.wartet).length;
      b.textContent = laeuft() ? 'Pause' : Z.t >= P.ende ? 'Play again' : 'Continue';
      u.replaceChildren(
        rows([
          ['Time', `${d.t} ${d.h}`],
          ['Printers running', `${n} of ${P.s.n}`],
          ['Finished', `${nf(s.n)} of ${nf(P.roh)}`],
          ['Waiting for manual work', nf(s.lager)],
        ]),
      );
    };
    zeig();
    return [
      h(
        'p.dim',
        {},
        'Printers and board follow your plan. Belt, arms and mobile robot show the path of one part at normal speed.',
      ),
      h('span.dim', {}, 'Time-lapse per second'),
      seg(
        [
          ['0.25', '15 min'],
          ['1', '1 h'],
          ['6', '6 h'],
          ['24', '1 day'],
        ],
        String(Z.v),
        (v) => {
          Z.v = +v;
        },
      ),
      b,
      u,
      btn('View the plan large', () => api.board('disp_fabrik')),
    ];
  };
  const material = () => {
    const w = h('div', { style: 'display:grid;gap:12px' });
    zeig = (z) => {
      if (z) return;
      const P = Z.P,
        m = {};
      let hk = 0,
        strom = 0;
      for (const a of P.A) {
        if (!a.rest) continue;
        const c = D.cost(a.p);
        if (!c) continue;
        hk += c.hk * a.roh;
        strom += c.h * a.roh * D.GDEF.kw;
        for (const [n, g] of c.lines) m[n] = (m[n] || 0) + g * a.roh * (1 + D.GDEF.waste / 100);
      }
      w.replaceChildren(
        h('h3', {}, 'Filament to buy'),
        Object.keys(m).length
          ? rows(
              Object.entries(m).map(([n, g]) => [
                n,
                `${nf(Math.ceil(g / 1000))} ${Math.ceil(g / 1000) === 1 ? 'spool' : 'spools'}`,
                `${nf(g / 1000, 1)} kg, 1 kg spools`,
              ]),
            )
          : h('p.dim', {}, 'Nothing open.'),
        h('h3', {}, 'This plan'),
        rows([
          ['Print hours', nf(P.druckH)],
          ['Manual work', nf(P.handH, 1) + ' h'],
          ['Power', nf(strom) + ' kWh'],
          ['Manufacturing cost', eur(hk, 0), 'per part cost calculation, robot purchase not included'],
          [
            'Bottleneck',
            P.eng === 'hand' ? 'Manual work' : 'Printers',
            `Utilisation: printers ${nf(P.nutzD * 100)} %, workbench ${nf(P.nutzH * 100)} %`,
          ],
        ]),
        P.jobs.length ? btn('View the plan as a file', () => datei(api)) : null,
      );
    };
    zeig();
    return [w];
  };
  const f = (z) => zeig && zeig(z);
  Z.zu.add(f);
  api.panel({
    title: 'Factory',
    sub: 'Plan production and watch it',
    tab: +tab || 0,
    tabs: [
      ['Orders', auf],
      ['Hall', halle],
      ['Run', ablauf],
      ['Material', material],
    ],
    close: () => {
      Z.zu.delete(f);
    },
  });
}
function datei(api) {
  const big = $('#big'),
    t = F.csv(Z.P, X.name),
    Zl = t.replace('\ufeff', '').split('\r\n'),
    pre = h(
      'pre.gc',
      { tabindex: '0' },
      Zl.slice(0, 600).flatMap((q, i) => [h('span', {}, String(i + 1)), q, '\n']),
      Zl.length > 600 ? `… ${Zl.length - 600} more lines` : '',
    ),
    zu = () => {
      big.hidden = true;
      big.replaceChildren();
    };
  big.replaceChildren(
    h(
      'header',
      {},
      h('h2', {}, 'Production plan'),
      h(
        'div',
        { style: 'display:flex;gap:8px' },
        btn('Save', () => api.save('production-plan.csv', t, 'text/csv'), 'neon'),
        h('button.x', { type: 'button', 'aria-label': 'Close', onclick: zu }, '×'),
      ),
    ),
    h(
      'p.dim',
      { style: 'margin:0;padding:8px 16px' },
      'Spreadsheet for Excel or Numbers: every print at the top, the orders below.',
    ),
    pre,
  );
  big.hidden = false;
}
// For the assistant: create an order and summarise the plan
export function auftrag(a) {
  if (a.produkt) {
    const p = X.teile().find(([id, t]) => id === a.produkt || t.toLowerCase() === String(a.produkt).toLowerCase());
    if (!p)
      return (
        'Unknown product or no print data. Possible: ' +
        X.teile()
          .map((q) => q[0])
          .join(', ')
      );
    if (!(a.stueck > 0)) return 'Quantity is missing';
    X.setze([
      ...(X.beispiel() ? [] : X.auftraege().map((q) => ({ ...q }))),
      {
        id: 'a' + Date.now().toString(36),
        p: p[0],
        z: Math.min(5000, Math.round(a.stueck)),
        f: /^\d{4}-\d\d-\d\d$/.test(a.liefertag || '') ? a.liefertag : null,
      },
    ]);
  }
  const P = X.rechne();
  return JSON.stringify({
    sample: X.beispiel(),
    printers: P.s.n,
    orders: P.A.map((q) => ({
      product: X.name(q.p),
      units: q.z,
      open: q.rest,
      done_on: q.rest ? F.datum(P, q.ende).t : 'done',
      days_late: q.spaet,
    })),
    bottleneck: P.eng === 'hand' ? 'manual work' : 'printers',
    suggestion: Z.rat ? Z.rat.t : 'nothing needed',
  });
}
