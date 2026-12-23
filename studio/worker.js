// Heavy jobs off the UI thread: slicing and strength analysis
import { slice, toBed } from './core/slicer.js';
import { voxelize, solve, bcFor, verdict } from './core/fem.js';
import { MAT } from './core/materials.js';
onmessage = (e) => {
  const { id, job, a } = e.data,
    pr = (p, t) => postMessage({ id, p, t });
  try {
    let r,
      tr = [];
    if (job === 'slice') {
      r = slice(toBed(a.parts), a.opt, pr);
      tr = [r.seg.buffer, r.typ.buffer, r.tool.buffer, r.brk.buffer, r.start.buffer];
    }
    if (job === 'fem') {
      pr(0.02, 'Mesh');
      const vx = voxelize(a.parts, a.N || 56, { infill: a.infill, wall: a.wall });
      const m = MAT[a.mat];
      r = solve(vx, m, bcFor(a.kind, a.F, a.o || {}), pr, 1e-4);
      r.v = verdict(r, m, a.F);
      tr = [r.u.buffer, r.vm.buffer, r.nid.buffer];
    }
    postMessage({ id, r }, tr);
  } catch (x) {
    postMessage({ id, err: String((x && x.message) || x) });
  }
};
