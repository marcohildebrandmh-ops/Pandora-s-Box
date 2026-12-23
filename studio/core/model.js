// Reads product files (models/*.bin). Runs in the browser and in Node.
export async function gunzip(buf) {
  const ds = new DecompressionStream('gzip');
  return new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(ds)).arrayBuffer());
}
export function decodeModel(raw) {
  const dv = new DataView(raw.buffer, raw.byteOffset, raw.byteLength),
    hl = dv.getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + hl))),
    base = 4 + hl;
  let p = 0;
  const vi = () => {
    let r = 0,
      s = 0,
      b;
    do {
      b = raw[p++];
      r |= (b & 127) << s;
      s += 7;
    } while (b & 128);
    return (r >>> 1) ^ -(r & 1);
  };
  const part = (q) => {
    p = base + q.off;
    const pos = new Float32Array(q.nv * 3),
      idx = new Uint32Array(q.nf * 3);
    for (let a = 0; a < 3; a++) {
      let v = 0;
      for (let i = 0; i < q.nv; i++) {
        v += vi();
        pos[i * 3 + a] = q.lo[a] + v * q.s[a];
      }
    }
    let v = 0;
    for (let i = 0; i < idx.length; i++) {
      v += vi();
      idx[i] = v;
    }
    return { id: q.id, label: q.label, color: q.color, pos, idx };
  };
  const parts = head.parts.map(part),
    by = Object.fromEntries(parts.map((q) => [q.id, q]));
  const plates = head.plates.map((pl) => ({
    size: pl.size,
    parts: pl.parts.map((q) => {
      const r = part(q),
        b = by[q.id] || {};
      r.label = b.label || q.id;
      r.color = b.color || '#17191c';
      return r;
    }),
  }));
  return { id: head.id, title: head.title, mat: head.mat, note: head.note, parts, plates };
}
export function volume(pos, idx) {
  let v = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3,
      b = idx[i + 1] * 3,
      c = idx[i + 2] * 3;
    v +=
      pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1]) -
      pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c]) +
      pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
  }
  return Math.abs(v) / 6;
}
export function area(pos, idx) {
  let s = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3,
      b = idx[i + 1] * 3,
      c = idx[i + 2] * 3;
    const x = pos[b] - pos[a],
      y = pos[b + 1] - pos[a + 1],
      z = pos[b + 2] - pos[a + 2],
      u = pos[c] - pos[a],
      v = pos[c + 1] - pos[a + 1],
      w = pos[c + 2] - pos[a + 2];
    s += Math.hypot(y * w - z * v, z * u - x * w, x * v - y * u) / 2;
  }
  return s;
}
export function bbox(parts) {
  const lo = [1e9, 1e9, 1e9],
    hi = [-1e9, -1e9, -1e9];
  for (const q of parts)
    for (let i = 0; i < q.pos.length; i++) {
      const a = i % 3;
      if (q.pos[i] < lo[a]) lo[a] = q.pos[i];
      if (q.pos[i] > hi[a]) hi[a] = q.pos[i];
    }
  return { lo, hi, size: hi.map((h, i) => h - lo[i]) };
}
// Read (binary and ASCII) and write STL
export function parseSTL(buf) {
  const u = buf instanceof Uint8Array ? buf : new Uint8Array(buf),
    dv = new DataView(u.buffer, u.byteOffset, u.byteLength);
  let tri;
  if (u.length >= 84 && 84 + dv.getUint32(80, true) * 50 <= u.length && dv.getUint32(80, true) > 0) {
    const n = dv.getUint32(80, true);
    tri = new Float32Array(n * 9);
    for (let i = 0; i < n; i++) for (let k = 0; k < 9; k++) tri[i * 9 + k] = dv.getFloat32(84 + i * 50 + 12 + k * 4, true);
  } else {
    const t = new TextDecoder().decode(u),
      m = t.match(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g) || [];
    tri = new Float32Array(m.length * 3);
    m.forEach((l, i) => {
      const q = l.trim().split(/\s+/);
      for (let k = 0; k < 3; k++) tri[i * 3 + k] = +q[k + 1];
    });
  }
  if (!tri.length || tri.some((x) => !isFinite(x))) throw new Error('No valid triangles in the STL file');
  const map = new Map(),
    pos = [],
    idx = new Uint32Array(tri.length / 3);
  for (let i = 0; i < idx.length; i++) {
    const k = Math.round(tri[i * 3] * 1e4) + ',' + Math.round(tri[i * 3 + 1] * 1e4) + ',' + Math.round(tri[i * 3 + 2] * 1e4);
    let j = map.get(k);
    if (j === undefined) {
      j = pos.length / 3;
      map.set(k, j);
      pos.push(tri[i * 3], tri[i * 3 + 1], tri[i * 3 + 2]);
    }
    idx[i] = j;
  }
  return { pos: new Float32Array(pos), idx };
}
export function writeSTL(parts) {
  const n = parts.reduce((s, q) => s + q.idx.length / 3, 0),
    b = new ArrayBuffer(84 + n * 50),
    dv = new DataView(b);
  dv.setUint32(80, n, true);
  let o = 84;
  for (const { pos, idx } of parts)
    for (let i = 0; i < idx.length; i += 3) {
      const v = [0, 1, 2].map((k) => [0, 1, 2].map((a) => pos[idx[i + k] * 3 + a])),
        e = [0, 1, 2].map((a) => v[1][a] - v[0][a]),
        f = [0, 1, 2].map((a) => v[2][a] - v[0][a]);
      const n_ = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
        l = Math.hypot(...n_) || 1;
      [n_.map((x) => x / l), ...v].flat().forEach((x, k) => dv.setFloat32(o + k * 4, x, true));
      o += 50;
    }
  return new Uint8Array(b);
}
