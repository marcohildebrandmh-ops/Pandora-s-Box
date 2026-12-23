// Name, colour and logo from config.js: one place for everything that carries the brand
import { CONFIG } from '../config.js';
export { CONFIG };
export const NEON = CONFIG.accent.toLowerCase();
export const col = (c) => (c === 'accent' ? NEON : c);
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
// Black or white, whichever is easier to read on the colour
const lum = (h) =>
  rgb(h)
    .map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
export const ON = lum(NEON) > 0.18 ? '#101416' : '#ffffff';
export const mix = (h, k, to = 255) =>
  '#' +
  rgb(h)
    .map((v) =>
      Math.round(v + (to - v) * k)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
export const rgba = (a) => `rgba(${rgb(NEON).join(',')},${a})`;
let img = null;
export const logoReady = new Promise((ok) => {
  const i = new Image();
  i.onload = () => ok((img = i));
  i.onerror = () => ok(null);
  i.src = CONFIG.logo;
});
const cache = {};
// Logo in one colour. A logo with several colours: pass color = null to keep them
export function logoCanvas(color, px = 512) {
  if (!img) return null;
  const k = color + px;
  if (cache[k]) return cache[k];
  const c = document.createElement('canvas'),
    x = c.getContext('2d'),
    w = img.naturalWidth || 1,
    h = img.naturalHeight || 1,
    f = px / Math.max(w, h);
  c.width = c.height = px;
  x.drawImage(img, (px - w * f) / 2, (px - h * f) / 2, w * f, h * f);
  if (color) {
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, px, px);
  }
  return (cache[k] = c);
}
export function drawLogo(x, cx, cy, s, color) {
  const c = logoCanvas(color);
  if (c) x.drawImage(c, cx - s / 2, cy - s / 2, s, s);
}
export function applyCss() {
  const r = document.documentElement.style;
  r.setProperty('--accent', NEON);
  r.setProperty('--on-accent', ON);
}
