import { headingSDF } from './sdf.js'
import { quad, sim, field, paper } from './shaders.js'

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = t => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t

// Eight sheets take you from one section's paper to the next.
const M = 8
const PILE = `fdfcff ffd9e4 ffa9b8 ff6f6f f43d3d b81f4e 6d1650 3a1250
1c0d3f 2a1c86 2f3fd6 2f7bf2 4fb3f5 8adcf0 b5f0e2 cdf7dc
e4fbdc d5f59a f3ee5a ffd23a ffab33 ff7d3c ff5c5c ff6f93
ff9fc0 f06bb5 c944b8 8f34b8 5a2ba8 35218a 1f1a66 141448
0d1038 123a6b 0f6b8c 13a39a 4fcf8f a5e86a e3f260 fff06a
ffe14a ffb52e ff8128 f5502f cf2a4a 8e1c5c 541553 2a0f42 1c0d3f`.split(/\s+/)
const INK = ['#1c0d3f', '#f3fff6', '#1c0d3f', '#1c0d3f', '#fbffe0', '#1c0d3f'], JUMP = [6, 6, 13, 6, 6, 6]

const canvas = $('#gl'), gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })
if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) { document.documentElement.classList.add('nocanvas'); throw Error('no webgl2') }
const prog = f => {
  const p = gl.createProgram()
  for (const [t, s] of [[gl.VERTEX_SHADER, quad], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x) }
  gl.bindAttribLocation(p, 0, 'q'); gl.linkProgram(p); const u = {}
  return { p, u: n => u[n] ??= gl.getUniformLocation(p, n) }
}
const pSim = prog(sim), pField = prog(field), pPaper = prog(paper)
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
const texture = (iw, w, h, fmt, type, data, filter = gl.LINEAR) => {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, iw, w, h, 0, fmt, type, data)
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter)
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
  return t
}
const target = (w, h) => { const t = texture(gl.RGBA16F, w, h, gl.RGBA, gl.HALF_FLOAT, null), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h } }
const drop = x => { if (x) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f) } }
const bind = (i, t, loc) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, i) }
const pal = (() => { const d = new Uint8Array(64 * 4); for (let i = 0; i < 64; i++) { const n = parseInt(PILE[Math.min(i, PILE.length - 1)], 16); d.set([n >> 16, n >> 8 & 255, n & 255, 255], i * 4) } return texture(gl.RGBA8, 64, 1, gl.RGBA, gl.UNSIGNED_BYTE, d, gl.NEAREST) })()

// ---------- page ----------
const secs = $$('.s'), heads = secs.map(s => s.querySelector('h1,h2')), bodies = secs.map(s => s.querySelector('.body')), stages = secs.map(s => s.querySelector('.stage'))
let W = 0, H = 0, dpr = 1, q = 1, tops = [], cuts = [], A, B, F
function buffers() {
  canvas.width = Math.round(W * dpr * q); canvas.height = Math.round(H * dpr * q); drop(F); F = target(canvas.width >> 1, canvas.height >> 1)
}
function resize(force) {
  const w = innerWidth, h = canvas.clientHeight
  tops = secs.map(s => s.getBoundingClientRect().top + scrollY)
  if (!force && w == W && h == H) return
  const wide = w != W; W = w; H = h; dpr = Math.min(devicePixelRatio, W < 820 ? 2 : 1.5); buffers()
  if (wide || force) { drop(A); drop(B); const g = 200, gw = Math.round(g * Math.max(1, W / H)), gh = Math.round(g * Math.max(1, H / W)); A = target(gw, gh); B = target(gw, gh); for (const x of [A, B]) { gl.bindFramebuffer(gl.FRAMEBUFFER, x.f); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT) } }
  cuts.forEach(c => gl.deleteTexture(c.t))
  cuts = heads.map(el => { const c = headingSDF(el, Math.min(1, dpr * .75)); c.t = texture(gl.R16F, c.W, c.H, gl.RED, gl.FLOAT, c.sd); delete c.sd; return c })
}
function phase() { let f = 0; const h = innerHeight; for (let i = 1; i < tops.length; i++) f += clamp((scrollY - (tops[i] - h * .94)) / (h * .935)); return f }

// ---------- hand ----------
const hand = { x: 0, y: 0, px: 0, py: 0, on: false, last: -9, f: 0 }; let now = 0, punch = null, hover = 0, hoverTo = 0
const move = (x, y) => { if (!hand.on) { hand.px = x; hand.py = y } hand.x = x; hand.y = y; hand.on = true; hand.last = now }
addEventListener('pointermove', e => { if (e.pointerType != 'touch') move(e.clientX, e.clientY) })
document.documentElement.addEventListener('pointerleave', () => hand.on = false)
addEventListener('touchstart', e => { hand.on = false; move(e.touches[0].clientX, e.touches[0].clientY) }, { passive: true })
addEventListener('touchmove', e => move(e.touches[0].clientX, e.touches[0].clientY), { passive: true })
addEventListener('touchend', () => hand.on = false)
addEventListener('pointerdown', e => punch = { x: e.clientX, y: e.clientY, t: .07 })
$$('[data-enter]').forEach(a => a.addEventListener('click', e => { if (a.getAttribute('href') == '#') e.preventDefault() })) // set the real address in index.html
$('.huge').addEventListener('pointerenter', () => hoverTo = 1); $('.huge').addEventListener('pointerleave', () => hoverTo = 0)

const boxes = new Float32Array(16)
const toBox = (r, dy, o, on = true) => { const s = 2 / H; boxes[o] = (r.left + r.width / 2 - W / 2) * s; boxes[o + 1] = (r.top - dy + r.height / 2 - H / 2) * s; boxes[o + 2] = on ? r.width / 2 * s : 0; boxes[o + 3] = r.height / 2 * s }
let f = 0, prev = 0, avg = 0, n = 0, ink = -1
function frame(ms) {
  requestAnimationFrame(frame)
  const raw = (ms - prev) / 1000, dt = clamp(raw, .001, .034); prev = ms; now += dt; avg = L(avg, Math.min(raw, .1), .04)
  f = L(f, phase(), 1 - Math.exp(-dt * 6)); if (Math.abs(f - Math.round(f)) < 5e-4) f = Math.round(f)
  const i = Math.min(5, Math.floor(f)), j = Math.min(5, i + 1), p = f - i
  hover = L(hover, hoverTo, 1 - Math.exp(-dt * 7))

  bodies.forEach((b, k) => {
    const o = 1 - smooth(clamp((Math.abs(f - k) - .02) / .16)); b.style.opacity = o; b.style.visibility = o < .02 ? 'hidden' : 'visible'
    if (stages[k] && o > 0) b.style.translate = `0 ${-stages[k].getBoundingClientRect().top}px` // hold still while the paper moves
  })
  const list = bodies[4]; if (i >= 3) { const y = 80 - list.getBoundingClientRect().top | 0; list.style.maskImage = y > 0 ? `linear-gradient(transparent ${y}px, #000 ${y + 34}px)` : 'none' }
  const near = Math.round(f); if (near != ink) { ink = near; const r = document.documentElement.style; r.setProperty('--ink', INK[near]); r.setProperty('--sheet', '#' + PILE[near * M]); r.color = INK[near] }

  if (!calm && now - hand.last > 3) { // nobody here: a slow thumb goes round
    const c = now * .55; hand.x = W * (.5 + .4 * Math.sin(c * 1.3)); hand.y = H * (.5 + .36 * Math.cos(c)); if (!hand.on) { hand.px = hand.x; hand.py = hand.y } hand.on = true }
  hand.f = L(hand.f, hand.on ? 1 : 0, 1 - Math.exp(-dt * 9))

  // press the pile
  const ax = W / H, sx = x => x / W * ax, sy = y => 1 - y / H, steps = 6
  gl.useProgram(pSim.p); gl.viewport(0, 0, A.w, A.h)
  gl.uniform2f(pSim.u('uAsp'), ax, 1); gl.uniform1f(pSim.u('uDt'), dt / steps); gl.uniform1f(pSim.u('uHand'), hand.f); gl.uniform1f(pSim.u('uRad'), W < 820 ? .07 : .095)
  for (let s = 0; s < steps; s++) {
    const a = s / steps, b = (s + 1) / steps
    gl.uniform2f(pSim.u('uA'), sx(L(hand.px, hand.x, a)), sy(L(hand.py, hand.y, a))); gl.uniform2f(pSim.u('uB'), sx(L(hand.px, hand.x, b)), sy(L(hand.py, hand.y, b)))
    gl.uniform4f(pSim.u('uPunch'), punch ? sx(punch.x) : 0, punch ? sy(punch.y) : 0, punch ? 1 : 0, 0)
    bind(0, A.t, pSim.u('uC')); gl.bindFramebuffer(gl.FRAMEBUFFER, B.f); gl.drawArrays(gl.TRIANGLES, 0, 3);[A, B] = [B, A]
  }
  if (punch && (punch.t -= dt) < 0) punch = null
  hand.px = hand.x; hand.py = hand.y

  const at = k => { const r = heads[k].getBoundingClientRect(), dy = stages[k] ? stages[k].getBoundingClientRect().top : 0; 
    if (k == 5) { const m = bodies[5].getBoundingClientRect(), t = m.top - (parseFloat(bodies[5].style.translate.split(' ')[1]) || 0); return { r, dy, u: { left: Math.min(r.left, m.left), width: Math.max(r.width, m.width), top: r.top, height: t + m.height - r.top } } } // one clean island at the end
    return { r, dy } }
  const a = at(i), b = at(j), ba = bodies[i].getBoundingClientRect(), bb = bodies[j].getBoundingClientRect(), off = k => stages[k] ? (parseFloat(bodies[k].style.translate.split(' ')[1]) || 0) + stages[k].getBoundingClientRect().top : 0
  toBox(a.u || a.r, a.dy, 0); toBox(ba, off(i), 4); toBox(b.u || b.r, b.dy, 8); toBox(bb, off(j), 12)

  gl.useProgram(pField.p); gl.bindFramebuffer(gl.FRAMEBUFFER, F.f); gl.viewport(0, 0, F.w, F.h)
  gl.uniform2f(pField.u('uRes'), W, H); gl.uniform1f(pField.u('uT'), calm ? 0 : now); gl.uniform1f(pField.u('uP'), p); gl.uniform1i(pField.u('uI'), i); gl.uniform1f(pField.u('uM'), M); gl.uniform1f(pField.u('uHover'), hover)
  gl.uniform4fv(pField.u('uBox'), boxes); bind(0, A.t, pField.u('uC')); gl.drawArrays(gl.TRIANGLES, 0, 3)

  gl.useProgram(pPaper.p); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height)
  gl.uniform2f(pPaper.u('uRes'), W, H); gl.uniform1f(pPaper.u('uBase'), i * M); gl.uniform1f(pPaper.u('uDpr'), dpr * q)
  bind(0, F.t, pPaper.u('uF')); bind(1, pal, pPaper.u('uPal'))
  const cut = (k, e, open, R, C, S, unit) => { const c = cuts[k]; bind(unit, c.t, pPaper.u(S)); gl.uniform4f(pPaper.u(R), e.r.left - c.pad, e.r.top - e.dy - c.pad, c.w, c.h); gl.uniform3f(pPaper.u(C), open, JUMP[k], c.font * .024) }
  cut(i, a, 1 - smooth(clamp(p / .3)), 'uRA', 'uCA', 'uSA', 2); cut(j, b, j == i ? 0 : smooth(clamp((p - .72) / .28)), 'uRB', 'uCB', 'uSB', 3)
  gl.drawArrays(gl.TRIANGLES, 0, 3)

  if (++n % 60 == 0 && n > 100 && avg > .023 && q > .6) { q -= .12; buffers() } // stay fluid on slower machines
}
Promise.all([document.fonts.load('400 100px "Dela Gothic One"', 'Which'), document.fonts.load('500 20px "Onest Variable"')]).finally(() => {
  resize(true); f = phase(); new ResizeObserver(() => resize()).observe(document.body); addEventListener('resize', () => resize())
  window.__t = { phase, jump: () => f = phase(), info: () => ({ ms: +(avg * 1000).toFixed(1), q: +q.toFixed(2), f: +f.toFixed(2), gl: gl.getError(), over: document.documentElement.scrollWidth - innerWidth }) }
  requestAnimationFrame(t => { prev = t; frame(t) })
})
