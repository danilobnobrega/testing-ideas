import { N, figures } from './figures.js'
import { toggle, pluck } from './sound.js'

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = t => t * t * (3 - 2 * t), L = (a, b, t) => a + (b - a) * t
const canvas = $('#gl'), gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })

// ---------- drawing ----------
const SEG = 56, FL = 14
const vs = `#version 300 es
precision highp float;
layout(location=0) in vec2 q; layout(location=1) in vec4 ab; layout(location=2) in vec4 col; layout(location=3) in vec4 st; layout(location=4) in vec2 z;
uniform vec2 uRes; uniform float uPx,uShadow; out vec4 vC; out float vE,vW,vX;
const float PI=3.14159265;
// st: where it was plucked, how far, seconds since release (<0 while held), pitch
float shape(float x){
  float s=st.x;
  if(st.z<0.) { float k=x<s?x/s:(1.-x)/(1.-s); return st.y*(k-.12*exp(-pow((x-s)*28.,2.))); }
  float y=0.; for(int i=1;i<=9;i++){ float n=float(i); y+=sin(n*PI*s)*sin(n*PI*x)/(n*n)*cos(n*st.w*st.z)*exp(-st.z*(1.15+.32*n*n)); }
  return st.y*y*2./(PI*PI*s*(1.-s));
}
void main(){
  vec2 d=ab.zw-ab.xy; float len=max(length(d),1.); vec2 u=d/len,n=vec2(-u.y,u.x);
  float x=q.x,e=.004; vec2 p=ab.xy+d*x+n*shape(x);
  vec2 T=normalize(d*2.*e+n*(shape(x+e)-shape(x-e))); vec2 m=vec2(-T.y,T.x);
  float lift=mix(z.x,z.y,x), w=(col.a+lift*.12)*(1.+uShadow*1.6);
  p+=m*q.y*(w*.5+.75/uPx)+uShadow*vec2(5.+lift*4.,9.+lift*7.);
  vE=q.y*(w*.5+.75/uPx)*uPx; vW=w*.5*uPx; vX=x*len;
  float light=.72+.1*lift+.18*sin(x*PI);
  vC=mix(vec4(col.rgb*min(light,1.12),1.),vec4(.012,.09,.065,.42),uShadow);
  gl_Position=vec4(p/uRes*2.-1.,0.,1.); gl_Position.y*=-1.;
}`
const fs = `#version 300 es
precision highp float; in vec4 vC; in float vE,vW,vX; out vec4 o;
void main(){ float a=clamp(vW+.5-abs(vE),0.,1.); float r=vE/max(vW,.6);
  float ply=.93+.07*sin(vX*1.1+r*2.); vec3 c=vC.rgb*ply*(1.-.22*max(r,0.)); a*=vC.a; o=vec4(c*a,a); }`
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(x)); return x }
const pg = gl.createProgram(); gl.attachShader(pg, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pg, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pg); gl.useProgram(pg)
const U = n => gl.getUniformLocation(pg, n), uRes = U('uRes'), uPx = U('uPx'), uShadow = U('uShadow')
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
{ const q = []; for (let i = 0; i <= SEG; i++) q.push(i / SEG, -1, i / SEG, 1); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(q), gl.STATIC_DRAW) }
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
const data = new Float32Array(N * FL), buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW)
;[[1, 4, 0], [2, 4, 4], [3, 4, 8], [4, 2, 12]].forEach(([l, n, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, FL * 4, o * 4); gl.vertexAttribDivisor(l, 1) })
gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(10 / 255, 58 / 255, 44 / 255, 1)

// ---------- page ----------
let W = 1, H = 1, dpr = 1, tops = []
const secs = $$('.s'), copies = secs.map(s => s.querySelector('.copy,.knot')), rowEls = $$('dl div'), knotEl = $('.knot')
const S = { W, H, t: 0, m: false, rows: [], kx: 0, ky: 0, kw: 1, kh: 1, pull: 0 }
function resize() {
  W = innerWidth; H = canvas.clientHeight; dpr = Math.min(devicePixelRatio, 2)
  canvas.width = W * dpr; canvas.height = H * dpr; gl.viewport(0, 0, canvas.width, canvas.height)
  tops = secs.map(s => s.getBoundingClientRect().top + scrollY)
  S.W = W; S.H = H; S.m = W < 820; S.kw = knotEl.offsetWidth; S.kh = knotEl.offsetHeight
}
function phase() {
  let f = 0; const h = innerHeight
  for (let i = 1; i < tops.length; i++) f += clamp((scrollY - (tops[i] - h * .94)) / (h * .935))
  return f
}

// ---------- hand ----------
const hand = { x: -1, y: -1, px: -1, py: -1, on: false, last: -9 }
const move = (x, y) => { if (!hand.on) { hand.px = x; hand.py = y } hand.x = x; hand.y = y; hand.on = true; hand.last = now }
let now = 0
addEventListener('pointermove', e => { if (e.pointerType != 'touch') move(e.clientX, e.clientY) })
document.addEventListener('pointerleave', () => hand.on = false)
addEventListener('touchstart', e => { hand.on = false; move(e.touches[0].clientX, e.touches[0].clientY) }, { passive: true })
addEventListener('touchmove', e => move(e.touches[0].clientX, e.touches[0].clientY), { passive: true })
addEventListener('touchend', () => hand.on = false)
addEventListener('pointerdown', e => ripple(e.clientX, e.clientY))
let wave = null
const ripple = (x, y) => { wave = { x, y, r: 0 } }
$('#sound').addEventListener('click', async e => { const on = await toggle(); e.target.textContent = on ? 'Sound is on' : 'Play with sound'; e.target.setAttribute('aria-pressed', on) })
$$('[data-enter]').forEach(a => {
  a.addEventListener('click', e => { if (a.getAttribute('href') == '#') e.preventDefault() }) // set the real address in index.html
  a.addEventListener('pointerenter', () => { const r = a.getBoundingClientRect(); ripple(r.left + r.width / 2, r.top + r.height / 2) })
})

// ---------- threads ----------
const rnd = i => { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s) }
const T = Array.from({ length: N }, (_, i) => ({ s: .5, d: 0, age: 99, w: 30, held: false, dist: 0, seen: false, give: 16 + 104 * rnd(i) ** 2, r: rnd(i + .5) }))
const a = {}, b = {}
const letGo = (h, len) => { h.held = false; h.age = 0; h.w = clamp(26000 / (len + 260), 14, 46); pluck(clamp(1 - len / (W * 1.05)), clamp(Math.abs(h.d) / 90), h.pan) }

let f = 0, prev = performance.now(), mx = 0, my = 0, avg = 0
function frame(ms) {
  requestAnimationFrame(frame)
  const raw = (ms - prev) / 1000, dt = clamp(raw, .001, .04); prev = ms; now += dt; avg = L(avg, raw, .04)
  S.t = calm ? 0 : now
  f = L(f, phase(), 1 - Math.exp(-dt * 6))
  const i0 = Math.min(4, Math.floor(f)), k = clamp(f - i0)

  copies.forEach((c, i) => { const o = 1 - smooth(clamp((Math.abs(f - i) - .03) / .17)); c.style.opacity = o; c.style.visibility = o < .02 ? 'hidden' : 'visible' })
  if (i0 >= 3) {
    const y = 74 - copies[4].getBoundingClientRect().top | 0
    copies[4].style.maskImage = y > 0 ? `linear-gradient(transparent ${y}px, #000 ${y + 34}px)` : 'none'
    rowEls.forEach((r, i) => S.rows[i] = r.getBoundingClientRect().top)
    S.rows[7] = rowEls[6].getBoundingClientRect().bottom
  }
  // the final button leans towards the hand and takes the threads with it
  const near = f > 4.6 && hand.on ? 1 : 0, reach = Math.hypot(hand.x - W / 2, hand.y - innerHeight / 2)
  mx = L(mx, near * (hand.x - W / 2) * .22, 1 - Math.exp(-dt * 7)); my = L(my, near * (hand.y - innerHeight / 2) * .22, 1 - Math.exp(-dt * 7))
  S.pull = L(S.pull, near && reach < S.kw * .55 ? 1 : 0, 1 - Math.exp(-dt * 5))
  S.kx = W / 2 + mx; S.ky = secs[5].getBoundingClientRect().top + innerHeight / 2 + my; knotEl.style.transform = `translate(${mx}px,${my}px)`

  // left alone, something brushes across it now and then
  if (!calm && now - hand.last > 3.5) {
    const c = (now % 5) / 1.5
    if (c < 1) { if (!hand.on) { hand.px = -50; hand.py = H * .3 } hand.on = true; hand.x = L(-60, W + 60, smooth(c)); hand.y = H * (.5 + .36 * Math.sin(now * .7 + c * 2)) } else hand.on = false
  }
  if (wave) { wave.r += dt * 1500; if (wave.r > W + H) wave = null }

  const hop = Math.hypot(hand.x - hand.px, hand.y - hand.py)
  for (let i = 0; i < N; i++) {
    const h = T[i]
    figures[i0](i, a, S)
    if (k > 0) {
      figures[i0 + 1](i, b, S)
      const e = smooth(clamp(k * 1.5 - (i / N) * .5))
      // take whichever end is closer, so threads swing over instead of crossing themselves
      const e2 = smooth(clamp(k * 1.5 - (1 - i / N) * .5))
      a.ax = L(a.ax, b.ax, e); a.ay = L(a.ay, b.ay, e); a.az = L(a.az, b.az, e)
      a.bx = L(a.bx, b.bx, e2); a.by = L(a.by, b.by, e2); a.bz = L(a.bz, b.bz, e2)
      a.c = [L(a.c[0], b.c[0], e), L(a.c[1], b.c[1], e), L(a.c[2], b.c[2], e)]
    }
    const dx = a.bx - a.ax, dy = a.by - a.ay, len = Math.max(1, Math.hypot(dx, dy)), nx = -dy / len, ny = dx / len
    const at = (x, y) => (x - a.ax) * nx + (y - a.ay) * ny, along = (x, y) => ((x - a.ax) * dx + (y - a.ay) * dy) / (len * len)
    h.age += dt
    if (hand.on) {
      const d = at(hand.x, hand.y), s = along(hand.x, hand.y), was = h.seen ? h.dist : at(hand.px, hand.py)
      const give = h.give * clamp(Math.min(s, 1 - s) * len / 160)
      if (h.held) {
        if (s < .02 || s > .98 || Math.abs(d) > give || d * h.d < 0) letGo(h, len)
        else { h.d = d; h.s = s }
      } else if (was * d < 0 && s > .02 && s < .98) {
        h.s = s; h.pan = hand.x / W * 2 - 1
        if (Math.abs(d) < give) { h.held = true; h.d = d } else if (hop > 1) { h.d = clamp(d, -give, give); letGo(h, len) }
      }
      h.dist = d; h.seen = true
    } else { if (h.held) letGo(h, len); h.seen = false }
    if (wave && !h.held) {
      const mxd = (a.ax + a.bx) / 2 - wave.x, myd = (a.ay + a.by) / 2 - wave.y, r = Math.hypot(mxd, myd)
      if (r < wave.r && r > wave.r - dt * 1500) { h.s = .2 + .6 * h.r; h.d = (h.r > .5 ? 1 : -1) * (10 + 16 * h.r); h.pan = h.r * 2 - 1; letGo(h, len) }
    }
    const j = i * FL
    data[j] = a.ax; data[j + 1] = a.ay; data[j + 2] = a.bx; data[j + 3] = a.by
    data[j + 4] = a.c[0]; data[j + 5] = a.c[1]; data[j + 6] = a.c[2]; data[j + 7] = S.m ? 1.05 : 1.35
    data[j + 8] = clamp(h.s, .02, .98); data[j + 9] = h.age > 5 && !h.held ? 0 : h.d; data[j + 10] = h.held ? -1 : h.age; data[j + 11] = h.w
    data[j + 12] = a.az; data[j + 13] = a.bz
  }
  hand.px = hand.x; hand.py = hand.y

  gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); gl.clear(gl.COLOR_BUFFER_BIT)
  gl.uniform2f(uRes, W, H); gl.uniform1f(uPx, dpr)
  gl.uniform1f(uShadow, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, SEG * 2 + 2, N)
  gl.uniform1f(uShadow, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, SEG * 2 + 2, N)
}
document.fonts.ready.then(() => {
  resize(); f = phase(); new ResizeObserver(resize).observe(document.body); addEventListener('resize', resize)
  window.__t = { phase, jump: () => f = phase(), info: () => ({ ms: +(avg * 1000).toFixed(1), f: +f.toFixed(2), held: T.filter(h => h.held).length, over: document.documentElement.scrollWidth - innerWidth }) }
  requestAnimationFrame(frame)
})
