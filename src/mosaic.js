import { Color } from 'three'
import { rng } from './catalog.js'
import { creamTint } from './condition.js'

const tau = 2 * Math.PI
const point = (x, y) => Math.round(x) + ',' + Math.round(y)
const outline = (pts) => 'M' + pts.join('L') + 'Z'
const count = (n, min, max) => Math.min(max, Math.max(min, Math.round(n)))
const ivory = '#ffefd1'
const slate = '#252835'
const amber = 'rgb(247,179,54)'

// Group stones of the same glaze into compound paths. The outline, color
// bands and glints all stay inside the original joint's animation layer.
function panel(r, gap) {
  const faces = new Map()
  let gleams = ''
  function stone(pts, color) {
    if (pts.length < 3) return
    faces.set(color, (faces.get(color) || '') + outline(pts))
    if (r() < 0.24) gleams += 'M' + pts[0] + 'L' + pts[1]
  }
  function finish(rim) {
    let art = `<path d="${outline(rim)}" fill="rgb(43,44,53)" stroke="${slate}" stroke-width="${gap + 3}"/>`
    for (const [color, d] of faces) art += `<path d="${d}" fill="${color}"/>`
    if (gleams)
      art += `<path d="${gleams}" fill="none" stroke="#fffdf4" stroke-opacity=".51" stroke-width="${gap + 1}"/>`
    return `<g stroke="${ivory}" stroke-width="${gap}">${art}</g>`
  }
  return { stone, finish }
}

// Fitted tiles use solid RGB glazes. Keep the specimen's colors while
// cooling shadowed edges and warming the sunlit side.
function glazes(light, dark) {
  const low = new Color(dark).multiplyScalar(0.49).lerp(new Color('#153460'), 0.21)
  const high = new Color(light).multiplyScalar(1.4).lerp(new Color('#ffcf65'), 0.16)
  // Keep bright glaze channels within byte range even in SVG readers
  // that do not clamp CSS colors.
  high.setRGB(Math.min(1, high.r), Math.min(1, high.g), Math.min(1, high.b))
  return [low.getStyle(), new Color(dark).getStyle(), new Color(light).getStyle(), high.getStyle()]
}

export function mosaic(p) {
  const scale = (p.tilesize ?? 100) / 100
  const pitch = 35 * scale
  const gap = Math.round(2.7 * Math.sqrt(scale) * 10) / 10

  // Each fan has its own rotation. A common ring of vertices joins
  // adjacent bands without cracks, including on long willow sprays.
  function canopy(x, y, w, h, rank, light, dark, willow, needles) {
    const r = rng(Math.floor(rank * 2147483647))
    const colors = glazes(light, dark)
    const { stone, finish } = panel(r, gap)
    const size = Math.sqrt(w * h)
    const bands = count(size / pitch, 1, 5)
    const steps = count((tau * size) / (pitch * 1.65), 6, 18)
    const n = needles ? 3 * Math.round(steps / 3) : steps
    const phase = r(0, tau)
    const profile = []
    for (let i = 0; i < n; i++) {
      if (needles) {
        // Include all three corners even on the smallest bough.
        const edge = (3 * i) / n
        const t = edge % 1
        if (edge < 1) profile.push([1.52 * t, -1.6 + 2.6 * t])
        else if (edge < 2) profile.push([1.52 - 3.04 * t, 1 - 0.22 * Math.sin(Math.PI * t)])
        else profile.push([-1.52 * (1 - t), 1 - 2.6 * t])
      } else {
        const a = phase + (tau * i) / n
        const u = Math.cos(a),
          v = Math.sin(a)
        const reach = 1.04 + 0.1 * Math.sin(5 * a + phase)
        profile.push([u * reach, v * reach * (willow && v > 0 ? 2.4 : 1)])
      }
    }
    const ring = (t) =>
      profile.map(([u, v]) => {
        const d = t === 1 ? 1 : t * r(0.91, 1.09)
        return point(x + w * (u * d - 0.11 * (1 - t)), y + h * (v * d - 0.16 * (1 - t)))
      })
    let inner = ring(0.5 / (bands + 0.5))
    stone(inner, r() < 0.3 ? amber : colors[3])
    for (let row = 1; row <= bands; row++) {
      const outer = ring((row + 0.5) / (bands + 0.5))
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n
        const [u, v] = profile[i]
        const tone = count(1.55 - 0.74 * v - 0.36 * u + r(-1.08, 1.08), 0, 3)
        const gold = row === bands && r() < 0.055
        stone([inner[i], outer[i], outer[next], inner[next]], gold ? amber : colors[tone])
      }
      inner = outer
    }
    return finish(inner)
  }

  // Stagger cuts along the midrib. The original quadratic edges define
  // both the surface and the narrowing tips of long leaves and petals.
  function blade(base, mid, tip, side, rank, hex, marking) {
    const width = 1000 * side.distanceTo(mid)
    const span = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
    const length = 1000 * (span(base, mid) + span(mid, tip))
    const r = rng(Math.floor(rank * 2147483647))
    const half = count(width / (2 * pitch), 1, 4)
    const cols = width < pitch * 0.68 ? 1 : 2 * half
    const rows = count(length / pitch, 2, 26)
    const at = (t, f) => {
      const a = (1 - t) ** 2,
        b = 2 * t * (1 - t)
      const coord = (k) => a * base[k] + b * (mid[k] + f * (side[k] - mid[k])) + t * t * tip[k]
      return point(coord('x') * 1000, -coord('y') * 1000)
    }
    const grout = Math.min(gap, Math.max(0.7, Math.round(width * 0.14)))
    const start = at(0, 0),
      end = at(1, 0)
    const cream = marking ? creamTint(new Color(hex), Math.sqrt(marking)).getStyle() : null
    // Small florets need just one stone. Dense lavender spikes can
    // contain several thousand, each with a separate release rank.
    if (rows === 2 && cols === 1) {
      const d = outline([start, at(0.47, 1), end, at(0.56, -1)])
      const color = cream || new Color(hex).getStyle()
      return `<path d="${d}" fill="${color}" stroke="${slate}" stroke-width="${grout}"/>`
    }
    const { stone, finish } = panel(r, grout)
    const colors = glazes(hex, '#' + new Color(hex).multiplyScalar(0.68).getHexString())
    let prev = Array(cols + 1).fill(start)
    const left = [start],
      right = []
    for (let i = 1; i <= rows; i++) {
      const line = []
      for (let j = 0; j <= cols; j++) {
        const f = 1 - (2 * j) / cols
        const cut = (i + 0.28 * Math.abs(f) + r(-0.12, 0.12)) / rows
        line.push(i === rows ? end : at(cut, f))
      }
      for (let j = 0; j < cols; j++) {
        const tone = count(1.1 + i / rows + (j < cols / 2 ? 0.6 : -0.6) + r(-0.9, 0.9), 0, 3)
        const rim = cream && j === (rank < 0.5 ? 0 : cols - 1)
        const face = [prev[j], line[j]]
        if (i < rows) face.push(line[j + 1])
        if (i > 1) face.push(prev[j + 1])
        stone(face, rim ? cream : colors[tone])
      }
      left.push(line[0])
      if (i < rows) right.unshift(line[cols])
      prev = line
    }
    return finish([...left, ...right])
  }

  // Use repeating broken stone for the remaining hex fills on bark,
  // fruit and specialized flowers. Reuse glazes across similar shades.
  function finish(art) {
    const patterns = new Map()
    const paint = (_, hex) => {
      const dye = hex.replace(/[a-f\d]{2}/gi, (pair) =>
        Math.min(255, Math.round(parseInt(pair, 16) / 16) * 16)
          .toString(16)
          .padStart(2, '0'),
      )
      if (!patterns.has(dye)) patterns.set(dye, 'stone-' + patterns.size)
      return 'fill="url(#' + patterns.get(dye) + ')"'
    }
    const pieces = art.replace(/fill="(#[a-f\d]{6})"/gi, paint)
    let defs = '<defs>'
    for (const [dye, id] of patterns)
      defs += `<pattern id="${id}" patternUnits="userSpaceOnUse" width="96" height="96" patternTransform="rotate(-12) scale(${scale})">
      <rect width="96" height="96" fill="${dye}"/>
      <path d="M0 0H32L27 30L0 35ZM27 30L64 36L59 64L33 70ZM59 64L96 61V96H65Z" fill="#fff3c8" opacity=".22"/>
      <path d="M65 0H96V35L64 36ZM0 61L33 70L32 96H0Z" fill="#1b2043" opacity=".32"/>
      <path d="M0 0H96V96H0ZM0 35L27 30L64 36L96 35M0 61L33 70L59 64L96 61M32 0L27 30L33 70L32 96M65 0L64 36L59 64L65 96" fill="none" stroke="${ivory}" stroke-width="3"/>
      <path d="M5 7L22 6M39 74L53 70M65 69L85 67" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>
    </pattern>`
    return {
      defs: defs + '</defs>',
      art: `<g id="mosaic" stroke="${slate}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${pieces}</g>`,
    }
  }
  return { canopy, blade, finish }
}
