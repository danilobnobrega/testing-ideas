// Each body is a cloud of fur roots: position, normal, colour, fur length.
// Roots are drawn evenly over the surface and then ordered in space, so that
// strand i sits in a similar place on every body and morphs travel sensibly.
import { Vector3 as V, Color } from 'three'
const { PI, sin, cos, abs, floor, sqrt, hypot } = Math, TAU = PI * 2

const pack = h => { const c = new Color().setHex(h, ''); return floor(c.r * 255 + .5) * 65536 + floor(c.g * 255 + .5) * 256 + floor(c.b * 255 + .5) }
const du = new V(), dv = new V(), nn = new V()

function sample(N, surf, paint, len) {
  // surf(u,v,p,c): p = point, c = the centre it bulges away from
  const p = new V(), pu = new V(), pv = new V(), c = new V(), e = 1e-3
  const jac = (u, v) => {
    surf(u, v, p, c); surf(u + e, v, pu, nn); surf(u, v + e, pv, nn)
    du.subVectors(pu, p); dv.subVectors(pv, p); nn.crossVectors(du, dv)
    return nn.length()
  }
  let max = 0
  for (let i = 0; i < 1500; i++) max = Math.max(max, jac((i * .754877) % 1, (i * .569840) % 1))
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const out = []
  for (let i = 1; out.length < N && i < N * 40; i++) {
    const u = (i * .7548776662466927) % 1, v = (i * .5698402909980532) % 1, w = rnd()
    const j = jac(u, v)
    if (j < w * max) continue
    nn.normalize()
    if (nn.dot(du.subVectors(p, c)) < 0) nn.negate()
    out.push([p.x, p.y, p.z, nn.x, nn.y, nn.z, paint(u, v, p, nn), len])
  }
  return out
}

function order(a) {
  const n = a.length, k = Math.ceil(sqrt(n))
  a.sort((p, q) => p[0] - q[0])
  let r = []
  for (let i = 0; i < n; i += k) r = r.concat(a.slice(i, i + k).sort((p, q) => p[1] - q[1]))
  return r
}

const P = Object.fromEntries(Object.entries({
  red: 0xf0301f, wine: 0x7a0c2e, cream: 0xffdfc4, cobalt: 0x1c33e6, white: 0xf6f8ff, coral: 0xff5a3c,
  green: 0x0a6b45, pink: 0xff5fa8, purple: 0x5422d8, orange: 0xff7a1a, navy: 0x1a1560, teal: 0x0aa39a,
  rose: 0xffb5d4, plum: 0x5c0f3c, black: 0x241326,
}).map(([k, v]) => [k, pack(v)]))

const ball = (u, v, p, c) => {
  const a = u * TAU, y = 1 - 2 * v, r = sqrt(Math.max(0, 1 - y * y))
  const b = 2.25
  p.set(cos(a) * r * b, y * b, sin(a) * r * b); c.set(0, 0, 0)
}
const torus = (u, v, p, c) => {
  const a = u * TAU, b = v * TAU, R = 1.75, r = .82
  c.set(cos(a) * R, sin(a) * R, 0)
  p.set(cos(a) * (R + r * cos(b)), sin(a) * (R + r * cos(b)), r * sin(b))
}
// tube around any centre line
const tube = (line, r, turns = 0) => {
  const a = new V(), b = new V(), t = new V(), s = new V(), n = new V()
  return (u, v, p, c) => {
    line(u, a); line(u + 1e-3, b); t.subVectors(b, a).normalize()
    s.set(0, 0, 1).cross(t).normalize(); n.crossVectors(t, s)
    const q = (v + u * turns) * TAU
    c.copy(a); p.copy(a).addScaledVector(s, cos(q) * r).addScaledVector(n, sin(q) * r)
  }
}
const knot = (u, o) => { const t = u * TAU; o.set(sin(t) + 2 * sin(2 * t), cos(t) - 2 * cos(2 * t), -1.25 * sin(3 * t)).multiplyScalar(.78) }
const spring = (u, o) => { const t = u * TAU * 3.25; o.set(cos(t) * 1.15, (u - .5) * 6.6, sin(t) * 1.15) }

const BALLS = [
  [0, .1, .3, 1.12], [-1.55, 1.05, 0, .72], [1.5, 1.2, -.1, .8], [-1.45, -.95, .1, .86], [1.55, -.75, .3, .74],
  [.1, 1.95, .1, .62], [.35, -1.75, .2, .7], [-2.6, .1, .1, .46], [2.55, .3, .2, .42], [-.75, -2.35, .5, .4], [2.3, -1.85, 0, .46], [-1.15, 2.2, .2, .36],
]
const DRESS = [
  (a, b, n) => sin(b * 13) > 0 ? P.cobalt : P.white,
  () => P.coral,
  (a, b, n) => sin(a * 6) > 0 ? P.pink : P.wine,
  (a, b, n) => sin(a * 7) * sin(b * 9) > .28 ? P.white : P.teal,
  (a, b, n) => sin(a * 4 + b * 7) > 0 ? P.black : P.cream,
  () => P.purple,
  (a, b, n) => n.y > .1 ? P.red : P.rose,
  () => P.green, () => P.cobalt, () => P.pink,
  (a, b) => sin(b * 9) > 0 ? P.orange : P.red, () => P.teal,
]
function flock(N) {
  const tot = BALLS.reduce((s, b) => s + b[3] ** 2, 0), out = []
  BALLS.forEach(([x, y, z, r], i) => {
    const n = i == BALLS.length - 1 ? N - out.length : floor(N * r * r / tot)
    const s = (u, v, p, c) => { const a = u * TAU, h = 1 - 2 * v, q = sqrt(Math.max(0, 1 - h * h)); c.set(x, y, z); p.set(x + cos(a) * q * r, y + h * r, z + sin(a) * q * r) }
    out.push(...sample(n, s, (u, v, p, m) => DRESS[i](Math.atan2(m.z, m.x), Math.asin(m.y), m), .2 + r * .24))
  })
  return out
}

function carpet(N, w, h) {
  // the word is part of the fur itself
  const cv = document.createElement('canvas'), W = cv.width = 1024, H = cv.height = Math.round(1024 * h / w)
  const g = cv.getContext('2d', { willReadFrequently: true })
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.textAlign = 'center'; g.lineJoin = 'round'
  g.font = '700 100px "Familjen Grotesk Variable"'
  const fs = Math.min(100 * W * .74 / g.measureText('Enter').width, H * .82)
  g.font = `700 ${fs}px "Familjen Grotesk Variable"`; g.lineWidth = fs * .008
  const m = g.measureText('Enter'), y = H * .47 + m.actualBoundingBoxAscent / 2
  g.fillText('Enter', W / 2, y); g.strokeText('Enter', W / 2, y)
  const d = g.getImageData(0, 0, W, H).data
  return sample(N, (u, v, p, c) => { p.set((u - .5) * w, (.5 - v) * h, 0); c.set(p.x, p.y, -1) },
    (u, v) => d[(Math.min(H - 1, floor(v * H)) * W + Math.min(W - 1, floor(u * W))) * 4 + 3] > 100 ? P.rose : P.plum, Math.max(.135, Math.min(.38, w * .03)))
}

export function build(N, carpetW, carpetH) {
  return [
    sample(N, ball, (u, v, p) => { const k = sin(u * TAU * 3 + (v - .5) * 9); return k > .35 ? P.cream : k < -.72 ? P.wine : P.red }, .78),
    sample(N, torus, (u, v) => (u * 14 + sin(v * TAU) * .35 + 9) % 1 > .5 ? P.cobalt : P.white, .4),
    flock(N),
    sample(N, tube(knot, .5), u => (u * 18) % 1 > .5 ? P.green : P.pink, .34),
    sample(N, tube(spring, .5), (u, v) => (v * 2 + u * 9) % 1 > .5 ? P.purple : P.orange, .36),
    carpet(N, carpetW, carpetH),
  ].map(a => { while (a.length < N) a.push(a[a.length >> 1]); return order(a) })
}
