// Short signal tones. Browsers allow sound only after the first tap
let A = null;
export function tone() {
  if (A) {
    if (A.c.state !== 'running') A.c.resume();
    return A;
  }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return null;
  const c = new C(),
    out = c.createGain();
  out.gain.value = 0.7;
  out.connect(c.destination);
  return (A = { c, out });
}
