// Lays the tools flat on the workbench
import { THREE, wake } from './world.js';
const prims = (r) => {
  const L = [];
  r.scene.traverse((m) => {
    if (m.isMesh && m.geometry.attributes.lit) L.push(m);
  });
  return L;
};
// Turn a tool around its centre, then put it on the table top
function lay(m, rot, x, z, y) {
  const g = m.geometry;
  g.computeBoundingBox();
  const c = g.boundingBox.getCenter(new THREE.Vector3()),
    M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot, 'YXZ')),
    p = g.attributes.position,
    n = g.attributes.normal,
    v = new THREE.Vector3();
  let lo = 1e9;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).sub(c).applyMatrix4(M);
    p.setXYZ(i, v.x, v.y, v.z);
    lo = Math.min(lo, v.y);
    v.fromBufferAttribute(n, i).applyMatrix4(M).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + x, p.getY(i) - lo + y, p.getZ(i) + z);
  p.needsUpdate = n.needsUpdate = true;
  g.computeBoundingBox();
  g.computeBoundingSphere();
  const l = g.attributes.lit;
  let s = 0;
  for (let i = 0; i < l.count; i++) s += l.getY(i);
  s = Math.min(1.6, Math.max(1, 0.3 / (s / l.count)));
  if (s > 1) {
    for (let i = 0; i < l.count; i++)
      l.setXYZ(i, Math.min(1, l.getX(i) * s), Math.min(1, l.getY(i) * s), Math.min(1, l.getZ(i) * s));
    l.needsUpdate = true;
  }
}
const H = Math.PI / 2;
export function setupProps(r) {
  const L = prims(r),
    by = (t) => L.find((m) => (m.userData.tex || '').includes(t)),
    T = 0.8602;
  const put = (t, ...a) => {
    const m = by(t);
    if (m) lay(m, ...a);
  };
  put('screwdrivers_02', [0, H + 0.12, H], -0.52, -1.99, T + 0.003);
  put('pliers_diff', [H, 0, 0.35], -0.27, -2.02, T + 0.003);
  put('measuring_tape', [0, 0.5, H], -0.36, -2.15, T);
  put('clipboard', [0, H - 0.15, -H], 3.02, 0.62, 0.861);

  r.scene.updateMatrixWorld(true);
  wake(4);
}
