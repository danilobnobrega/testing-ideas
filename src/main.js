import * as THREE from 'three'
import { build } from './shapes.js'
import { simV, simF, furV, furF } from './shaders.js'

const canvas = document.querySelector('#gl')
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const coarse = matchMedia('(pointer: coarse)').matches
const SIDE = coarse || innerWidth < 820 ? 210 : 330, N = SIDE * SIDE, SEG = coarse ? 4 : 6
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t
const smooth = t => t * t * (3 - 2 * t)

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
let dpr = Math.min(devicePixelRatio, coarse ? 1.5 : 1.75)
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .1, 60)
cam.position.z = 14
const body = new THREE.Group(); scene.add(body)

const BG = ['#f7a8c9', '#8ccbff', '#ffcf33', '#86e3b4', '#c9b6ff', '#ff8d4d'].map(c => new THREE.Color(c))
const bg = new THREE.Color()

// ---------- textures ----------
const tex = d => { const t = new THREE.DataTexture(d, SIDE, SIDE, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t }
const perm = new Uint32Array(N).map((_, i) => i)
{ let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = N - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]] } }
let P = [], NR = [], viewW = 1, viewH = 1
function bodies() {
  P.concat(NR).forEach(t => t.dispose()); P = []; NR = []
  for (const s of build(N, viewW * 1.12, viewH * .74)) {
    const p = new Float32Array(N * 4), n = new Float32Array(N * 4)
    for (let i = 0; i < N; i++) { const a = s[perm[i]], j = i * 4; p.set([a[0], a[1], a[2], a[6]], j); n.set([a[3], a[4], a[5], a[7]], j) }
    P.push(tex(p)); NR.push(tex(n))
  }
}

// ---------- fur ----------
const shared = { uPA: { value: null }, uNA: { value: null }, uPB: { value: null }, uNB: { value: null }, uMix: { value: 0 }, uTime: { value: 0 } }
const geo = new THREE.InstancedBufferGeometry()
{ const v = [], ix = []
  for (let i = 0; i <= SEG; i++) { v.push(-1, i / SEG, 0, 1, i / SEG, 0); if (i < SEG) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(ix)
  const id = new Float32Array(N * 2), r = new Float32Array(N)
  for (let i = 0; i < N; i++) { id[i * 2] = i % SIDE; id[i * 2 + 1] = Math.floor(i / SIDE); r[i] = Math.random() }
  geo.setAttribute('aId', new THREE.InstancedBufferAttribute(id, 2)); geo.setAttribute('aR', new THREE.InstancedBufferAttribute(r, 1))
  geo.instanceCount = N }
const fur = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader: furV, fragmentShader: furF, side: THREE.DoubleSide,
  uniforms: { ...shared, uB: { value: null }, uDown: { value: new THREE.Vector3() }, uW: { value: .02 }, uPuff: { value: 0 } },
})
const mesh = new THREE.Mesh(geo, fur); mesh.frustumCulled = false; body.add(mesh)

// ---------- simulation ----------
const rt = () => new THREE.WebGLRenderTarget(SIDE, SIDE, { count: 2, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false })
let A = rt(), B = rt()
const v3 = () => ({ value: new THREE.Vector3() })
const sim = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, vertexShader: simV, fragmentShader: simF, depthTest: false, depthWrite: false,
  uniforms: { ...shared, uB: { value: null }, uV: { value: null }, uDt: { value: 0 }, uRadius: { value: .8 }, uPress: { value: 0 }, uPulseT: { value: -1 }, uRo: v3(), uRd: v3(), uMove: v3(), uInertia: v3(), uPo: v3(), uPd: v3() },
})
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), sim); quad.frustumCulled = false
const simScene = new THREE.Scene(); simScene.add(quad); const flat = new THREE.Camera()

// ---------- pointer ----------
const ptr = { x: 0, y: 0, px: 0, py: 0, live: false, last: -9 }
const at = (x, y) => { ptr.x = x / innerWidth * 2 - 1; ptr.y = 1 - y / innerHeight * 2; if (!ptr.live) { ptr.px = ptr.x; ptr.py = ptr.y } ptr.live = true; ptr.last = now }
let now = 0, pulseAt = -9
addEventListener('pointermove', e => { if (e.pointerType != 'touch') at(e.clientX, e.clientY) })
addEventListener('touchstart', e => { ptr.live = false; at(e.touches[0].clientX, e.touches[0].clientY) }, { passive: true })
addEventListener('touchmove', e => at(e.touches[0].clientX, e.touches[0].clientY), { passive: true })
addEventListener('pointerdown', e => { at(e.clientX, e.clientY); pulse(ptr.x, ptr.y) })
let puff = 0, puffTo = 0
document.querySelectorAll('[data-enter]').forEach(a => {
  a.addEventListener('pointerenter', () => puffTo = a.classList.contains('woven') ? .22 : .4)
  a.addEventListener('pointerleave', () => puffTo = 0)
  a.addEventListener('click', e => { if (a.getAttribute('href') == '#') e.preventDefault() }) // set the real address in index.html
})
const inv = new THREE.Matrix4(), ro = new THREE.Vector3(), rd = new THREE.Vector3(), rp = new THREE.Vector3()
const ray = (x, y, o, d) => { o.copy(cam.position); d.set(x, y, .5).unproject(cam).sub(o).normalize(); o.applyMatrix4(inv); d.transformDirection(inv) }
function pulse(x, y) { ray(x, y, sim.uniforms.uPo.value, sim.uniforms.uPd.value); pulseAt = now }

// ---------- where the body sits, per section ----------
// x,y in screen halves; s = size against the smaller available span; rx,ry = pose; spin
const wide = [
  { x: .48, y: -.01, s: 1.02, rx: .25, ry: 0, spin: .16 }, { x: -.47, y: 0, s: 1.03, rx: -.45, ry: .5, spin: 0 },
  { x: .47, y: 0, s: .98, rx: 0, ry: 0, spin: 0 }, { x: -.47, y: 0, s: 1.0, rx: 0, ry: 0, spin: 0 },
  { x: .7, y: 0, s: 1.12, rx: 0, ry: 0, spin: .3 }, { x: 0, y: -.31, s: 0, rx: 0, ry: 0, spin: 0 }]
const tall = [
  { x: .12, y: .5, s: .92, rx: .25, ry: 0, spin: .16 }, { x: 0, y: .43, s: .84, rx: -.45, ry: .5, spin: 0 },
  { x: 0, y: .43, s: .82, rx: 0, ry: 0, spin: 0 }, { x: 0, y: .43, s: .84, rx: 0, ry: 0, spin: 0 },
  { x: 2.6, y: .1, s: 1, rx: 0, ry: 0, spin: .3 }, { x: 0, y: -.31, s: 0, rx: 0, ry: 0, spin: 0 }]
let pose = wide, unit = 1, spinA = 0
const sections = [...document.querySelectorAll('.s')]; let tops = [], pageH = 1, W = 0, H = 0

function resize(force) {
  const w = innerWidth, h = canvas.clientHeight || innerHeight
  pageH = document.documentElement.scrollHeight - innerHeight
  tops = sections.map(s => s.getBoundingClientRect().top + scrollY)
  if (!force && w == W && Math.abs(h - H) < 130) return
  W = w; H = h
  renderer.setPixelRatio(dpr); renderer.setSize(w, h, false)
  cam.aspect = w / h; cam.updateProjectionMatrix(); cam.updateMatrixWorld()
  viewH = 2 * cam.position.z * Math.tan(cam.fov * Math.PI / 360); viewW = viewH * cam.aspect
  pose = w < 820 ? tall : wide
  unit = w < 820 ? Math.min(viewW, viewH * .5) / 6.4 : Math.min(viewW * .5, viewH) / 6.4
  bodies()
}

// 0..5, resting while a section is being read and moving between them
function phase() {
  const vh = innerHeight, y = scrollY; let f = 0
  for (let i = 1; i < tops.length; i++) {
    const last = i == tops.length - 1, a = tops[i] - vh * (last ? 1.25 : .62), b = last ? Math.min(tops[i] - vh * .15, pageH - 8) : tops[i] + vh * .06
    f += clamp((y - a) / (b - a))
  }
  return f
}

// text dissolves before it reaches the header, or the fur on phones
const copies = sections.slice(0, -1).map(s => s.querySelector('.copy'))
const allCopies = sections.map(s => s.querySelector('.copy'))
function veil() {
  // words only show while the fur is out of their way
  allCopies.forEach((c, i) => { c.style.opacity = 1 - smooth(clamp((Math.abs(f - i) - .05) / .15)) })
  copies.forEach((c, i) => {
    const line = W < 820 && i != 4 ? innerHeight * .47 : 78, y = line - c.getBoundingClientRect().top
    if (y > -60 && y < c.offsetHeight + 60) c.style.maskImage = c.style.webkitMaskImage = `linear-gradient(transparent ${y | 0}px, #000 ${(y | 0) + 44}px)`
    else c.style.maskImage = c.style.webkitMaskImage = y > 0 ? 'linear-gradient(transparent, transparent)' : 'none'
  })
}

let f = 0, lastScroll = scrollY, lag = 0, prev = performance.now(), slow = 0, frames = 0
const tmp = new THREE.Vector3(), q = new THREE.Quaternion()
function frame(ms) {
  requestAnimationFrame(frame)
  const raw = (ms - prev) / 1000; prev = ms
  const dt = clamp(raw, .001, .033); now += dt
  veil()
  f = lerp(f, phase(), 1 - Math.exp(-dt * 7))
  const i = Math.min(4, Math.floor(f)), k = clamp(f - i), e = smooth(k), a = pose[i], b = pose[i + 1]

  bg.lerpColors(BG[i], BG[i + 1], e); renderer.setClearColor(bg, 1)
  spinA += dt * lerp(a.spin, b.spin, e) * (calm ? 0 : 1)
  const sway = calm || i + k > 4.5 ? 0 : 1, rest = 1 - smooth(clamp(f - 4))
  body.position.set(lerp(a.x, b.x, e) * viewW / 2, lerp(a.y, b.y, e) * viewH / 2, 0)
  body.scale.setScalar(lerp(a.s * unit || 1, b.s * unit || 1, e))
  // a full turn is only kept while the shape can take it, then unwound before the carpet
  const turn = Math.atan2(Math.sin(spinA), Math.cos(spinA))
  body.rotation.set(
    (lerp(a.rx, b.rx, e) + Math.sin(now * .6) * .07 * sway) * rest - ptr.y * .1 * rest,
    lerp(a.ry, b.ry, e) * rest + (turn * (f < 1 ? 1 - smooth(clamp(f)) : f > 3 ? smooth(clamp(f - 3)) * rest : 0)) + Math.sin(now * .45) * .22 * sway * rest + ptr.x * .16 * rest,
    Math.sin(now * .37) * .05 * sway * rest)
  body.updateMatrixWorld(); inv.copy(body.matrixWorld).invert()

  const u = sim.uniforms, s = body.scale.x
  shared.uPA.value = P[i]; shared.uNA.value = NR[i]; shared.uPB.value = P[i + 1]; shared.uNB.value = NR[i + 1]
  shared.uMix.value = k; shared.uTime.value = calm ? 0 : now

  // nobody touching: an invisible hand strokes it now and then
  if (!calm && now - ptr.last > 4) {
    const cx = body.position.x / viewW * 2, cy = body.position.y / viewH * 2, g = now * 1.5
    ptr.x = cx + Math.sin(g) * 2.4 * s / viewW * 2; ptr.y = cy + Math.sin(g * .63 + 1) * 1.7 * s / viewH * 2
    if (ptr.live) { ptr.px = ptr.x; ptr.py = ptr.y; ptr.live = false }
  }
  const mx = (ptr.x - ptr.px) * viewW / 2 / s, my = (ptr.y - ptr.py) * viewH / 2 / s
  ptr.px = ptr.x; ptr.py = ptr.y
  ray(ptr.x, ptr.y, ro, rd); u.uRo.value.copy(ro); u.uRd.value.copy(rd)
  tmp.set(mx, my, 0).divideScalar(dt); if (tmp.length() > 22) tmp.setLength(22)
  q.copy(body.quaternion).invert()
  u.uMove.value.copy(tmp).applyQuaternion(q).multiplyScalar(7)
  u.uPress.value = 7
  u.uRadius.value = i + k > 4.6 ? .95 : .72
  const sv = (scrollY - lastScroll) / dt / innerHeight; lastScroll = scrollY
  lag = lerp(lag, calm ? 0 : clamp(sv, -5, 5), 1 - Math.exp(-dt * 12))
  u.uInertia.value.set(0, -lag * 5, 0).applyQuaternion(q)
  u.uPulseT.value = now - pulseAt < 3 ? now - pulseAt : -1
  u.uDt.value = dt
  u.uB.value = A.textures[0]; u.uV.value = A.textures[1]
  renderer.setRenderTarget(B); renderer.render(simScene, flat); renderer.setRenderTarget(null);[A, B] = [B, A]

  puff = lerp(puff, puffTo, 1 - Math.exp(-dt * 8))
  fur.uniforms.uB.value = A.textures[0]; fur.uniforms.uPuff.value = puff
  fur.uniforms.uDown.value.set(0, -1, 0).applyQuaternion(q)
  const area = lerp(1, Math.sqrt(viewW * viewH * .8 / 62), smooth(clamp(f - 4)))
  fur.uniforms.uW.value = .0135 * Math.sqrt(108900 / geo.instanceCount) * area * s
  renderer.render(scene, cam)

  // keep it fluid on weaker machines: fewer, thicker strands
  if (++frames > 40 && raw < .2) {
    slow = lerp(slow, raw, .04)
    if (frames % 50 == 0 && slow > .024 && !window.__still) {
      if (dpr > 1) { dpr = Math.max(1, dpr - .3); renderer.setPixelRatio(dpr) }
      else if (geo.instanceCount > N * .4) geo.instanceCount = Math.floor(geo.instanceCount * .8)
    }
  }
}

document.fonts.load('700 100px "Familjen Grotesk Variable"', 'Enter').finally(() => {
  resize(true); f = phase()
  addEventListener('resize', () => resize()); new ResizeObserver(() => resize()).observe(document.body)
  window.__fur = { phase, jump: () => { f = phase() }, info: () => ({ slow, dpr, n: geo.instanceCount, f }) }
  requestAnimationFrame(t => { prev = t; frame(t); document.documentElement.classList.add('ready') })
})
