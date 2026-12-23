// Walking: joystick, keys or a tap on the floor. Furniture and walls block the way.
import { THREE, W, cam as C, camera, put, wake, view, dirOf, walkBy, rayOf } from './world.js';
import { h, $ } from './ui.js';
import { NEON } from './brand.js';
const c = 0.1,
  EYE = 1.6,
  V = 1.55;
export const mv = { x: 0, y: 0 },
  keys = new Set();
let path = null,
  stick = false;
export const active = () => C.fp;
// occupancy map from the real room surfaces
export function grid(r) {
  const b = r.bounds || (r.name === 'lab' ? [-4.6, 4.7, -2.95, 3.8] : [-3.4, 3.4, -2.5, 2.85]),
    nx = Math.ceil((b[1] - b[0]) / c),
    nz = Math.ceil((b[3] - b[2]) / c),
    g = new Uint8Array(nx * nz),
    mark = (x, z) => {
      const i = Math.floor((x - b[0]) / c),
        k = Math.floor((z - b[2]) / c);
      if (i >= 0 && k >= 0 && i < nx && k < nz) g[k * nx + i] = 1;
    };
  if (r.solid)
    for (const [x0, x1, z0, z1] of r.solid)
      for (let x = Math.max(b[0], x0); x <= Math.min(b[1], x1); x += c * 0.9)
        for (let z = Math.max(b[2], z0); z <= Math.min(b[3], z1); z += c * 0.9) mark(x, z);
  else
    r.scene.traverse((m) => {
      if (!m.isMesh || !m.geometry.attributes.lit) return;
      const p = m.geometry.attributes.position.array,
        ix = m.geometry.index.array;
      for (let t = 0; t < ix.length; t += 3) {
        const A = ix[t] * 3,
          B = ix[t + 1] * 3,
          D = ix[t + 2] * 3,
          y0 = Math.min(p[A + 1], p[B + 1], p[D + 1]),
          y1 = Math.max(p[A + 1], p[B + 1], p[D + 1]);
        if (y1 < 0.14 || y0 > 1.65) continue;
        const ax = p[A],
          ay = p[A + 1],
          az = p[A + 2],
          ux = p[B] - ax,
          uy = p[B + 1] - ay,
          uz = p[B + 2] - az,
          vx = p[D] - ax,
          vy = p[D + 1] - ay,
          vz = p[D + 2] - az,
          n = Math.min(60, Math.ceil(Math.max(Math.hypot(ux, uz), Math.hypot(vx, vz), Math.hypot(ux - vx, uz - vz)) / 0.08)) || 1;
        for (let i = 0; i <= n; i++)
          for (let j = 0; j <= n - i; j++) {
            const s = i / n,
              q = j / n,
              y = ay + uy * s + vy * q;
            if (y > 0.14 && y < 1.65) mark(ax + ux * s + vx * q, az + uz * s + vz * q);
          }
      }
    });
  const R = 2,
    f = new Uint8Array(nx * nz);
  for (let k = 0; k < nz; k++)
    for (let i = 0; i < nx; i++) {
      let q = i < 2 || k < 2 || i > nx - 3 || k > nz - 3 ? 1 : 0;
      for (let a = -R; a <= R && !q; a++)
        for (let d = -R; d <= R; d++)
          if (a * a + d * d <= 5) {
            const I = i + a,
              K = k + d;
            if (I >= 0 && K >= 0 && I < nx && K < nz && g[K * nx + I]) {
              q = 1;
              break;
            }
          }
      f[k * nx + i] = q;
    }
  // only the largest connected area counts as floor
  const lab = new Int32Array(nx * nz);
  let best = 0,
    bn = 0,
    id = 0;
  for (let s = 0; s < f.length; s++) {
    if (f[s] || lab[s]) continue;
    id++;
    const Q = [s];
    lab[s] = id;
    let n = 0;
    while (Q.length) {
      const q = Q.pop();
      n++;
      for (const d of [1, -1, nx, -nx])
        if (!f[q + d] && !lab[q + d]) {
          lab[q + d] = id;
          Q.push(q + d);
        }
    }
    if (n > bn) {
      bn = n;
      best = id;
    }
  }
  for (let s = 0; s < f.length; s++) if (lab[s] !== best) f[s] = 1;
  return (r.walk = { b, nx, nz, f, free: bn });
}
const G = () => W.room.walk || grid(W.room),
  cell = (g, x, z) => [Math.floor((x - g.b[0]) / c), Math.floor((z - g.b[2]) / c)],
  pos = (g, i, k) => [g.b[0] + (i + 0.5) * c, g.b[2] + (k + 0.5) * c];
const free = (x, z) => {
  const g = G(),
    [i, k] = cell(g, x, z);
  return i >= 0 && k >= 0 && i < g.nx && k < g.nz && !g.f[k * g.nx + i];
};
function near(x, z) {
  const g = G(),
    [i0, k0] = cell(g, x, z);
  let b = null,
    bd = 1e9;
  for (let k = 0; k < g.nz; k++)
    for (let i = 0; i < g.nx; i++)
      if (!g.f[k * g.nx + i]) {
        const d = (i - i0) ** 2 + (k - k0) ** 2;
        if (d < bd) {
          bd = d;
          b = [i, k];
        }
      }
  return b;
}
const clear_ = (a, b) => {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = Math.ceil(d / 0.05);
  for (let i = 1; i <= n; i++) if (!free(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false;
  return true;
};
function route(x, z) {
  const g = G(),
    s = near(C.p.x, C.p.z),
    e = near(x, z);
  if (!s || !e) return null;
  const S = s[1] * g.nx + s[0],
    E = e[1] * g.nx + e[0],
    from = new Int32Array(g.f.length).fill(-1),
    Q = [S];
  from[S] = S;
  for (let n = 0; n < Q.length && from[E] < 0; n++) {
    const q = Q[n];
    for (const d of [1, -1, g.nx, -g.nx, g.nx + 1, g.nx - 1, -g.nx + 1, -g.nx - 1]) {
      const o = q + d;
      if (from[o] < 0 && !g.f[o]) {
        from[o] = q;
        Q.push(o);
      }
    }
  }
  if (from[E] < 0) return null;
  const L = [];
  for (let q = E; q !== S; q = from[q]) L.push(pos(g, q % g.nx, Math.floor(q / g.nx)));
  L.reverse();
  const out = [];
  let a = [C.p.x, C.p.z],
    i = 0;
  while (i < L.length) {
    let j = L.length - 1;
    while (j > i && !clear_(a, L[j])) j--;
    out.push((a = L[j]));
    i = j + 1;
  }
  return out;
}
const ring = new THREE.Mesh(
  new THREE.RingGeometry(0.1, 0.14, 40),
  new THREE.MeshBasicMaterial({ color: NEON, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }),
);
ring.rotation.x = -Math.PI / 2;
ring.renderOrder = 4;
export function tapFloor(e) {
  if (!C.fp) return;
  const r = rayOf(e);
  if (r.direction.y > -0.05) return;
  const t = -r.origin.y / r.direction.y,
    x = r.origin.x + r.direction.x * t,
    z = r.origin.z + r.direction.z * t,
    b = G().b;
  if (x < b[0] - 0.5 || x > b[1] + 0.5 || z < b[2] - 0.5 || z > b[3] + 0.5) return;
  path = route(x, z);
  if (path && path.length) {
    const q = path[path.length - 1];
    ring.position.set(q[0], 0.012, q[1]);
    W.room.scene.add(ring);
    wake(3);
  }
}
function step(dx, dz) {
  const x = C.p.x,
    z = C.p.z;
  if (!free(x, z)) {
    const n = near(x, z),
      q = pos(G(), ...n);
    C.p.x += (q[0] - x) * 0.2;
    C.p.z += (q[1] - z) * 0.2;
    return true;
  }
  let ok = false;
  if (free(x + dx, z)) {
    C.p.x += dx;
    ok = true;
  }
  if (free(C.p.x, z + dz)) {
    C.p.z += dz;
    ok = true;
  }
  return ok;
}
walkBy.f = (d) => {
  const f = dirOf();
  step(-f.x * d, -f.z * d);
  put();
  wake();
};
const K = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};
addEventListener('keydown', (e) => {
  if (!K[e.code] || !C.fp || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || !$('#big').hidden) return;
  keys.add(e.code);
  e.preventDefault();
  wake();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const vel = { x: 0, z: 0 };
walkBy.tick = (dt) => {
  if (!C.fp || C.g) {
    vel.x = vel.z = 0;
    return false;
  }
  let x = mv.x,
    y = mv.y;
  for (const k of keys) {
    x += K[k][0];
    y += K[k][1];
  }
  const l = Math.hypot(x, y);
  if (l > 1) {
    x /= l;
    y /= l;
  }
  const s = Math.sin(C.yaw),
    o = Math.cos(C.yaw);
  let tx = 0,
    tz = 0;
  if (l > 0.02) {
    drop();
    tx = (-s * y + o * x) * V;
    tz = (-o * y - s * x) * V;
  } else if (path) {
    const q = path[0],
      a = q[0] - C.p.x,
      b = q[1] - C.p.z,
      d = Math.hypot(a, b);
    if (d < 0.09) {
      path.shift();
      if (!path.length) drop();
    } else {
      tx = (a / d) * V;
      tz = (b / d) * V;
    }
  }
  const e = 1 - Math.exp(-dt * 11);
  vel.x += (tx - vel.x) * e;
  vel.z += (tz - vel.z) * e;
  const up = EYE - C.p.y;
  if (Math.hypot(vel.x, vel.z) < 0.015 && Math.abs(up) < 0.002) return false;
  C.p.y += up * Math.min(1, dt * 5);
  if (!step(vel.x * dt, vel.z * dt) && path) drop();
  put();
  return true;
};
const drop = () => {
  path = null;
  ring.removeFromParent();
};
// stand where the camera is now
export function stand(o = {}) {
  const p = camera.position,
    n = near(p.x, p.z),
    q = pos(G(), ...n),
    yaw = C.yaw,
    d = new THREE.Vector3(Math.sin(yaw), 0.06, Math.cos(yaw)),
    P = new THREE.Vector3(q[0], EYE, q[1]);
  view(P, P.clone().addScaledVector(d, -1.6), 21, { fp: true, ...o });
}
export function stickUI() {
  const k = h('i'),
    e = h('div', { id: 'joy', role: 'img', 'aria-label': 'Walking joystick' }, h('span'), k);
  document.body.append(e);
  let id = null;
  const set = (v) => {
    const r = e.getBoundingClientRect(),
      R = r.width / 2;
    let x = v ? (v.clientX - r.left - R) / (R * 0.72) : 0,
      y = v ? (v.clientY - r.top - R) / (R * 0.72) : 0;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    k.style.transform = `translate(${x * R * 0.6}px,${y * R * 0.6}px)`;
    mv.x = x;
    mv.y = -y;
    if (v) wake();
  };
  e.addEventListener('pointerdown', (v) => {
    id = v.pointerId;
    e.setPointerCapture(id);
    e.classList.add('on');
    set(v);
  });
  e.addEventListener('pointermove', (v) => {
    if (v.pointerId === id) set(v);
  });
  const off = (v) => {
    if (v.pointerId === id) {
      id = null;
      e.classList.remove('on');
      set(null);
    }
  };
  e.addEventListener('pointerup', off);
  e.addEventListener('pointercancel', off);
  return e;
}
