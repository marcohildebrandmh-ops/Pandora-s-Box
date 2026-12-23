// Circuit checker: connections -> nets -> rules -> sketch
import { CONFIG } from '../config.js';
const P = 'p',
  G = 'g';
export const PARTS = {
  esp32: {
    n: 'ESP32-DevKitC',
    mcu: 1,
    i: 160,
    sda: '21',
    scl: '22',
    pins: { '3V3': ['v', 3.3, 'out'], '5V': ['v', 5, 'out'], GND: ['g'], EN: ['en'] },
    ro: ['34', '35', '36', '39'],
    flash: ['6', '7', '8', '9', '10', '11'],
    strap: ['0', '2', '5', '12', '15'],
    adc: ['32', '33', '34', '35', '36', '39'],
    adc2: ['0', '2', '4', '12', '13', '14', '15', '25', '26', '27'],
    gp: (n) => +n,
  },
  cam: {
    n: 'ESP32-CAM',
    mcu: 1,
    i: 240,
    sda: '14',
    scl: '15',
    pins: { '3V3': ['v', 3.3, 'out'], '5V': ['v', 5, 'in'], VCC: ['v', 3.3, 'out'], GND: ['g'] },
    ro: [],
    flash: ['16'],
    strap: ['0', '2', '12', '15'],
    adc: [],
    adc2: ['2', '4', '12', '13', '14', '15'],
    gp: (n) => +n,
  },
  xiao: {
    n: 'XIAO ESP32-C3',
    mcu: 1,
    i: 90,
    sda: 'D4',
    scl: 'D5',
    pins: { '3V3': ['v', 3.3, 'out'], '5V': ['v', 5, 'out'], GND: ['g'] },
    ro: [],
    flash: [],
    strap: ['D0', 'D8', 'D9'],
    adc: ['D0', 'D1', 'D2', 'D3'],
    adc2: [],
    gp: (n) => ({ D0: 2, D1: 3, D2: 4, D3: 5, D4: 6, D5: 7, D6: 21, D7: 20, D8: 8, D9: 9, D10: 10 })[n],
  },
  mpu: { n: 'Motion sensor MPU-6050', i: 4, vmin: 3, vmax: 5.2, vcc: 'VCC', gnd: 'GND', i2c: ['SDA', 'SCL'], addr: '0x68' },
  oled: { n: 'OLED display SSD1306', i: 20, vmin: 3, vmax: 5.2, vcc: 'VCC', gnd: 'GND', i2c: ['SDA', 'SCL'], addr: '0x3C' },
  sonar: {
    n: 'Ultrasonic sensor HC-SR04',
    i: 15,
    vmin: 4.5,
    vmax: 5.5,
    vcc: 'VCC',
    gnd: 'GND',
    sig: { TRIG: 'in', ECHO: 'out5' },
  },
  servo: { n: 'Servo SG90', i: 250, vmin: 4.5, vmax: 6, vcc: '5V', gnd: 'GND', sig: { SIG: 'in' } },
  fsr: { n: 'Force sensor FSR402', two: 1, R: 10000 },
  res: { n: '220 Ω resistor', two: 1, R: 220 },
  btn: { n: 'Push button', two: 1, R: 0, sw: 1 },
  led: { n: 'LED', two: 1, dio: 1, i: 12 },
  vib: { n: 'Vibration motor', two: 1, i: 80, R: 40, mot: 1 },
  ledr: { n: 'Red LED', two: 1, dio: 1, i: 12 },
  ledb: { n: 'Blue LED', two: 1, dio: 1, i: 12 },
  ledy: { n: 'Yellow LED', two: 1, dio: 1, i: 12 },
  rgb: { n: 'RGB LED', rgb: 1, i: 36 },
  ldr: { n: 'Light sensor LDR', two: 1, R: 8000 },
  buzz: { n: 'Buzzer', two: 1, i: 25, dio: 1, noR: 1 },
  fan: { n: 'Fan with DC motor', two: 1, i: 180, R: 28, mot: 1 },
  dio: { n: 'Diode 1N4007', pas: 1 },
  npn: { n: 'Transistor 2N2222', pas: 1 },
  relay: { n: '5 V relay', i: 75, vmin: 4.5, vmax: 5.5, vcc: 'VCC', gnd: 'GND', sig: { IN: 'in' } },
  pir: { n: 'PIR motion detector', i: 1, vmin: 4.5, vmax: 12, vcc: 'VCC', gnd: 'GND', sig: { OUT: 'out' } },
  dht: { n: 'Climate sensor DHT11', i: 2, vmin: 3, vmax: 5.5, vcc: 'VCC', gnd: 'GND', sig: { S: 'out' } },
  water: {
    n: 'Water sensor',
    i: 15,
    vmin: 3,
    vmax: 3.6,
    hv: 'At 5 V the signal can rise above 3.3 V. Connect it to 3V3.',
    vcc: 'VCC',
    gnd: 'GND',
    sig: { S: 'adc' },
  },
  joy: {
    n: 'Joystick',
    i: 1,
    vmin: 3,
    vmax: 3.6,
    hv: 'The pin is labelled 5V, but on the ESP32 it goes to 3V3. Otherwise 5 V reach the analog input.',
    vcc: '5V',
    gnd: 'GND',
    sig: { VRX: 'adc', VRY: 'adc', SW: 'out' },
  },
  ir: { n: 'IR receiver', i: 1, vmin: 3, vmax: 5.5, vcc: 'VCC', gnd: 'GND', sig: { S: 'out' } },
  pot: {
    n: '10 kΩ potentiometer',
    i: 0,
    vmin: 3,
    vmax: 3.6,
    hv: 'Connect it to 3V3, otherwise up to 5 V reach the analog input.',
    vcc: 'A',
    gnd: 'B',
    sig: { W: 'adc' },
  },
  rfid: {
    n: 'RFID reader RC522',
    i: 26,
    vmin: 3,
    vmax: 3.6,
    hv: 'The RC522 only tolerates 3.3 V.',
    vcc: '3V3',
    gnd: 'GND',
    sig: { SDA: 'in', SCK: 'in', MOSI: 'in', MISO: 'out', RST: 'in' },
  },
  step: {
    n: 'Stepper motor with driver',
    i: 240,
    vmin: 4.5,
    vmax: 6,
    vcc: '5V',
    gnd: 'GND',
    sig: { IN1: 'in', IN2: 'in', IN3: 'in', IN4: 'in' },
  },
  keypad: {
    n: '4×4 keypad',
    i: 0,
    nov: 1,
    sig: { R1: 'in', R2: 'in', R3: 'in', R4: 'in', C1: 'out', C2: 'out', C3: 'out', C4: 'out' },
  },
  psu: { n: 'Power supply module', psu: 1 },
  bat: { n: '9 V battery', src: 9 },
  lipo: { n: 'LiPo battery', src: 3.7 },
  tp: { n: 'TP4056 charger', chg: 1 },
};
// parts: [{id,type}], wires: [{a:'id.pinIndex', b:...}], pinName(ref) -> Name
export function check(parts, wires, pinName) {
  const par = {},
    find = (x) => {
      while (par[x] !== undefined && par[x] !== x) x = par[x];
      return x;
    },
    uni = (a, b) => {
      par[a] ??= a;
      par[b] ??= b;
      par[find(a)] = find(b);
    },
    msg = [],
    by = Object.fromEntries(parts.map((q) => [q.id, q])),
    T = (q) => PARTS[q.type];
  const add = (lvl, t, h) => {
    if (!msg.some((m) => m.t === t)) msg.push({ lvl, t, h });
  };
  for (const w of wires) uni(w.a, w.b);
  // Same rails on one board are connected
  for (const q of parts) {
    const g = {};
    for (const [i, n] of q.pins.entries()) {
      const k = n[0];
      if ((T(q).mcu || T(q).psu) && (k === 'GND' || k === '3V3' || k === '5V' || (q.type === 'cam' && k === 'VCC'))) {
        const kk = k === 'VCC' ? '3V3' : k;
        if (g[kk]) uni(g[kk], q.id + '.' + i);
        else g[kk] = q.id + '.' + i;
      }
    }
  }
  const nets = {};
  for (const q of parts)
    q.pins.forEach((n, i) => {
      const r = q.id + '.' + i;
      if (par[r] !== undefined) (nets[find(r)] ||= []).push({ q, n: n[0], r });
    });
  const netOf = (q, n) => {
    const i = q.pins.findIndex((p) => p[0] === n);
    for (let k = 0; k < q.pins.length; k++)
      if (q.pins[k][0] === n && par[q.id + '.' + k] !== undefined) return find(q.id + '.' + k);
    return null;
  };
  const volt = {},
    gnd = new Set();
  for (const [k, L] of Object.entries(nets))
    for (const { q, n } of L) {
      const t = T(q);
      if (t.mcu && t.pins[n]) {
        const p = t.pins[n];
        if (p[0] === 'g') gnd.add(k);
        if (p[0] === 'v' && p[2] === 'out') volt[k] = Math.max(volt[k] || 0, p[1]);
      }
      if (t.src) {
        if (n === '+') volt[k] = Math.max(volt[k] || 0, t.src);
        else gnd.add(k);
      }
      if (t.psu) {
        if (n === 'GND') gnd.add(k);
        else volt[k] = Math.max(volt[k] || 0, n === '5V' ? 5 : 3.3);
      }
      if (t.chg) {
        if (n === 'OUT+') volt[k] = Math.max(volt[k] || 0, 3.7);
        if (n === 'OUT-') gnd.add(k);
      }
    }
  for (const [k, L] of Object.entries(nets)) {
    if (gnd.has(k) && volt[k])
      add(
        'err',
        'Short circuit: ' + L.map((x) => T(x.q).n + ' ' + x.n).join(' ↔ '),
        'Plus and minus are connected directly. Remove one wire.',
      );
    const vs = new Set(
      L.filter((x) => T(x.q).mcu && T(x.q).pins[x.n] && T(x.q).pins[x.n][0] === 'v' && T(x.q).pins[x.n][2] === 'out').map(
        (x) => T(x.q).pins[x.n][1],
      ),
    );
    if (vs.size > 1) add('err', '3.3 V and 5 V are connected', 'This damages the voltage regulator.');
    for (const { q, n } of L) {
      const t = T(q);
      if (!t.mcu || t.pins[n] || L.length < 2) continue;
      if (volt[k] > 3.6) add('err', `${volt[k]} V on ${t.n} pin ${n}`, 'The inputs only tolerate 3.3 V.');
      if (t.flash.includes(n)) add('err', `Pin ${n} is used internally`, 'These pins belong to the flash chip. Use another pin.');
      if (t.strap.includes(n))
        add('warn', `Pin ${n} affects booting`, 'Usually works, but a free pin such as 4, 16 or 23 is better.');
    }
  }
  const mcu = parts.find((q) => T(q).mcu),
    use = [],
    other = (q, n) => (q.pins[0][0] === n ? q.pins[1][0] : q.pins[0][0]);
  if (!mcu && parts.length) add('warn', 'An ESP32 is missing', 'Place one of the boards on the bench.');
  let cur = mcu ? T(mcu).i : 0;
  const gpio = (k) => (k && nets[k] ? nets[k].find((x) => T(x.q).mcu && !T(x.q).pins[x.n]) : null);
  // continue across a resistor
  const thru = (k) => {
    const s = new Set([k]),
      st = [[k, 0]],
      out = [];
    while (st.length) {
      const [c, R] = st.pop();
      out.push([c, R]);
      for (const x of nets[c] || [])
        if (x.q.type === 'res') {
          const o = netOf(x.q, other(x.q, x.n));
          if (o && !s.has(o)) {
            s.add(o);
            st.push([o, R + 220]);
          }
        }
    }
    return out;
  };
  for (const q of parts) {
    const t = T(q);
    if (t.pas) continue;
    if (t.psu) {
      add(
        'info',
        'Power supply module: set the jumper to 5 V or 3.3 V',
        'Feed it from a 9 V battery or a wall adapter. Connect GND to the ESP32.',
      );
      continue;
    }
    if (t.mcu) {
      if (q.type === 'cam' && !Object.keys(volt).some((k) => nets[k].some((x) => x.q === q)))
        add('info', 'ESP32-CAM: power it with 5 V', 'To upload a program, connect pin 0 to GND.');
      continue;
    }
    if (t.rgb) {
      const g = netOf(q, 'GND'),
        r = {};
      let ok = 1;
      if (!g || !gnd.has(g)) {
        add('warn', 'RGB LED: GND is missing', 'The longest leg goes to GND.');
        ok = 0;
      }
      for (const c of ['R', 'G', 'B']) {
        const k = netOf(q, c),
          L = k ? thru(k) : [],
          h = L.find((x) => gpio(x[0]));
        if (!h) {
          add('warn', `RGB LED: ${c} is missing`, 'Connect it to a GPIO through 220 Ω.');
          ok = 0;
          continue;
        }
        if (!h[1]) {
          add('err', `RGB LED: ${c} has no series resistor`, 'Put 220 Ω in series with each colour.');
          ok = 0;
        }
        r[c] = T(mcu).gp(gpio(h[0]).n);
      }
      if (ok) {
        cur += t.i;
        use.push({ type: 'rgb', ...r });
      }
    } else if (t.vcc || t.nov) {
      const v = netOf(q, t.vcc),
        g = netOf(q, t.gnd),
        linked = q.pins.some((p, i) => par[q.id + '.' + i] !== undefined);
      if (!linked) {
        add('info', `${t.n} is not connected yet`, 'Draw a wire from a pin of the part to the ESP32.');
        continue;
      }
      if (!t.nov) {
        if (v && gnd.has(v)) add('err', `${t.n}: ${t.vcc} is on GND`, 'Plus and minus are swapped.');
        if (g && volt[g]) add('err', `${t.n}: GND is on plus`, 'Reverse polarity. The part gets hot.');
        if (!v || !volt[v]) add('warn', `${t.n}: ${t.vcc} has no voltage`, `Connect it to ${t.vmin > 4 ? '5V' : '3V3'}.`);
        else if (volt[v] < t.vmin) add('err', `${t.n} needs ${t.vmin > 4 ? '5 V' : '3.3 V'}`, `It currently gets ${volt[v]} V.`);
        if (!g || !gnd.has(g)) add('warn', `${t.n}: GND is missing`, 'Without a common ground no data arrives.');
        if (v && volt[v] > t.vmax) add('err', `${t.n}: ${volt[v]} V is too much`, t.hv || 'Use a lower voltage.');
      }
      const ok = t.nov || (v && volt[v] >= t.vmin && volt[v] <= t.vmax && g && gnd.has(g));
      if (ok) cur += t.i;
      if (t.i2c && mcu) {
        const d = gpio(netOf(q, 'SDA')),
          c = gpio(netOf(q, 'SCL'));
        if (!d) add('warn', `${t.n}: SDA is missing`, `The usual pin is ${T(mcu).sda}.`);
        if (!c) add('warn', `${t.n}: SCL is missing`, `The usual pin is ${T(mcu).scl}.`);
        if (d && c && d.n === T(mcu).scl && c.n === T(mcu).sda) add('warn', 'SDA and SCL are swapped', 'Swap the two wires.');
        if ((d && T(mcu).ro.includes(d.n)) || (c && T(mcu).ro.includes(c.n)))
          add('err', 'I²C is on an input-only pin', 'Pins 34 to 39 cannot send.');
        if (ok && d && c) use.push({ type: q.type, sda: T(mcu).gp(d.n), scl: T(mcu).gp(c.n), a: d.n, b: c.n });
      }
      if (t.sig && mcu) {
        const r = {};
        let all = ok;
        for (const [n, dir] of Object.entries(t.sig)) {
          const nk = netOf(q, n);
          let p = gpio(nk),
            R = 0;
          if (!p && nk)
            for (const [k, rr] of thru(nk))
              if (gpio(k)) {
                p = gpio(k);
                R = rr;
              }
          if (!p) {
            add('warn', `${t.n}: ${n} is missing`, 'Connect it to a free GPIO.');
            all = false;
            continue;
          }
          if (dir === 'in' && T(mcu).ro.includes(p.n)) {
            add('err', `${t.n}: pin ${p.n} cannot drive an output`, 'Pins 34, 35, 36 and 39 are inputs only.');
            all = false;
          }
          if (dir === 'adc' && !T(mcu).adc.includes(p.n)) {
            const w = T(mcu).adc2.includes(p.n);
            add(
              w ? 'warn' : 'err',
              w ? `Pin ${p.n} cannot measure while Wi-Fi is on` : `Pin ${p.n} cannot read analog values`,
              'Use pins ' + T(mcu).adc.join(', ') + '.',
            );
            if (!w) all = false;
          }
          if (dir === 'out5' && !R)
            add(
              'warn',
              'ECHO outputs 5 V',
              'Add a voltage divider for permanent use. For a short test a series resistor will do.',
            );
          r[n] = T(mcu).gp(p.n);
        }
        if (all) use.push({ type: q.type, ...r });
      }
      if (q.type === 'servo' && ok)
        add(
          'info',
          'The servo draws up to 0.7 A at start-up',
          'One works from the USB port. For several, use a separate 5 V supply.',
        );
    } else if (t.two) {
      const [n1, n2] = [q.pins[0][0], q.pins[1][0]],
        a = netOf(q, n1),
        b = netOf(q, n2);
      if (q.type === 'res') continue;
      if (!a || !b) {
        add('info', `${t.n} is only partly connected`, 'Both terminals need a wire.');
        continue;
      }
      const A = thru(a),
        B = thru(b),
        gA = A.map((x) => gpio(x[0])).find(Boolean),
        gB = B.map((x) => gpio(x[0])).find(Boolean),
        mA = A.find((x) => gnd.has(x[0])),
        mB = B.find((x) => gnd.has(x[0])),
        vA = A.find((x) => volt[x[0]]),
        vB = B.find((x) => volt[x[0]]),
        R = Math.max(...A.map((x) => x[1]), ...B.map((x) => x[1]));
      if (t.dio) {
        if ((gB || vB) && mA && !gA) {
          add('err', `${t.n} is reversed`, 'Plus to the pin, minus to GND.');
          continue;
        }
        if (!(mB && (gA || vA))) {
          add('warn', `${t.n}: the circuit is not closed`, t.noR ? 'Pin to +, GND to −' : 'Pin → resistor → LED + … LED − → GND');
          continue;
        }
        if (!R && !t.noR) add('err', 'LED without series resistor', 'Put 220 Ω in series, otherwise it burns out.');
        cur += t.i;
        if (gA) {
          if (T(mcu).ro.includes(gA.n)) add('err', `LED: pin ${gA.n} cannot drive an output`, 'Use an output pin.');
          else use.push({ type: t.noR ? 'buzz' : 'led', pin: T(mcu).gp(gA.n) });
        }
      } else if (t.mot) {
        const g = gA || gB,
          tr = parts.find((x) => x.type === 'npn' && [a, b].includes(netOf(x, 'C')) && gnd.has(netOf(x, 'E'))),
          bs = tr && netOf(tr, 'B') && thru(netOf(tr, 'B')).find((x) => gpio(x[0]));
        if (bs && (vA || vB)) {
          cur += t.i;
          if (!bs[1]) add('err', 'Transistor: base without resistor', 'Put a resistor between the pin and B.');
          if (!parts.some((x) => x.type === 'dio' && [a, b].includes(netOf(x, 'A')) && [a, b].includes(netOf(x, 'K'))))
            add(
              'warn',
              'Motor without flyback diode',
              'Put a diode across the motor, ring (K) to plus. It protects the transistor.',
            );
          use.push({ type: 'vib', pin: T(mcu).gp(gpio(bs[0]).n) });
        } else if (g) {
          add(
            'err',
            'Motor is wired straight to a pin',
            'A pin delivers about 20 mA, the motor needs 80 mA. Add a transistor (2N2222) with a diode in between.',
          );
          use.push({ type: 'vib', pin: T(mcu).gp(g.n) });
        } else if ((vA && mB) || (vB && mA)) {
          cur += t.i;
          add('info', 'Motor runs all the time', 'Use a transistor to switch it.');
        }
      } else {
        const g = gA || gB,
          m = mA || mB,
          v = vA || vB;
        if (!g || !(m || v)) {
          add('warn', `${t.n}: the circuit is not closed`, 'One terminal to a pin, the other to GND or 3V3.');
          continue;
        }
        if (q.type === 'fsr' || q.type === 'ldr') {
          if (!T(mcu).adc.includes(g.n))
            add(
              T(mcu).adc2.includes(g.n) ? 'warn' : 'err',
              T(mcu).adc2.includes(g.n) ? `Pin ${g.n} cannot measure while Wi-Fi is on` : `Pin ${g.n} cannot read analog values`,
              'Use pins ' + T(mcu).adc.join(', ') + '.',
            );
          if (!v) add('warn', `Connect ${t.n} to 3V3`, 'Then the built-in pull-down completes the measurement.');
        }
        use.push({ type: q.type, pin: T(mcu).gp(g.n), up: !!m });
      }
    } else if (t.chg) {
      const bp = netOf(q, 'B+'),
        ak = parts.find((x) => x.type === 'lipo');
      if (!ak || !bp || netOf(ak, '+') !== bp) add('info', 'Connect the battery to B+ and B−', 'Then run OUT+ to the board.');
    } else if (t.src) {
      const p = netOf(q, '+');
      if (p && nets[p].some((x) => T(x.q).mcu && x.n === '3V3'))
        add('err', 'Battery straight on 3V3', 'Fully charged it has 4.2 V. Connect it through 5V or the battery input.');
      if (p && !parts.some((x) => x.type === 'tp'))
        add('info', 'Battery without charger', 'A TP4056 protects it from overcharging.');
    }
  }
  if (cur > 500) add('warn', `Current draw ${cur} mA`, 'A USB 2 port delivers 500 mA. Use a 5 V / 2 A power supply.');
  const err = msg.filter((m) => m.lvl === 'err').length;
  return {
    msg: msg.sort((a, b) => 'ewi'.indexOf(a.lvl[0]) - 'ewi'.indexOf(b.lvl[0])),
    cur,
    use,
    ok: !err && use.length > 0,
    mcu: mcu && mcu.type,
    nets: Object.values(nets).map((L) => L.map((x) => x.r)),
    hours: cur ? (500 * 0.8) / cur : 0,
  };
}
export function sketch(r) {
  if (!r.mcu) return '// Place an ESP32 board on the bench first.';
  const u = r.use,
    I = new Set(),
    D = [],
    Se = [],
    Lo = [],
    h = (t) => u.find((x) => x.type === t),
    i2 = u.find((x) => x.sda !== undefined);
  if (i2) {
    I.add('#include <Wire.h>');
    Se.push(`Wire.begin(${i2.sda}, ${i2.scl});`);
  }
  if (h('mpu')) {
    I.add('#include <Adafruit_MPU6050.h>');
    D.push('Adafruit_MPU6050 mpu;');
    Se.push('if (!mpu.begin()) Serial.println("MPU-6050 not found");', 'mpu.setAccelerometerRange(MPU6050_RANGE_16_G);');
    Lo.push(
      'sensors_event_t a, g, t;',
      'mpu.getEvent(&a, &g, &t);',
      'float shock = sqrt(sq(a.acceleration.x) + sq(a.acceleration.y) + sq(a.acceleration.z)) / 9.81;',
      'Serial.printf("Acceleration %.2f g\\n", shock);',
    );
  }
  if (h('fsr')) {
    D.push(`const int PRESSURE = ${h('fsr').pin};`);
    Se.push('pinMode(PRESSURE, INPUT_PULLDOWN);');
    Lo.push('int pressure = analogRead(PRESSURE);', 'Serial.printf("Pressure %d\\n", pressure);');
  }
  if (h('sonar')) {
    D.push(`const int TRIG = ${h('sonar').TRIG}, ECHO = ${h('sonar').ECHO};`);
    Se.push('pinMode(TRIG, OUTPUT);', 'pinMode(ECHO, INPUT);');
    Lo.push(
      'digitalWrite(TRIG, HIGH); delayMicroseconds(10); digitalWrite(TRIG, LOW);',
      'float cm = pulseIn(ECHO, HIGH, 30000) / 58.2;',
      'Serial.printf("Distance %.1f cm\\n", cm);',
    );
  }
  if (h('pot')) {
    D.push(`const int KNOB = ${h('pot').W};`);
    Lo.push('int knob = analogRead(KNOB);', 'Serial.printf("Knob %d\\n", knob);');
  }
  if (h('ldr')) {
    D.push(`const int LIGHT = ${h('ldr').pin};`);
    Se.push('pinMode(LIGHT, INPUT_PULLDOWN);');
    Lo.push('int light = analogRead(LIGHT);', 'Serial.printf("Light %d\\n", light);');
  }
  if (h('water')) {
    D.push(`const int WATER = ${h('water').S};`);
    Lo.push('int water = analogRead(WATER);', 'Serial.printf("Water %d\\n", water);');
  }
  if (h('joy')) {
    D.push(`const int JX = ${h('joy').VRX}, JY = ${h('joy').VRY}, JS = ${h('joy').SW};`);
    Se.push('pinMode(JS, INPUT_PULLUP);');
    Lo.push('int jx = analogRead(JX), jy = analogRead(JY);', 'Serial.printf("Joystick %d %d %d\\n", jx, jy, !digitalRead(JS));');
  }
  if (h('pir')) {
    D.push(`const int PIR = ${h('pir').OUT};`);
    Se.push('pinMode(PIR, INPUT);');
    Lo.push('bool motion = digitalRead(PIR);', 'if (motion) Serial.println("Motion");');
  }
  if (h('dht')) {
    I.add('#include <DHT.h>');
    D.push(`DHT dht(${h('dht').S}, DHT11);`);
    Se.push('dht.begin();');
    Lo.push(
      'static float temp = 0, humidity = 0; static uint32_t tDht = 0;',
      'if (millis() - tDht > 2000) { tDht = millis(); temp = dht.readTemperature(); humidity = dht.readHumidity(); Serial.printf("%.1f C  %.0f %%\\n", temp, humidity); }',
    );
  }
  if (h('ir')) {
    I.add('#include <IRremote.hpp>');
    Se.push(`IrReceiver.begin(${h('ir').S});`);
    Lo.push('if (IrReceiver.decode()) { Serial.println(IrReceiver.decodedIRData.command, HEX); IrReceiver.resume(); }');
  }
  if (h('rfid')) {
    const r = h('rfid');
    I.add('#include <SPI.h>');
    I.add('#include <MFRC522.h>');
    D.push(`MFRC522 rfid(${r.SDA}, ${r.RST});`);
    Se.push(`SPI.begin(${r.SCK}, ${r.MISO}, ${r.MOSI}, ${r.SDA});`, 'rfid.PCD_Init();');
    Lo.push(
      'if (rfid.PICC_IsNewCardPresent() && rfid.PICC_ReadCardSerial()) { Serial.print("Card "); for (byte i = 0; i < rfid.uid.size; i++) Serial.print(rfid.uid.uidByte[i], HEX); Serial.println(); rfid.PICC_HaltA(); }',
    );
  }
  if (h('keypad')) {
    const k = h('keypad');
    I.add('#include <Keypad.h>');
    D.push(
      "char keys[4][4] = {{'1','2','3','A'},{'4','5','6','B'},{'7','8','9','C'},{'*','0','#','D'}};",
      `byte rows[4] = {${k.R1}, ${k.R2}, ${k.R3}, ${k.R4}}, cols[4] = {${k.C1}, ${k.C2}, ${k.C3}, ${k.C4}};`,
      'Keypad keypad(makeKeymap(keys), rows, cols, 4, 4);',
    );
    Lo.push('char key = keypad.getKey();', 'if (key) Serial.println(key);');
  }
  if (h('btn')) {
    D.push(`const int BUTTON = ${h('btn').pin};`);
    Se.push(`pinMode(BUTTON, ${h('btn').up ? 'INPUT_PULLUP' : 'INPUT_PULLDOWN'});`);
    Lo.push(`bool pressed = digitalRead(BUTTON) == ${h('btn').up ? 'LOW' : 'HIGH'};`);
  }
  if (h('led')) {
    D.push(`const int LED = ${h('led').pin};`);
    Se.push('pinMode(LED, OUTPUT);');
    Lo.push(
      h('btn')
        ? 'digitalWrite(LED, pressed);'
        : h('fsr')
          ? 'digitalWrite(LED, pressure > 500);'
          : h('mpu')
            ? 'digitalWrite(LED, shock > 2.0);'
            : h('sonar')
              ? 'digitalWrite(LED, cm > 0 && cm < 30);'
              : 'digitalWrite(LED, millis() / 500 % 2);',
    );
  }
  if (h('relay')) {
    D.push(`const int RELAY = ${h('relay').IN};`);
    Se.push('pinMode(RELAY, OUTPUT);');
    Lo.push(
      h('btn')
        ? 'digitalWrite(RELAY, pressed);'
        : h('pir')
          ? 'digitalWrite(RELAY, motion);'
          : 'digitalWrite(RELAY, millis() / 2000 % 2);',
    );
  }
  if (h('buzz')) {
    D.push(`const int BUZZER = ${h('buzz').pin};`);
    Se.push('pinMode(BUZZER, OUTPUT);');
    Lo.push(
      h('btn')
        ? 'digitalWrite(BUZZER, pressed);'
        : h('water')
          ? 'digitalWrite(BUZZER, water > 800);'
          : 'digitalWrite(BUZZER, millis() % 1000 < 60);',
    );
  }
  if (h('vib')) {
    D.push(`const int MOTOR = ${h('vib').pin};`);
    Se.push('pinMode(MOTOR, OUTPUT);');
    Lo.push(h('pot') ? 'analogWrite(MOTOR, knob / 16);' : 'digitalWrite(MOTOR, millis() / 1000 % 2);');
  }
  if (h('rgb')) {
    const r = h('rgb');
    D.push(`const int RED = ${r.R}, GREEN = ${r.G}, BLUE = ${r.B};`);
    Se.push('pinMode(RED, OUTPUT); pinMode(GREEN, OUTPUT); pinMode(BLUE, OUTPUT);');
    Lo.push(
      'float w = millis() / 700.0;',
      'analogWrite(RED, 127 + 127 * sin(w)); analogWrite(GREEN, 127 + 127 * sin(w + 2.1)); analogWrite(BLUE, 127 + 127 * sin(w + 4.2));',
    );
  }
  if (h('step')) {
    const r = h('step');
    I.add('#include <Stepper.h>');
    D.push(`Stepper motor(2048, ${r.IN1}, ${r.IN3}, ${r.IN2}, ${r.IN4});`);
    Se.push('motor.setSpeed(10);');
    Lo.push(h('joy') ? 'motor.step((jx - 2048) / 256);' : 'motor.step(8);');
  }
  if (h('servo')) {
    I.add('#include <ESP32Servo.h>');
    D.push('Servo servo;');
    Se.push(`servo.attach(${h('servo').SIG});`);
    Lo.push(h('pot') ? 'servo.write(map(knob, 0, 4095, 0, 180));' : 'servo.write(90 + 60 * sin(millis() / 600.0));');
  }
  if (h('oled')) {
    I.add('#include <Adafruit_SSD1306.h>');
    D.push('Adafruit_SSD1306 display(128, 64, &Wire, -1);');
    Se.push('display.begin(SSD1306_SWITCHCAPVCC, 0x3C);');
    Lo.push(
      'display.clearDisplay(); display.setTextColor(1); display.setTextSize(2); display.setCursor(0, 0);',
      `display.println(${JSON.stringify(CONFIG.labName)});`,
      h('mpu')
        ? 'display.printf("%.2f g", shock);'
        : h('sonar')
          ? 'display.printf("%.0f cm", cm);'
          : h('dht')
            ? 'display.printf("%.1f C\\n%.0f %%", temp, humidity);'
            : h('fsr')
              ? 'display.printf("%d", pressure);'
              : 'display.printf("%lu s", millis() / 1000);',
      'display.display();',
    );
  }
  return [
    `// ${CONFIG.name}, generated from your wiring (${PARTS[r.mcu].n})`,
    ...I,
    '',
    ...D,
    '',
    'void setup() {',
    '  Serial.begin(115200);',
    ...Se.map((x) => '  ' + x),
    '}',
    '',
    'void loop() {',
    ...Lo.map((x) => '  ' + x),
    '  delay(20);',
    '}',
    '',
  ].join('\n');
}
