// Outdoor test field: garden with house wall and test track. Runs fully in real time, nothing is baked.
import { THREE, W, animate, wake, renderer } from './world.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { NEON } from './brand.js';
const T = { value: 0 },
  V3 = THREE.Vector3;
const rnd = (
    (s) => () =>
      (s = (s * 16807) % 2147483647) / 2147483647
  )(4711),
  rr = (a, b) => a + (b - a) * rnd();
const glb = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  tl = new THREE.TextureLoader();
const tex = (n, rx, ry, col) => {
  const t = tl.load(`garten/${n}.webp`, () => wake(3));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  if (col) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const stoff = (n, rx, ry, o = {}) =>
  new THREE.MeshStandardMaterial({ map: tex(n + '_diff', rx, ry, 1), normalMap: tex(n + '_nor', rx, ry), roughness: 0.85, ...o });
// Wind: leaves and blades sway, more the higher they are
function wind(m, amt, hoch) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = T;
    s.vertexShader =
      'uniform float uT;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        `
  vec4 mvPosition = vec4(transformed, 1.);
  #ifdef USE_INSTANCING
    mvPosition = instanceMatrix * mvPosition;
  #endif
  { vec4 wp = modelMatrix * mvPosition; float hh = max(0., wp.y) * ${(1 / hoch).toFixed(3)}, g = sin(uT * 1.3 + wp.x * .55 + wp.z * .4) * .6 + sin(uT * 2.9 + wp.x * 1.7 - wp.z * 1.3) * .25 + sin(uT * 7. + wp.x * 9. + wp.z * 7.) * .12; mvPosition.x += g * ${amt.toFixed(3)} * hh * hh; mvPosition.z += g * ${(amt * 0.6).toFixed(3)} * hh * hh; }
  mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  m.customProgramCacheKey = () => 'wind' + amt + hoch;
  return m;
}
const FREI = [
  [-8.3, 8.3, -13, -8.6],
  [-0.8, 0.8, -8.8, -4.4],
  [5.8, 11.2, -6.7, 3.7],
]; // no grass blades here
const frei = (x, z) => FREI.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
export async function baueGarten(onp = () => {}) {
  onp(0.05);
  const scene = new THREE.Scene(),
    hits = [],
    solid = [];
  const [pfl, him] = await Promise.all([
    glb.loadAsync('garten/garten.glb').then((g) => {
      onp(0.6);
      return g;
    }),
    tl.loadAsync('garten/himmel.webp'),
  ]);
  onp(0.8);
  him.mapping = THREE.EquirectangularReflectionMapping;
  him.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer),
    ec = document.createElement('canvas');
  ec.width = 512;
  ec.height = 256;
  {
    const x = ec.getContext('2d', { willReadFrequently: true });
    x.drawImage(him.image, 0, 0, 512, 256);
    const d = x.getImageData(0, 0, 512, 256),
      q = d.data;
    for (let i = 0; i < q.length; i += 4) {
      const l = q[i] * 0.3 + q[i + 1] * 0.55 + q[i + 2] * 0.15;
      for (let k = 0; k < 3; k++) q[i + k] = Math.min(255, (l + (q[i + k] - l) * 0.3) * 1.12 + 6);
    }
    x.putImageData(d, 0, 0);
  }
  const et = new THREE.CanvasTexture(ec);
  et.mapping = THREE.EquirectangularReflectionMapping;
  et.colorSpace = THREE.SRGBColorSpace;
  const env = pm.fromEquirectangular(et).texture;
  pm.dispose();
  scene.background = him;
  scene.environment = env;
  scene.backgroundRotation.y = scene.environmentRotation.y = 2.87;
  const sun = new THREE.DirectionalLight('#fff1d8', 4.6);
  sun.position.set(-17, 16, -6.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 2, far: 50 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.intensity = 0.92;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#cfe6ff', '#5f7a2e', 0.35);
  scene.add(hemi);
  // Ground
  const rasen = stoff('leafy_grass', 46, 46, { color: '#a6f060', roughness: 0.95 }),
    bg = new THREE.PlaneGeometry(120, 120, 60, 60),
    bc = new Float32Array(bg.attributes.position.count * 3);
  for (let i = 0; i < bc.length; i += 3) {
    const q = 0.82 + 0.3 * rnd();
    bc[i] = q * 0.98;
    bc[i + 1] = q;
    bc[i + 2] = q * 0.8;
  }
  bg.setAttribute('color', new THREE.BufferAttribute(bc, 3));
  rasen.vertexColors = true;
  const bo = new THREE.Mesh(bg, rasen);
  bo.rotation.x = -Math.PI / 2;
  bo.receiveShadow = true;
  bo.position.y = -0.012;
  scene.add(bo);
  halme(scene);
  const box = (w, hh, d, m, x, y, z, o = {}) => {
    const q = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m);
    q.position.set(x, y, z);
    q.castShadow = o.c !== 0;
    q.receiveShadow = true;
    scene.add(q);
    return q;
  };
  const reihe = (geo, m, L) => {
    const q = new THREE.InstancedMesh(geo, m, L.length),
      M = new THREE.Matrix4(),
      e = new THREE.Euler();
    L.forEach(([x, y, z, ry = 0, sx = 1, sy = 1, sz = 1], i) => {
      M.makeRotationFromEuler(e.set(0, ry, 0))
        .scale(new V3(sx, sy, sz))
        .setPosition(x, y, z);
      q.setMatrixAt(i, M);
    });
    q.castShadow = q.receiveShadow = true;
    scene.add(q);
    return q;
  };
  // Terrace and path
  const holz = stoff('wood_floor_deck', 6, 1.5, { color: '#ffdcb0', roughness: 0.7 }),
    kante = new THREE.MeshStandardMaterial({ color: '#8a5f38', roughness: 0.8 });
  {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(16.4, 3.9), holz);
    t.rotation.x = -Math.PI / 2;
    t.position.set(0, 0.101, -10.6);
    t.receiveShadow = true;
    scene.add(t);
    box(16.4, 0.1, 0.05, kante, 0, 0.05, -8.66);
    box(0.05, 0.1, 3.9, kante, -8.18, 0.05, -10.6);
    box(0.05, 0.1, 3.9, kante, 8.18, 0.05, -10.6);
  }
  const platte = stoff('concrete_pavement', 0.6, 0.5, { color: '#fffaf0' });
  for (let i = 0; i < 4; i++) box(1.35, 0.07, 0.86, platte, 0, 0.015, -8.12 + i * 1.02);
  haus(scene, box, reihe, hits);
  // Fence: larch boards between dark posts
  const eh = tl.load('tex/t_oak_veneer_01_diff.webp', () => wake(3));
  eh.colorSpace = THREE.SRGBColorSpace;
  eh.wrapS = eh.wrapT = THREE.RepeatWrapping;
  eh.repeat.set(0.12, 1);
  eh.rotation = Math.PI / 2;
  const brett = new THREE.MeshStandardMaterial({ map: eh, color: '#f3c58c', roughness: 0.75 }),
    post = new THREE.MeshStandardMaterial({ color: '#2a2e30', roughness: 0.55, metalness: 0.3 }),
    zb = [],
    zp = [];
  const zaun = (x0, z0, x1, z1) => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 2),
      ry = Math.atan2(-(z1 - z0), x1 - x0);
    for (let i = 0; i < n; i++) {
      const k = (i + 0.5) / n;
      for (let j = 0; j < 11; j++) zb.push([x0 + (x1 - x0) * k, 0.16 + j * 0.158, z0 + (z1 - z0) * k, ry]);
    }
    for (let i = 0; i <= n; i++) zp.push([x0 + ((x1 - x0) * i) / n, 0.92, z0 + ((z1 - z0) * i) / n]);
  };
  zaun(-14, -12.4, -14, 11.6);
  zaun(-14, 11.6, 14, 11.6);
  zaun(14, 11.6, 14, -12.4);
  {
    const q = reihe(new THREE.BoxGeometry(1.98, 0.138, 0.024), brett, zb),
      col = new THREE.Color();
    zb.forEach((_, i) => {
      const k = rr(0.74, 1.12);
      q.setColorAt(i, col.setRGB(k, k * rr(0.94, 1), k * rr(0.84, 0.96)));
    });
    reihe(new THREE.BoxGeometry(0.08, 1.88, 0.08), post, zp);
  }
  pflanzen(scene, pfl.scene, solid);
  {
    const m = await import('./gelaende.js');
    m.setupGelaende(scene);
    solid.push([6, 7.5, -4.2, 0.9], [9.5, 10.9, -4.1, 1.1], [7.6, 9.4, -3.4, -2.8]);
  }
  const leben = lebendig(scene);
  solid.push([-15, 15, -14, -12.2]);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  let n = 0,
    ms = 16,
    last = 0,
    live = true;
  animate((dt, t) => {
    if (W.name !== 'garten') {
      last = 0;
      return;
    }
    if (last) ms += (Math.min(100, (t - last) * 1000) - ms) * 0.03;
    last = t;
    T.value = t % 1000;
    n++;
    leben(dt, t);
    // slow devices: update the shadows less often
    if (live && ms > 30 && n > 240) live = false;
    if (n % (live ? 3 : 24) === 0) renderer.shadowMap.needsUpdate = true;
  });
  onp(1);
  return {
    name: 'garten',
    scene,
    nodes: {},
    A: {},
    disp: {},
    exp: 1.02,
    hits,
    extra: {},
    box: [
      [-13.4, -11, 0.15],
      [13.4, 11.9, 9],
    ],
    bounds: [-13.4, 13.4, -12.1, 10.8],
    solid,
    near: 0.05,
    far: 220,
  };
}
// Daylight
export function fertig(r) {
  r.scene.environmentIntensity = 1.55;
  wake(2);
}
// Grass blades
function halme(scene) {
  const n = 19000,
    mitte = 4000,
    g = new THREE.BufferGeometry(),
    P = [],
    C = [],
    I = [];
  for (let i = 0; i < 6; i++) {
    const a = rnd() * 6.28,
      x = rr(-0.05, 0.05),
      z = rr(-0.05, 0.05),
      w = rr(0.004, 0.007),
      H = rr(0.045, 0.1),
      bx = rr(-0.03, 0.03),
      bz = rr(-0.03, 0.03),
      c = Math.cos(a) * w,
      s = Math.sin(a) * w,
      o = P.length / 3;
    P.push(
      x - c,
      0,
      z - s,
      x + c,
      0,
      z + s,
      x + bx * 0.4 - c * 0.7,
      H * 0.6,
      z + bz * 0.4 - s * 0.7,
      x + bx * 0.4 + c * 0.7,
      H * 0.6,
      z + bz * 0.4 + s * 0.7,
      x + bx,
      H,
      z + bz,
    );
    for (const q of [0.42, 0.42, 0.85, 0.85, 1.25]) C.push(q * 0.62, q * 0.95, q * 0.26);
    I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      P.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  const m = wind(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: '#c4ec7c' }), 0.035, 0.1),
    q = new THREE.InstancedMesh(g, m, n),
    M = new THREE.Matrix4(),
    e = new THREE.Euler(),
    c = new THREE.Color();
  let i = 0;
  while (i < n) {
    // denser near the terrace and in the middle of the lawn
    const nah = i < 9300,
      mid = i >= n - mitte,
      x = mid ? rr(-5.6, 5.6) : nah ? rr(-9, 9) : rr(-13.8, 13.8),
      z = mid ? rr(-4.8, 4.8) : nah ? rr(-8.6, -3) : rr(-12, 11.4);
    if (frei(x, z)) continue;
    const s = rr(0.7, 1.35);
    M.makeRotationFromEuler(e.set(0, rnd() * 6.28, 0))
      .scale(new V3(s, s * rr(0.7, 1.15), s))
      .setPosition(x, -0.012, z);
    q.setMatrixAt(i, M);
    const k = rr(0.75, 1.15),
      y = rnd() < 0.12 ? 1.25 : 1;
    q.setColorAt(i, c.setRGB(k * y, k, k * 0.85));
    i++;
  }
  q.receiveShadow = true;
  scene.add(q);
}
// The studio seen from outside
function haus(scene, box, reihe, hits) {
  const putz = new THREE.MeshStandardMaterial({ color: '#f7f6f2', roughness: 0.85 }),
    dkl = new THREE.MeshStandardMaterial({ color: '#1c2022', roughness: 0.45, metalness: 0.35 }),
    eiche = (() => {
      const e = tl.load('tex/t_oak_veneer_01_diff.webp', () => wake(3));
      e.colorSpace = THREE.SRGBColorSpace;
      e.wrapS = e.wrapT = THREE.RepeatWrapping;
      e.repeat.set(0.08, 1.5);
      return new THREE.MeshStandardMaterial({ map: e, color: '#ffd9a0', roughness: 0.7 });
    })(),
    Z = -12.6;
  box(19, 3.5, 0.3, putz, 0, 1.75, Z - 0.35);
  box(20, 0.26, 2.1, dkl, 0, 3.55, Z + 0.55);
  box(19.8, 0.02, 1.9, new THREE.MeshStandardMaterial({ color: '#e9dfcf', roughness: 0.7 }), 0, 3.41, Z + 0.55, { c: 0 });
  box(19, 0.2, 0.05, dkl, 0, 0.1, Z - 0.17);
  // Wooden slats on the right
  reihe(
    new THREE.BoxGeometry(0.06, 3.1, 0.05),
    eiche,
    Array.from({ length: 58 }, (_, i) => [2.9 + i * 0.1, 1.75, Z - 0.15]),
  );
  box(5.9, 3.1, 0.02, dkl, 5.75, 1.75, Z - 0.19, { c: 0 });
  // Glass front on the left with the lit studio behind it
  const innen = new THREE.MeshStandardMaterial({ color: '#20262a', emissive: '#ffe9c8', emissiveIntensity: 0.5, roughness: 1 });
  {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 320;
    const x = c.getContext('2d'),
      g = x.createLinearGradient(0, 0, 0, 320);
    g.addColorStop(0, '#e8dcc6');
    g.addColorStop(0.7, '#8d8272');
    g.addColorStop(1, '#5b4b3a');
    x.fillStyle = g;
    x.fillRect(0, 0, 1024, 320);
    x.fillStyle = '#fff';
    for (const y of [14, 40]) x.fillRect(40, y, 940, 5);
    x.fillStyle = '#3b3f42';
    for (const [a, b, w, q] of [
      [70, 150, 150, 90],
      [300, 180, 240, 14],
      [320, 120, 90, 56],
      [430, 120, 90, 56],
      [610, 90, 150, 190],
      [800, 170, 170, 110],
    ])
      x.fillRect(a, b, w, q);
    x.fillStyle = NEON;
    for (const [a, b, w, q] of [
      [80, 160, 130, 6],
      [628, 120, 40, 40],
      [690, 170, 46, 46],
      [330, 128, 70, 40],
    ])
      x.fillRect(a, b, w, q);
    innen.emissiveMap = new THREE.CanvasTexture(c);
    innen.emissiveMap.colorSpace = THREE.SRGBColorSpace;
  }
  const p = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 2.7), innen);
  p.position.set(-3.6, 1.5, Z - 0.19);
  scene.add(p);
  const gl = new THREE.MeshPhysicalMaterial({
      color: '#dfeef0',
      roughness: 0.03,
      metalness: 0,
      transparent: true,
      opacity: 0.32,
      envMapIntensity: 1.6,
      depthWrite: false,
    }),
    gq = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 2.7), gl);
  gq.position.set(-3.6, 1.5, Z - 0.1);
  gq.renderOrder = 3;
  scene.add(gq);
  for (let i = 0; i <= 6; i++) box(0.07, 2.8, 0.1, dkl, -8.4 + i * 1.6, 1.5, Z - 0.1);
  for (const y of [0.13, 2.88]) box(9.7, 0.08, 0.1, dkl, -3.6, y, Z - 0.1);
  for (const x of [-3.75, -3.45])
    box(0.03, 0.8, 0.04, new THREE.MeshStandardMaterial({ color: '#d9dcde', metalness: 1, roughness: 0.3 }), x, 1.2, Z);
  const tuer = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.7, 0.3), new THREE.MeshBasicMaterial({ visible: false }));
  tuer.position.set(-3.6, 1.45, Z);
  tuer.userData.pick = 'room:studio';
  scene.add(tuer);
  hits.push(tuer);
}
// Trees, hedges, flower beds, furniture. List: x, z, size, rotation
function pflanzen(scene, src, solid) {
  src.updateMatrixWorld(true);
  const alle = [];
  src.traverse((m) => {
    if (m.isMesh) {
      let n = m.name;
      for (let p = m; p && !/_\d+_[lh]\d/.test(n); p = p.parent) n = p.name;
      alle.push([n, m]);
    }
  });
  const matte = new Map(),
    M = new THREE.Matrix4(),
    e = new THREE.Euler(),
    col = new THREE.Color();
  const setz = (name, L, o = {}) => {
    if (!L.length) return;
    for (const [n, m] of alle) {
      if (!n.startsWith(name + '_') || (o.ohne && n.endsWith(o.ohne))) continue;
      let mt = matte.get(m.material);
      if (!mt) {
        mt = m.material.clone();
        mt.vertexColors = false;
        const blatt = m.material.transparent || m.material.alphaTest > 0;
        if (blatt) {
          mt.transparent = false;
          mt.depthWrite = true;
          mt.alphaTest = 0.34;
          mt.shadowSide = THREE.DoubleSide;
          mt.side = THREE.DoubleSide;
          mt.roughness = 0.75;
          mt.metalness = 0;
          wind(mt, o.wind || 0.03, o.hoch || 1);
        }
        matte.set(m.material, mt);
      }
      const q = new THREE.InstancedMesh(m.geometry, mt, L.length);
      L.forEach(([x, z, s = 1, r = 0, y = 0], i) => {
        M.makeRotationFromEuler(e.set(0, r, 0))
          .scale(new V3(s, s, s))
          .setPosition(x, y, z);
        q.setMatrixAt(i, M.multiply(m.matrixWorld));
        if (o.farbe) {
          const k = rr(0.8, 1.12);
          q.setColorAt(i, col.setRGB(k * o.farbe[0], k * o.farbe[1], k * o.farbe[2]));
        }
      });
      q.castShadow = o.schatten !== 0;
      q.receiveShadow = true;
      q.computeBoundingSphere();
      scene.add(q);
    }
  };
  const G2 = [1.05, 1.18, 0.72];
  setz(
    'tree_a_0',
    [
      [-15.5, 14.5, 0.5, 0.4],
      [17.5, 13, 0.46, 2.2],
    ],
    { wind: 0.05, hoch: 5, farbe: [1.1, 1.2, 0.8] },
  );
  const TB = [
      [-10.4, 7.4, 1.3, 0],
      [10.6, 6.6, 1.4, 0],
      [11.4, -6.6, 1.05, 0],
      [3.2, 9.4, 1.2, 0],
    ],
    kr = laub(0.78, 0.56, 0.78, 1700, 0.12, [0.3, 0.62, 0.08]);
  setz('tree_b_0', TB, { ohne: '_l0' });
  solid.push([-10.8, -9.9, 7.2, 8.1], [10.3, 11.4, 6.8, 7.8], [11.2, 12.1, -6.6, -5.7], [2.8, 3.8, 9.3, 10.3]);
  // Hedge along the fence, round bushes and flowering shrubs in front
  const gru = [0.2, 0.5, 0.07],
    hell = [0.38, 0.68, 0.1],
    hk = laub(0.82, 0.72, 0.42, 2300, 0.085, gru, { eckig: 1 }),
    hz = [];
  for (let x = -13.2; x <= 13.3; x += 1.36) hz.push([x, 0.66, 11, rr(0.96, 1.08), 0]);
  laubSetzen(scene, hk, hz);
  const hs = [];
  for (let z = -7.4; z <= 10; z += 1.36)
    hs.push([-13.35, 0.66, z, rr(0.96, 1.08), 1.5708], [13.35, 0.66, z, rr(0.96, 1.08), 1.5708]);
  laubSetzen(scene, hk, hs);
  const ku = laub(0.55, 0.5, 0.55, 1500, 0.075, hell, { unten: 1 }),
    bu = [
      [
        '#ff5fa2',
        [
          [-11.9, 0.42, 7.9, 1],
          [11.9, 0.42, 5.6, 1.05],
          [-3.4, 0.4, 9.9, 0.95],
        ],
      ],
      [
        '#ffffff',
        [
          [6.6, 0.42, 9.9, 1.1],
          [-12, 0.4, -1.4, 0.9],
          [12, 0.42, -4.1, 1],
        ],
      ],
      [
        '#ffb01f',
        [
          [-8.2, 0.4, 9.9, 1],
          [12, 0.4, 9.2, 1.05],
        ],
      ],
    ];
  laubSetzen(scene, ku, [
    [-12, 0.44, 6.2, 1],
    [12, 0.44, 7.3, 1.1],
    [-1.9, 0.42, 9.9, 0.95],
    [8.1, 0.44, 9.9, 1.05],
    [-12, 0.4, -5.4, 0.95],
    [12, 0.4, -2.4, 0.9],
    [1.9, 0.76, -12.1, 0.5],
    [8, 0.78, -12.1, 0.55],
  ]);
  for (const [c, L] of bu)
    laubSetzen(
      scene,
      laub(0.58, 0.5, 0.58, 1500, 0.08, gru, { unten: 1, bl: 0.17, bf: c }),
      L.map((q) => [...q, rnd() * 6]),
    );
  // Tree crowns
  for (const [x, z, s] of TB) {
    const L = [];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        r = (i ? 0.55 + 0.28 * (i % 3) : 0) * s;
      L.push([
        x + 0.25 * s + Math.cos(a) * r,
        (3.15 + 0.5 * Math.sin(i * 1.9) + (i ? 0 : 0.55)) * s,
        z + 0.55 * s + Math.sin(a) * r,
        s * rr(0.82, 1.12),
        a,
      ]);
    }
    laubSetzen(scene, kr, L, 4, 0.05);
  }
  solid.push([-14, 14, 10, 12], [-14, -12.4, -8.5, 12], [12.4, 14, -8.5, 12]);
  // Flower beds: left and right of the terrace and along the fence
  const F = [[], [], [], []],
    Z = [[], [], [], []],
    Pe = [[], [], [], []],
    St = [[], [], [], []],
    beet = (x0, x1, z0, z1, n) => {
      for (let i = 0; i < n; i++) {
        const x = rr(x0, x1),
          z = rr(z0, z1),
          r = rnd() * 6.3,
          k = Math.floor(rnd() * 4),
          a = rnd();
        if (a < 0.26) F[k].push([x, z, rr(0.8, 1.25), r]);
        else if (a < 0.62) Z[k].push([x, z, rr(1.5, 2.3), r]);
        else if (a < 0.8) Pe[k].push([x, z, rr(0.8, 1.3), r]);
        else St[k].push([x, z, rr(1.4, 2.1), r]);
      }
      erde(x0, x1, z0, z1);
    };
  const em = new THREE.MeshStandardMaterial({ color: '#4a3323', roughness: 1 }),
    erde = (x0, x1, z0, z1) => {
      const w = x1 - x0 + 0.5,
        d = z1 - z0 + 0.5,
        r = Math.min(w, d) * 0.45,
        s = new THREE.Shape();
      s.absellipse(0, 0, w / 2, d / 2, 0, 6.2832);
      const q = new THREE.Mesh(new THREE.ShapeGeometry(s, 40), em);
      q.rotation.x = -Math.PI / 2;
      q.position.set((x0 + x1) / 2, 0.004, (z0 + z1) / 2);
      q.receiveShadow = true;
      scene.add(q);
      FREI.push([x0 - 0.1, x1 + 0.1, z0 - 0.1, z1 + 0.1]);
      solid.push([x0, x1, z0, z1]);
    };
  beet(-12.3, -8.9, -8.2, -6.9, 44);
  beet(8.9, 12.3, -8.2, -6.9, 44);
  beet(1.7, 5.4, -7.9, -7.1, 46);
  beet(-5.4, -1.7, -7.9, -7.1, 46);
  beet(-9, -4, 9.0, 9.7, 34);
  beet(5.6, 9, 9, 9.7, 26);
  beet(-12.1, -11.2, 1, 5, 34);
  beet(11.2, 12.1, 0, 4.4, 34);
  // Flower patches in the lawn, you can walk over them
  const B1 = [[], [], [], []];
  for (const [px, pz, m] of [
    [-3.6, -2.7, 14],
    [3.1, -1.4, 11],
    [-1.6, 1.3, 9],
    [2.4, 3.3, 14],
    [-4.1, 3.6, 10],
  ])
    for (let i = 0; i < m; i++) B1[i % 4].push([px + rr(-0.55, 0.55), pz + rr(-0.45, 0.45), rr(0.8, 1.5), rnd() * 6.3]);
  for (let i = 0; i < 60; i++) {
    let x, z;
    do {
      x = rr(-12, 12);
      z = rr(-8.2, 9);
    } while (frei(x, z));
    B1[i % 4].push([x, z, rr(0.8, 1.3), rnd() * 6.3]);
  }
  F.forEach((L, i) => setz('fern_' + i, L, { wind: 0.06, hoch: 0.8, farbe: G2 }));
  Z.forEach((L, i) => setz('gaz_' + i, [...L, ...B1[i]], { schatten: 0 }));
  Pe.forEach((L, i) => setz('peri_' + i, L, { wind: 0.05, hoch: 0.7, farbe: [1.1, 1.1, 1.1] }));
  St.forEach((L, i) => setz('sh3_' + i, L, { wind: 0.05, hoch: 0.8, farbe: G2 }));
  setz(
    'rock_0',
    [
      [5.9, -8.0, 2.6, 0.4],
      [-6, -7.8, 2.3, 4],
      [-11.2, -6.6, 2.8, 2],
      [9.2, 8.6, 3, 1],
      [-8.6, 8.7, 2.7, 5],
    ],
    {},
  );
  setz('table_0', [[-6.1, -10.2, 1, 1.4, 0.1]], {});
  setz('picnic_0', [[8.6, 5.4, 1, 0.5]], {});
  setz(
    'planter_0',
    [
      [1.9, -12.1, 1, 0, 0.1],
      [8.0, -12.1, 1, 0, 0.1],
      [7.5, -9.0, 1, 1.57, 0.1],
      [-7.6, -9.0, 1, 1.57, 0.1],
    ],
    {},
  );
  setz(
    'peri_1',
    [
      [7.5, -9.2, 1.2, 1, 0.5],
      [7.5, -8.8, 1.1, 3, 0.5],
      [-7.6, -9.2, 1.2, 1, 0.5],
      [-7.6, -8.8, 1.1, 4, 0.5],
    ],
    {},
  );
  setz(
    'gaz_3',
    [
      [7.55, -9, 1.6, 1, 0.5],
      [-7.55, -9, 1.6, 1, 0.5],
    ],
    {},
  );
  setz('can_0', [[-6.9, -8.9, 1.1, 0.8, 0.1]], {});
  solid.push([-7.1, -5.1, -11.2, -9.3], [7.3, 9.9, 3.7, 7.1], [1.4, 2.5, -12.4, -11.8], [7.4, 8.5, -12.4, -11.8]);
}
// Dense foliage: a dark core with thousands of single leaves. bl = share of blossoms, bf = blossom colour
function laub(rx, ry, rz, n, gr, f, o = {}) {
  const P = [],
    N = [],
    C = [],
    I = [],
    e = o.eckig ? 0.32 : 1,
    a = new V3(),
    u = new V3(),
    v = new V3(),
    w = new V3(),
    col = new THREE.Color(),
    core = new THREE.IcosahedronGeometry(1, 4).toNonIndexed(),
    pw = (q) => Math.sign(q) * Math.abs(q) ** e,
    form = (d, k) => a.set(pw(d.x) * rx * k, pw(d.y) * ry * k, pw(d.z) * rz * k),
    beule = (d) => 1 + 0.07 * Math.sin(d.x * 7 + rx * 9) * Math.sin(d.y * 6 + 1) + 0.05 * Math.sin(d.z * 9 + d.x * 4);
  const cp = core.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    w.fromBufferAttribute(cp, i).normalize();
    form(w, 0.9 * beule(w));
    P.push(a.x, a.y, a.z);
    N.push(w.x, w.y, w.z);
    C.push(f[0] * 0.26, f[1] * 0.3, f[2] * 0.26);
    I.push(i);
  }
  for (let i = 0; i < n; i++) {
    w.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1);
    if (w.lengthSq() > 1 || w.lengthSq() < 0.01) {
      i--;
      continue;
    }
    w.normalize();
    if (o.unten && w.y < -0.75) {
      i--;
      continue;
    }
    const k = beule(w) * rr(0.9, 1.05);
    form(w, k);
    u.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5)
      .addScaledVector(w, 0.55)
      .normalize();
    v.crossVectors(u, w).normalize();
    const bl = rnd() < (o.bl || 0),
      s = gr * rr(0.7, 1.3) * (bl ? 1.15 : 1),
      q = P.length / 3,
      b = bl ? 0.5 : 0.3;
    if (bl) {
      u.copy(v).cross(w).normalize();
      a.addScaledVector(w, gr * 0.5);
    }
    for (const [x, y] of [
      [-0.5, 0],
      [0, -b],
      [0.5, 0],
      [0, b],
    ]) {
      P.push(a.x + u.x * x * s + v.x * y * s, a.y + u.y * x * s + v.y * y * s, a.z + u.z * x * s + v.z * y * s);
      N.push(w.x * 0.8 + u.x * 0.2, w.y * 0.8 + 0.25, w.z * 0.8 + u.z * 0.2);
      const h_ = rr(0.7, 1.3) * (0.72 + 0.36 * (w.y * 0.5 + 0.5)) * (k > 0.99 ? 1.12 : 0.82),
        y2 = rnd() < 0.12 ? 1.25 : 1;
      if (bl) {
        col.set(o.bf);
        C.push(col.r, col.g, col.b);
      } else C.push(f[0] * h_ * y2, f[1] * h_, f[2] * h_);
    }
    I.push(q, q + 1, q + 2, q, q + 2, q + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setIndex(I);
  return g;
}
const lm = {};
function laubSetzen(scene, g, L, hoch = 1.5, amt = 0.012) {
  const m = (lm[hoch + '_' + amt] ||= wind(
      new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      amt,
      hoch,
    )),
    q = new THREE.InstancedMesh(g, m, L.length),
    M = new THREE.Matrix4(),
    e = new THREE.Euler(),
    c = new THREE.Color();
  L.forEach(([x, y, z, s = 1, r = 0], i) => {
    q.setMatrixAt(
      i,
      M.makeRotationFromEuler(e.set(0, r, 0))
        .scale(new V3(s, s, s))
        .setPosition(x, y, z),
    );
    const k = rr(0.86, 1.12);
    q.setColorAt(i, c.setRGB(k * rr(0.94, 1.06), k, k));
  });
  q.castShadow = q.receiveShadow = true;
  scene.add(q);
  return q;
}
// Butterflies, birds, mowing robot, sprinkler
function lebendig(scene) {
  const fs_ = new THREE.Shape();
  fs_.moveTo(0, 0);
  fs_.bezierCurveTo(0.01, 0.03, 0.034, 0.036, 0.036, 0.022);
  fs_.bezierCurveTo(0.036, 0.008, 0.02, 0.003, 0.018, 0.001);
  fs_.bezierCurveTo(0.03, -0.004, 0.03, -0.02, 0.02, -0.024);
  fs_.bezierCurveTo(0.01, -0.026, 0.004, -0.012, 0, 0);
  const fl = new THREE.ShapeGeometry(fs_, 8);
  fl.rotateX(-Math.PI / 2);
  const SM = ['#ffb12e', '#ffffff', '#6fb7ff', '#ffe34d', '#ff7d4a', '#ffffff', '#ffb12e'].map((c) => {
    const g = new THREE.Group(),
      m = new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }),
      a = new THREE.Mesh(fl, m),
      b = new THREE.Mesh(fl, m),
      k = new THREE.Mesh(new THREE.CapsuleGeometry(0.004, 0.04, 3, 6), new THREE.MeshLambertMaterial({ color: '#222' }));
    b.scale.x = -1;
    k.rotation.x = Math.PI / 2;
    g.add(a, b, k);
    scene.add(g);
    const [x, z] = [
      [-3.5, -7.4],
      [3.4, -7.4],
      [-10.5, -7.4],
      [10.4, -7.5],
      [2.2, -6.4],
      [-11.4, 3],
      [5.2, -7.6],
    ][SM_n++ % 7];
    return { g, a, b, x, z, p: rnd() * 9, s: rr(0.7, 1.2) };
  });
  const vg = new THREE.BufferGeometry();
  vg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.12, 0, 0, 0.12, 0.5, 0.02, 0.03], 3));
  vg.computeVertexNormals();
  const vm = new THREE.MeshBasicMaterial({ color: '#2b3338', side: THREE.DoubleSide }),
    VO = Array.from({ length: 7 }, (_, i) => {
      const g = new THREE.Group(),
        a = new THREE.Mesh(vg, vm),
        b = new THREE.Mesh(vg, vm);
      b.scale.x = -1;
      g.add(a, b);
      scene.add(g);
      return { g, a, b, r: rr(15, 26), y: rr(11, 17), p: i * 0.16 + rr(0, 0.1), s: 0.11, f: rr(5, 7) };
    });
  const MR = new THREE.Group(),
    std = (c, r = 0.5) => new THREE.MeshStandardMaterial({ color: c, roughness: r }),
    mesh = (g, m, x, y, z) => {
      const q = new THREE.Mesh(g, m);
      q.position.set(x, y, z);
      q.castShadow = true;
      MR.add(q);
      return q;
    };
  {
    const s = new THREE.Shape();
    s.moveTo(-0.2, -0.3);
    s.quadraticCurveTo(0, -0.36, 0.2, -0.3);
    s.lineTo(0.23, 0.16);
    s.quadraticCurveTo(0.2, 0.34, 0, 0.36);
    s.quadraticCurveTo(-0.2, 0.34, -0.23, 0.16);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 0.11,
      bevelEnabled: true,
      bevelSize: 0.025,
      bevelThickness: 0.03,
      bevelSegments: 5,
      curveSegments: 16,
    });
    g.rotateX(-Math.PI / 2);
    mesh(g, std('#23282b', 0.35), 0, 0.07, 0);
    const d = new THREE.CylinderGeometry(0.09, 0.1, 0.02, 32);
    mesh(d, std(NEON, 0.4), 0, 0.22, -0.02);
    for (const x of [-0.25, 0.25]) {
      const r = mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 28), std('#0f1112', 0.8), x, 0.1, 0.16);
      r.rotation.z = Math.PI / 2;
    }
    mesh(new THREE.SphereGeometry(0.045, 16, 12), std('#0f1112', 0.8), 0, 0.045, -0.26);
  }
  scene.add(MR);
  const M = { x: -8, z: -4, a: 0, w: 0, t: 0 };
  const n = 220,
    pp = new Float32Array(n * 3),
    pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pt = new THREE.Points(
    pg,
    new THREE.PointsMaterial({ color: '#eaf7ff', size: 0.035, transparent: true, opacity: 0.75, depthWrite: false }),
  );
  pt.position.set(-9.4, 0.16, -3.2);
  pt.frustumCulled = false;
  scene.add(pt);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.16, 16), std(NEON));
  sp.position.set(-9.4, 0.08, -3.2);
  sp.castShadow = true;
  scene.add(sp);
  return (dt, t) => {
    for (const s of SM) {
      const u = t * s.s + s.p,
        x = s.x + Math.sin(u * 0.5) * 1.5 + Math.sin(u * 1.9) * 0.3,
        z = s.z + Math.cos(u * 0.43) * 0.8 + Math.sin(u * 1.4) * 0.25,
        y = 0.55 + Math.sin(u * 1.1) * 0.25 + Math.sin(u * 3.3) * 0.08;
      s.g.rotation.y = Math.atan2(x - s.g.position.x, z - s.g.position.z);
      s.g.position.set(x, y, z);
      const f = Math.sin(t * 17 + s.p) * 1.05;
      s.a.rotation.z = f + 0.2;
      s.b.rotation.z = -f - 0.2;
    }
    for (const v of VO) {
      const a = t * v.s + v.p;
      v.g.position.set(Math.cos(a) * v.r, v.y + Math.sin(a * 3) * 0.8, 12 + Math.sin(a) * v.r * 0.6);
      v.g.rotation.y = -a;
      const f = Math.sin(t * v.f + v.p * 40) * 0.5;
      v.a.rotation.z = f;
      v.b.rotation.z = -f;
    }
    {
      M.t -= dt;
      const nx = M.x - Math.sin(M.a) * dt * 0.32,
        nz = M.z - Math.cos(M.a) * dt * 0.32;
      if (M.t < 0 && (nx < -10.6 || nx > -6.2 || nz < -6.2 || nz > 6.4)) {
        M.w = rr(1.6, 2.6);
        M.t = M.w / 0.9 + 0.6;
      }
      if (M.w > 0) {
        M.a += 0.9 * dt;
        M.w -= 0.9 * dt;
      } else {
        M.x = Math.max(-10.9, Math.min(-6, nx));
        M.z = Math.max(-6.5, Math.min(6.7, nz));
      }
      MR.position.set(M.x, 0, M.z);
      MR.rotation.y = M.a;
    }
    for (let i = 0; i < n; i++) {
      const k = ((i / n) * 5 + t * 0.9) % 1,
        arm = i % 4,
        a = arm * 1.571 + t * 1.6 - k * 1.1,
        r = k * 2.1;
      pp[i * 3] = Math.cos(a) * r + Math.sin(i * 7.7) * 0.05 * k;
      pp[i * 3 + 1] = 1.5 * k * (1 - k) * 2 - 0.1 * k;
      pp[i * 3 + 2] = Math.sin(a) * r + Math.cos(i * 5.1) * 0.05 * k;
    }
    pg.attributes.position.needsUpdate = true;
  };
}
let SM_n = 0;
