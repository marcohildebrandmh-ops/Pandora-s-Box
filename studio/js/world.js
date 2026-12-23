// 3D rooms: loads and shows the rooms built and lit in Blender
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { gunzip } from '../core/model.js';
import { NEON, rgb } from './brand.js';
export { THREE };
export const canvas = document.getElementById('stage');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
export const camera = new THREE.PerspectiveCamera(50, 1, 0.02, 60);
const pmrem = new THREE.PMREMGenerator(renderer),
  texL = new THREE.TextureLoader(),
  rooms = {},
  anims = new Set();
export const W = { room: null, name: '', dirty: 3, free: { x: 0, w: 1, y: 0, h: 1 } };
export const B = (x, y, z) => new THREE.Vector3(x, z, -y); // Blender -> three
export const wake = (n = 2) => {
  W.dirty = Math.max(W.dirty, n);
};
export const animate = (f) => {
  anims.add(f);
  wake();
  return () => anims.delete(f);
};

function decode(raw) {
  const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength),
    hl = dv.getUint32(0, true),
    H = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + hl))),
    base = 4 + hl;
  const col = (off, n, comp, bytes, Out, f, pad = comp) => {
    const N = n * comp,
      out = new Out(n * pad),
      o = base + off,
      mask = bytes === 4 ? 0xffffffff : bytes === 2 ? 0xffff : 0xff;
    for (let c = 0; c < comp; c++) {
      let v = 0;
      for (let i = 0; i < n; i++) {
        const k = o + c * n + i;
        let d = raw[k];
        if (bytes > 1) d |= raw[k + N] << 8;
        if (bytes > 2) d |= (raw[k + 2 * N] << 16) | (raw[k + 3 * N] << 24);
        v = (v + d) & mask;
        out[i * pad + c] = f ? f(v, c) : v;
      }
    }
    return out;
  };
  return {
    H,
    get: (q) => ({
      idx: col(q.i, q.ni, 1, 4, Uint32Array, (v) => v >>> 0),
      pos: col(q.p, q.nv, 3, 2, Float32Array, (v, c) => q.lo[c] + (v / 65535) * q.sp[c]),
      nrm: col(q.n, q.nv, 3, 1, Int8Array, (v) => (v << 24) >> 24, 4),
      lit: col(q.l, q.nv, 3, 1, Uint8Array, null, 4),
      col: q.c !== undefined ? col(q.c, q.nv, 4, 1, Uint8Array) : null,
      pbr: q.b !== undefined ? col(q.b, q.nv, 4, 1, Uint8Array) : null,
      uv: q.uv !== undefined ? col(q.uv, q.nv, 2, 2, Uint16Array) : null,
      uv1: q.uv1 !== undefined ? col(q.uv1, q.nv, 2, 2, Uint16Array) : null,
    }),
  };
}
const PARS = `
varying vec3 vLit; varying vec4 vPbr; 
#ifdef BAKED_LM
varying vec2 vLm; uniform sampler2D uLm; uniform float uLmMax;
#endif`;
function baked(mat, lm, vc, sat) {
  mat.onBeforeCompile = (s) => {
    if (lm) {
      s.uniforms.uLm = { value: lm.tex };
      s.uniforms.uLmMax = { value: lm.max };
    }
    const D = `#define BK_SAT ${sat}\n` + (lm ? '#define BAKED_LM\n' : '') + (vc ? '#define BAKED_VC\n' : '');
    s.vertexShader =
      D +
      s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec4 lit; attribute vec4 pbr; attribute vec4 tint; attribute vec2 uvl; varying vec3 vLit; varying vec4 vPbr; varying vec4 vTint;\n#ifdef BAKED_LM\nvarying vec2 vLm;\n#endif',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvLit = lit.rgb;\n#ifdef BAKED_VC\nvPbr = pbr; vTint = tint;\n#endif\n#ifdef BAKED_LM\nvLm = uvl;\n#endif',
        );
    s.fragmentShader =
      D +
      s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec4 vTint;' + PARS)
        .replace(
          '#include <color_fragment>',
          '#ifdef BAKED_VC\nvec3 c0 = vTint.rgb; diffuseColor.rgb *= mix(c0 / 12.92, pow((c0 + .055) / 1.055, vec3(2.4)), step(.04045, c0)); diffuseColor.a *= vTint.a;\n#endif',
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n#ifdef BAKED_VC\nroughnessFactor = mix(vPbr.x, vPbr.x * .45, vPbr.w);\n#endif',
        )
        .replace(
          '#include <metalnessmap_fragment>',
          '#include <metalnessmap_fragment>\n#ifdef BAKED_VC\nmetalnessFactor = vPbr.y;\n#endif',
        )
        .replace(
          '#include <emissivemap_fragment>',
          '#ifdef BAKED_VC\ntotalEmissiveRadiance += diffuseColor.rgb * vPbr.z * 31.875;\n#endif',
        )
        .replace(
          '#include <lights_fragment_maps>',
          `
        #ifdef BAKED_LM
          vec3 L = pow(texture2D(uLm, vLm).rgb, vec3(2.2)) * uLmMax;
        #else
          vec3 L = vLit * vLit * 8.0;
        #endif
        L = mix(vec3(dot(L, vec3(.3, .55, .15))), L, BK_SAT); irradiance += L * PI;
        #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
          float oc = clamp(dot(L, vec3(.33)) * 1.6, .12, 1.); radiance += getIBLRadiance(geometryViewDir, geometryNormal, material.roughness) * oc;
        #endif`,
        );
  };
  mat.customProgramCacheKey = () => 'bk' + sat + (lm ? 1 : 0) + (vc ? 1 : 0);
  return mat;
}
const srgb = (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  },
  wrap = (t, s) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (s) srgb(t);
    return t;
  },
  tc = {};
const loadTex = (f, s) =>
  (tc[f] ||= wrap(
    texL.load('tex/' + f, () => wake(3)),
    s,
  ));
// room sizes: camera box (Blender), walking area (three)
const RM = {
  fabrik: {
    box: [
      [-5.2, -3.2, 0.15],
      [5.2, 3.1, 3.3],
    ],
    bounds: [-5.35, 5.35, -3.35, 3.35],
  },
};
export const entpackt = async (a) => {
  const z = new Uint8Array(a, 0, 2);
  if (z[0] !== 31 || z[1] !== 139) return a;
  const u = await gunzip(a);
  return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength);
};
async function hdrTex(a) {
  const d = new HDRLoader().parse(await entpackt(a)),
    t = new THREE.DataTexture(d.data, d.width, d.height, THREE.RGBAFormat, d.type);
  t.colorSpace = THREE.LinearSRGBColorSpace;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.flipY = true;
  t.needsUpdate = true;
  return t;
}
export async function loadRoom(name, onp = () => {}) {
  if (rooms[name]) return rooms[name];
  if (name === 'garten') {
    const m = await import('./garten.js'),
      r = await m.baueGarten(onp);
    m.fertig(r);
    return (rooms[name] = r);
  }
  const get = async (u, t) => {
    const r = await fetch(u);
    if (!r.ok) throw new Error(u + ' ' + r.status);
    return r.arrayBuffer();
  };
  onp(0.05);
  const [bin, hdr] = await Promise.all([get(`rooms/${name}.bin`), get(`rooms/${name}_env.hdr`).then(hdrTex)]);
  onp(0.55);
  const { H, get: prim } = decode(await gunzip(bin));
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  const env = pmrem.fromEquirectangular(hdr).texture;
  hdr.dispose();
  onp(0.75);
  const lm = H.lm ? { max: H.lm.max, tex: await texL.loadAsync(`rooms/${name}_lm.webp`) } : null;
  if (lm) {
    lm.tex.generateMipmaps = false;
    lm.tex.minFilter = THREE.LinearFilter;
  }
  const scene = new THREE.Scene();
  scene.environment = env;
  const nodes = {},
    A = {};
  for (const [k, v] of Object.entries(H.anch)) A[k] = new THREE.Vector3(...v);
  const node = (n) => {
    if (!n) return scene;
    if (nodes[n]) return nodes[n];
    const g = new THREE.Group(),
      p = H.parent[n],
      par = node(p || '');
    g.name = n;
    g.userData.pivot = A[n] || new THREE.Vector3();
    g.position.copy(g.userData.pivot).sub(p ? A[p] : new THREE.Vector3());
    g.userData.home = g.position.clone();
    par.add(g);
    return (nodes[n] = g);
  };
  for (const q of H.prims) {
    const a = prim(q),
      g = new THREE.BufferGeometry(),
      at = (n, arr, k, nm) => g.setAttribute(n, new THREE.BufferAttribute(arr, k, nm));
    at('position', a.pos, 3);
    at('normal', a.nrm, 4, true);
    at('lit', a.lit, 4, true);
    if (a.col) {
      // The rooms are baked with a placeholder blue. Swap it for the accent colour from config.js
      const n = rgb(NEON);
      for (let i = 0; i < a.col.length; i += 4)
        if (a.col[i] === 47 && a.col[i + 1] === 123 && a.col[i + 2] === 255) a.col.set(n, i);
      at('tint', a.col, 4, true);
      at('pbr', a.pbr, 4, true);
    }
    if (a.uv) g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(a.uv, THREE.DataUtils.fromHalfFloat), 2));
    if (a.uv1) at('uvl', a.uv1, 2, true);
    g.setIndex(new THREE.BufferAttribute(a.idx, 1));
    let m;
    if (q.m) {
      const d = q.m;
      m = new THREE.MeshStandardMaterial({
        color: d.col,
        roughness: d.rough,
        metalness: d.metal,
        map: d.map ? loadTex(d.map, 1) : null,
        normalMap: d.nor ? loadTex(d.nor) : null,
        roughnessMap: d.rgh ? loadTex(d.rgh) : null,
        side: d.leaf ? THREE.DoubleSide : THREE.FrontSide,
      });
      m.normalScale.setScalar(d.nstr);
    } else m = new THREE.MeshStandardMaterial(q.glass ? { transparent: true, depthWrite: false } : {});
    baked(m, q.uv1 !== undefined ? lm : null, !q.m, name === 'lab' || name === 'fabrik' ? '0.28' : '0.7');
    const me = new THREE.Mesh(g, m),
      par = node(q.node);
    if (q.node) me.position.copy(par.userData.pivot).negate();
    me.renderOrder = q.glass ? 5 : 0;
    if (q.m && q.m.map) me.userData.tex = q.m.map;
    me.matrixAutoUpdate = true;
    par.add(me);
  }
  const disp = {};
  for (const d of H.disp) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos.flat(), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([...d.n, ...d.n, ...d.n, ...d.n], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv.flat(), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        color: d.name === 'led' ? '#fffaf2' : d.name === 'q' ? '#1a1d20' : '#0b0d0f',
        toneMapped: false,
      }),
    );
    m.name = d.name;
    m.userData = {
      pick: d.pick,
      w: Math.hypot(...[0, 1, 2].map((i) => d.pos[1][i] - d.pos[0][i])),
      h: Math.hypot(...[0, 1, 2].map((i) => d.pos[2][i] - d.pos[1][i])),
    };
    const par = node(d.node);
    if (d.node) m.position.copy(par.userData.pivot).negate();
    par.add(m);
    disp[d.name] = m;
  }
  onp(1);
  return (rooms[name] = {
    name,
    scene,
    nodes,
    A,
    disp,
    exp: { lab: 0.93, fabrik: 0.5 }[name] || 1.95,
    ...RM[name],
    hits: [],
    extra: {},
  });
}
export function shadow(r, o = 0.5) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, `rgba(10,14,16,${o})`);
  g.addColorStop(0.55, `rgba(10,14,16,${o * 0.35})`);
  g.addColorStop(1, 'rgba(10,14,16,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * r, 2 * r),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }),
  );
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  return m;
}
export function hit(room, id, c, s) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({ visible: false }));
  m.position.copy(c);
  m.userData.pick = id;
  room.scene.add(m);
  room.hits.push(m);
  m.updateMatrixWorld();
  return m;
}
// Camera: looks at a target, one finger turns, two fingers zoom
const C = {
  fp: false,
  p: new THREE.Vector3(),
  t: new THREE.Vector3(),
  yaw: 0,
  pit: 0,
  d: 3,
  g: null,
  box: null,
  min: 0.2,
  max: 6,
  hf: 60,
  lim: 1.3,
};
export const cam = C;
export const dirOf = () =>
  new THREE.Vector3(Math.sin(C.yaw) * Math.cos(C.pit), Math.sin(C.pit), Math.cos(C.yaw) * Math.cos(C.pit));
export const put = () => {
  if (C.fp) {
    C.t.copy(C.p).addScaledVector(dirOf(), -C.d);
    camera.position.copy(C.p);
    camera.lookAt(C.t);
    return;
  }
  const p = dirOf().multiplyScalar(C.d).add(C.t);
  if (C.box) p.clamp(C.box.min, C.box.max);
  camera.position.copy(p);
  camera.lookAt(C.t);
};
export function view(pos, tgt, lens, o = {}) {
  const d = pos.clone().sub(tgt),
    D = d.length(),
    to = {
      t: tgt.clone(),
      d: D,
      yaw: Math.atan2(d.x, d.z),
      pit: Math.asin(d.y / D),
      hf: (2 * Math.atan(18 / lens) * 180) / Math.PI,
    };
  C.fp = false;
  C.min = o.min || Math.max(0.12, D * 0.3);
  C.max = o.max || D * 1.7;
  const land = () => {
    if (o.fp) {
      C.p.copy(pos);
      C.fp = true;
      put();
    }
  };
  if (o.now) {
    Object.assign(C, to);
    C.g = null;
    size();
    put();
    land();
    wake(4);
    return;
  }
  const f = { t: C.t.clone(), d: C.d, yaw: C.yaw, pit: C.pit, hf: C.hf };
  to.yaw = f.yaw + Math.atan2(Math.sin(to.yaw - f.yaw), Math.cos(to.yaw - f.yaw));
  C.g = { f, to, land, k: 0, T: W.T || o.T || 1.15 };
  wake();
}
let last = 0,
  over = null;
const ptr = new Map();
let moved = 0,
  pinch = 0,
  vy = 0,
  vp = 0,
  grab = null;
export const onPick = { f: null, grab: null };
export function size() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const pr = Math.min(devicePixelRatio || 1, w * h > 1.3e6 ? 1.35 : 1.6);
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h, false);
  const F = W.free,
    fw = Math.max(0.3, F.w),
    fh = Math.max(0.3, F.h),
    asp = (w * fw) / (h * fh),
    hf = (C.hf * Math.PI) / 180;
  let v = 2 * Math.atan(Math.tan(hf / 2) / Math.max(asp, 1.15));
  v = 2 * Math.atan(Math.tan(v / 2) / fh);
  camera.fov = Math.min(95, (v * 180) / Math.PI);
  camera.aspect = w / h;
  camera.setViewOffset(w, h, (0.5 - (F.x + F.w / 2)) * w, (0.5 - (F.y + F.h / 2)) * h, w, h);
  camera.updateProjectionMatrix();
  wake(3);
}
new ResizeObserver(size).observe(canvas);
const ray = new THREE.Raycaster(),
  nd = new THREE.Vector2();
ray.camera = camera;
export function cast(e, objs) {
  const r = canvas.getBoundingClientRect();
  nd.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
  ray.setFromCamera(nd, camera);
  return ray.intersectObjects(objs, true)[0];
}
const castAll = (e, o) => {
  cast(e, []);
  return ray.intersectObjects(o, true);
};
export const rayOf = (e) => {
  cast(e, []);
  return ray.ray;
};
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  ptr.set(e.pointerId, [e.clientX, e.clientY]);
  moved = 0;
  vy = vp = 0;
  if (ptr.size === 1 && onPick.grab) grab = onPick.grab(e) || null;
  else grab = null;
});
canvas.addEventListener('pointermove', (e) => {
  const p = ptr.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p[0],
    dy = e.clientY - p[1];
  moved += Math.abs(dx) + Math.abs(dy);
  if (ptr.size === 2) {
    ptr.set(e.pointerId, [e.clientX, e.clientY]);
    const [a, b] = [...ptr.values()],
      l = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) zoom(pinch / l);
    pinch = l;
    return;
  }
  ptr.set(e.pointerId, [e.clientX, e.clientY]);
  if (grab) {
    grab.move(e, dx, dy);
    wake();
    return;
  }
  if (C.g) {
    const g = C.g;
    C.g = null;
    g.land && g.k > 0.6 && g.land();
  }
  const k = C.fp ? -0.0034 : 0.0042;
  vy = -dx * k;
  vp = dy * k;
  turn(vy, vp);
});
const up = (e) => {
  ptr.delete(e.pointerId);
  pinch = 0;
  if (grab) {
    grab.up && grab.up(e);
    const g = grab;
    grab = null;
    if (moved < 8 && g.tap) g.tap(e);
    return;
  }
  if (e.type === 'pointerup' && moved < 9 && !ptr.size && W.room) {
    const L = castAll(e, W.room.hits),
      h = L[0],
      b = h && L.find((q) => /^board:/.test(q.object.userData.pick) && q.distance < h.distance + 0.45);
    onPick.f && onPick.f(h ? (b || h).object.userData.pick : null, e, b || h);
  }
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
export const walkBy = { f: null, tick: null };
const zoom = (f) => {
  if (C.fp) {
    walkBy.f && walkBy.f((1 - f) * 2.2);
    return;
  }
  C.g = null;
  C.d = Math.min(C.max, Math.max(C.min, C.d * f));
  put();
  wake();
};
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    zoom(Math.exp(e.deltaY * 0.0011));
  },
  { passive: false },
);
export const turn = (a, b) => {
  C.yaw += a;
  C.pit = C.fp ? Math.max(-0.85, Math.min(1.0, C.pit + b)) : Math.max(-0.25, Math.min(1.35, C.pit + b));
  put();
  wake();
};
export const setOverlay = (f) => {
  over = f;
};
const mark = new THREE.Vector3();
export function project(p) {
  mark.copy(p).project(camera);
  return {
    x: ((mark.x + 1) / 2) * canvas.clientWidth,
    y: ((1 - mark.y) / 2) * canvas.clientHeight,
    ok: mark.z < 1 && Math.abs(mark.x) < 1.05 && Math.abs(mark.y) < 1.05,
    d: camera.position.distanceTo(p),
  };
}
export function setRoom(r) {
  W.room = r;
  W.name = r.name;
  renderer.toneMappingExposure = r.exp;
  const b =
    r.box ||
    (r.name === 'lab'
      ? [
          [-4.6, -3.8, 0.12],
          [4.7, 2.95, 3.2],
        ]
      : [
          [-3.4, -2.85, 0.12],
          [3.4, 2.5, 2.75],
        ]);
  camera.near = r.near || 0.02;
  camera.far = r.far || 60;
  size();
  C.box = new THREE.Box3().setFromPoints([B(...b[0]), B(...b[1])]);
  wake(6);
}
let slow = 0;
function frame(t) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
  last = t;
  if (document.hidden || !W.room) return;
  if (C.g) {
    const g = C.g;
    g.k = Math.min(1, g.k + dt / g.T);
    const e = g.k < 0.5 ? 4 * g.k ** 3 : 1 - (-2 * g.k + 2) ** 3 / 2;
    C.t.lerpVectors(g.f.t, g.to.t, e);
    for (const k of ['d', 'yaw', 'pit', 'hf']) C[k] = g.f[k] + (g.to[k] - g.f[k]) * e;
    if (g.k >= 1) C.g = null;
    size();
    put();
    if (g.k >= 1) g.land();
    wake();
  } else if (!ptr.size && Math.abs(vy) + Math.abs(vp) > 0.0004) {
    vy *= 0.92;
    vp *= 0.92;
    turn(vy, vp);
  }
  if (walkBy.tick && walkBy.tick(dt)) wake(2);
  for (const f of anims) {
    if (f(dt, t / 1000) === false) anims.delete(f);
    wake(1);
  }
  if (W.dirty > 0) {
    W.dirty--;
    if (!W.draw || !W.draw()) renderer.render(W.room.scene, camera);
    W.after && W.after();
    over && over();
  }
}
requestAnimationFrame(frame);
