// Recording at the robot arm: demonstrate, repeat, count, save, export as a file
import { THREE, wake } from './world.js';
import { h, $, btn, seg, sel, slider, toast, nf, dur } from './ui.js';
import * as D from './data.js';
import * as S from '../core/spur.js';
import { eintrag } from './akte.js';
import { CONFIG, NEON, mix } from './brand.js';
const TOP = S.TOP,
  std = (color, roughness = 0.4, metalness = 0.1) => new THREE.MeshStandardMaterial({ color, roughness, metalness }),
  F = (s, w = 700) => `${w} ${s}px Inter, sans-serif`;
let A = null,
  K = null,
  linie = null,
  W_ = null,
  neu = () => {};
// W_: chosen path { id, t, P, pr }. pr = test part on the table
const VOR = [
    { id: 'v-taste', t: 'Button endurance test', pr: 'taste', P: S.vorlage('taste') },
    { id: 'v-scharnier', t: 'Hinge endurance test', pr: 'scharnier', P: S.vorlage('scharnier') },
  ],
  alle = () => [
    ...VOR,
    ...Object.entries(D.S.wege)
      .map(([id, d]) => ({ id, ...d }))
      .sort((a, b) => b.at - a.at),
  ];
const L = { n: 0, N: 10, sp: 1, t: 0, Q: null, an: 0, max: 0, fertig: null };
// Test parts
function taste() {
  const g = new THREE.Group(),
    T = S.TASTE,
    a = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.058, 0.044, 48), std('#2b3237', 0.45, 0.3)),
    r = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.006, 48), new THREE.MeshBasicMaterial({ color: NEON })),
    k = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.026, 48), std('#eef1f2', 0.35));
  a.position.y = 0.022;
  r.position.y = 0.045;
  k.position.y = T.h - 0.013;
  g.add(a, r, k);
  g.position.set(T.x, TOP, T.z);
  g.userData = {
    n: 0,
    ab: false,
    schritt() {
      const p = A.ist,
        nah = Math.hypot(p.x - T.x, p.z - T.z) < 0.03,
        d = nah ? Math.max(0, Math.min(T.hub, TOP + T.h - p.y)) : 0;
      k.position.y = T.h - 0.013 - d;
      if (!this.ab && d > T.hub * 0.7) {
        this.ab = true;
        this.n++;
      } else if (this.ab && d < T.hub * 0.25) this.ab = false;
      r.material.color.set(this.ab ? '#ffffff' : NEON);
    },
    text: (n) => `pressed ${nf(n)} ${n === 1 ? 'time' : 'times'}`,
  };
  return g;
}
function scharnier() {
  const g = new THREE.Group(),
    C = S.SCHARNIER,
    st = std('#9aa5ab', 0.28, 0.9),
    f = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.014, 48), std('#2b3237', 0.45, 0.3)),
    b = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, C.h + 0.012, 32), st),
    an = new THREE.Group();
  f.position.y = 0.007;
  b.position.y = (C.h + 0.012) / 2;
  const steg = new THREE.Mesh(new THREE.BoxGeometry(0.012, C.h - 0.03, C.l), std(NEON, 0.4));
  steg.position.set(0, 0.02 + (C.h - 0.03) / 2, C.l / 2);
  an.add(steg);
  for (const y of [0.03, 0.055, 0.08]) {
    const e = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.012, 32), std('#2b3237', 0.45, 0.3));
    e.position.y = y;
    an.add(e);
  }
  g.add(f, b, an);
  g.position.set(C.x, TOP, C.z);
  const zu = -Math.PI / 3,
    auf = Math.PI / 3,
    br = 0.16;
  g.userData = {
    n: 0,
    a: zu,
    s: -1,
    offen: false,
    schritt() {
      const p = A.ist,
        x = p.x - C.x,
        z = p.z - C.z,
        w = Math.atan2(x, z),
        r = Math.hypot(x, z),
        drin = p.y < TOP + C.h && r < C.l + 0.01 && r > 0.02;
      if (!drin) this.s = w < this.a ? -1 : 1;
      else if (this.s < 0 && w + br > this.a) this.a = Math.min(auf, w + br);
      else if (this.s > 0 && w - br < this.a) this.a = Math.max(zu, w - br);
      an.rotation.y = this.a;
      if (!this.offen && this.a > auf - 0.25) this.offen = true;
      else if (this.offen && this.a < zu + 0.25) {
        this.offen = false;
        this.n++;
      }
    },
    text: (n) => `opened and closed ${nf(n)} ${n === 1 ? 'time' : 'times'}`,
  };
  an.rotation.y = zu;
  return g;
}
function pruefling(art) {
  if (A.pr) {
    A.pr.removeFromParent();
    A.pr.traverse((o) => o.geometry && o.geometry.dispose());
    A.pr = null;
  }
  A.L.forEach((t) => {
    t.visible = !art;
  });
  A.zi.visible = !art;
  if (art) {
    A.pr = art === 'taste' ? taste() : scharnier();
    A.g.add(A.pr);
  }
  wake(3);
}
// Show the path in the room: exactly the points that also go into the file
function zeig(P) {
  if (linie) {
    linie.removeFromParent();
    linie.traverse((o) => o.geometry && o.geometry.dispose());
    linie = null;
  }
  if (!P) return wake(2);
  const V = P.map((p) => new THREE.Vector3(p[1], p[2], p[3])),
    c = new THREE.CurvePath();
  for (let i = 1; i < V.length; i++) if (V[i].distanceTo(V[i - 1]) > 0.001) c.add(new THREE.LineCurve3(V[i - 1], V[i]));
  linie = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: mix(NEON, 0.3, 0) });
  if (c.curves.length) linie.add(new THREE.Mesh(new THREE.TubeGeometry(c, Math.min(900, c.curves.length * 8), 0.0032, 8), m));
  P.forEach((p, i) => {
    if (i && p[4] !== P[i - 1][4]) {
      const k = new THREE.Mesh(
        new THREE.SphereGeometry(0.013, 20, 14),
        new THREE.MeshBasicMaterial({ color: p[4] ? '#ffffff' : '#ff5a3c' }),
      );
      k.position.copy(V[i]);
      linie.add(k);
    }
  });
  A.g.add(linie);
  wake(3);
}
const lage = () => A.L.map((t) => [t.position.toArray(), t.rotation.y]),
  stell = (q) =>
    A.L.forEach((t, i) => {
      t.position.fromArray(q[i][0]);
      t.rotation.y = q[i][1];
      t.userData.vy = 0;
    });
function waehl(w) {
  if (A.modus === 'spur') K.modus('aus');
  W_ = w;
  L.fertig = null;
  pruefling(w ? w.pr : null);
  if (w && w.L && !w.pr) stell(w.L);
  zeig(w ? w.P : null);
  K.tafel();
  neu();
}
// Replay
function start() {
  const P = S.schliessen(W_.P),
    a = A.ist,
    p0 = P[0],
    d = Math.hypot(a.x - p0[1], a.y - p0[2], a.z - p0[3]);
  K.los();
  if (W_.L && !W_.pr) stell(W_.L);
  if (W_.pr) pruefling(W_.pr);
  Object.assign(L, {
    n: 0,
    t: 0,
    Q: P,
    T: S.dauer(P),
    max: 0,
    fertig: null,
    echt: 0,
    an: Math.max(0.6, d / 0.5),
    an0: Math.max(0.6, d / 0.5),
    von: [a.x, a.y, a.z, A.dreh],
  });
  A.th = { Tw: 25, Th: 25 };
  A.tempo = L.sp;
  A.spur = {
    schritt(dt) {
      if (L.an > 0) {
        L.an -= dt;
        const u = 1 - Math.max(0, L.an) / L.an0,
          e = u * u * (3 - 2 * u),
          h_ = Math.sin(Math.PI * u) * Math.min(0.12, d * 0.3);
        return [
          0,
          L.von[0] + (p0[1] - L.von[0]) * e,
          L.von[1] + (p0[2] - L.von[1]) * e + h_,
          L.von[2] + (p0[3] - L.von[2]) * e,
          p0[4],
          L.von[3] + (p0[5] - L.von[3]) * e,
        ];
      }
      L.t += dt;
      L.echt += dt;
      L.max = Math.max(L.max, A.tau[0]);
      if (L.t >= L.T) {
        L.t -= L.T;
        L.n++;
        if (L.n >= L.N) {
          ende();
          return null;
        }
        if (W_.L && !W_.pr) {
          K.los();
          stell(W_.L);
        }
      }
      return S.bei(P, L.t);
    },
    bald: (t) => (L.an > 0 ? p0 : S.bei(P, Math.min(L.T, L.t + t))),
  };
  K.modus('spur');
  neu();
}
function ende(m) {
  const r = L.n * L.T,
    z = A.pr ? A.pr.userData : null;
  L.fertig = {
    ok: !m && L.n >= L.N && (!z || z.n >= L.n),
    n: L.n,
    txt:
      m ||
      `${nf(L.n)} ${L.n === 1 ? 'cycle' : 'cycles'}, ${nf(L.T, 1)} s per cycle, ${r < 90 ? nf(r) + ' s' : dur(r)} in real time. Shoulder at most ${nf(L.max)} Nm, winding ${nf(A.th.Tw)} °C.${z ? ` ${W_.pr === 'taste' ? 'Button' : 'Hinge'} ${z.text(z.n)}.` : ''}`,
  };
  A.msg = L.fertig.txt.split('. ')[0];
  setTimeout(neu);
}
export function abbruch(m) {
  if (A && A.modus === 'spur') ende(m);
}
// Recording
let R = null;
async function aufnahme(mit, sek) {
  if (W_) waehl(null);
  L.fertig = null;
  pruefling(null);
  await K.modus(mit);
  if (A.modus !== mit) return neu();
  K.los();
  A.aufS = 1;
  R = { mit, vor: mit === 'hand' ? 5 : 3, sek: mit === 'hand' ? sek : 120, t: 0, P: [], L: lage(), z: 0 };
  A.rec = (dt) => {
    if (R.vor > 0) {
      R.warte = R.mit === 'hand' && !K.sieht();
      if (R.warte) {
        R.vor = 5;
        return;
      }
      const v = Math.ceil(R.vor);
      R.vor -= dt;
      if (Math.ceil(R.vor) !== v) K.ton(R.vor > 0 ? 520 : 880);
      if (R.vor <= 0) R.L = lage();
      return;
    }
    R.t += dt;
    R.z += dt;
    if (R.z >= 0.05) {
      R.z -= 0.05;
      R.P.push([R.t, A.ist.x, A.ist.y, A.ist.z, A.aufS < 0.5 ? 0 : 1, A.dreh]);
    }
    if (R.t >= R.sek) stopp();
  };
  neu();
}
function stopp() {
  if (!R) return;
  const r = R;
  R = null;
  A.rec = null;
  K.ton(660);
  if (r.mit === 'hand') K.modus('aus');
  const roh = r.P;
  if (roh.length < 20) {
    toast('Too short. Please record again.');
    return neu();
  }
  const P = S.glaette(roh, r.mit === 'finger'),
    w = S.kennwerte(P);
  if (w.weg < 0.05) {
    toast('There was hardly any movement. Please try again.');
    return neu();
  }
  K.modus('aus');
  K.los();
  stell(r.L);
  W_ = { id: null, t: '', P, L: r.L.map((q) => [q[0].map((v) => +v.toFixed(4)), +q[1].toFixed(3)]) };
  zeig(P);
  K.tafel();
  neu();
}
export function malen(x, b) {
  if (!A) return; // drawn on the screen at the arm
  if (R) {
    const v = R.vor > 0,
      t = v ? String(Math.ceil(R.vor)) : R.mit === 'hand' ? nf(Math.max(0, R.sek - R.t)) + ' s' : nf(R.t) + ' s';
    x.fillStyle = v ? 'rgba(12,15,17,.55)' : 'rgba(12,15,17,.8)';
    if (v) x.fillRect(b[0], b[1], b[2], b[3]);
    else {
      x.beginPath();
      x.roundRect(b[0] + 18, b[1] + 18, 250, 74, 18);
      x.fill();
    }
    x.textAlign = v ? 'center' : 'left';
    if (v) {
      x.fillStyle = NEON;
      x.font = F(220, 800);
      if (!R.warte) x.fillText(t, b[0] + b[2] / 2, b[1] + 270);
      x.fillStyle = '#fff';
      x.font = F(34, 700);
      x.fillText(R.warte ? 'Show both arms' : 'Get ready', b[0] + b[2] / 2, b[1] + 350);
    } else {
      x.fillStyle = '#ff5a3c';
      x.beginPath();
      x.arc(b[0] + 54, b[1] + 55, 15, 0, 7);
      x.fill();
      x.fillStyle = '#fff';
      x.font = F(40, 800);
      x.fillText(t, b[0] + 86, b[1] + 69);
    }
    x.textAlign = 'left';
    return;
  }
  if (A.modus === 'spur' || L.fertig) {
    const n = A.modus === 'spur' ? L.n : L.fertig.n;
    x.fillStyle = '#0c0f11';
    x.beginPath();
    x.roundRect(b[0] + 18, b[1] + 18, b[2] - 36, 122, 20);
    x.fill();
    x.fillStyle = NEON;
    x.font = F(92, 800);
    x.fillText(nf(n), b[0] + 40, b[1] + 112);
    const w = x.measureText(nf(n)).width;
    x.fillStyle = '#fff';
    x.font = F(34, 700);
    x.fillText(`of ${nf(L.N)}`, b[0] + 56 + w, b[1] + 110);
    x.textAlign = 'right';
    x.font = F(25, 600);
    x.fillStyle = '#9aa5ab';
    x.fillText(`${nf(L.T || 0, 1)} s per cycle`, b[0] + b[2] - 40, b[1] + 68);
    x.fillText(L.sp > 1 ? `Time lapse ${L.sp} ×` : 'Real time', b[0] + b[2] - 40, b[1] + 108);
    x.textAlign = 'left';
  }
}
export const titel = () =>
  !A
    ? ''
    : R
      ? R.vor > 0
        ? R.warte
          ? 'Stand in front of the camera'
          : 'Recording starts'
        : 'Recording'
      : A.modus === 'spur'
        ? W_.t || 'New recording'
        : '';
// View and save the file
function datei() {
  const big = $('#big'),
    pre = h('pre.gc', { tabindex: '0' }),
    nm = (W_.t || 'recording').replace(/[^\p{L}\p{N}_-]+/gu, '-'),
    T = {
      csv: ['Table for any arm', () => S.csv(W_.P), `path-${nm}.csv`, 'text/csv'],
      ur: [
        'Program for Universal Robots',
        () => S.urscript(S.schliessen(W_.P), W_.t || 'Recording', L.N),
        `path-${nm}-urscript.txt`,
        'text/plain',
      ],
    };
  let k = 'csv',
    txt = '';
  const info = h('p.dim', { style: 'margin:0;padding:8px 16px' }),
    z = (v) => {
      k = v;
      txt = T[k][1]();
      const Z = txt.replace('\ufeff', '').split(/\r?\n/);
      pre.replaceChildren(
        ...Z.slice(0, 600).flatMap((t, i) => [h('span', {}, String(i + 1)), t, '\n']),
        Z.length > 600 ? `… ${Z.length - 600} more lines\n` : '',
      );
      pre.scrollTop = 0;
      info.textContent =
        k === 'csv'
          ? 'One cycle, 20 rows per second. X points forward, Y to the side, Z is the height above the table. All angles 0 means: arm stretched out level, gripper pointing forward.'
          : `${nf(L.N)} cycles at a quarter of the speed. Change the file extension to .script. Not tested on a real arm yet: run it first without a part, with a hand on the emergency stop.`;
    },
    zu = () => {
      big.hidden = true;
      big.replaceChildren();
    };
  big.replaceChildren(
    h(
      'header',
      {},
      h('h2', {}, W_.t || 'New recording'),
      btn('Save', () => K.api.save(T[k][2], txt, T[k][3]), 'neon'),
      h('button.x', { type: 'button', 'aria-label': 'Close', onclick: zu }, '×'),
    ),
    h(
      'div',
      { style: 'padding:10px 16px 0' },
      seg(
        Object.entries(T).map(([v, q]) => [v, q[0]]),
        k,
        z,
      ),
    ),
    info,
    pre,
  );
  big.hidden = false;
  z(k);
}
const prod = () => [...D.PROD.map((p) => [p.id, p.t]), ...D.BOTS.map((p) => [p.id, p.t]), ['antrieb', 'Joint actuator']];
let ziel = D.PROD[0].id,
  sek = 20;
export function tab(a, k, fing) {
  A = a;
  K = k;
  const w = h('div', { style: 'display:grid;gap:12px' }),
    ph = [];
  neu = () => {
    if (!w.isConnected && ph.length) return;
    ph[0] = 1;
    const kn = [];
    if (R) {
      kn.push(
        h(
          'p',
          {},
          R.mit === 'hand'
            ? `Stand in front of the camera. As soon as it sees you, the studio counts down, records ${R.sek} seconds and stops by itself.`
            : 'Move the arm with the sliders. Pauses are cut out.',
        ),
        btn('Stop recording', stopp, 'neon'),
      );
      if (R.mit === 'finger') kn.push(fing());
      return w.replaceChildren(...kn);
    }
    if (A.modus === 'spur')
      return w.replaceChildren(
        h('b', {}, W_.t || 'New recording'),
        h(
          'div',
          {},
          h('p.dim', { style: 'margin-bottom:6px' }, 'Time lapse'),
          seg(
            [
              [1, 'Real time'],
              [5, '5 ×'],
              [20, '20 ×'],
            ],
            L.sp,
            (v) => {
              L.sp = A.tempo = +v;
            },
          ),
        ),
        btn(
          'Stop',
          () => {
            ende(`Stopped after ${nf(L.n)} ${L.n === 1 ? 'cycle' : 'cycles'}`);
            K.modus('aus');
          },
          'neon',
        ),
      );
    if (W_) {
      const s = S.kennwerte(W_.P);
      if (!W_.id) {
        const i = h('input.txt', {
          type: 'text',
          placeholder: 'Name of the movement',
          maxlength: '40',
          'aria-label': 'Name of the movement',
        });
        kn.push(
          h(
            'form',
            {
              style: 'display:flex;gap:8px',
              onsubmit: (e) => {
                e.preventDefault();
                const t = i.value.trim() || 'Recording ' + (Object.keys(D.S.wege).length + 1),
                  id = 'w' + Date.now().toString(36),
                  d = { t, at: Date.now(), P: JSON.stringify(W_.P), L: JSON.stringify(W_.L) };
                D.setWeg(id, d);
                W_ = { id, t, P: W_.P, L: W_.L };
                toast('Movement saved');
                neu();
              },
            },
            i,
            btn('Save', () => i.form.requestSubmit(), 'pri'),
          ),
        );
      } else kn.push(h('b', {}, W_.t));
      kn.push(
        h(
          'p.dim',
          {},
          `${nf(s.t, 1)} s, ${nf(s.weg, 1)} m travel, ${s.n} points${s.griffe ? `, ${s.griffe} ${s.griffe === 1 ? 'grip' : 'grips'}` : ''}. The coloured line shows the path.`,
        ),
        seg(
          [
            [1, '1 ×'],
            [10, '10 ×'],
            [100, '100 ×'],
            [500, '500 ×'],
          ],
          L.N,
          (v) => {
            L.N = +v;
            L.fertig = null;
          },
        ),
        btn('Replay', start, 'neon'),
      );
      if (L.fertig) {
        const f = L.fertig,
          ab = btn('Add run to project file', () => {
            eintrag(ziel, { k: 'test', ok: f.ok, txt: `Run simulated, "${W_.t || 'Recording'}": ${f.txt}` });
            ab.disabled = true;
            ab.textContent = 'Saved in the project file';
          }),
          n = h('input.num', { type: 'text', inputmode: 'numeric', placeholder: String(L.N), 'aria-label': 'Cycles reached' }),
          e = (h) => () => {
            const v = parseInt(n.value, 10);
            if (!(v > 0)) {
              n.focus();
              return toast('Please enter the cycles reached.');
            }
            eintrag(ziel, {
              k: 'test',
              ok: h,
              txt: `Real endurance test, "${W_.t || 'Recording'}": ${h ? 'held for ' + nf(v) + ' cycles' : 'broke after ' + nf(v) + ' cycles'}`,
            });
            n.value = '';
            toast('Real test saved in the project file');
          };
        kn.push(
          h('div.note.' + (f.ok ? 'ok' : 'warn'), {}, f.txt),
          h(
            'label.fld',
            {},
            'Product',
            sel(
              prod(),
              ziel,
              (v) => {
                ziel = v;
              },
              'Product',
            ),
          ),
          ab,
          h(
            'details',
            {},
            h('summary', { style: 'min-height:44px;padding-top:10px;font-weight:600' }, 'Enter a real endurance test'),
            h(
              'div',
              { style: 'display:grid;gap:10px' },
              h('label.mess', {}, h('span', {}, 'Cycles reached'), n, h('em', {}, '')),
              h('div.acts', {}, btn('Held up', e(true)), btn('Broke', e(false))),
            ),
          ),
        );
      }
      let so = 0;
      const x = btn(W_.id ? 'Delete' : 'Discard', () => {
        if (W_.id && !so) {
          so = 1;
          x.textContent = 'Really delete?';
          return;
        }
        if (W_.id) D.dropWeg(W_.id);
        waehl(null);
      });
      kn.push(
        h(
          'div.acts',
          {},
          btn('View file', datei),
          W_.pr ? null : x,
          btn('Other movement', () => waehl(null)),
        ),
      );
      return w.replaceChildren(...kn.filter(Boolean));
    }
    w.replaceChildren(
      h('p', {}, 'Demonstrate a movement. The arm repeats it as often as you like and counts along.'),
      btn('Record with my arm', () => aufnahme('hand', sek), 'neon'),
      seg(
        [
          [10, '10 s'],
          [20, '20 s'],
          [40, '40 s'],
        ],
        sek,
        (v) => {
          sek = +v;
        },
      ),
      btn('Record with a finger', () => aufnahme('finger')),
      h('h3', {}, 'Movements'),
      h(
        'div.list',
        {},
        alle().map((q) => {
          const P = typeof q.P === 'string' ? JSON.parse(q.P) : q.P;
          return h(
            'button.item',
            { type: 'button', onclick: () => waehl({ ...q, P, L: typeof q.L === 'string' ? JSON.parse(q.L) : q.L }) },
            h(
              'div',
              {},
              h('b', {}, q.t),
              h(
                'small',
                {},
                q.pr ? 'Ready-made endurance test with a test part' : new Date(q.at).toLocaleDateString(CONFIG.locale),
              ),
            ),
            h('em', {}, nf(S.dauer(P), 1) + ' s'),
          );
        }),
      ),
    );
  };
  if (A.modus !== 'spur' && !R) K.modus('aus');
  neu();
  return [w];
}
export const nachTick = () => {
  if (A && A.pr) A.pr.userData.schritt();
};
export function schluss() {
  R = null;
  if (!A) return;
  A.rec = null;
  if (A.modus === 'spur') K.modus('aus');
  W_ = null;
  L.fertig = null;
  pruefling(null);
  zeig(null);
}
window.__spur = {
  L,
  start,
  waehl,
  get W() {
    return W_;
  },
  get R() {
    return R;
  },
  stopp,
  alle,
};
