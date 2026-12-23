// Hand and body tracking, runs completely on this device
import { gunzip } from '../core/model.js';
const u = (p) => new URL('../hand/' + p, import.meta.url).href,
  got = {};
export const load = (kind) =>
  (got[kind] ||= (async () => {
    const V = await import('../hand/vision.js'),
      r = await fetch(u(kind + '.bin'));
    if (!r.ok) throw new Error('Model file is missing: hand/' + kind + '.bin');
    const a = await r.arrayBuffer(),
      z = new Uint8Array(a),
      b = z[0] === 31 && z[1] === 139 ? await gunzip(a) : z,
      fs = { wasmLoaderPath: u('vision_wasm_internal.js'), wasmBinaryPath: u('vision_wasm_internal.wasm') },
      base = { baseOptions: { modelAssetBuffer: b, delegate: 'CPU' }, runningMode: 'VIDEO' };
    return kind === 'hand'
      ? V.HandLandmarker.createFromOptions(fs, {
          ...base,
          numHands: 2,
          minHandDetectionConfidence: 0.55,
          minTrackingConfidence: 0.5,
        })
      : V.PoseLandmarker.createFromOptions(fs, {
          ...base,
          numPoses: 1,
          minPoseDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });
  })().catch((e) => {
    delete got[kind];
    throw e;
  }));
let last = 0;
export const stamp = () => (last = Math.max(last + 1, performance.now()));
