import '@fontsource-variable/gabarito'
import './style.css'
import { buildPerson, COLORS, hex } from './people.js'
import * as S from './shaders.js'
import { Crowd, inside } from './crowd.js'

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, sm = x => (x = clamp(x), x * x * (3 - 2 * x))
const canvas = $('#c'), gl = canvas.getContext('webgl2', { antialias: true, stencil: true, alpha: false, powerPreference: 'high-performance' })
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const secs = $$('section'), inner = $$('.inner'), texts = $$('.text'), heads = $$('h1,h2')
const FLOOR = ['#9db8ff', '#ffb0cb', '#7fdca9', '#ff8157', '#f0ecff', '#2b35d8'].map(hex), INK = [23 / 255, 18 / 255, 63 / 255]
const FOV = 26 * Math.PI / 180, DIST = .5 / Math.tan(FOV / 2)
if (gl) start(); else document.documentElement.classList.add('nocanvas')

async function start() {
  await Promise.all([document.fonts.load('900 80px "Gabarito Variable"'), document.fonts.load('500 20px "Gabarito Variable"')]).catch(() => {})
  let vw, vh, mob, q = 1, tops = [], spans = [], rests = [], view = {}, phase = 0, gapsZ = [0]
  const people = new Crowd(innerWidth < 761 ? 620 : 1150)

  // ---------- camera: everything below speaks floor coordinates, x and z
  function basis(c) {
    const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), sp = Math.sin(c.pitch), cp = Math.cos(c.pitch), d = c.h * DIST
    c.r = [cy, 0, -sy]; c.b = [sy * cp, sp, cy * cp]; c.u = [-sy * sp, cp, -cy * sp]; c.e = [c.x + c.b[0] * d, c.b[1] * d, c.z + c.b[2] * d]; return c
  }
  function matrix(c) {
    const f = 2 * DIST, a = f / (vw / vh), n = 2, F = 900, { r, u, b, e } = c, dt = v => v[0] * e[0] + v[1] * e[1] + v[2] * e[2]
    const A = (F + n) / (n - F), B = 2 * F * n / (n - F), R = [...r, -dt(r)], U = [...u, -dt(u)], D = [...b, -dt(b)], m = []
    for (let i = 0; i < 4; i++) m.push(a * R[i], f * U[i], A * D[i] + (i == 3 ? B : 0), -D[i]); return m
  }
  function floorAt(c, px, py) {
    const X = (px / vw * 2 - 1) * (vw / vh) / (2 * DIST), Y = (1 - py / vh * 2) / (2 * DIST), d = [0, 1, 2].map(i => c.r[i] * X + c.u[i] * Y - c.b[i]), t = -c.e[1] / Math.min(d[1], -.05)
    return [c.e[0] + d[0] * t, c.e[2] + d[2] * t]
  }
  // box on the floor that a screen rectangle covers, plus the height of whoever stands just in front of it
  function floorBox(c, l, t, r, b, pad) {
    const R = [c.r[0], c.r[2]], F = [-Math.sin(c.yaw), -Math.cos(c.yaw)], us = [], vs = []
    for (const [x, y] of [[l, t], [r, t], [l, b], [r, b]]) { const p = floorAt(c, x, y), X = p[0] - c.x, Z = p[1] - c.z; us.push(X * R[0] + Z * R[1]); vs.push(X * F[0] + Z * F[1]) }
    const u0 = Math.min(...us) - pad, u1 = Math.max(...us) + pad, v0 = Math.min(...vs) - 1.9 / Math.tan(c.pitch) - pad * .4, v1 = Math.max(...vs) + pad * .7, u = (u0 + u1) / 2, v = (v0 + v1) / 2
    return { x: c.x + R[0] * u + F[0] * v, z: c.z + R[1] * u + F[1] * v, c: R[0], s: R[1], hw: (u1 - u0) / 2, hd: (v1 - v0) / 2 }
  }

  // ---------- gl
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); gl.attachShader(p, h) }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p))
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n) } return { p, u } }
  const P = { man: prog(S.personV, S.personF), sha: prog(S.shadowV, S.shadowF), gro: prog(S.groundV, S.groundF), dec: prog(S.decalV, S.decalF) }
  const buf = (d, t = gl.ARRAY_BUFFER, u = gl.STATIC_DRAW) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, u); return b }
  const quad = gl.createVertexArray(); gl.bindVertexArray(quad); buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  const mesh = buildPerson(), vao = gl.createVertexArray(); gl.bindVertexArray(vao); buf(mesh.v)
  ;[[0, 3, 0], [1, 3, 12], [2, 4, 24]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o) })
  buf(mesh.i, gl.ELEMENT_ARRAY_BUFFER); const inst = buf(people.out.byteLength, gl.ARRAY_BUFFER, gl.DYNAMIC_DRAW)
  for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(3 + i, 1) }
  const tex = heads.map(() => gl.createTexture()), decal = []

  // headings are painted from the real page text, line for line
  function paint(i, rect) {
    const h = heads[i], cs = getComputedStyle(h), k = Math.min(2, 2048 / rect.width), c = document.createElement('canvas'), g = c.getContext('2d'), pad = 12
    c.width = (rect.width + pad * 2) * k; c.height = (rect.height + pad * 2) * k; g.scale(k, k); g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.letterSpacing = cs.letterSpacing; g.textBaseline = 'alphabetic'
    const node = h.firstChild, m = g.measureText('H'), asc = m.fontBoundingBoxAscent, full = asc + m.fontBoundingBoxDescent, re = /\S+/g; let w
    while (w = re.exec(node.data)) { const r = document.createRange(); r.setStart(node, w.index); r.setEnd(node, w.index + w[0].length); const b = r.getBoundingClientRect(); g.fillText(w[0], b.left - rect.left + pad, b.top - rect.top + pad + (b.height - full) / 2 + asc) }
    gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return pad
  }

  function layout() {
    vw = innerWidth; vh = canvas.clientHeight; mob = vw < 761
    const y = scrollY
    tops = secs.map(s => s.getBoundingClientRect().top + y); spans = secs.map((s, i) => i == 5 ? 0 : Math.max(0, s.offsetHeight - vh))
    // where the camera rests: how much floor fits in the height, tilt, turn, and which way the shadows fall
    const set = mob ? [[17, .95, 0, 1.2, .9], [25, 1.02, .2, .9, .8], [22, .95, -.2, -1.1, .8], [19, .9, .2, 1.4, .4], [20, 1.5, 0, 1.9, .12], [22, .92, 0, .9, .9]]
      : [[16.5, .84, 0, 1.55, .75], [25, 1, .34, 1.1, .8], [20, .92, -.34, -1.1, .75], [17.5, .82, .38, 1.7, .3], [20, 1.5, 0, 2.1, .12], [20, .8, 0, 1, 1]]
    const X = [0, 13, -9, 9, 0, 0]; let z = 0
    rests = set.map(([h, pitch, yaw, su, sv], i) => {
      if (i) z += i == 5 ? 58 + spans[4] / vh * set[4][0] : 50
      const c = basis({ x: X[i], z, h, pitch, yaw, su, sv }); c.sun = [su * c.r[0] - sv * Math.sin(yaw), su * c.r[2] - sv * Math.cos(yaw)]; return c })
    const loc = i => { const o = inner[i].getBoundingClientRect(); return e => { const r = e.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top - o.top, bottom: r.bottom - o.top, width: r.width, height: r.height } } }
    const boxes = []
    rests.forEach((c, i) => {
      const at = loc(i), r = at(heads[i]), pad = paint(i, heads[i].getBoundingClientRect()), mx = (r.left + r.right) / 2, my = (r.top + r.bottom) / 2, o = floorAt(c, mx, my)
      const a = floorAt(c, mx + r.width / 2 + pad, my), lx = i == 5 ? mx : r.left, up = floorAt(c, lx, my - 20), dn = floorAt(c, lx, my + 20), k = (r.height / 2 + pad) / 40
      decal[i] = { o, ax: [a[0] - o[0], a[1] - o[1], (up[0] - dn[0]) * k, (up[1] - dn[1]) * k] }
      const t = at(texts[i]), p = i < 4 ? at(texts[i].querySelector('p')) : t, range = document.createRange(); range.selectNodeContents(heads[i]); const hr = range.getBoundingClientRect().right
      boxes.push(floorBox(c, t.left, t.top, i < 4 ? Math.max(hr, p.right) : t.right, t.bottom, i == 5 ? 1.5 : .7))
    })
    const free = (i, x, y) => floorAt(rests[i], x * vw, y * vh)
    const qc = mob ? free(1, .5, .76) : free(1, .735, .52), qe = mob ? free(1, 1.02, .76) : free(1, .995, .52)
    const rc = mob ? free(2, .5, .76) : free(2, .27, .53)
    // runners keep to the largest strip the text leaves them
    const c3 = rests[3], tilt = mob ? .12 : .5, a3 = -c3.yaw - tilt, n3 = [-Math.sin(a3), Math.cos(a3)], b3 = boxes[3], w3 = mob ? 10.5 : 9
    let edge = -1e9; for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) edge = Math.max(edge, (b3.x + u * b3.hw * b3.c - v * b3.hd * b3.s) * n3[0] + (b3.z + u * b3.hw * b3.s + v * b3.hd * b3.c) * n3[1])
    const m3 = free(3, .6, .7), off = edge + w3 / 2 + 1.7 - (m3[0] * n3[0] + m3[1] * n3[1])
    // files walk in the gaps of the list
    const at4 = loc(4), rows = $$('dl div').map(at4), h4 = at4(heads[4]), gaps = [(h4.bottom + rows[0].top) / 2 + 4]
    rows.forEach((r, i) => gaps.push(i < 6 ? (r.bottom + rows[i + 1].top) / 2 : r.bottom + (rows[1].top - rows[0].bottom) / 2))
    const c4 = rests[4], z4 = py => floorAt(c4, vw / 2, vh / 2)[1] + (py - vh / 2) / vh * c4.h
    // the last crowd fills whatever the camera sees, except the door
    const c5 = rests[5]; gapsZ = gaps.map(z4); const pts = [], b5 = boxes[5], cor = [[0, 0], [vw, 0], [0, vh], [vw, vh]].map(p => floorAt(c5, ...p)), x5 = Math.max(...cor.map(p => p[0])) + 3, z50 = Math.min(...cor.map(p => p[1])) - 3, z51 = Math.max(...cor.map(p => p[1])) + 4
    for (let j = 0, zz = z50 - 15; zz < z51; zz += 1.18, j++) for (let x = -x5 + (j % 2) * .68; x < x5; x += 1.36) { const r = Math.sin(j * 91.7 + x * 47.3) * 43758.5, f = r - Math.floor(r), px = x + (f - .5) * .5, pz = zz + ((f * 7.13) % 1 - .5) * .5
      const e = ((px - b5.x) / (b5.hw * 1.22)) ** 2 + ((pz - b5.z) / (b5.hd * 1.3)) ** 2; if (zz < z50 && (f * 31.7) % 1 > ((zz - z50 + 15) / 15) ** 1.4) continue; if (e > 1 && !inside(b5, px, pz, .2)) pts.push([px, pz, f]) }
    people.setup({
      boxes, start: mob ? free(0, .5, .72) : free(0, .72, .6),
      queue: { x: qc[0], z: qc[1], r: Math.hypot(qe[0] - qc[0], qe[1] - qc[1]), yaw: rests[1].yaw, tail: mob ? Math.PI / 2 : 0 },
      rings: { x: rc[0], z: rc[1], r: mob ? 4.1 : 5.3, yaw: rests[2].yaw },
      run: { x: m3[0] + n3[0] * off, z: m3[1] + n3[1] * off, a: a3, w: w3, len: 84 },
      files: { x: 0, lanes: gapsZ, w: Math.max(26, vw / vh * 20 + 8) },
      crowd: { x: b5.x, z: b5.z, pts },
    })
    size()
  }
  function size() { const d = Math.min(devicePixelRatio, mob ? 1.75 : 1.5) * q; canvas.width = vw * d; canvas.height = vh * d }

  function phaseAt(y) {
    for (let i = 0; i < 6; i++) { if (y <= tops[i] + spans[i] + .5) return i; if (i < 5 && y < tops[i + 1]) return i + (y - tops[i] - spans[i]) / (tops[i + 1] - tops[i] - spans[i]) }
    return 5
  }
  let intro = calm ? 1 : 0
  function camera() {
    const i = Math.min(4, Math.floor(phase)), a = rests[i], b = rests[i + 1], f = phase - i, e = sm(f), over = clamp(scrollY - tops[4], 0, spans[4]) / vh * rests[4].h
    const c = { x: mix(a.x, b.x, e), z: mix(a.z + (i == 4 ? over : 0), b.z + (i == 3 ? over : 0), e), yaw: mix(a.yaw, b.yaw, e), pitch: mix(a.pitch, b.pitch, e), h: mix(a.h, b.h, e) * (1 + .22 * Math.sin(f * Math.PI)) }
    const k = Math.pow(1 - intro, 3), w = [mix(a.sun[0], b.sun[0], e) + k * 3, mix(a.sun[1], b.sun[1], e)]
    c.h *= 1 + k * 1.1; c.pitch = mix(c.pitch, 1.5, k); c.yaw += k * .5; c.sun = w; c.over = over
    return basis(c)
  }

  // ---------- pointer
  let ptr = null, touchAt = -1e9; const fine = matchMedia('(hover:hover)').matches
  addEventListener('pointermove', e => { if (e.pointerType != 'touch') ptr = [e.clientX, e.clientY] })
  addEventListener('pointerdown', e => { ptr = [e.clientX, e.clientY]; touchAt = performance.now() })
  addEventListener('click', e => { if (!e.target.closest('a')) { const p = people.you; people.hop(p.x[0], p.z[0]) } })
  document.addEventListener('pointerleave', () => { if (fine) ptr = null })
  let hot = 0; const door = $('.enter'); for (const [e, v] of [['pointerenter', 1], ['focus', 1], ['pointerleave', 0], ['blur', 0]]) door.addEventListener(e, () => hot = v)
  // with no pointer, the person in yellow strolls through the open part of each floor
  const SPOT = () => mob ? [[.5, .74], [.5, .76], [.5, .76], [.5, .8], [.62, .5], [.5, .71]] : [[.73, .56], [.735, .52], [.27, .53], [.66, .72], [.72, .5], [.5, .8]]
  function target(c, t) {
    // at the door, stand in front of the button, not behind it
    if (hot && phase > 4.8) { const r = door.getBoundingClientRect(); return floorAt(c, vw / 2, r.bottom + vh * .115) }
    if (ptr && (fine || performance.now() - touchAt < 2600)) return floorAt(c, clamp(ptr[0], 20, vw - 20), clamp(ptr[1], vh * .1, vh - 12))
    const i = Math.round(phase), s = SPOT()[i]
    // beside the list, keep to the nearest gap between rows
    if (i == 4) return [c.x + (mob ? .5 : 9) + Math.sin(t * .42) * (mob ? 3 : 4), gapsZ.reduce((a, b) => Math.abs(b - c.z - 1) < Math.abs(a - c.z - 1) ? b : a)]
    return floorAt(c, (s[0] + Math.sin(t * .42) * (mob ? .3 : .13)) * vw, (s[1] + Math.sin(t * .66 + 1) * (i == 5 ? .02 : .11)) * vh)
  }

  let last = performance.now(), slow = 0, fast = 0, frames = 0, inkOn = -1, cam
  const fade = texts.map(() => -1)
  function frame(now, still) {
    const raw = (now - last) / 1000; last = now; const dt = still ?? clamp(raw, 0, .04)
    if (frames++ > 40 && raw < .1) { if (raw > .021) slow++; else fast++; if (slow + fast > 90) { if (slow > 40 && q > .55) { q -= .15; size() } slow = fast = 0 } }
    if (intro < 1) intro = Math.min(1, intro + dt / 2.3)
    phase = phaseAt(scrollY); cam = camera()
    texts.forEach((e, i) => { const o = clamp(1 - (Math.abs(phase - i) - .07) / .16) * (i ? 1 : sm(intro * 3 - 2)); if (Math.abs(o - fade[i]) > .004) { fade[i] = o; e.style.opacity = o; e.style.visibility = o ? '' : 'hidden' } })
    const cor = [[0, 0], [vw, 0], [0, vh], [vw, vh]].map(p => floorAt(cam, ...p)), xs = cor.map(p => p[0]), zs = cor.map(p => p[1])
    Object.assign(view, { tz: cam.z, cx: (Math.min(...xs) + Math.max(...xs)) / 2, cz: (Math.min(...zs) + Math.max(...zs)) / 2, wx: mob ? 40 : 66, wz: mob ? 50 : 56 })
    people.cheer += ((hot && phase > 4.8 ? 1 : 0) - people.cheer) * (1 - Math.exp(-dt * 8))
    people.step(calm ? dt * .35 : dt, view, target(cam, now / 1000))
    draw(now / 1000)
  }
  function draw(t) {
    const m = matrix(cam), f = 2 * DIST, asp = vw / vh, pad = 1.08, lx = cam.sun[0] * 1.9, lz = cam.sun[1] * 1.9
    const inV = (x, y, z, k) => { const X = x - cam.e[0], Y = y - cam.e[1], Z = z - cam.e[2], w = -(X * cam.b[0] + Y * cam.b[1] + Z * cam.b[2]); return w > 0 && Math.abs((X * cam.r[0] + Z * cam.r[2]) * f / asp) < w * k + 1.5 && Math.abs((X * cam.u[0] + Y * cam.u[1] + Z * cam.u[2]) * f) < w * k + 4 }
    const n = people.pack((x, z) => inV(x, .9, z, pad) || inV(x + lx, 0, z + lz, 1))
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(...FLOOR[Math.round(phase)], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT)
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND)
    let u = P.gro.u; gl.useProgram(P.gro.p); gl.bindVertexArray(quad); gl.uniformMatrix4fv(u.uVP, false, m); gl.uniform4f(u.uBox, cam.x, cam.z, 160, 160); gl.uniform3fv(u.uCol, FLOOR.flat())
    const cut = []; for (let i = 0; i < 5; i++) { const a = rests[i], b = rests[i + 1], az = a.z + (i == 4 ? spans[4] / vh * a.h : 0), an = Math.PI / 2 + [.32, -.3, .28, -.2, .22][i]; cut.push((a.x + b.x) / 2, (az + b.z) / 2, Math.cos(an), Math.sin(an)) } gl.uniform4fv(u.uCut, cut); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); u = P.dec.u; gl.useProgram(P.dec.p); gl.uniformMatrix4fv(u.uVP, false, m)
    decal.forEach((d, i) => { if (Math.abs(phase - i) > .95) return; gl.bindTexture(gl.TEXTURE_2D, tex[i]); gl.uniform4f(u.uO, ...d.o, 0, 0); gl.uniform4f(u.uAx, ...d.ax); gl.uniform3fv(u.uInk, i == 5 ? [1, 1, 1] : INK); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) })
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferSubData(gl.ARRAY_BUFFER, 0, people.out, 0, n * 16)
    const you = people.you, common = u => { gl.uniformMatrix4fv(u.uVP, false, m); gl.uniform4f(u.uHero, you.x[0], 0, you.z[0], 0); gl.uniform2fv(u.uSun, cam.sun); gl.uniform1f(u.uT, t) }
    // shadows darken the floor once, however many overlap
    gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.blendFunc(gl.DST_COLOR, gl.ZERO)
    gl.useProgram(P.sha.p); common(P.sha.u); gl.uniform3f(P.sha.u.uShade, .7, .66, .86); gl.drawElementsInstanced(gl.TRIANGLES, mesh.i.length, gl.UNSIGNED_SHORT, 0, n)
    gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST)
    gl.useProgram(P.man.p); common(P.man.u); gl.uniform3fv(P.man.u.uPal, COLORS); gl.uniform3fv(P.man.u.uBounce, FLOOR[Math.round(phase)]); gl.drawElementsInstanced(gl.TRIANGLES, mesh.i.length, gl.UNSIGNED_SHORT, 0, n)
  }

  layout(); let rw = vw, rh = innerHeight, tm
  addEventListener('resize', () => { if (innerWidth == rw && (!fine || innerHeight == rh)) return; clearTimeout(tm); tm = setTimeout(() => { rw = innerWidth; rh = innerHeight; layout() }, 120) })
  document.fonts.ready.then(() => layout())
  const loop = n => { frame(n); requestAnimationFrame(loop) }; requestAnimationFrame(loop)
  window.__t = { phase: () => phaseAt(scrollY), settle: () => { intro = 1; people.walk.fresh = true; for (let i = 0; i < 50; i++) frame(performance.now(), .033) }, info: () => ({ n: people.count, tris: mesh.i.length / 3 * people.count * 2 | 0, q, err: gl.getError(), over: document.documentElement.scrollWidth - innerWidth }) }
}
