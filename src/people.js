// One body, all the variants inside it. The shader hides the pieces a person isn't wearing.
// part: 0 torso 1 head 2 leg 3 arm   slot: 0 top 1 bottom 2 skin 3 hair 4 shoes   only: 0 always 1-5 hair style 6 bag 7 long coat
export function buildPerson() {
  const v = [], idx = []
  const lathe = (rings, n, { x = 0, z = 0, sx = 1, sz = 1, part, slot, only = 0, side = 0 }) => {
    const b = v.length / 10
    rings.forEach(([y, r], i) => {
      const a = rings[Math.max(0, i - 1)], c = rings[Math.min(rings.length - 1, i + 1)], sl = (a[1] - c[1]) / ((c[0] - a[0]) || 1)
      for (let k = 0; k < n; k++) {
        const t = k / n * Math.PI * 2, cx = Math.cos(t), cz = Math.sin(t), l = Math.hypot(cx, sl, cz)
        v.push(x + cx * r * sx, y, z + cz * r * sz, cx / l, sl / l, cz / l, part, slot, only, side)
        if (i) { const p = b + (i - 1) * n + k, q = b + (i - 1) * n + (k + 1) % n; idx.push(p, p + n, q, q, p + n, q + n) }
      }
    })
  }
  const ball = (cx, cy, cz, rx, ry, rz, o, n = 8, m = 5) => {
    const b = v.length / 10
    for (let i = 0; i <= m; i++) for (let k = 0; k < n; k++) {
      const p = i / m * Math.PI, t = k / n * Math.PI * 2, s = Math.sin(p) || .001, a = [Math.cos(t) * s, -Math.cos(p), Math.sin(t) * s]
      const nn = [a[0] / rx, a[1] / ry, a[2] / rz], l = Math.hypot(...nn)
      v.push(cx + a[0] * rx, cy + a[1] * ry, cz + a[2] * rz, nn[0] / l, nn[1] / l, nn[2] / l, o.part, o.slot, o.only || 0, o.side || 0)
      if (i) { const q = b + (i - 1) * n + k, w = b + (i - 1) * n + (k + 1) % n; idx.push(q, q + n, w, w, q + n, w + n) }
    }
  }
  lathe([[.76, .001], [.77, .15], [.95, .16], [1.22, .195], [1.38, .185], [1.46, .1], [1.48, .001]], 9, { sx: 1.12, sz: .74, part: 0, slot: 0 })
  lathe([[.44, .27], [.62, .235], [.9, .18]], 9, { sx: 1.08, sz: .85, part: 0, slot: 0, only: 7 })
  lathe([[1.42, .055], [1.56, .05]], 6, { part: 0, slot: 2 })
  ball(0, 1.63, .01, .115, .145, .125, { part: 1, slot: 2 }, 9, 6)
  ball(0, 1.672, -.026, .13, .132, .127, { part: 1, slot: 3, only: 1 })
  ball(0, 1.675, -.026, .134, .134, .13, { part: 1, slot: 3, only: 2 }); ball(0, 1.5, -.085, .135, .2, .07, { part: 1, slot: 3, only: 2 })
  ball(0, 1.7, -.012, .137, .125, .14, { part: 1, slot: 1, only: 3 }); ball(0, 1.84, -.012, .04, .04, .04, { part: 1, slot: 0, only: 3 }, 6, 4)
  ball(0, 1.672, -.026, .128, .13, .126, { part: 1, slot: 3, only: 4 }); ball(0, 1.83, -.05, .065, .06, .065, { part: 1, slot: 3, only: 4 }, 7, 4)
  ball(0, 1.655, -.032, .145, .165, .135, { part: 1, slot: 1, only: 5 }); ball(0, 1.47, -.01, .165, .12, .14, { part: 1, slot: 1, only: 5 })
  ball(0, 1.17, -.2, .15, .215, .1, { part: 0, slot: 1, only: 6 })
  for (const s of [-1, 1]) {
    lathe([[.88, .085], [.66, .085], [.47, .068], [.28, .064], [.07, .054]].reverse(), 6, { x: s * .095, part: 2, slot: 1, side: s })
    ball(s * .095, .05, .045, .062, .055, .13, { part: 2, slot: 4, side: s }, 6, 4)
    lathe([[1.4, .06], [1.26, .062], [1.1, .054], [.88, .045]].reverse(), 6, { x: s * .245, part: 3, slot: 0, side: s })
    ball(s * .245, .84, 0, .045, .06, .045, { part: 3, slot: 2, side: s }, 6, 4)
  }
  return { v: new Float32Array(v), i: new Uint16Array(idx) }
}
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
// 0-9 clothes, 10-15 skin, 16-20 hair, 21 the yellow coat
export const COLORS = ['#ffffff', '#24307d', '#e8432f', '#f789b3', '#2f6df0', '#0d7f5c', '#f1e9dc', '#7a45ea', '#211d33', '#ff8a3c',
  '#f6d2b8', '#e5b08a', '#c98a5e', '#9c6240', '#6e412b', '#4a2b1f', '#17131a', '#2f1e18', '#5b3823', '#9b4a26', '#8f8a94', '#ffd400'].flatMap(hex)
export { hex }
