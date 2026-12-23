// Cost of a printed part. Prices and assumptions come from config.js
import { CONFIG } from '../config.js';
const C = CONFIG.costs;
export const FIL = Object.fromEntries(CONFIG.filament.map((f) => [f.id, [f.name, f.price, f.density]]));
export const GDEF = {
  vat: C.vat,
  kwh: C.kwh,
  kw: C.kw,
  mach: C.machine,
  waste: C.waste,
  labRate: C.labourRate,
  labMin: C.labourMinutes,
  devRate: C.developmentRate,
  devH: C.developmentHours,
  margin: C.margin,
  qty: C.batch,
};
// Volume in cm3 per part. Unknown until the model is loaded, then filled in by setVolumes()
const VOL = {};
export const setVolumes = (id, list) => {
  VOL[id] = list;
};
export function cost(id, o = {}) {
  const g = { ...GDEF, ...o },
    p = CONFIG.products.find((q) => q.id === id),
    v = VOL[id];
  if (!p || !v) return null;
  const by = {};
  let mat = 0,
    gr = 0;
  p.parts.forEach((q, i) => {
    const [name, price, density] = FIL[q.filament] || Object.values(FIL)[0],
      w = (v[i] || 0) * density * C.fill,
      c = ((w * price) / 1000) * (1 + g.waste / 100);
    gr += w;
    mat += c;
    const l = (by[name] ||= [name, 0, 0]);
    l[1] += w;
    l[2] += c;
  });
  const h = gr / C.gramsPerHour,
    strom = h * g.kw * g.kwh,
    masch = h * g.mach,
    arbeit = (g.labMin / 60) * g.labRate,
    hk = mat + strom + masch + arbeit,
    dev = g.devH * g.devRate;
  return {
    gr,
    h,
    mat,
    strom,
    masch,
    arbeit,
    tech: 0,
    hk,
    dev,
    vk: (hk + dev / g.qty) * (1 + g.margin / 100),
    lines: Object.values(by),
    tool: C.mouldTool,
    est: true,
    breakEven: Math.ceil(C.mouldTool / Math.max(1, hk * 0.6)),
  };
}
// Comparison for the flipchart
export function compare() {
  const c = CONFIG.comparison,
    n = CONFIG.products.length,
    before = Object.values(c.hoursWithout).reduce((a, b) => a + b, 0);
  return {
    n,
    before,
    after: c.hoursWithAI,
    rate: c.hourlyRate,
    costBefore: before * c.hourlyRate,
    costAfter: c.hoursWithAI * c.hourlyRate + c.aiCostPerMonth,
    steps: Object.entries(c.hoursWithout),
  };
}
