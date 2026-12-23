// Hands in front of the camera: grab, turn and squeeze products. Tap the camera image for the large view.
import { THREE, W, animate, wake, renderer, canvas } from './world.js';
import { h, $, btn, toast, nf, eur } from './ui.js';
import * as D from './data.js';
import { load, stamp } from './mp.js';
import { tone } from './sound.js';
import { CONFIG, NEON, mix } from './brand.js';
import { model, mesh, clear } from './things.js';
let api,
  st = null,
  vid,
  pcv,
  cv,
  x2,
  lm = null,
  det = false,
  on = false,
  jar = false,
  stop_ = null,
  H = [],
  IT = [],
  pg = 0,
  bg = null,
  vt = null,
  drag = null,
  reps = 0,
  armed = false,
  two = null,
  busy = false;
const N = 7,
  DIST = 1.2,
  FOV = 40,
  sc = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(FOV, 1, 0.05, 30),
  v3 = () => new THREE.Vector3(),
  BON = [
    [0, 1, 2, 3, 4],
    [0, 5, 6, 7, 8],
    [9, 10, 11, 12],
    [13, 14, 15, 16],
    [0, 17, 18, 19, 20],
    [5, 9, 13, 17],
  ];
const wh = () => {
    const y = 2 * Math.tan((FOV * Math.PI) / 360) * DIST;
    return [y * cam.aspect, y];
  },
  soft = (id) => (D.find(id) || {}).mat === 'TPU';
function slot(i, n) {
  const [w, y] = wh(),
    k = n > 1 ? (i / (n - 1)) * 2 - 1 : 0,
    tall = cam.aspect < 0.8;
  return tall
    ? new THREE.Vector3((i % 2 ? 1 : -1) * w * 0.33, y * (0.3 - (0.52 * i) / n), -DIST)
    : new THREE.Vector3(k * w * 0.41, y * (-0.2 + 0.2 * k * k), -DIST - 0.1 + 0.12 * k * k);
}
async function fill() {
  const L = D.PROD.map((p) => p.id),
    n = Math.min(N, L.length),
    ids = Array.from({ length: n }, (_, i) => L[(pg * N + i) % L.length]),
    old = IT;
  IT = [];
  old.forEach((q) => clear(q.g));
  let k = 0;
  for (const id of ids) {
    try {
      const m = await model(id);
      if (!on) return;
      const g = mesh(m),
        o = new THREE.Group(),
        b = new THREE.Group(),
        i = k++,
        R = Math.hypot(g.userData.r, g.userData.h / 2),
        S = Math.min(0.105, wh()[0] * 0.085) / R;
      g.position.y = -g.userData.h / 2;
      g.children.forEach((c) => {
        c.geometry.computeBoundingSphere();
        c.userData.c = c.geometry.boundingSphere.center.clone();
        c.userData.c.y -= g.userData.h / 2;
      });
      b.add(g);
      o.add(b);
      o.position.copy(slot(i, n));
      sc.add(o);
      const p = D.find(id),
        c = D.cost(id),
        hi = m.box.hi,
        lo = m.box.lo;
      IT.push({
        id,
        g: o,
        b,
        m: g,
        S,
        s: 0,
        z: 1,
        home: slot(i, n),
        rad: R * S,
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, -0.5 + i * 0.2, 0)),
        sq: 0,
        ex: 0,
        held: null,
        free: false,
        t: p.t,
        inf: [
          `${hi.map((v, j) => nf(v - lo[j])).join(' × ')} mm`,
          `${p.mat}, ${nf(m.vol * ({ TPU: 1.21, PETG: 1.27, PLA: 1.24 }[p.mat] || 1.25))} g solid`,
          ...(c ? [`${eur(c.hk)} unit cost`] : []),
        ],
      });
      o.quaternion.copy(IT[IT.length - 1].q);
    } catch (e) {
      console.warn(e);
    }
  }
}
// Camera and detection
async function start() {
  if (busy) return;
  busy = true;
  if (window.__arm) window.__arm.kamAus();
  const c = $('#cam');
  try {
    st = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: false,
    });
  } catch (e) {
    busy = false;
    toast(
      e && e.name === 'NotAllowedError'
        ? 'Allow the camera, then tap "Hands" again.'
        : 'No camera here. It does not work in the Claude app, but it does in a browser.',
    );
    return;
  }
  on = true;
  vid.srcObject = st;
  await vid.play().catch(() => {});
  st.getVideoTracks()[0].addEventListener('ended', stop);
  c.className = 'on';
  document.body.classList.add('hands');
  ui(`${CONFIG.assistant.name} is learning your hand …`);
  show();
  busy = false;
  fill();
  try {
    lm = await load('hand');
    det = true;
    ui('Thumb and index finger grab. Let go with a swing to throw.');
  } catch (e) {
    console.error(e);
    ui('Hand tracking does not load here. You can drag with a finger.');
  }
}
export function stop() {
  if (!on) return;
  on = false;
  det = false;
  jar = false;
  if (st) st.getTracks().forEach((t) => t.stop());
  st = null;
  vid.srcObject = null;
  IT.forEach((q) => clear(q.g));
  IT = [];
  H = [];
  W.draw = W.after = null;
  stop_ && stop_();
  stop_ = null;
  document.body.classList.remove('jarvis', 'hands');
  $('#cam').className = '';
  $('#jar').hidden = true;
  cv.hidden = true;
  wake(6);
}
const ui = (t) => {
  const e = $('#cam .ct');
  if (e) e.textContent = t;
};
function jarvis(v) {
  if (!on) return;
  jar = v;
  document.body.classList.toggle('jarvis', v);
  if (v && !bg) {
    vt = new THREE.VideoTexture(vid);
    vt.colorSpace = THREE.SRGBColorSpace;
    bg = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: vt,
        toneMapped: false,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        color: '#c9d2d6',
      }),
    );
    bg.renderOrder = -10;
    bg.position.z = -9;
    sc.add(bg);
  }
  if (bg) bg.visible = v;
  $('#jar').hidden = !v;
  W.draw = v
    ? () => {
        renderer.render(sc, cam);
        return true;
      }
    : null;
  W.after = v
    ? null
    : () => {
        renderer.autoClear = false;
        renderer.clearDepth();
        renderer.render(sc, cam);
        renderer.autoClear = true;
      };
  size();
  wake(4);
}
function size() {
  const w = innerWidth,
    y = innerHeight,
    d = Math.min(2, devicePixelRatio || 1);
  cam.aspect = w / y;
  cam.updateProjectionMatrix();
  cv.width = w * d;
  cv.height = y * d;
  IT.forEach((q, i) => {
    q.home = slot(i, IT.length);
  });
  if (bg && vid.videoWidth) {
    const Y = 2 * Math.tan((FOV * Math.PI) / 360) * 9,
      X = Y * cam.aspect,
      a = vid.videoWidth / vid.videoHeight,
      s = Math.max(X / a, Y);
    bg.scale.set(-s * a, s, 1);
  }
}
function show() {
  if (!sc.environment) {
    sc.environment = Object.values(api.R)[0].scene.environment;
    const k = new THREE.DirectionalLight('#ffffff', 1.4);
    k.position.set(-1, 2, 2);
    sc.add(k);
  }
  cv.hidden = false;
  jarvis(false);
  let lt = 0,
    lv = -1;
  stop_ = animate((dt, t) => {
    if (det && vid.readyState >= 2 && vid.currentTime !== lv && performance.now() - lt > 45) {
      lt = performance.now();
      lv = vid.currentTime;
      try {
        feed(lm.detectForVideo(vid, stamp()), vid.videoWidth, vid.videoHeight);
      } catch (e) {
        console.warn(e);
        det = false;
      }
    }
    tick(dt, t);
  });
}
// Map a point of the hand onto the screen
const scr = (p, w, y) => {
  const u = 1 - p.x,
    X = innerWidth,
    Y = innerHeight;
  if (jar) {
    const s = Math.max(X / w, Y / y);
    return [(u - 0.5) * w * s + X / 2, (p.y - 0.5) * y * s + Y / 2];
  }
  return [((u - 0.5) * 1.4 + 0.5) * X, ((p.y - 0.5) * 1.4 + 0.5) * Y];
};
export function feed(r, w = 640, y = 480) {
  const now = performance.now(),
    L = r.landmarks || r.handLandmarks || [],
    used = new Set();
  for (let i = 0; i < L.length; i++) {
    const P = L[i],
      WL = (r.worldLandmarks || [])[i] || P,
      q = P.map((p) => scr(p, w, y)),
      d = (a, b) => Math.hypot((P[a].x - P[b].x) * w, (P[a].y - P[b].y) * y) || 1,
      S = Math.max(d(0, 9), d(5, 17) * 1.35),
      d3 = (a, b) => Math.hypot(WL[a].x - WL[b].x, WL[a].y - WL[b].y, WL[a].z - WL[b].z),
      S3 = d3(0, 9) || 1,
      c = q[9];
    let b = null,
      bd = innerWidth * 0.28;
    for (const o of H) {
      if (used.has(o)) continue;
      const e = Math.hypot(o.c[0] - c[0], o.c[1] - c[1]);
      if (e < bd) {
        bd = e;
        b = o;
      }
    }
    if (!b) {
      b = { p: q, c, g: false, item: null, Q: null };
      H.push(b);
    }
    used.add(b);
    const k = Math.min(1, 0.35 + bd / 60);
    b.p = q.map((a, j) => {
      const o = b.p[j];
      return [o[0] + (a[0] - o[0]) * k, o[1] + (a[1] - o[1]) * k];
    });
    b.c = b.p[9];
    b.t = now;
    b.S = (b.S || S) + (S - (b.S || S)) * 0.35;
    (b.hist ||= []).push({ t: now, x: (q[4][0] + q[8][0] + q[9][0]) / 3, y: (q[4][1] + q[8][1] + q[9][1]) / 3, S });
    while (b.hist.length && now - b.hist[0].t > 450) b.hist.shift();
    b.w = w;
    const pin = d3(4, 8) / S3,
      cu = [8, 12, 16, 20].reduce((s, f) => s + d3(f, 0), 0) / 4 / S3,
      cl = Math.max(0, Math.min(1, (1.75 - cu) / 0.85));
    b.cl = (b.cl || 0) + (cl - (b.cl || 0)) * 0.45;
    const fist = b.cl > 0.62;
    b.px = pin;
    if (!b.g && (pin < 0.36 || fist)) {
      b.g = true;
      take(b);
    } else if (b.g && pin > 0.6 && b.cl < 0.42) {
      b.g = false;
      drop(b);
    }
    const X = v3()
        .set(-(WL[5].x - WL[17].x), -(WL[5].y - WL[17].y), -(WL[5].z - WL[17].z))
        .normalize(),
      Y_ = v3()
        .set(-(WL[9].x - WL[0].x), -(WL[9].y - WL[0].y), -(WL[9].z - WL[0].z))
        .normalize(),
      Z = v3().crossVectors(X, Y_).normalize();
    X.crossVectors(Y_, Z);
    const Q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y_, Z));
    b.Q = b.Q ? b.Q.slerp(Q, 0.4) : Q;
  }
  for (const o of [...H])
    if (now - o.t > 420) {
      drop(o);
      H.splice(H.indexOf(o), 1);
    }
  preview(r, w, y);
}
const gp = (b) => [(b.p[4][0] + b.p[8][0] + b.p[9][0]) / 3, (b.p[4][1] + b.p[8][1] + b.p[9][1]) / 3],
  toW = (p, z = DIST) => {
    const y = 2 * Math.tan((FOV * Math.PI) / 360) * z;
    return v3().set((p[0] / innerWidth - 0.5) * y * cam.aspect, (0.5 - p[1] / innerHeight) * y, -z);
  },
  toS = (v) => {
    const p = v.clone().project(cam);
    return [((p.x + 1) / 2) * innerWidth, ((1 - p.y) / 2) * innerHeight];
  },
  pr = (q) => ((q.rad * q.z) / -q.g.position.z / (2 * Math.tan((FOV * Math.PI) / 360))) * innerHeight;
function take(b) {
  const p = gp(b);
  let best = null,
    bd = 1e9;
  for (const q of IT) {
    const s = toS(q.g.position),
      d = Math.hypot(s[0] - p[0], s[1] - p[1]) - pr(q) * 1.15;
    if (d < Math.max(34, innerWidth * 0.035) && d < bd) {
      bd = d;
      best = q;
    }
  }
  const o = H.find((z) => z !== b && z.item);
  if (o && (!best || best === o.item)) {
    b.item2 = o.item;
    two = { q: o.item, a: o, b, d: Math.hypot(b.c[0] - o.c[0], b.c[1] - o.c[1]) || 1, z: o.item.z, ex: o.item.ex };
    return;
  }
  if (!best) return;
  if (best.held) best.held.item = null;
  b.item = best;
  best.held = b;
  best.free = true;
  b.hist = [];
  best.fly = null;
  b.S0 = b.S;
  b.z0 = -best.g.position.z;
  b.q0 = b.Q && b.Q.clone().invert().multiply(best.g.quaternion);
  b.o0 = best.g.position.clone().sub(toW(p, b.z0));
  reps = 0;
  armed = false;
  beep(660);
}
// Throwing: the swing of the hand on release, then the part flies into the room
let ring = null,
  treffer = 0,
  ringT = 0;
const RZ = -3.7,
  RY = 0.32;
function wurf(b, q) {
  const L = b.hist || [];
  let sp = 0,
    V = null,
    gr = 0;
  for (let i = 0; i < L.length; i++)
    for (let j = i + 1; j < L.length; j++) {
      const d = (L[j].t - L[i].t) / 1000;
      if (d < 0.07 || d > 0.22 || L[L.length - 1].t - L[j].t > 260) continue;
      const f = (2 * Math.tan((FOV * Math.PI) / 360) * -q.g.position.z) / innerHeight,
        vx = ((L[j].x - L[i].x) * f) / d,
        vy = (-(L[j].y - L[i].y) * f) / d,
        dS = Math.log(L[j].S / L[i].S) / d,
        s = Math.hypot(vx, vy) + Math.max(0, dS) * 0.5;
      if (s > sp) {
        sp = s;
        V = [vx, vy];
        gr = Math.max(0, dS);
      }
    }
  if (!V || sp < 0.85) return false;
  q.fly = {
    t: 0,
    v: v3().set(
      Math.max(-1.6, Math.min(1.6, V[0] * 0.55)),
      Math.max(-0.6, Math.min(2.6, V[1] * 0.7 + 0.9)),
      -Math.min(5.2, 1.9 + sp * 0.8 + gr * 0.5),
    ),
    w: v3().set(-4 - sp * 2, V[0] * 2, 0),
  };
  q.free = true;
  beep(980);
  return true;
}
function flug(q, dt) {
  const f = q.fly,
    p = q.g.position,
    z0 = p.z;
  f.t += dt;
  f.v.y -= 3.6 * dt;
  p.addScaledVector(f.v, dt);
  q.g.quaternion.premultiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(f.w.x * dt, f.w.y * dt, 0)));
  if (p.y < -1.05 && f.v.y < 0) {
    p.y = -1.05;
    f.v.y *= -0.62;
    f.v.x *= 0.8;
    f.v.z *= 0.8;
    if (Math.abs(f.v.y) > 0.3) beep(240);
  }
  if (p.z < -7) {
    p.z = -7;
    f.v.z *= -0.5;
  }
  if (!f.ok && z0 > RZ && p.z <= RZ && Math.hypot(p.x, p.y - RY) < 0.42) {
    f.ok = true;
    treffer++;
    ringT = 2.2;
    toast(treffer === 1 ? 'Hit!' : `${treffer} hits!`);
    beep(1320);
  }
  if (f.t > 3) {
    q.fly = null;
    q.free = false;
  }
}
function zielring(dt) {
  const da = IT.some((q) => q.held || q.fly);
  if (!ring) {
    if (!da) return;
    ring = new THREE.Group();
    ring.add(
      new THREE.Mesh(
        new THREE.TorusGeometry(0.42, 0.035, 16, 64),
        new THREE.MeshStandardMaterial({ color: NEON, emissive: mix(NEON, 0.3, 0), roughness: 0.35 }),
      ),
      new THREE.Mesh(
        new THREE.CircleGeometry(0.4, 48),
        new THREE.MeshBasicMaterial({ color: '#101416', transparent: true, opacity: 0.28, depthWrite: false }),
      ),
    );
    ring.position.set(0, RY, RZ);
    ring.scale.setScalar(0.001);
    sc.add(ring);
  }
  ringT = da ? Math.max(ringT, 1.2) : ringT - dt;
  const s = ring.scale.x + ((ringT > 0 ? (ringT > 1.25 ? 1.18 : 1) : 0.001) - ring.scale.x) * Math.min(1, dt * 9);
  ring.scale.setScalar(s);
  ring.visible = s > 0.02;
}
function drop(b) {
  if (two && (two.a === b || two.b === b)) {
    if (two.b === b) {
      two = null;
      b.item2 = null;
      return;
    }
    two = null;
  }
  const q = b.item;
  if (!q) return;
  b.item = null;
  q.held = null;
  if (wurf(b, q)) return;
  if (!jar) q.free = false;
  beep(420);
}
let ac = null;
function beep(f) {
  const A = tone();
  if (!A) return;
  const o = A.c.createOscillator(),
    g = A.c.createGain(),
    t = A.c.currentTime;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * 1.35, t + 0.07);
  g.gain.setValueAtTime(0.05, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  o.connect(g);
  g.connect(A.out);
  o.start(t);
  o.stop(t + 0.13);
}
function tick(dt, t) {
  zielring(dt);
  const e = Math.min(1, dt * 14);
  if (two) {
    const d = Math.hypot(two.a.c[0] - two.b.c[0], two.a.c[1] - two.b.c[1]) / two.d;
    two.q.z = Math.max(0.5, Math.min(2.4, two.z * Math.min(d, 1.5)));
    two.q.exT = Math.max(0, Math.min(1, two.ex + (d - 1.5) * 1.3));
  }
  IT.forEach((q, i) => {
    q.s += (q.S - q.s) * Math.min(1, dt * 6);
    const b = q.held;
    if (b && b.p) {
      const z = Math.max(0.62, Math.min(2.2, b.z0 * (b.S0 / b.S))),
        g = toW(gp(b), z).addScaledVector(b.o0, Math.max(0, 1 - (b.age = (b.age || 0) + dt) * 3));
      q.g.position.lerp(g, e);
      if (b.Q && b.q0) q.g.quaternion.slerp(b.Q.clone().multiply(b.q0), e);
      const c = soft(q.id) ? Math.max(0, (b.cl - 0.25) / 0.6) : 0;
      q.sq += (Math.min(1, c) - q.sq) * e;
      if (soft(q.id)) {
        if (!armed && q.sq > 0.72) {
          armed = true;
          reps++;
          beep(880);
        } else if (armed && q.sq < 0.32) armed = false;
      }
    } else if (q.fly) {
      flug(q, dt);
      q.sq *= 1 - e;
    } else if (q === (drag && drag.q)) {
      q.sq *= 1 - e;
    } else {
      q.sq *= 1 - e;
      if (!q.free) {
        q.g.position.lerp(
          v3()
            .copy(q.home)
            .add(v3().set(0, Math.sin(t * 1.3 + i) * 0.006, 0)),
          Math.min(1, dt * 5),
        );
        q.z += (1 - q.z) * e * 0.4;
        q.exT = 0;
        q.q.setFromEuler(new THREE.Euler(0.35, t * 0.35 + i, 0));
        q.g.quaternion.slerp(q.q, Math.min(1, dt * 4));
      }
    }
    if (!b && q.age) q.age = 0;
    q.ex += ((q.exT || 0) - q.ex) * e;
    const k = q.sq,
      g = 0.35;
    q.b.scale.set(1 - k * g, 1 + k * g * 0.22, 1 + k * g * 0.3).multiplyScalar(q.s * q.z);
    q.m.children.forEach((c) => {
      c.position.copy(c.userData.c).multiplyScalar(q.ex * 0.9);
    });
  });
  H.forEach((b) => {
    if (!b.item) b.age = 0;
  });
  if (bg && jar && bg.scale.x === 1) size();
  draw(t);
}
function preview(r, w, y) {
  const c = pcv,
    x = c.getContext('2d');
  c.width = 320;
  c.height = Math.round((320 * y) / w);
  const L = r.landmarks || [];
  x.lineWidth = 4;
  x.lineCap = 'round';
  for (const P of L) {
    x.strokeStyle = NEON;
    for (const B of BON) {
      x.beginPath();
      B.forEach((i, k) => x[k ? 'lineTo' : 'moveTo']((1 - P[i].x) * c.width, P[i].y * c.height));
      x.stroke();
    }
  }
}
const rr = (x, a, b, w, y, r) => {
  x.beginPath();
  x.roundRect(a, b, w, y, r);
};
function draw(t) {
  const d = cv.width / innerWidth,
    x = x2,
    X = innerWidth,
    Y = innerHeight;
  x.setTransform(d, 0, 0, d, 0, 0);
  x.clearRect(0, 0, X, Y);
  for (const b of H) {
    const P = b.p;
    x.lineCap = 'round';
    x.lineJoin = 'round';
    for (const [c, w] of [
      ['#0d1113a6', 6.5],
      [NEON, 3],
    ]) {
      x.strokeStyle = c;
      x.lineWidth = w;
      for (const B of BON) {
        x.beginPath();
        B.forEach((i, k) => x[k ? 'lineTo' : 'moveTo'](...P[i]));
        x.stroke();
      }
    }
    for (const i of [4, 8, 12, 16, 20]) {
      x.fillStyle = b.g ? NEON : '#fff';
      x.beginPath();
      x.arc(...P[i], jar ? 6 : 5, 0, 7);
      x.fill();
      x.strokeStyle = '#101416';
      x.lineWidth = 2;
      x.stroke();
    }
  }
  const q = IT.find((z) => z.held) || (drag && drag.q);
  if (!q) return;
  const [a, b] = toS(q.g.position),
    R = pr(q) * 1.25;
  x.strokeStyle = NEON;
  x.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    x.beginPath();
    x.arc(a, b, R + i * 9, t * (i % 2 ? -0.8 : 0.6) + i, t * (i % 2 ? -0.8 : 0.6) + i + 1.5 - i * 0.3);
    x.stroke();
  }
  x.strokeStyle = '#ffffffaa';
  x.lineWidth = 1.5;
  x.beginPath();
  x.arc(a, b, R, 0, 7);
  x.stroke();
  const w = 292,
    sf = soft(q.id) && q.held,
    y = sf ? 176 : 124,
    L = a > X / 2,
    x0 = Math.max(14, Math.min(X - w - 14, L ? a - R - 70 - w : a + R + 70)),
    y0 = Math.max(84, Math.min(Y - y - 90, b - R - 30));
  x.beginPath();
  x.moveTo(a + (L ? -R : R) * 0.8, b - R * 0.6);
  x.lineTo(L ? x0 + w : x0, y0 + 24);
  x.strokeStyle = NEON;
  x.lineWidth = 2.5;
  x.stroke();
  x.fillStyle = '#101416e6';
  rr(x, x0, y0, w, y, 16);
  x.fill();
  x.textAlign = 'left';
  x.fillStyle = NEON;
  x.font = '750 21px Inter, sans-serif';
  x.fillText(q.t, x0 + 18, y0 + 34);
  x.fillStyle = '#fff';
  x.font = '500 15px Inter, sans-serif';
  q.inf.forEach((s, i) => x.fillText(s, x0 + 18, y0 + 60 + i * 22));
  if (sf) {
    x.font = '650 15px Inter, sans-serif';
    x.fillText(`Squeeze ${Math.round(q.sq * 100)}%`, x0 + 18, y0 + 136);
    x.textAlign = 'right';
    x.fillText(`${reps} reps`, x0 + w - 18, y0 + 136);
    x.fillStyle = '#ffffff38';
    rr(x, x0 + 18, y0 + 148, w - 36, 10, 5);
    x.fill();
    x.fillStyle = NEON;
    rr(x, x0 + 18, y0 + 148, Math.max(10, (w - 36) * q.sq), 10, 5);
    x.fill();
  }
}
// Without a hand it also works with a finger on the screen
function touch() {
  const tg = (e) => {
    let b = null,
      bd = 1e9;
    for (const q of IT) {
      const s = toS(q.g.position),
        d = Math.hypot(s[0] - e.clientX, s[1] - e.clientY);
      if (d < pr(q) * 1.2 && d < bd) {
        bd = d;
        b = q;
      }
    }
    return b;
  };
  addEventListener(
    'pointerdown',
    (e) => {
      if (!on || e.target !== canvas) return;
      const q = tg(e);
      if (!q) {
        if (jar) e.stopPropagation();
        return;
      }
      e.stopPropagation();
      e.preventDefault();
      q.free = true;
      q.exT = q.exT || 0;
      drag = {
        q,
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        z: -q.g.position.z,
        o: q.g.position.clone().sub(toW([e.clientX, e.clientY], -q.g.position.z)),
      };
    },
    true,
  );
  addEventListener(
    'pointermove',
    (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      e.stopPropagation();
      const q = drag.q;
      q.g.position.copy(toW([e.clientX, e.clientY], drag.z)).add(drag.o);
      q.g.quaternion.premultiply(
        new THREE.Quaternion().setFromEuler(new THREE.Euler((e.clientY - drag.y) * 0.006, (e.clientX - drag.x) * 0.012, 0)),
      );
      drag.x = e.clientX;
      drag.y = e.clientY;
    },
    true,
  );
  const up = (e) => {
    if (drag && e.pointerId === drag.id) {
      e.stopPropagation();
      if (!jar) drag.q.free = false;
      drag = null;
    }
  };
  addEventListener('pointerup', up, true);
  addEventListener('pointercancel', up, true);
}
export function initHand(a) {
  api = a;
  const c = $('#cam');
  vid = h('video', { muted: true, playsInline: true, autoplay: true, 'aria-hidden': 'true' });
  vid.muted = true;
  pcv = h('canvas', { width: 320, height: 240, 'aria-hidden': 'true' });
  cv = h('canvas', { id: 'hcv', hidden: true, 'aria-hidden': 'true' });
  x2 = cv.getContext('2d');
  document.body.append(cv);
  const back = () => {
      IT.forEach((q) => {
        q.fly = null;
        q.free = false;
        q.exT = 0;
        q.z = 1;
      });
    },
    next = () => {
      pg++;
      fill();
    };
  c.append(
    h('button.hs', { type: 'button', onclick: start }, h('i', { 'aria-hidden': 'true' }), 'Hands'),
    h(
      'div.cw',
      {},
      h('button.cv', { type: 'button', 'aria-label': 'Enlarge camera image', onclick: () => jarvis(true) }, vid, pcv),
      h('button.x', { type: 'button', 'aria-label': 'Turn camera off', onclick: stop }, '×'),
      h('p.ct'),
      h('div.acts', {}, btn('Other parts', next, 'sm')),
    ),
  );
  $('#jar').append(
    h(
      'div',
      {},
      btn('Back to the studio', () => jarvis(false), 'neon'),
      btn('Other parts', next),
      btn('Put back', back),
      btn('Camera off', stop),
    ),
    h(
      'p',
      {},
      'Grab: thumb and index finger. Throw: swing and let go. Turn: turn your hand. Move both hands apart: bigger, then into single parts.',
    ),
  );
  touch();
  addEventListener('resize', () => on && size());
  window.__hand = {
    feed,
    start,
    stop,
    jarvis,
    get IT() {
      return IT;
    },
    get H() {
      return H;
    },
    get reps() {
      return reps;
    },
    get det() {
      return det;
    },
    set det(v) {
      det = v;
    },
    toS,
    wh,
  };
}
