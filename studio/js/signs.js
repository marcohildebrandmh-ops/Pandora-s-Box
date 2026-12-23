// Name and logo on the walls. Drawn at runtime from config.js, so nothing is baked into the rooms
import { THREE, B, wake } from './world.js';
import { CONFIG, NEON, logoCanvas, logoReady } from './brand.js';
const face = (r, w, h, pos, draw, px = 1024, glow = true, ry = 0) => {
  const c = document.createElement('canvas');
  c.width = px;
  c.height = Math.round((px * h) / w);
  draw(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: !glow }),
  );
  m.position.copy(B(...pos));
  m.rotation.y = ry;
  m.renderOrder = 3;
  r.scene.add(m);
  return m;
};
const text = (t, color, glow) => (x, w, h) => {
  x.font = '800 200px Inter, sans-serif';
  const k = Math.min((w * 0.94) / x.measureText(t).width, (h * 0.72) / 150);
  x.font = `800 ${200 * k}px Inter, sans-serif`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = color;
  if (glow) {
    x.shadowColor = color;
    x.shadowBlur = h * 0.16;
  }
  x.fillText(t, w / 2, h * 0.53);
};
const logo = (glow) => (x, w, h) => {
  const c = logoCanvas(NEON, 1024);
  if (!c) return;
  if (glow) {
    x.shadowColor = NEON;
    x.shadowBlur = w * 0.05;
  }
  x.drawImage(c, w * 0.1, h * 0.1, w * 0.8, h * 0.8);
};
export async function setupSigns(r) {
  await Promise.all([logoReady, document.fonts.load('800 60px Inter').catch(() => 0)]);
  if (r.name === 'studio') face(r, 1.75, 0.24, [0.27, 2.482, 2.43], text(CONFIG.tagline, NEON, 1), 2048);
  if (r.name === 'lab') {
    face(r, 1.25, 1.25, [0, 3.0, 2.27], logo(1));
    face(r, 2.4, 0.4, [0, 3.0, 1.28], text(`${CONFIG.name} ${CONFIG.labName}`.trim().toUpperCase(), '#14181a'), 2048, false);
  }
  if (r.name === 'fabrik') {
    face(r, 0.66, 0.66, [-4.72, 3.36, 2.58], logo(1), 512);
    face(
      r,
      2.2,
      0.37,
      [-3.15, 3.36, 2.57],
      text(`${CONFIG.name} ${CONFIG.factoryName}`.trim().toUpperCase(), '#1c2023'),
      2048,
      false,
    );
  }
  wake(4);
}
