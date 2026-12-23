// Studio assistant: listens, answers with Claude, controls the stations and speaks
import { h, $, eur, toast } from './ui.js';
import { MAT } from '../core/materials.js';
import * as D from './data.js';
const { name: NAME, language: LANG, speech: LOCALE } = D.CONFIG.assistant;
const HERE = `${NAME} answers only when the studio runs inside a Claude artifact.`;
let api,
  sample = null, // text answers
  voice = null, // speech output
  ac = null,
  busy = false,
  hist = [];

// Live data for the prompt
const clamp = (v, a, b) => Math.max(a, Math.min(b, Math.round(v)));
const phase = (p) => D.PHASES[D.plan(p.id).ph] || 'finished';
const price = (p) => {
  if (p.bom && p.bom.length) return eur(D.botCost(p), 0) + ' (estimate from the parts list)';
  const c = D.cost(p.id);
  return c ? eur(c.hk) + ' (calculated)' : 'unknown';
};
const state = () => ({
  projects: D.all().map((p) => {
    const { start, w } = D.plan(p.id);
    return {
      id: p.id,
      name: p.t,
      material: p.mat,
      phase: phase(p),
      to_do: p.need.filter((_, i) => !D.S.needs[p.id + '-' + i]),
      plan: `week ${D.kw(start)} to week ${D.kw(start + w)}`,
      production_cost: price(p),
      description: p.d || undefined,
      notes: p.notes && p.notes.length ? p.notes.slice(-6) : undefined,
    };
  }),
  own_designed_parts: Object.entries(D.S.teile).map(([id, d]) => ({ id, name: d.t })),
  filament_left_g: D.CONFIG.filament.map((f, i) => ({ name: f.name, grams: D.S.spool[i] })),
});

// Tools. Limits of claude.ai: 16 tools, 1024 bytes per description, 4096 bytes per schema, 32768 bytes in total
const O = (properties, required = []) => ({ type: 'object', properties, required }),
  str = { type: 'string' },
  num = { type: 'number' },
  list = { type: 'array', items: str },
  one = (...e) => ({ type: 'string', enum: e });
const BOARD = {
  plan: 'disp_plan',
  projects: 'disp_board',
  to_do: 'disp_needs',
  costs: 'disp_tv',
  flipchart: 'disp_flip',
  console: 'disp_pc',
};
const CIRCUIT = { blinking_led: 'blink', climate_display: 'klima', water_alarm: 'wasser', fan_control: 'luft' };
const timing = (a) => ({
  ...(a.start_in_weeks != null && { start: clamp(a.start_in_weeks, -4, 14) }),
  ...(a.duration_weeks && { w: clamp(a.duration_weeks, 1, 16) }),
});
const tools = () => [
  {
    name: 'open_station',
    description: 'Opens a station in the studio. station = key from the list "Stations". part = optional project id.',
    inputSchema: O({ station: str, part: str }, ['station']),
    execute: async (a) => {
      if (!api.ST[a.station]) return 'Unknown station';
      await api.go(a.station, a.part);
      return 'opened';
    },
  },
  {
    name: 'create_project',
    description:
      'Creates a new project with a name, a short description and concrete to-dos. The weeks set the bar in the project plan.',
    inputSchema: O({ name: str, description: str, to_do: list, start_in_weeks: num, duration_weeks: num }, ['name']),
    execute: async (a) => {
      const t = String(a.name).trim(),
        dup = D.all().find((p) => p.t.toLowerCase() === t.toLowerCase());
      if (dup) return 'Exists already, id ' + dup.id;
      const id = D.addProj(t, a.description || '', a.to_do || [], timing(a));
      (await import('./p_biz.js')).openOwn(api, id);
      return 'created, id ' + id;
    },
  },
  {
    name: 'add_to_project',
    description:
      'Adds to an existing project. to_do = new to-dos. done = exact text of a to-do to tick off. note = a decision or idea to keep.',
    inputSchema: O({ id: str, to_do: list, done: str, note: str }, ['id']),
    execute: async (a) => {
      const p = D.find(a.id),
        r = [];
      if (!p) return 'Unknown project';
      if (a.done) {
        const i = p.need.findIndex((t) => t.toLowerCase() === String(a.done).toLowerCase());
        if (i >= 0) D.setNeed(p.id + '-' + i, true);
        r.push(i < 0 ? 'to-do not found' : 'ticked off');
      }
      if (a.to_do && a.to_do.length) {
        D.addNeeds(a.id, a.to_do);
        r.push('to-dos saved');
      }
      if (a.note) {
        D.addNote(a.id, a.note);
        r.push('note saved');
      }
      return r.join(', ') || 'nothing to change';
    },
  },
  {
    name: 'plan_project',
    description:
      'Sets the phase or the schedule of a project. phase: ' +
      D.PHASES.map((p, i) => i + '=' + p).join(', ') +
      ', 8=finished. Use 8 only when the user says that the project is finished. start_in_weeks counts from the current week (week ' +
      D.kw(0) +
      '), duration_weeks 1 to 16.',
    inputSchema: O({ id: str, phase: num, start_in_weeks: num, duration_weeks: num }, ['id']),
    execute: async (a) => {
      if (!D.find(a.id)) return 'Unknown project';
      const d = { ...(a.phase != null && { ph: clamp(a.phase, 0, 8) }), ...timing(a) };
      if (!Object.keys(d).length) return 'nothing to change';
      D.setPlan(a.id, d);
      return 'saved';
    },
  },
  {
    name: 'start_print',
    description: 'Slices a product or a part designed here and starts the virtual print, which uses up filament.',
    inputSchema: O(
      {
        id: str,
        infill_percent: num,
        layer_height_mm: num,
        walls: num,
        supports: { type: 'boolean' },
        pattern: one('gyroid', 'grid', 'tri', 'cubic', 'honey', 'line', 'concentric'),
      },
      ['id'],
    ),
    execute: async (a) => {
      if (!D.PROD.some((p) => p.id === a.id) && !D.S.teile[a.id]) return 'No printable part with this id';
      const m = await import('./p_print.js');
      return JSON.stringify(
        await m.printNow(api, a.id, {
          ...(a.infill_percent != null && { infill: Math.max(0, Math.min(100, a.infill_percent)) }),
          ...(a.layer_height_mm && { layer: Math.max(0.08, Math.min(0.32, a.layer_height_mm)) }),
          ...(a.walls && { walls: clamp(a.walls, 1, 10) }),
          ...(a.supports != null && { support: !!a.supports }),
          ...(a.pattern && { pattern: a.pattern }),
        }),
      );
    },
  },
  {
    name: 'design_part',
    description: 'Designs a new printable 3D part from a description with dimensions in mm.',
    inputSchema: O({ description: str }, ['description']),
    execute: async (a) => JSON.stringify(await (await import('./p_vibe.js')).vibeCreate(api, a.description)),
  },
  {
    name: 'production',
    description:
      'Production plan of the factory. Without input: current plan with orders, completion dates, bottleneck and suggestion. With product (id) and quantity: adds an order. due_date as yyyy-mm-dd. Today is ' +
      new Date().toLocaleDateString('sv') +
      '.',
    inputSchema: O({ product: str, quantity: num, due_date: str }),
    execute: async (a) => {
      await api.go('planung');
      return (await import('./p_fabrik.js')).auftrag({ produkt: a.product, stueck: a.quantity, liefertag: a.due_date });
    },
  },
  {
    name: 'show_board',
    description:
      'Shows a board in full size: project plan, project overview, open to-dos, costs, flipchart (with and without AI) or console.',
    inputSchema: O({ board: one(...Object.keys(BOARD)) }, ['board']),
    execute: async (a) => {
      if (!BOARD[a.board]) return 'Unknown board';
      api.board(BOARD[a.board]);
      return 'shown';
    },
  },
  {
    name: 'open_circuit',
    description: 'Opens a ready-made circuit on the breadboard.',
    inputSchema: O({ circuit: one(...Object.keys(CIRCUIT)) }, ['circuit']),
    execute: async (a) => {
      if (!CIRCUIT[a.circuit]) return 'Unknown circuit';
      await (await import('./p_elec.js')).openExample(api, CIRCUIT[a.circuit]);
      return 'opened';
    },
  },
  {
    name: 'test_material',
    description: 'Starts a tension or bending test with a standard specimen.',
    inputSchema: O({ material: one(...Object.keys(MAT)), test: one('tension', 'bending') }, ['material']),
    execute: async (a) => {
      const m = MAT[a.material];
      if (!m) return 'Unknown material';
      await api.go('mt', a.material, a.test === 'bending' ? 'biegung' : 'zug');
      if (api.extra.mtGo) api.extra.mtGo();
      return JSON.stringify({ tensile_strength_MPa: m.su, elongation_at_break_percent: m.eu * 100 });
    },
  },
];

const system =
  () => `You are ${NAME}, the assistant in "${D.CONFIG.name}", a virtual 3D manufacturing studio with workshop, lab, factory and test field. Always answer in ${LANG}, friendly and brief: at most three short sentences, no lists and no markdown, because your answer is read aloud. The user often speaks to you, so words may have been misheard.
Use the live data below. Never invent facts, numbers or prices. If a value is an estimate or missing, say so briefly. The studio is a simulation: say so when someone wants to rely on a result for a real part.
Use the tools when the user wants to see, print, design, test or change something. Say that something is done or saved only after the tool has confirmed it. Suggest a project with sensible to-dos when the user has a new idea, and keep decisions as notes. Never mark a project as finished unless the user says so. Ask before anything leaves the studio. You cannot send, order or publish anything yourself.
Stations: ${Object.entries(api.ST)
    .map(([k, s]) => `${k}=${s.n}`)
    .join(', ')}.
Data: ${JSON.stringify(state())}`;

// Speech output. Only the voice of the platform, never a device voice
let talking = false,
  drawn = false, // claude.ai has drawn its sound button
  sound = false, // the sound button is on
  turn = 0,
  pending = '', // answer that waits for the sound
  callT = 0;
const symbol = (on) => $('#hbtn').classList.toggle('talk', on);
const hush = () => {
  turn++;
  if (voice && voice.stop) voice.stop();
  symbol(false);
  talking = false;
};
async function speak(t) {
  t = t.replace(/[*_#`]/g, '').slice(0, 1900);
  if (!voice || !t.trim()) return;
  if (drawn && !sound) {
    pending = t;
    callSound();
    return;
  }
  const nr = ++turn;
  talking = true;
  try {
    if (!voice.onState) symbol(true);
    await voice.speak(t, { voice: 'airy', language: LOCALE.split('-')[0] });
  } catch (e) {
    if (nr !== turn || (e && /^(replaced|viewer_stopped|stopped)$/.test(e.reason))) return;
    if (drawn && !sound) {
      pending = t;
      callSound();
    } else
      toast(
        e && e.code === 'rate_limited'
          ? 'The voice needs a short break. You can read the answer in the window.'
          : 'The voice is not available right now. You can read the answer in the window.',
      );
  } finally {
    if (nr === turn) {
      symbol(false);
      talking = false;
    }
  }
}
// The speaker belongs to claude.ai: only a real tap on its button allows speech. So it is also the switch of the assistant
function callSound() {
  show(mode);
  const c = $('#hkap');
  c.classList.remove('call');
  void c.offsetWidth;
  c.classList.add('call');
  clearTimeout(callT);
  callT = setTimeout(() => c.classList.remove('call'), 6000);
}

// Conversation window
const bottom = () => {
  $('#hlog').scrollTop = 1e6;
};
const log = (t, me) => {
  const p = h('p' + (me ? '.me' : ''), {}, t);
  $('#hlog').append(p);
  bottom();
  return p;
};
const FAIL = {
  rate_limited: 'Your Claude usage limit is reached for now. Please ask again in a few minutes.',
  not_granted: 'I have no access to Claude here. Reload the page and allow the request from claude.ai.',
};
async function ask(q) {
  q = q.trim();
  if (!q || busy) return;
  if (!api.cl) {
    log(q, true);
    log(HERE);
    return;
  }
  busy = true;
  halt();
  hush();
  if (on) show('think');
  log(q, true);
  const p = log('Thinking');
  p.classList.add('dots');
  let out = '',
    ok = false;
  const put = (t) => {
    p.classList.remove('dots');
    p.textContent = t;
    bottom();
  };
  try {
    sample ||= await api.use('sample');
    if (!sample) throw { code: 'not_granted' };
    ac = new AbortController();
    const prompt = `${system()}\n\nConversation so far:\n${hist.slice(-16).join('\n')}\nUser: ${q}\n${NAME}:`,
      opt = {
        signal: ac.signal,
        onText: (d) => {
          const t = typeof d === 'string' ? d : (d && d.text) || '';
          if (t && !/^Thinking/.test(t)) put((out = t));
        },
      };
    let r;
    try {
      r = await sample(prompt, { ...opt, tools: tools() });
    } catch (e) {
      if (!e || !/^(invalid_request|tools_unavailable)$/.test(e.code)) throw e;
      console.warn('Assistant without tools:', e.message);
      r = await sample(prompt + '\n(The tools are not available right now. Do not claim that you have done anything.)', opt);
    }
    out = (r.text || out).trim() || 'Done.';
    ok = true;
  } catch (e) {
    console.warn('Assistant:', e && e.code, e && e.message);
    out =
      e && e.name === 'AbortError'
        ? 'Cancelled.'
        : FAIL[e && e.code] || 'Claude does not answer right now. Please try again in a moment.';
  }
  put(out);
  if (ok) hist.push('User: ' + q, NAME + ': ' + out);
  busy = false;
  if (on) show('speak');
  if (out !== 'Cancelled.') await speak(out);
  if (on && !busy && !ear && (sound || !drawn)) listen(350);
}

// Conversation: listen, send after a short pause, answer, listen again. Runs until it is switched off
const MODE = { listen: 'is listening', think: 'is thinking', speak: 'is speaking', wait: 'is almost ready' };
let on = false,
  mode = 'off',
  ear = null,
  empty = 0,
  again = 0,
  sw = null;
function show(m) {
  mode = m;
  const b = $('#hbtn'),
    z = $('#hstate'),
    k = $('#hint'),
    mute = drawn && !sound,
    s = MODE[m] ? `${NAME} ${MODE[m]}` : '';
  b.classList.toggle('hear', on);
  b.dataset.mode = m;
  b.setAttribute('aria-pressed', String(on));
  b.setAttribute('aria-label', (on ? 'Switch off: ' : 'Switch on: ') + NAME);
  z.hidden = !(on || mute);
  z.classList.toggle('up', mute);
  z.children[0].textContent = mute ? 'Tap the speaker at the top' : s;
  z.children[1].hidden = mute || m !== 'speak';
  sw.textContent = on ? 'Stop the conversation' : 'Start talking';
  sw.hidden = mute;
  k.textContent = mute ? (pending ? 'Tap here to hear the answer' : `Tap here to start ${NAME}`) : s;
  k.hidden = !$('#hbox').hidden || !(on || mute);
}
// Safari sometimes delivers the same sentence twice: replace equal and longer versions, append new ones
const join = (L) =>
  L.map((s) => s.trim())
    .filter(Boolean)
    .reduce((a, s) => {
      const l = a[a.length - 1],
        n = (x) =>
          x
            .toLowerCase()
            .replace(/[^\p{L}\p{N}]+/gu, ' ')
            .trim();
      if (l !== undefined && n(s).startsWith(n(l))) a[a.length - 1] = s;
      else if (l === undefined || !n(l).endsWith(n(s))) a.push(s);
      return a;
    }, [])
    .join(' ');
function halt() {
  clearTimeout(again);
  const o = ear;
  ear = null;
  if (!o) return;
  clearTimeout(o.z);
  o.dead = true;
  try {
    o.r.abort();
  } catch {}
}
function listen(ms = 0) {
  halt();
  if (!on) return;
  show('wait');
  const start = () => {
    if (!on || busy) return;
    if (document.hidden) return listen(1200);
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) {
      talk(false);
      return toast('This browser cannot listen. Please type your question.');
    }
    const r = new R(),
      o = { r, t: '', at: Date.now() },
      i = $('#hq');
    ear = o;
    r.lang = LOCALE;
    r.interimResults = true;
    r.continuous = true;
    const done = () => {
      if (o.dead) return;
      halt();
      const q = o.t.trim();
      i.value = '';
      if (q) {
        empty = 0;
        ask(q);
      } else listen(empty > 3 ? 1500 : 300);
    };
    r.onstart = () => {
      if (!o.dead) show('listen');
    };
    r.onresult = (e) => {
      if (o.dead) return;
      o.t = join([...e.results].map((x) => x[0].transcript));
      i.value = o.t;
      clearTimeout(o.z);
      o.z = setTimeout(done, 1300);
    };
    r.onerror = (e) => {
      if (o.dead || !/not-allowed|service-not-allowed|audio-capture/.test(e.error)) return;
      talk(false);
      toast(
        e.error === 'service-not-allowed'
          ? 'Speech recognition is off. On an iPad: Settings, General, Keyboard, Enable Dictation.'
          : 'The microphone is not allowed. Tap the assistant again and allow it.',
      );
    };
    r.onend = () => {
      if (o.dead) return;
      if (!o.t && Date.now() - o.at < 900) empty++;
      if (empty > 8) {
        talk(false);
        return toast('The microphone does not start right now. Tap the assistant again.');
      }
      done();
    };
    try {
      r.start();
    } catch {
      ear = null;
      if (++empty > 8) talk(false);
      else listen(700);
    }
  };
  if (ms) again = setTimeout(start, ms);
  else start(); // the first start has to run directly inside the tap
}
function talk(v) {
  if (v === on) return;
  on = v;
  empty = 0;
  if (!v) {
    halt();
    hush();
    if (ac && busy) ac.abort();
    $('#hq').value = '';
    show('off');
    return;
  }
  $('#hbox').hidden = false;
  setTimeout(bottom, 60);
  if (drawn) return;
  if (!busy) listen();
}
async function greet() {
  halt();
  show('speak');
  const t =
    pending || (/^en/i.test(LOCALE) ? (hist.length ? 'I am here. What is next?' : 'Hello, what shall we build today?') : '');
  pending = '';
  await speak(t);
  if (!busy && !ear && (sound || !drawn)) listen(350);
}
document.addEventListener('visibilitychange', () => {
  if (!on) return;
  if (document.hidden) halt();
  else if (!busy && !talking) listen(400);
});
function toggle() {
  const box = $('#hbox');
  if (!api.cl) {
    box.hidden = !box.hidden;
    return;
  }
  if (drawn && !sound) {
    box.hidden = false;
    callSound();
  } else if (on) {
    talk(false);
    box.hidden = true;
    if (drawn && voice.mute) voice.mute();
  } else {
    talk(true);
    if (drawn) greet();
  }
}
// claude.ai draws its sound button only into a slot of 32 to 48 px near the edge of the screen
async function initVoice() {
  voice = await api.use('tts');
  if (!voice) return;
  if (voice.onState) voice.onState(({ state }) => symbol(state === 'speaking'));
  const slot = $('#tts');
  if (!voice.soundButton || !slot) return;
  const none = () => {
    drawn = false;
    slot.hidden = true;
    show(mode);
  };
  slot.hidden = false;
  if (voice.onSound)
    voice.onSound((q) => {
      const was = sound;
      sound = !!q.on;
      if (q.drawn === false) return none();
      drawn = true;
      if (sound && !was) {
        talk(true);
        if (!busy) greet();
      } else if (!sound && was) {
        if (talking || mode === 'speak') callSound();
        else talk(false);
      }
      show(mode);
    });
  try {
    drawn = !!(await voice.soundButton(slot, { tone: 'light' }));
  } catch {
    drawn = false;
  }
  if (drawn) show(mode);
  else none();
}
export function initAssistant(a) {
  api = a;
  const box = $('#hbox'),
    here = !!api.cl,
    i = h('input.txt', {
      id: 'hq',
      type: 'text',
      placeholder: 'Or type your question',
      autocomplete: 'off',
      'aria-label': 'Question for the assistant',
    });
  $('#hface').replaceChildren(...[0, 1, 2, 3, 4].map(() => h('i')));
  sw = h('button.btn.neon', { type: 'button', onclick: toggle }, '');
  box.append(
    ...[
      h(
        'header',
        {},
        h('b', {}, NAME),
        h(
          'button.x',
          {
            type: 'button',
            'aria-label': 'Close window',
            onclick: () => {
              box.hidden = true;
              if (!on) hush();
              show(mode);
            },
          },
          '×',
        ),
      ),
      h(
        'div',
        { id: 'hstate', hidden: true, 'aria-live': 'polite' },
        h('b'),
        h(
          'button.btn.sm',
          {
            type: 'button',
            hidden: true,
            onclick: () => {
              hush();
              listen(200);
            },
          },
          'Interrupt',
        ),
      ),
      h(
        'div',
        { id: 'hlog', 'aria-live': 'polite' },
        h('p', {}, here ? 'Switch me on at the top and just start talking. I listen until you switch me off.' : HERE),
      ),
      here &&
        h(
          'div.chips',
          {},
          ['What is still open?', 'How is the factory doing?', 'Print the ' + D.PROD[0].t.toLowerCase()].map((t) =>
            h('button', { type: 'button', onclick: () => ask(t) }, t),
          ),
        ),
      here &&
        h(
          'form',
          {
            onsubmit: (e) => {
              e.preventDefault();
              const q = i.value;
              i.value = '';
              ask(q);
            },
          },
          i,
          h('button.btn', { type: 'submit' }, 'Send'),
        ),
      here && sw,
    ].filter(Boolean),
  );
  $('#hint').onclick = () => {
    box.hidden = false;
    bottom();
    show(mode);
  };
  $('#hbtn').onclick = toggle;
  api.extra.ask = (q) => {
    box.hidden = false;
    show(mode);
    ask(q);
  };
  show('off');
  if (here) initVoice().catch((e) => console.warn('Voice:', e));
}
