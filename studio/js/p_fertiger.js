// Manufacturer: check a part, get a price, inspect the delivery, collect measurements
import { THREE, W, B, wake } from './world.js';
import { h, btn, seg, slider, sel, rows, nf, eur, toast } from './ui.js';
import * as D from './data.js';
import * as X from '../core/dfm.js';
import { model, show, cur, hide } from './things.js';
import { writeSTL } from '../core/model.js';
import { eintrag, liste, titel } from './akte.js';
import * as SC from './screens.js';
import { CONFIG, NEON } from './brand.js';
const O = { id: D.PROD[0].id, v: 'sls', z: 50, mat: 'black_petg_basic', to: '' },
  cache = {};
let zeig = null;
const ART = Object.fromEntries(X.VERF.map((v) => [v.id, v]));
const FB = [NEON, '#ffb648', '#ff6a55'],
  FT = (s, w = 600) => `${w} ${s}px Inter, sans-serif`;
export const pruefe = async (id) =>
  (cache[id] ||= (async () => {
    const m = await model(id);
    await new Promise((r) => setTimeout(r, 30));
    const T = X.analyse(m);
    return { m, T, U: Object.fromEntries(X.VERF.map((v) => [v.id, X.urteil(T, v)])) };
  })().catch((e) => {
    delete cache[id];
    throw e;
  }));
// Wall thickness as colour on the part: red below the minimum, yellow close, accent to white enough
let farb = null;
const klar = () => {
  if (!farb) return;
  for (const [me, a] of farb.L) {
    me.material.dispose();
    me.material = a;
  }
  farb = null;
};
export async function faerbe(id, v) {
  if (!W.room || !W.room.A || !W.room.A.turn) return;
  const { m, T } = await pruefe(id),
    s = await show(id);
  klar();
  const { lo, hi } = m.box,
    c = [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]],
    z = Math.max(...m.box.hi.map((q, i) => q - lo[i])) / 42,
    L = [],
    C = new THREE.Color(),
    rot = new THREE.Color('#ff3b26'),
    gelb = new THREE.Color('#ffc21a'),
    gut = new THREE.Color(NEON),
    dick = new THREE.Color('#eef2ee');
  s.g.children
    .filter((q) => q.isMesh && T.some((t) => t.id === q.name))
    .forEach((me) => {
      const r = T.find((t) => t.id === me.name),
        N = new Map();
      for (const q of r.punkte) {
        if (!q.w || q.w < 0.05) continue;
        const k = q.p.map((a) => Math.floor(a / z));
        for (let a = 0; a < 27; a++) {
          const y = [k[0] + (a % 3) - 1, k[1] + (((a / 3) | 0) % 3) - 1, k[2] + ((a / 9) | 0) - 1].join();
          (N.get(y) || N.set(y, []).get(y)).push(q);
        }
      }
      const P = me.geometry.attributes.position,
        nr = me.geometry.attributes.normal,
        F = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i) * 1000 + c[0],
          y = -P.getZ(i) * 1000 + c[1],
          q = P.getY(i) * 1000 + c[2],
          n = [nr.getX(i), -nr.getZ(i), nr.getY(i)],
          K = N.get([x, y, q].map((a) => Math.floor(a / z)).join());
        let w = null,
          b = 1e9;
        if (K)
          for (const k of K) {
            const e =
              (k.p[0] - x) ** 2 +
              (k.p[1] - y) ** 2 +
              (k.p[2] - q) ** 2 +
              (1 - k.n[0] * n[0] - k.n[1] * n[1] - k.n[2] * n[2]) * z * z * 2;
            if (e < b) {
              b = e;
              w = k.w;
            }
          }
        const g = v.wand;
        if (w === null) C.copy(dick);
        else if (w < g - 0.02) C.copy(rot);
        else if (w < g * 1.5) C.copy(gelb).lerp(gut, (w - g) / (g * 0.5));
        else C.copy(gut).lerp(dick, Math.min(1, (w / g - 1.5) / 3));
        C.toArray(F, i * 3);
      }
      me.geometry.setAttribute('color', new THREE.BufferAttribute(F, 3));
      const a = me.material;
      me.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
      L.push([me, a]);
    });
  farb = { L, id, v: v.id };
  wake(3);
}
// Board in the factory
export function male(x, B_, H) {
  const T = (t, a, b, f, c, al = 'left') => {
    x.font = f;
    x.fillStyle = c;
    x.textAlign = al;
    x.fillText(t, a, b);
  };
  x.fillStyle = '#0c1012';
  x.fillRect(0, 0, B_, H);
  T('Manufacturing check', 50, 88, FT(52, 760), '#f3f6f7');
  const E = male.e;
  T(E ? D.find(E.id).t : 'Choose a part', B_ - 50, 86, FT(36, 650), NEON, 'right');
  if (!E) {
    T('Tap to check a part for printing, milling and injection moulding.', 50, 160, FT(30, 500), '#8d999f');
    return;
  }
  X.VERF.forEach((v, i) => {
    const u = E.U[v.id],
      y = 176 + i * 92;
    x.fillStyle = v.id === O.v ? '#1b2429' : '#12181b';
    x.beginPath();
    x.roundRect(40, y - 50, B_ - 80, 80, 16);
    x.fill();
    x.fillStyle = FB[u.n];
    x.beginPath();
    x.arc(84, y - 10, 13, 0, 7);
    x.fill();
    T(v.t, 120, y + 3, FT(36, 720), '#f3f6f7');
    T(X.JA[u.n], 350, y + 2, FT(30, 650), FB[u.n]);
    const q = u.L[0];
    let t = q ? `${q.t}: ${q.w}` : 'no issues';
    x.font = FT(25, 500);
    while (x.measureText(t).width > B_ - 670 && t.length > 8) t = t.slice(0, -2).trimEnd() + (t.endsWith('…') ? '…' : '…');
    T(t, 610, y, FT(25, 500), '#a9b4b9');
  });
  const g = x.createLinearGradient(50, 0, 610, 0);
  g.addColorStop(0, '#ff3b26');
  g.addColorStop(0.25, '#ff3b26');
  g.addColorStop(0.26, '#ffc21a');
  g.addColorStop(0.5, NEON);
  g.addColorStop(1, '#eef2ee');
  x.fillStyle = g;
  x.beginPath();
  x.roundRect(50, H - 62, 560, 22, 11);
  x.fill();
  T(`Wall thickness, red is below ${nf(ART[O.v].wand, 1)} mm`, 636, H - 41, FT(27, 550), '#a9b4b9');
}
const tafel = async () => {
  try {
    const r = await pruefe(O.id);
    male.e = { id: O.id, U: r.U };
  } catch {}
  SC.redraw('disp_fertiger');
  wake(3);
};
// ---------- Print service via MCP
const SV = 'AIURION',
  ADR = 'https://aiurion.com/api/agent/v1/mcp',
  MATS = [
    ['black_pla', 'PLA black'],
    ['black_petg_basic', 'PETG black'],
    ['white_petg_basic', 'PETG white'],
    ['black_asa', 'ASA black'],
    ['black_tpu_95a', 'TPU 95A black'],
    ['black_pet_cf', 'PET with carbon fibre'],
    ['black_ppa_cf', 'Nylon with carbon fibre'],
  ];
const WHY = {
  server_not_connected: 'AIURION is not connected yet. See below for how to connect it.',
  server_not_found: 'AIURION is not connected yet. See below for how to connect it.',
  needs_reauth: 'Please reconnect AIURION in your connectors.',
  not_granted: 'You did not allow access.',
  blocked_by_policy: 'Your account does not allow this here.',
  cancelled: 'Cancelled.',
};
const lies = (r) => {
  let p = r && r.payload;
  if (typeof p === 'string')
    try {
      p = JSON.parse(p);
    } catch {}
  if (p && typeof p === 'object') return p;
  for (const c of (r && r.content) || [])
    if (c.text)
      try {
        return JSON.parse(c.text);
      } catch {}
  return {};
};
const b64 = (u) => {
  let s = '';
  for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
  return btoa(s);
};
let gast = null;
export async function preis(api) {
  const M = await api.use('mcp');
  if (!M) throw new Error('This only works when the studio is opened in claude.ai.');
  const ruf = async (n, i) => {
    const r = lies(await M.callTool(SV, n, i));
    if (r.success === false) throw new Error((r.error && r.error.message) || 'The provider declined the request.');
    return r;
  };
  try {
    const { m } = await pruefe(O.id),
      u = writeSTL(m.parts),
      st = u instanceof Uint8Array ? u : new Uint8Array(u);
    if (st.length > 5e6)
      throw new Error(`The file is too large at ${nf(st.length / 1e6, 1)} MB, the provider accepts 5 MB at most.`);
    if (!gast || Date.parse(gast.expiresAt) < Date.now() + 6e4)
      gast = (await ruf('printing.sessions.start', { agentName: 'Claude' })).session;
    if (!gast || !gast.accessToken) throw new Error('AIURION did not answer. Please try again in a moment.');
    const { quote: q, usage } = await ruf('printing.quotes.create', {
        accessToken: gast.accessToken,
        fileName: 'part.stl',
        fileBase64: b64(st),
        materialId: O.mat,
        quantity: Math.min(150, O.z),
        idempotencyKey: 'q' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10),
      }),
      c = (q || {}).checkoutEligibility || {};
    if (!q) throw new Error('AIURION returned no price.');
    return {
      nr: q.quoteId,
      preis: c.currentBasePrice,
      cur: String(q.currency || 'usd').toUpperCase(),
      min: q.billableTimeMinutes,
      platten: q.plateCount,
      warn: (q.detailWarnings || [])
        .map((w) => (typeof w === 'string' ? w : w.message || w.reasonText || w.code))
        .filter(Boolean),
      ok: c.eligible,
      txt: c.message,
      bis: q.expiresAt,
      rest: usage && usage.remainingQuotes,
      z: Math.min(150, O.z),
    };
  } catch (e) {
    throw new Error(WHY[e && e.code] || (e && e.message) || 'That did not work.');
  }
}
// ---------- Inspection report
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
  NM = ['Width X', 'Depth Y', 'Height Z'];
function bericht(e, id) {
  const v = ART[e.v],
    R = X.abnahme(e.soll, e.ist, v),
    z = R.map((r, i) =>
      r
        ? `<tr><td>${NM[i]}</td><td>${nf(r.s, 2)}</td><td>${nf(r.i, 2)}</td><td>${r.d > 0 ? '+' : ''}${nf(r.d, 2)}</td><td>± ${nf(r.tol, 2)}</td><td class="${r.ok ? 'ok' : 'no'}">${r.ok ? 'OK' : 'out of tolerance'}</td></tr>`
        : '',
    ).join('');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Inspection report ${esc(titel(id))}</title><style>body{font:15px/1.5 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;color:#14181a}h1{font-size:26px;margin:0 0 4px}table{border-collapse:collapse;width:100%;margin:22px 0}td,th{border-bottom:1px solid #d9dfe2;padding:9px 8px;text-align:left}.ok{color:#2f6b00;font-weight:650}.no{color:#b3261e;font-weight:650}p{margin:6px 0}</style><h1>Inspection report: ${esc(titel(id))}</h1><p>${new Date(e.at).toLocaleString(CONFIG.locale)}, ${v.t} (${v.kurz})${e.wer ? ', manufacturer: ' + esc(e.wer) : ''}</p><p class="${e.ok ? 'ok' : 'no'}">${e.ok ? 'Accepted' : 'Not accepted'}</p><table><tr><th>Dimension</th><th>Target mm</th><th>Actual mm</th><th>Deviation</th><th>Tolerance</th><th>Verdict</th></tr>${z}</table>${e.rueck ? `<p><b>Feedback from the manufacturer:</b> ${esc(e.rueck)}</p>` : ''}<p>Outer dimensions, measured with a calliper. Tolerance according to the process.</p></html>`;
}
const proben = () =>
  Object.entries(D.S.akte).flatMap(([id, a]) =>
    (a.L || []).filter((e) => e.k === 'qc' || e.k === 'druck' || e.k === 'angebot').map((e) => ({ id, ...e })),
  );
async function datensatz() {
  const L = [];
  for (const e of proben()) {
    let g = null;
    try {
      const { T, m } = await pruefe(e.id);
      g = {
        parts: T.length,
        size_mm: m.box.hi.map((q, i) => +(q - m.box.lo[i]).toFixed(2)),
        volume_cm3: +m.vol.toFixed(2),
        wall_mm: T.filter((r) => !r.ein && r.W.length).map((r) => ({ min: +r.dmin.toFixed(2), median: +r.dmed.toFixed(2) })),
        tool_access: +Math.min(...T.map((r) => r.zugang)).toFixed(3),
      };
    } catch {}
    L.push({
      type: { qc: 'inspection', druck: 'own_print', angebot: 'quote' }[e.k],
      process: e.v || 'fdm',
      material: e.mat || null,
      geometry: g,
      target_mm: e.soll || null,
      actual_mm: e.ist || null,
      grams: e.gi ? { target: e.gs, actual: e.gi } : null,
      accepted: e.k === 'qc' ? e.ok : null,
      feedback: e.rueck || null,
      price: e.preis ? { value: e.preis, currency: e.cur, units: e.z } : null,
    });
  }
  return { format: 'studio-manufacturing-1', note: 'No names, prices only from real quotes', entries: L };
}
// ---------- Panel
export async function openFertiger(api, id, qty, tab = 0) {
  if (id && D.PROD.some((p) => p.id === id)) O.id = id;
  if (+qty > 0) O.z = Math.round(+qty);
  const hier = W.room,
    wahl = (f) =>
      h(
        'label.fld',
        {},
        'Product',
        sel(
          D.PROD.map((p) => [p.id, p.t]),
          O.id,
          (v) => {
            O.id = v;
            f();
          },
          'Product',
        ),
      ),
    rech = (t) => h('p.dim', { 'aria-live': 'polite' }, t);
  let nr = 0;
  const ansicht = () => {
    tafel();
    faerbe(O.id, ART[O.v]).catch((e) => console.error(e));
  };
  const A = () => {
    const w = h('div', { style: 'display:grid;gap:14px' }),
      neu = async () => {
        const my = ++nr;
        w.replaceChildren(rech('Measuring wall thickness and access on the model …'));
        let r;
        try {
          r = await pruefe(O.id);
        } catch (e) {
          w.replaceChildren(h('div.note.warn', {}, e.message));
          return;
        }
        if (my !== nr) return;
        ansicht();
        const v = ART[O.v],
          u = r.U[O.v];
        w.replaceChildren(
          h(
            'div.list',
            {},
            X.VERF.map((q) =>
              h(
                'button.item',
                {
                  type: 'button',
                  'aria-pressed': String(q.id === O.v),
                  style: q.id === O.v ? 'border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)' : '',
                  onclick: () => {
                    O.v = q.id;
                    neu();
                  },
                },
                h('i', {
                  style: `width:12px;height:12px;border-radius:50%;flex:none;background:${['#7fb800', '#ff9d1e', '#e0402b'][r.U[q.id].n]}`,
                }),
                h('div', {}, h('b', {}, q.t), h('small', {}, q.kurz)),
                h('em', {}, X.JA[r.U[q.id].n]),
              ),
            ),
          ),
          h('h3', {}, `${v.t}: ${X.JA[u.n]}`),
          u.L.length
            ? rows(u.L.slice(0, 8).map((q) => [q.t, ['', 'change', 'not possible'][q.n], q.w]))
            : h('div.note.ok', {}, 'No issues. The part can be made like this.'),
          h(
            'p.dim',
            {},
            `Measured on the model with up to 2400 points per piece. Red means thinner than ${nf(v.wand, 1)} mm. Limits from Hubs and Protolabs, the manufacturer has the final say.`,
          ),
        );
      };
    neu();
    return [wahl(neu), w];
  };
  const P = () => {
    const out = h('div', { 'aria-live': 'polite', style: 'display:grid;gap:10px' }),
      los = btn(
        'Get a price from AIURION',
        async () => {
          los.disabled = true;
          out.replaceChildren(rech('Uploading the part, the service is calculating …'));
          try {
            const q = await preis(api);
            eintrag(O.id, {
              k: 'angebot',
              v: 'fdm',
              mat: O.mat,
              wer: SV,
              ...q,
              txt: `${SV}: ${q.preis != null ? nf(q.preis, 2) + ' ' + q.cur : 'price open'} for ${q.z} units`,
            });
            out.replaceChildren(
              h(
                'div.note.ok',
                {},
                h('b', {}, q.preis != null ? `${nf(q.preis, 2)} ${q.cur}` : 'Quote received'),
                ` for ${q.z} units, without shipping.`,
              ),
              rows([
                q.min ? ['Machine time', nf(q.min) + ' min'] : null,
                q.platten ? ['Print plates', nf(q.platten)] : null,
                q.bis
                  ? [
                      'Valid until',
                      new Date(q.bis).toLocaleString(CONFIG.locale, {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      }),
                    ]
                  : null,
                q.rest != null ? ['Free requests left', nf(q.rest)] : null,
              ]),
              ...(q.warn.length
                ? [h('h3', {}, 'Feedback from the manufacturer'), ...q.warn.map((t) => h('div.note.warn', {}, t))]
                : []),
              h('p.dim', {}, 'Saved to the record. Nothing has been ordered.'),
            );
          } catch (e) {
            out.replaceChildren(h('div.note.warn', {}, e.message));
          }
          los.disabled = false;
        },
        'neon',
      );
    const kop = btn(
      'Copy address',
      async () => {
        try {
          await navigator.clipboard.writeText(ADR);
          toast('Address copied');
        } catch {
          toast(ADR);
        }
      },
      'sm',
    );
    return [
      wahl(() => ansicht()),
      slider(
        'Quantity',
        1,
        1000,
        1,
        O.z,
        (v) => v + ' units',
        (v) => {
          O.z = v;
        },
      ),
      h('h3', {}, 'Live from the print service'),
      h(
        'label.fld',
        {},
        'Material',
        sel(
          MATS,
          O.mat,
          (v) => {
            O.mat = v;
          },
          'Material',
        ),
      ),
      los,
      out,
      h(
        'p.dim',
        {},
        'Tapping sends the STL file to AIURION in San Francisco. Three requests a day are free, 150 units at most, from 100 US dollars, delivery within the USA only.',
      ),
      h(
        'details',
        {},
        h('summary', {}, 'Connect AIURION'),
        h(
          'div',
          { style: 'display:grid;gap:10px;padding-top:10px' },
          h('p', {}, 'Once in claude.ai: Settings, Connectors, "Add custom connector". Name: AIURION, with this address:'),
          h('code', { style: 'overflow-wrap:anywhere' }, ADR),
          kop,
        ),
      ),
      h('h3', {}, 'Request to any other manufacturer'),
      h(
        'div.acts',
        {},
        btn('Write a request', () => import('./p_biz.js').then((m) => m.openAnfrage(api, O.id, O.z))),
      ),
      h('p.dim', {}, 'With a Gmail draft, the STL file and links to Craftcloud, Xometry, JLC3DP and Protolabs.'),
    ];
  };
  const Q = () => {
    const w = h('div', { style: 'display:grid;gap:12px' }),
      neu = async () => {
        w.replaceChildren(rech('Loading the target dimensions …'));
        const { m } = await pruefe(O.id),
          soll = m.box.hi.map((q, i) => +(q - m.box.lo[i]).toFixed(2)),
          F = soll.map((s, i) =>
            h('input.num', {
              type: 'text',
              inputmode: 'decimal',
              autocomplete: 'off',
              placeholder: nf(s, 2),
              'aria-label': NM[i],
            }),
          ),
          wer = h('input.txt', { type: 'text', maxlength: '60', placeholder: 'Name of the manufacturer' }),
          rk = h('textarea.txt', { rows: '3', maxlength: '600', placeholder: 'What did the manufacturer note?' }),
          out = h('div', { 'aria-live': 'polite', style: 'display:grid;gap:10px' }),
          v = ART[O.v];
        w.replaceChildren(
          h(
            'label.fld',
            {},
            'Process',
            sel(
              X.VERF.map((q) => [q.id, `${q.t}, ${q.kurz}`]),
              O.v,
              (q) => {
                O.v = q;
                neu();
              },
              'Process',
            ),
          ),
          h('p', {}, 'Measure the outside of the delivered part with a calliper.'),
          ...F.map((f, i) =>
            h(
              'label.mess',
              {},
              h(
                'span',
                {},
                NM[i],
                h('small', { style: 'display:block;color:var(--dim)' }, `target ${nf(soll[i], 2)} ± ${nf(v.tol(soll[i]), 2)}`),
              ),
              f,
              h('em', {}, 'mm'),
            ),
          ),
          h('label.fld', {}, 'Manufacturer', wer),
          h('label.fld', {}, 'Feedback', rk),
          btn(
            'Check and save',
            () => {
              const ist = F.map((f) => {
                  const x = parseFloat(f.value.replace(',', '.'));
                  return isFinite(x) && x > 0 ? x : 0;
                }),
                R = X.abnahme(soll, ist, v).filter(Boolean);
              if (!R.length) {
                out.replaceChildren(h('div.note.warn', {}, 'Enter at least one dimension.'));
                return;
              }
              const ok = R.every((r) => r.ok),
                e = {
                  k: 'qc',
                  v: O.v,
                  soll,
                  ist,
                  ok,
                  wer: wer.value.trim(),
                  rueck: rk.value.trim(),
                  txt: `Inspection ${v.t}: ${ok ? 'OK' : 'out of tolerance'}, largest deviation ${nf(Math.max(...R.map((r) => Math.abs(r.d))), 2)} mm`,
                };
              e.at = eintrag(O.id, e);
              out.replaceChildren(
                h(
                  'div.note' + (ok ? '.ok' : '.warn'),
                  {},
                  h('b', {}, ok ? 'Accepted' : 'Not accepted'),
                  R.filter((r) => !r.ok)
                    .map((r) => `${NM[soll.indexOf(r.s)]} is off by ${nf(Math.abs(r.d), 2)} mm, ${nf(r.tol, 2)} mm allowed. `)
                    .join('') || 'All dimensions are within tolerance.',
                ),
                btn('Save inspection report', () => api.save(`inspection-report-${O.id}.html`, bericht(e, O.id), 'text/html')),
              );
            },
            'neon',
          ),
          out,
        );
      };
    neu();
    return [wahl(neu), w];
  };
  const E = () => {
    const L = proben(),
      n = (k) => L.filter((e) => e.k === k).length,
      frei = !!D.S.set.datenFrei,
      i = h('input', { type: 'checkbox', role: 'switch', 'aria-label': 'Allow sharing' }),
      b = btn(
        'Save dataset',
        async () => {
          b.disabled = true;
          try {
            api.save('manufacturing-data.json', JSON.stringify(await datensatz(), null, 1), 'application/json');
          } finally {
            b.disabled = false;
          }
        },
        'neon',
      );
    i.checked = frei;
    b.hidden = !frei || !L.length;
    i.onchange = () => {
      D.setSet({ datenFrei: i.checked });
      b.hidden = !i.checked || !L.length;
    };
    return [
      h('p', {}, 'Every measured part shows how close the design was to reality.'),
      rows([
        ['Own prints, measured', nf(n('druck'))],
        ['Deliveries, inspected', nf(n('qc'))],
        ['Real quotes', nf(n('angebot'))],
      ]),
      h('label.fsw', {}, h('div', {}, h('b', {}, 'Allow sharing'), h('small', {}, 'Off: the data stays in your studio only')), i),
      b,
      h(
        'p.dim',
        {},
        'The file holds dimensions, wall thickness, processes, measurements and prices, but no names and no 3D models. The studio sends nothing on its own.',
      ),
    ];
  };
  api.panel({
    title: 'Manufacturer',
    sub: 'Check, get a price, inspect',
    tab: +tab || 0,
    tabs: [
      ['Check', A],
      ['Price', P],
      ['Inspect', Q],
      ['Data', E],
      ['Numbers', () => zahlen(api)],
    ],
    close: () => {
      nr++;
      klar();
      if ((hier && hier.name === 'studio') || cur()) hide();
      if (hier && hier.name === 'fabrik')
        show(O.id)
          .then(() => faerbe(O.id, ART[O.v]))
          .catch(() => {});
    },
  });
}
let zahlen = () => [];
export const setZahlen = (f) => {
  zahlen = f;
};
export async function setupStation(api, r, panel, hit, boards) {
  const std = (c, o = 0.45, m = 0.05) => new THREE.MeshStandardMaterial({ color: c, roughness: o, metalness: m }),
    g = new THREE.Group(),
    P = B(-3.0, -2.45, 0);
  g.position.copy(P);
  r.scene.add(g);
  const zy = (a, b, l, y, m) => {
    const q = new THREE.Mesh(new THREE.CylinderGeometry(a, b, l, 64), m);
    q.position.y = y;
    g.add(q);
    return q;
  };
  zy(0.17, 0.26, 0.84, 0.42, std('#eceff0'));
  zy(0.36, 0.33, 0.035, 0.86, std('#eceff0'));
  zy(0.362, 0.362, 0.009, 0.872, new THREE.MeshBasicMaterial({ color: NEON }));
  zy(0.335, 0.335, 0.012, 0.882, std('#23292d', 0.5, 0.2));
  zy(0.3, 0.31, 0.02, 0.01, std('#23292d'));
  r.A.turn = new THREE.Vector3(P.x, 0.889, P.z);
  const q = panel(r, 2.0, 1.12, B(-3.0, -3.2, 1.75), 0, 'fertiger');
  q.g.position.copy(B(-3.0, -3.2, 1.75));
  q.g.rotation.y = PI_;
  q.g.updateMatrixWorld(true);
  r.disp.disp_fertiger = q.m;
  q.m.userData.pick = 'fertiger';
  r.hits.push(q.m);
  SC.screen(r, 'disp_fertiger', 1500, male);
  hit(r, 'fertiger', B(-3.0, -2.45, 0.7), [0.8, 1.4, 0.8]);
  if (W.room === r || !W.room) tafel();
  const an = r.an;
  let da = false;
  r.an = () => {
    an && an();
    if (!da) {
      da = true;
      tafel();
      show(O.id)
        .then(() => faerbe(O.id, ART[O.v]))
        .catch((e) => {
          da = false;
          console.error(e);
        });
    }
  };
  if (W.room === r) r.an();
  window.__fert = { O, pruefe, faerbe, tafel, male, abnahme: X.abnahme, bericht, datensatz, preis };
}
const PI_ = Math.PI;
