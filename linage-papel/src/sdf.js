// Distance to the outline of a heading, so the paper can be cut along its letters.
const INF = 1e20
function edt1(f, o, st, n, v, z, g) {
  v[0] = 0; z[0] = -INF; z[1] = INF; g[0] = f[o]
  for (let q = 1, k = 0, s = 0; q < n; q++) {
    g[q] = f[o + q * st]
    do { const r = v[k]; s = (g[q] - g[r] + q * q - r * r) / (q - r) / 2 } while (s <= z[k] && --k > -1)
    k++; v[k] = q; z[k] = s; z[k + 1] = INF
  }
  for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; f[o + q * st] = g[r] + (q - r) * (q - r) }
}
function edt(d, w, h) {
  const m = Math.max(w, h), g = new Float64Array(m), z = new Float64Array(m + 1), v = new Uint16Array(m)
  for (let x = 0; x < w; x++) edt1(d, x, w, h, v, z, g)
  for (let y = 0; y < h; y++) edt1(d, y * w, 1, w, v, z, g)
}
export function headingSDF(el, scale, pad = 30) {
  const box = el.getBoundingClientRect(), cs = getComputedStyle(el), W = Math.ceil((box.width + pad * 2) * scale), H = Math.ceil((box.height + pad * 2) * scale)
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d', { willReadFrequently: true })
  g.scale(scale, scale); g.font = `400 ${cs.fontSize} "Dela Gothic One"`; g.letterSpacing = cs.letterSpacing; g.fillStyle = '#000'
  const node = el.firstChild, re = /\S+/g, asc = g.measureText('H').fontBoundingBoxAscent; let m
  while (m = re.exec(node.data)) { // each word exactly where the browser laid it out
    const r = document.createRange(); r.setStart(node, m.index); r.setEnd(node, m.index + m[0].length)
    const b = r.getBoundingClientRect(); g.fillText(m[0], b.left - box.left + pad, b.top - box.top + pad + asc)
  }
  const a = g.getImageData(0, 0, W, H).data, n = W * H, out = new Float64Array(n), inn = new Float64Array(n), sd = new Float32Array(n)
  for (let i = 0; i < n; i++) { const v = a[i * 4 + 3] / 255, d = .5 - v; out[i] = v == 1 ? 0 : v == 0 ? INF : Math.max(0, d) ** 2; inn[i] = v == 1 ? INF : v == 0 ? 0 : Math.max(0, -d) ** 2 }
  edt(out, W, H); edt(inn, W, H)
  for (let i = 0; i < n; i++) sd[i] = (Math.sqrt(inn[i]) - Math.sqrt(out[i])) / scale
  return { sd, W, H, pad, w: box.width + pad * 2, h: box.height + pad * 2, font: parseFloat(cs.fontSize) }
}
