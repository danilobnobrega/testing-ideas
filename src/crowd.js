// Everyone on the floor. Wanderers steer for themselves; the rest hold a place in a formation that keeps moving,
// and anyone can be nudged aside by the person in yellow.
const TAU = Math.PI * 2, clamp = (x, a, b) => x < a ? a : x > b ? b : x, sm = x => (x = clamp(x, 0, 1), x * x * (3 - 2 * x))
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const pick = a => a[rnd() * a.length | 0], angle = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI }
const TOPS = [0, 0, 1, 1, 2, 2, 3, 4, 4, 5, 6, 7, 8, 9], BOTTOMS = [1, 1, 8, 8, 8, 6, 0, 4, 5, 2]

class Group {
  constructor(n) {
    this.n = n
    for (const k of ['x', 'z', 'ox', 'oz', 'vx', 'vz', 'px', 'pz', 'yaw', 'ph', 'gait', 'arms', 'sc', 'y', 'dir', 'spd', 'hid']) this[k] = new Float32Array(n)
    this.look = new Float32Array(n * 8); this.fresh = true
    for (let i = 0; i < n; i++) {
      const top = pick(TOPS); let bot = pick(BOTTOMS); if (bot == top) bot = top == 8 ? 6 : 8
      this.look.set([top, bot, 10 + (rnd() * 6 | 0), 16 + (rnd() * rnd() * 5 | 0), pick([0, 0, 0, 0, 1, 1, 1, 2, 3, 3, 4]), (rnd() < .3 ? 1 : 0) + (rnd() < .2 ? 2 : 0), rnd(), .6 + .4 * rnd()], i * 8)
      this.ph[i] = rnd() * TAU; this.sc[i] = .92 + rnd() * .17; this.dir[i] = rnd() * TAU; this.spd[i] = 1.15 + rnd() * .7
    }
  }
}

export class Crowd {
  constructor(size) {
    this.you = new Group(1); this.you.look.set([21, 1, 12, 16, 0, 1, .5, 0]); this.you.sc[0] = 1.22
    this.walk = new Group(size); this.zones = []; this.waves = []; this.t = 0; this.cheer = 0
    this.out = new Float32Array(16 * 3200); this.count = 0
    this.grid = new Int32Array(64 * 64); this.next = new Int32Array(size)
  }
  hop(x, z, t = this.t) { this.waves.push({ x, z, t }); if (this.waves.length > 4) this.waves.shift() }

  // boxes: {x,z,c,s,hw,hd} text that stays clear; circles: {x,z,r} floor taken by a formation
  setup(L) {
    seed = 99; this.boxes = L.boxes; this.circles = []; this.zones = []; this.you.x[0] = L.start[0]; this.you.z[0] = L.start[1]
    this.queue(L.queue); this.rings(L.rings, L.boxes[2]); this.run(L.run); this.files(L.files); this.crowd(L.crowd); this.walk.fresh = true
  }
  zone(x, z, n, home) { const g = new Group(n); g.cx = x; g.cz = z; g.home = home; this.zones.push(g); return g }

  // one line of people, wound in to the middle and back out again
  queue({ x, z, r, yaw, tail }) {
    const gap = 1.95, a = gap / Math.PI, t0 = Math.PI * 1.1, t1 = r / a, r0 = a * t0, pts = []
    const arm = []; for (let t = t0; t <= t1; t += .05) arm.push([a * t * Math.cos(t), a * t * Math.sin(t)])
    const e = arm[arm.length - 1], d = arm[arm.length - 2], l = Math.hypot(e[0] - d[0], e[1] - d[1]), tx = (e[0] - d[0]) / l, tz = (e[1] - d[1]) / l
    for (let i = 46; i > 0; i -= .5) pts.push([e[0] + tx * i, e[1] + tz * i])
    for (let i = arm.length; i--;) pts.push(arm[i])
    // two half circles join the arms through the centre
    const ux = Math.cos(t0), uz = Math.sin(t0)
    for (const s of [1, -1]) for (let i = 1; i < 14; i++) { const q = i / 14 * Math.PI, c = s * r0 / 2, k = Math.cos(q) * r0 / 2, h = -Math.sin(q) * r0 / 2 * s; pts.push([ux * (c + k) - uz * h, uz * (c + k) + ux * h]) }
    const half = pts.slice(0, 92 + arm.length); for (let i = half.length; i--;) pts.push([-half[i][0], -half[i][1]])
    // turned so the two loose ends leave up and down the screen, clear of the text
    const rot = Math.atan2(tz, tx) + Math.PI / 2 - yaw + tail, c = Math.cos(-rot), s = Math.sin(-rot)
    const P = pts.map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]), D = [0]
    for (let i = 1; i < P.length; i++) D[i] = D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])
    const len = D[D.length - 1], T = 2048, tab = new Float32Array(T * 2 + 4)
    for (let i = 0, j = 0; i <= T; i++) { const q = i / T * len; while (j < P.length - 2 && D[j + 1] < q) j++; const f = (q - D[j]) / (D[j + 1] - D[j]); tab[i * 2] = P[j][0] + (P[j + 1][0] - P[j][0]) * f; tab[i * 2 + 1] = P[j][1] + (P[j + 1][1] - P[j][1]) * f }
    const n = Math.floor(len / .98), sp = len / n
    this.circles.push({ x, z, r: r + 1.3 })
    const g = this.zone(x, z, n, (i, t, o) => {
      const q = t * .55 + i * .012, k = Math.floor(q), at = (((i + k + sm((q - k) / .55)) * sp) % len) / len * T, j = at | 0, f = at - j
      o.x = tab[j * 2] + (tab[j * 2 + 2] - tab[j * 2]) * f; o.z = tab[j * 2 + 1] + (tab[j * 2 + 3] - tab[j * 2 + 1]) * f
      if (j >= T - 1) { o.x = tab[T * 2]; o.z = tab[T * 2 + 1] }
      o.arms = 0; o.face = null; o.hop = 0
    })
    g.tail = true
  }
  // rings of people dancing, neighbours turning opposite ways
  rings({ x, z, r, yaw }, box) {
    const R = [[0, 0, 1.5], [0, 0, 3.4], [0, 0, 5.3]], k = Math.min(1, r / 5.3); R.forEach(q => q[2] *= k)
    let far = R[2][2]
    for (let i = 0; i < 7; i++) { const a = yaw + i / 7 * TAU + .2, q = 1.7 + (i * 37 % 10) / 10 * .8, d = far + 4.2, cx = Math.cos(a) * d, cz = Math.sin(a) * d
      if (!inside(box, x + cx, z + cz, q + 1)) R.push([cx, cz, q]) }
    for (let i = 0; i < 12; i++) { const a = yaw + i / 12 * TAU, q = 1.6 + (i * 53 % 10) / 10 * .8, d = far + 10, cx = Math.cos(a) * d, cz = Math.sin(a) * d
      if (!inside(box, x + cx, z + cz, q + 1)) R.push([cx, cz, q]) }
    const who = []; R.forEach((q, j) => { const n = Math.round(TAU * q[2] / 1.12); for (let i = 0; i < n; i++) who.push([q, i / n * TAU, j % 2 ? 1 : -1, j]) })
    this.circles.push({ x, z, r: far + 12.8 })
    this.zone(x, z, who.length, (i, t, o) => {
      const [q, a, s, j] = who[i], beat = t * 2.4 + j * 1.3, rr = q[2] * (1 + .1 * Math.sin(beat)), b = a + s * t * 1.25 / q[2]
      o.x = x + q[0] + Math.cos(b) * rr; o.z = z + q[1] + Math.sin(b) * rr
      o.arms = sm(.5 + .9 * Math.sin(beat + (j % 3) * 2)); o.face = Math.atan2(-Math.cos(b), -Math.sin(b)) + s * .7; o.hop = Math.abs(Math.sin(beat)) * .22
    })
  }
  // a river of runners
  run({ x, z, a, w, len }) {
    const c = Math.cos(a), s = Math.sin(a), lanes = Math.round(w / 1.15), per = Math.round(len / 1.95), J = Array.from({ length: lanes * per }, () => [rnd(), rnd(), rnd()])
    this.band = { x, z, c, s, hw: len / 2, hd: w / 2 + 2.1 }
    this.zone(x, z, lanes * per, (i, t, o) => {
      const j = J[i], l = i % lanes, q = (((i / lanes | 0) + j[0] * .75) * len / per + t * 5.4 + Math.sin(t * .5 + j[1] * 9) * 1.4) % len - len / 2
      const v = (l + .5) / lanes * w - w / 2 + (j[2] - .5) * .5 + Math.sin(q * .17) * 1.5
      o.x = x + q * c - v * s; o.z = z + q * s + v * c; o.arms = 0; o.face = null; o.hop = 0
    }).tail = true
  }
  // single files between the rows of the list
  files({ x, z, lanes, w }) {
    const per = Math.round(w / 1.55), J = Array.from({ length: per * lanes.length }, () => rnd())
    this.sheet = { x, z: (lanes[0] + lanes[lanes.length - 1]) / 2, c: 1, s: 0, hw: w / 2, hd: (lanes[lanes.length - 1] - lanes[0]) / 2 + 9 }
    this.zone(x, this.sheet.z, J.length, (i, t, o) => {
      const l = i / per | 0, d = l % 2 ? 1 : -1, sp = w / per, q = ((((i % per) + J[i] * .5) * sp + l * 5.3 + d * t * (1.25 + (l * 7 % 5) * .09)) % w + w) % w
      o.x = x + q - w / 2; o.z = lanes[l]; o.arms = 0; o.face = null; o.hop = 0
    }).tail = true
  }
  // everybody, around the door
  crowd({ x, z, pts }) {
    this.arena = { x, z, r: 34 }
    this.zone(x, z, pts.length, (i, t, o) => {
      const p = pts[i], dx = p[0] - x, dz = p[1] - z, a = Math.atan2(dz, dx), w = Math.pow(.5 + .5 * Math.sin(a * 2 - t * 1.9 + Math.hypot(dx, dz) * .1), 5)
      const e = this.cheer * Math.abs(Math.sin(t * 6.5 + p[2] * 9))
      o.x = p[0]; o.z = p[1]; o.face = Math.atan2(-dx, -dz) + (p[2] - .5) * .5; o.arms = Math.max(w, this.cheer); o.hop = Math.max(w * .55, e * .5)
    })
  }

  step(dt, view, target) {
    const t = this.t += dt, you = this.you, W = this.walk
    // you
    let dx = target[0] - you.x[0], dz = target[1] - you.z[0], d = Math.hypot(dx, dz)
    if (d > 60) { you.x[0] += dx * (1 - 30 / d); you.z[0] += dz * (1 - 30 / d) }
    const want = d < .25 ? 0 : Math.min(26, d * 3.2), k = 1 - Math.exp(-dt * 9)
    you.vx[0] += ((d ? dx / d * want : 0) - you.vx[0]) * k; you.vz[0] += ((d ? dz / d * want : 0) - you.vz[0]) * k
    you.x[0] += you.vx[0] * dt; you.z[0] += you.vz[0] * dt
    const ys = Math.hypot(you.vx[0], you.vz[0]); if (ys > .3) you.yaw[0] += angle(Math.atan2(you.vx[0], you.vz[0]) - you.yaw[0]) * (1 - Math.exp(-dt * 14))
    you.gait[0] += (gaitOf(ys) - you.gait[0]) * k; you.ph[0] += stride(ys) * dt
    this.waves = this.waves.filter(w => t - w.t < 3); this.jump(you, 0, 0, 0)
    this.wander(dt, view)
    for (const g of this.zones) { const far = Math.abs(g.cz - view.tz) > 62; if (far) g.fresh = true; g.on = !far; if (!far) this.form(g, dt) }
  }
  jump(g, i, hop, arms) {
    let y = hop
    for (const w of this.waves) { const d = Math.hypot(g.x[i] - w.x, g.z[i] - w.z), q = (this.t - w.t - d / 15) / .55; if (q > 0 && q < 1 && d < 30) { const f = Math.sin(q * Math.PI) * (1 - d / 34); y = Math.max(y, f * 1.15); arms = Math.max(arms, f) } }
    g.y[i] = y; g.arms[i] = arms
  }
  form(g, dt) {
    const o = {}, t = this.t, hx = this.you.x[0], hz = this.you.z[0], hvx = this.you.vx[0], hvz = this.you.vz[0], kk = 1 - Math.exp(-dt * 10), damp = Math.exp(-dt * 7)
    for (let i = 0; i < g.n; i++) {
      g.home(i, t, o)
      if (g.fresh) { g.ox[i] = g.oz[i] = g.vx[i] = g.vz[i] = 0; g.px[i] = o.x; g.pz[i] = o.z }
      const dx = o.x + g.ox[i] - hx, dz = o.z + g.oz[i] - hz, d2 = dx * dx + dz * dz
      if (d2 < 3.2) { const d = Math.sqrt(d2) || .01, f = (1.79 - d) * 95; g.vx[i] += (dx / d * f + hvx * 1.2) * dt; g.vz[i] += (dz / d * f + hvz * 1.2) * dt }
      g.vx[i] = (g.vx[i] - g.ox[i] * 22 * dt) * damp; g.vz[i] = (g.vz[i] - g.oz[i] * 22 * dt) * damp
      g.ox[i] += g.vx[i] * dt; g.oz[i] += g.vz[i] * dt
      const x = g.x[i] = o.x + g.ox[i], z = g.z[i] = o.z + g.oz[i], mx = x - g.px[i], mz = z - g.pz[i]; g.px[i] = x; g.pz[i] = z
      let s = dt > 0 ? Math.hypot(mx, mz) / dt : 0
      g.hid[i] = s > 40 ? 1 : 0; if (s > 40) s = 0 // jumped from one end of the line to the other, far off screen
      const f = o.face ?? (s > .25 ? Math.atan2(mx, mz) : g.yaw[i])
      g.yaw[i] = g.fresh ? f : g.yaw[i] + angle(f - g.yaw[i]) * kk
      g.gait[i] += (gaitOf(s) - g.gait[i]) * kk; g.ph[i] += stride(s) * dt
      this.jump(g, i, o.hop, o.arms)
    }
    g.fresh = false
  }
  taken(x, z, m) {
    for (const c of this.circles) if (Math.hypot(x - c.x, z - c.z) < c.r + m) return true
    for (const b of this.boxes) if (inside(b, x, z, m)) return true
    return inside(this.band, x, z, m) || inside(this.sheet, x, z, m) || Math.hypot(x - this.arena.x, z - this.arena.z) < this.arena.r + m
  }
  wander(dt, view) {
    const g = this.walk, { grid, next, t } = this, WX = view.wx, WZ = view.wz, x0 = view.cx - WX / 2, z0 = view.cz - WZ / 2, hx = this.you.x[0], hz = this.you.z[0]
    grid.fill(-1); const cell = 1.15, kk = 1 - Math.exp(-dt * 5)
    const obs = [...this.boxes, this.band, this.sheet], cir = [...this.circles, this.arena]
    for (let i = 0; i < g.n; i++) {
      if (g.fresh) { g.x[i] = x0 + rnd() * WX; g.z[i] = z0 + rnd() * WZ; g.hid[i] = this.taken(g.x[i], g.z[i], .3) ? 1 : 0; g.gait[i] = 1; g.yaw[i] = g.dir[i]; g.vx[i] = Math.sin(g.dir[i]) * g.spd[i]; g.vz[i] = Math.cos(g.dir[i]) * g.spd[i] }
      // the floor is endless: whoever leaves one side walks in on the other
      const a = ((g.x[i] - x0) % WX + WX) % WX + x0, b = ((g.z[i] - z0) % WZ + WZ) % WZ + z0
      if (Math.abs(a - g.x[i]) > 1 || Math.abs(b - g.z[i]) > 1) { g.x[i] = a; g.z[i] = b; g.hid[i] = this.taken(a, b, .3) ? 1 : 0 }
      if (g.hid[i]) continue
      const c = (Math.floor(g.x[i] / cell) & 63) + (Math.floor(g.z[i] / cell) & 63) * 64; next[i] = grid[c]; grid[c] = i
    }
    g.fresh = false
    for (let i = 0; i < g.n; i++) {
      if (g.hid[i]) continue
      const x = g.x[i], z = g.z[i], a = g.dir[i] + Math.sin(t * .13 + i) * .35
      let ax = Math.sin(a), az = Math.cos(a), px = 0, pz = 0
      const steer = (nx, nz, near, side) => { const dn = ax * nx + az * nz; if (dn < 0) { ax -= dn * nx * near; az -= dn * nz * near; ax += -nz * side * near * .9; az += nx * side * near * .9 } }
      for (const b of obs) {
        const X = x - b.x, Z = z - b.z; if (Math.abs(X) + Math.abs(Z) > (b.hw + b.hd) * 1.5 + 3) continue
        const u = X * b.c + Z * b.s, v = -X * b.s + Z * b.c, eu = Math.abs(u) - b.hw, ev = Math.abs(v) - b.hd; if (eu > 1.6 || ev > 1.6) continue
        let nu = 0, nv = 0, e; if (eu > ev) { nu = Math.sign(u); e = eu } else { nv = Math.sign(v); e = ev }
        const nx = nu * b.c - nv * b.s, nz = nu * b.s + nv * b.c
        steer(nx, nz, clamp(1 - e / 1.6, 0, 1), (ax * -nz + az * nx) >= 0 ? 1 : -1); if (e < 0) { px += nx * Math.min(4, -e * 6); pz += nz * Math.min(4, -e * 6) }
      }
      for (const c of cir) { const X = x - c.x, Z = z - c.z, d = Math.hypot(X, Z), e = d - c.r; if (e > 1.6) continue
        steer(X / d, Z / d, clamp(1 - e / 1.6, 0, 1), (ax * -Z + az * X) >= 0 ? 1 : -1); if (e < 0) { px += X / d * Math.min(4, -e * 6); pz += Z / d * Math.min(4, -e * 6) } }
      const gx = Math.floor(x / cell), gz = Math.floor(z / cell)
      for (let q = -1; q < 2; q++) for (let r = -1; r < 2; r++) for (let j = grid[(gx + q & 63) + (gz + r & 63) * 64]; j >= 0; j = next[j]) {
        if (j == i) continue; const X = x - g.x[j], Z = z - g.z[j], d2 = X * X + Z * Z; if (d2 > 1.2 || d2 < 1e-5) continue
        const d = Math.sqrt(d2), f = (1.1 - d) * 2.6; px += (X / d - Z / d * .5) * f; pz += (Z / d + X / d * .5) * f }
      const X = x - hx, Z = z - hz, d = Math.hypot(X, Z); if (d < 2.6 && d > .01) { const f = (2.6 - d) * 3.4; px += X / d * f; pz += Z / d * f }
      const l = Math.hypot(ax, az) || 1, sp = g.spd[i]
      g.vx[i] += (ax / l * sp + px - g.vx[i]) * kk; g.vz[i] += (az / l * sp + pz - g.vz[i]) * kk
      g.x[i] += g.vx[i] * dt; g.z[i] += g.vz[i] * dt
      const s = Math.hypot(g.vx[i], g.vz[i]); if (s > .2) g.yaw[i] += angle(Math.atan2(g.vx[i], g.vz[i]) - g.yaw[i]) * kk
      g.gait[i] += (gaitOf(s) - g.gait[i]) * kk; g.ph[i] += stride(s) * dt; this.jump(g, i, 0, 0)
    }
  }
  // only the people the camera can see
  pack(seen) {
    const o = this.out; let n = 0
    const add = g => { for (let i = 0; i < g.n && n < 3200; i++) { if (g.hid[i] || !seen(g.x[i], g.z[i])) continue
      o.set([g.x[i], g.y[i], g.z[i], g.yaw[i], g.ph[i], g.gait[i], g.arms[i], g.sc[i]], n * 16); o.set(g.look.subarray(i * 8, i * 8 + 8), n * 16 + 8); n++ } }
    add(this.you); add(this.walk); for (const g of this.zones) if (g.on) add(g)
    return this.count = n
  }
}
const gaitOf = s => s < 1.2 ? s / 1.2 : 1 + clamp((s - 1.9) / 2.8, 0, 1)
const stride = s => s < 2 ? s * 4.4 : Math.min(19, 8.8 + (s - 2) * 1.5)
export const inside = (b, x, z, m = 0) => { const X = x - b.x, Z = z - b.z; return Math.abs(X * b.c + Z * b.s) < b.hw + m && Math.abs(-X * b.s + Z * b.c) < b.hd + m }
