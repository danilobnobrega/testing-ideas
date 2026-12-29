// Plucked strings, synthesised once per note (Karplus-Strong) and replayed.
let ctx, out, notes = [], on = false, last = 0
const HZ = [98, 110, 130.8, 146.8, 164.8, 196, 220, 261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3, 784]
function pluckBuffer(f) {
  const sr = ctx.sampleRate, n = sr * 2.4 | 0, b = ctx.createBuffer(1, n, sr), d = b.getChannelData(0), p = Math.round(sr / f)
  let lp = 0
  for (let i = 0; i < p; i++) { lp += ((Math.random() * 2 - 1) - lp) * .45; d[i] = lp }
  for (let i = p; i < n; i++) d[i] = (d[i - p] + d[i - p + 1 > 0 ? i - p + 1 : 0]) * .5 * .9965
  for (let i = 0; i < 2000; i++) d[n - 1 - i] *= i / 2000
  return b
}
export async function toggle() {
  if (!ctx) {
    ctx = new AudioContext()
    const comp = ctx.createDynamicsCompressor(), wet = ctx.createGain(), rev = ctx.createConvolver(), n = ctx.sampleRate * 1.8 | 0
    const ir = ctx.createBuffer(2, n, ctx.sampleRate)
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) }
    rev.buffer = ir; out = ctx.createGain(); out.gain.value = .55; wet.gain.value = .22
    out.connect(comp); out.connect(rev).connect(wet).connect(comp); comp.connect(ctx.destination)
    notes = HZ.map(pluckBuffer)
  }
  on = !on
  if (on) await ctx.resume(); else await ctx.suspend()
  if (on) [2, 5, 8, 11].forEach((k, i) => play(k, .5, 0, i * .09))
  return on
}
function play(k, v, pan, delay = 0) {
  const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner()
  s.buffer = notes[k]; g.gain.value = v; p.pan.value = pan
  s.connect(g).connect(p).connect(out); s.start(ctx.currentTime + delay)
}
// tone 0 (long, low) .. 1 (short, high)
export function pluck(tone, force, pan) {
  if (!on || !ctx) return
  const now = ctx.currentTime; if (now - last < .034) return; last = now
  play(Math.max(0, Math.min(15, Math.round(tone * 15))), .12 + .5 * force, Math.max(-.8, Math.min(.8, pan)))
}
