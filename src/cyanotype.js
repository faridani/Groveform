import { Color } from 'three'
import { rng } from './catalog.js'

const pt = (x, y) => Math.round(x) + ',' + Math.round(y)

// Each pass has a wandering edge and dry brush ends. Keep the coating on
// the page so the plant can blow across it without moving the grain.
function brush(width, r, inset) {
  const left = -width / 2 + inset,
    top = -1180 + inset
  const right = -left,
    bottom = 130 - inset
  let d = ''
  function edge(x, y, dx, dy) {
    const length = Math.abs(dx || dy)
    const u = Math.sign(dx),
      v = Math.sign(dy)
    let depth = 0
    for (let i = 0; i < length; i += r(4, 11)) {
      depth = depth * 0.94 + r(-3, 3)
      const bristle = r() < 0.12 ? r(7, 19) : r(-3, 3)
      const shift = depth + bristle
      d += (d ? 'L' : 'M') + pt(x + u * i - v * shift, y + v * i + u * shift)
    }
  }
  edge(left, top, right - left, 0)
  edge(right, top, 0, bottom - top)
  edge(right, bottom, left - right, 0)
  edge(left, bottom, 0, top - bottom)
  return d + 'Z'
}

export function cyanotype(art, width, seed) {
  const r = rng(seed + 7991)
  let flecks = ''
  for (let i = 0; i < 190; i++) flecks += 'M' + pt(r(0, 192), r(0, 192)) + 'l' + pt(r(1, 4), r(-1, 1))
  const wash = brush(width, r, 46)
  const paper = `<defs>
  <radialGradient id="indigo" cx="41%" cy="34%" r="80%"><stop stop-color="#1274a6"/><stop offset=".55" stop-color="#084a8c"/><stop offset="1" stop-color="#0d245e"/></radialGradient>
  <pattern id="grain" width="192" height="192" patternUnits="userSpaceOnUse"><path d="${flecks}" stroke="#dcf3eb" stroke-width="1.6" stroke-linecap="round" opacity=".18"/></pattern>
  </defs><g id="cyanotype">
  <path fill="#1971a6" opacity=".55" d="${brush(width, r, 34)}"/>
  <path fill="url(#indigo)" d="${wash}"/>
  <path fill="url(#grain)" d="${wash}"/>
  </g>`
  // Lighter source colors block more of the blue. Apply the transparency
  // per shape so overlapping leaflets expose a brighter silhouette.
  const exposure = art.replace(
    /(fill|stroke)="(#[\da-f]{6})"(?: fill-opacity="([\d.]+)")?/gi,
    (_, attr, hex, opacity = '1') => {
      const c = new Color(hex).convertLinearToSRGB()
      const value = 0.32 * c.r + 0.57 * c.g + 0.11 * c.b
      const fill = new Color('#56b5d7')
        .lerp(new Color('#fffde8'), Math.min(1, value * 1.28))
        .getHexString()
      if (attr === 'stroke') return 'stroke="#' + fill + '"'
      return `fill="#${fill}" fill-opacity="${(+opacity * (0.42 + 0.55 * value)).toFixed(3)}"`
    },
  )
  return {
    paper,
    art:
      '<g stroke="#d7f9ff" stroke-width="1.35" stroke-opacity=".67" stroke-linejoin="round">' +
      exposure +
      '</g>',
  }
}

// Project short side veins onto each half of the same quadratic blade
// used by the illustration. Even a deeply bowed petal keeps its midrib.
export function cyanVeins(base, mid, tip, side, breadth, leaf) {
  function on(t, f = 0) {
    const b = 2 * t * (1 - t)
    const coord = (k) => (1 - t) ** 2 * base[k] + b * (mid[k] + f * (side[k] - mid[k])) + t * t * tip[k]
    return pt(1000 * coord('x'), -1000 * coord('y'))
  }
  let veins = 'M' + on(0) + 'Q' + pt(1000 * mid.x, -1000 * mid.y) + ' ' + on(1)
  if (!leaf && breadth > 0.026) {
    for (const f of [-0.55, 0.55])
      veins +=
        'M' +
        on(0) +
        'Q' +
        pt(1000 * (mid.x + f * (side.x - mid.x)), -1000 * (mid.y + f * (side.y - mid.y))) +
        ' ' +
        on(1)
  } else if (breadth > 0.026)
    for (let i = 1; i <= 6; i++) {
      const t = i * 0.12
      for (const f of [-1, 1])
        veins += 'M' + on(t) + 'Q' + on(t + 0.04, f * 0.54) + ' ' + on(t + 0.14, f * 0.88)
    }
  return `<path d="${veins}" fill="none" stroke="#158" stroke-opacity=".52" stroke-width="${Math.min(2.1, breadth * 52)}" />`
}

// A leafy fan replaces each rounded canopy patch, keeping its original
// joint and release rank. Batch the leaflets into two paths per fan.
export function cyanSpray(x, y, w, h, anchor, rank, light, dark, willow, needles) {
  const r = rng(Math.floor(rank * 1e8))
  const bx = anchor.x * 1000,
    by = -anchor.y * 1000
  let stems = ''
  const leaves = ['', '']
  const size = Math.sqrt(w * h)
  const shoots = needles ? 4 : 6
  for (let i = 0; i < shoots; i++) {
    const a = (i / (shoots - 1) - 0.5) * 2.8 + r(-0.19, 0.19)
    const ex = x + w * Math.sin(a) * r(0.71, 1.02)
    const ey = willow ? y + h * r(1.2, 2.9) : y - h * Math.cos(a) * r(0.58, needles ? 1.48 : 1.02)
    const cx = (bx + ex) * 0.5 + w * r(-0.18, 0.18)
    const cy = (by + ey) * 0.5 - h * r(0.08, 0.36)
    stems += 'M' + pt(bx, by) + 'Q' + pt(cx, cy) + ' ' + pt(ex, ey)
    const n = needles ? 11 : willow ? 10 : 7
    for (let j = 0; j < n; j++) {
      const t = 0.26 + (0.74 * j) / (n - 1)
      const u = 1 - t
      const sx = u * u * bx + 2 * t * u * cx + t * t * ex,
        sy = u * u * by + 2 * t * u * cy + t * t * ey
      const direction = Math.atan2(u * (cy - by) + t * (ey - cy), u * (cx - bx) + t * (ex - cx))
      const angle = direction + (j === n - 1 ? 0 : (j % 2 ? 1 : -1) * r(0.59, 1.15))
      const length = size * r(0.27, 0.52) * (1 - 0.24 * t)
      const dx = Math.cos(angle) * length,
        dy = Math.sin(angle) * length
      const breadth = needles ? 0.14 : willow ? 0.22 : r(0.35, 0.54)
      leaves[j % 2] +=
        'M' +
        pt(sx, sy) +
        'q' +
        pt(dx * 0.37 - dy * breadth, dy * 0.37 + dx * breadth) +
        ' ' +
        pt(dx, dy) +
        'Q' +
        pt(sx + dx * 0.47 + dy * breadth, sy + dy * 0.47 - dx * breadth) +
        ' ' +
        pt(sx, sy) +
        'Z'
    }
  }
  return `<path d="${stems}" fill="none" stroke-width="2.6"/><path d="${leaves[0]}" fill="${dark}"/><path d="${leaves[1]}" fill="${light}"/>`
}
