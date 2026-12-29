// Six string figures. Every curve you see is made only of straight threads.
// fig(i, o, S): fills o with both ends of thread i in px (z = lift), and its colour.
export const N = 600
const { sin, cos, PI, min, max, sqrt, floor } = Math, TAU = PI * 2
const hex = h => [h >> 16 & 255, h >> 8 & 255, h & 255].map(v => v / 255)
const C = { butter: hex(0xffd978), coral: hex(0xff6a49), sky: hex(0x8fd0ff), ivory: hex(0xfff3d9), rose: hex(0xffa9bd), lime: hex(0xc6e85a) }
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const put = (o, ax, ay, az, bx, by, bz, c) => { o.ax = ax; o.ay = ay; o.az = az; o.bx = bx; o.by = by; o.bz = bz; o.c = c }
const L = (a, b, t) => a + (b - a) * t

// chords that wrap an ellipse and leave its middle open
function halo(i, o, { W, H, t, m }) {
  const k = i % 3, n = N / 3, u = floor(i / 3) / n * TAU + t * [.05, -.035, .022][k]
  const d = [1.62, 1.9, 1.36][k] * (m ? .82 : 1) + sin(t * .3 + k) * .05
  const a = W * (m ? .86 : .6) * [1, 1.1, .94][k], b = H * (m ? .56 : .66) * [1, 1.06, .92][k], x = W / 2, y = H / 2
  put(o, x + cos(u) * a, y + sin(u) * b, k, x + cos(u + d) * a, y + sin(u + d) * b, k + 1, [C.butter, C.coral, C.sky][k])
}
// two sails stitched between the top edge and a leaning line
function sail(i, o, { W, H, t, m }) {
  const k = i % 2, s = floor(i / 2) / (N / 2 - 1), w = sin(t * .4 + s * 3 + k) * W * .008
  const h = m ? .56 : 1.04, foot = m ? [.12, .5] : [.56, .8]
  put(o, L(-.06, 1.06, s) * W + w, -14, k * 2, L(1.03, foot[k], s) * W, L(-.02, h, s) * H + w, k * 2, k ? mixc(C.rose, C.coral, s) : mixc(C.butter, C.lime, s))
}
// a hyperboloid lying on its side, slowly rolling
function waist(i, o, { W, H, t, m }) {
  const k = i % 2, u = floor(i / 2) / (N / 2) * TAU + t * .11, tw = (k ? 1 : -1) * (m ? 2.78 : 2.93)
  const cy = H * (m ? .5 : .53), R = H * (m ? .25 : .4), D = 900, x = W * (m ? .62 : .56)
  const pr = (a, sx) => { const z = sin(a) * R, p = D / (D + z); return [W / 2 + sx * x * (1 + (p - 1) * .35), cy + cos(a) * R * p, z] }
  const A = pr(u, -1), B = pr(u + tw, 1)
  put(o, A[0], A[1], 2 - A[2] / R * 2, B[0], B[1], 2 - B[2] / R * 2, k ? C.sky : mixc(C.lime, C.butter, .5 + .5 * sin(u)))
}
// frames inside frames, each one resting on the sides of the last
function whirl(i, o, { W, H, t, m }) {
  const k = floor(i / 4), e = i % 4, n = N / 4
  const f = m ? .0125 : .0042, w = m ? W * .6 : W * .56, h = m ? W * .6 : H * .62, cx = W / 2, cy = m ? H * .32 : H / 2
  // one pursuit step is a turn by atan(f/(1-f)) and a shrink, on a unit square
  const turn = Math.atan(f / (1 - f)) * k * (1 + .12 * sin(t * .25)) , sc = Math.pow(sqrt(1 - 2 * f + 2 * f * f), k)
  const p = j => { const a = turn + PI / 4 + j * PI / 2; return [cx + cos(a) * w * 1.4142 * sc, cy + sin(a) * h * 1.4142 * sc] }
  const A = p(e), B = p(e + 1), q = k / n
  put(o, A[0], A[1], 3 - q * 3, B[0], B[1], 3 - q * 3, q < .5 ? mixc(C.coral, C.rose, q * 2) : mixc(C.rose, C.ivory, q * 2 - 1))
}
// bundles that rule the page between one group of factors and the next
const RULE = [C.butter, C.coral, C.sky, C.rose, C.lime, C.ivory, C.coral, C.butter]
function rules(i, o, { W, t, rows }) {
  const g = i % 8, s = floor(i / 8) / (N / 8 - 1) - .5, y = rows[g] || 0, w = sin(t * .35 + g) * .12
  const flip = g % 2 ? 1 : -1
  put(o, -20, y + s * (flip > 0 ? 9 : 44), 1, W + 20, y + s * (flip > 0 ? 44 : 9) * (1 + w), 1, RULE[g])
}
// every thread ends at the button
function knot(i, o, { W, H, t, kx, ky, kw, kh, pull }) {
  const k = i % 3, u = i / N * TAU + t * .02, far = sqrt(W * W + H * H) * .54, tw = [.95, -.95, .1][k] * (1 - pull * .7)
  put(o, W / 2 + cos(u) * far, H / 2 + sin(u) * far, 3, kx + cos(u + tw) * kw * .492, ky + sin(u + tw) * kh * .485, 0, [C.coral, C.sky, C.butter][k])
}
export const figures = [halo, sail, waist, whirl, rules, knot]
