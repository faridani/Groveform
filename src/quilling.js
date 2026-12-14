import { Color } from 'three'
import { creamTint } from './condition.js'

const tau = Math.PI * 2
const round = Math.round
const point = (x, y) => round(x) + ',' + round(y)
const shadow = new Color('#221333')
const paper = new Color('#ffedb5')

// A strip seen edge-on has a pale cut edge, a pigmented wall and a
// narrow shadow. Keep all three in the same moving piece of the plant.
function colors(hex, marking = 0) {
  const dye = new Color(hex)
  const lip = marking ? creamTint(dye.clone(), Math.sqrt(marking)) : dye.clone()
  return {
    bed: dye.clone().multiplyScalar(0.46).lerp(shadow, 0.26).getStyle(),
    wall: dye.getStyle(),
    edge: lip.lerp(paper, 0.34).getStyle(),
  }
}
function strip(d, palette, width) {
  const rim = Math.max(1, round(width * 0.42))
  return `<g fill="none"><path d="${d}" stroke="#211535" stroke-opacity=".55" stroke-width="${width + 3}" transform="translate(2 3)"/><path d="${d}" stroke="${palette.wall}" stroke-width="${width}"/><path d="${d}" stroke="${palette.edge}" stroke-width="${rim}" transform="translate(-1 -1)"/></g>`
}

function recess(d, palette, thickness) {
  return `<path d="${d}" fill="${palette.bed}" stroke-width="${thickness}"/><path d="${d}" fill="url(#coil-light)" stroke="none"/>`
}

export function quilling(p) {
  const scale = (p.coilspacing ?? 100) / 100
  const pitch = 23 * scale
  const band = round(7 * Math.sqrt(scale))

  // Join half-ellipses with a common vertical tangent. Each half-turn
  // moves one end inward by an equal step until the paper reaches the core.
  function roll(x, y, w, h, angle, palette, clockwise) {
    const rx = Math.max(2, round(w)),
      ry = Math.max(2, round(h))
    const radius = Math.min(rx, ry)
    const steps = Math.max(3, Math.min(14, round((2 * radius) / pitch) + 1))
    const thickness = Math.min(band, Math.max(2, round(radius * 0.18)))
    const rim = `M${-rx} 0a${rx} ${ry} 0 1 1 ${2 * rx} 0a${rx} ${ry} 0 1 1 ${-2 * rx} 0Z`
    let curl = 'M' + -rx + ' 0'
    let last = -rx
    for (let i = 1; i <= steps; i++) {
      const next = round(rx * (1 - i / steps)) * (i % 2 ? 1 : -1)
      const a = Math.abs(next - last) / 2
      curl += `A${a} ${Math.max(1, round((ry * a) / rx))} 0 0 ${+clockwise} ${next} 0`
      last = next
    }
    return `<g transform="translate(${point(x, y)}) rotate(${round(angle)})">${recess(rim, palette, thickness)}${strip(rim + curl, palette, thickness)}</g>`
  }

  function canopy(x, y, w, h, rank, light, dark, willow, needles) {
    const sun = colors(light),
      shade = colors(dark)
    const winding = rank < 0.5
    if (needles) {
      // Upright spool and two oblique rolls at the foot of each tier.
      return (
        roll(x - w * 0.68, y + h * 0.23, w * 0.76, h * 0.46, -32, shade, true) +
        roll(x + w * 0.68, y + h * 0.23, w * 0.76, h * 0.46, 32, shade, false) +
        roll(x, y - h * 0.38, w * 0.56, h * 1.12, 0, sun, winding)
      )
    }
    if (willow) {
      let fringe = ''
      for (let i = -1; i <= 1; i++) {
        const length = h * (1.22 + 0.22 * Math.cos(43 * rank + i * 3))
        fringe += roll(x + w * i * 0.62, y + length, w * 0.29, length, 5 * i, shade, i === 0)
      }
      return fringe + roll(x, y - h * 0.12, w, h * 0.87, 0, sun, winding)
    }
    // Cluster a handful of smaller rolls around an off-center heart.
    const count = 4 + Math.floor(rank * 2)
    let art = ''
    for (let i = 0; i < count; i++) {
      const a = tau * (rank + i / count)
      const dx = Math.cos(a),
        dy = Math.sin(a)
      art += roll(
        x + 0.64 * w * dx,
        y + 0.64 * h * dy,
        w * 0.48,
        h * 0.52,
        12 * dx * dy,
        dy < 0 ? sun : shade,
        i % 2 === 0,
      )
    }
    return (
      art + roll(x - 0.04 * w, y - 0.06 * h, w * 0.62, h * 0.68, 10 * Math.sin(rank * 42), sun, winding)
    )
  }

  // Wind a strip between the actual two quadratic edges. Each return
  // follows a shorter segment of the midrib, preserving bowed leaves.
  function blade(base, mid, tip, left, rank, hex, marking) {
    const width = 1000 * left.distanceTo(mid)
    const length = 1000 * Math.hypot(base.x - tip.x, base.y - tip.y)
    const palette = colors(hex, marking)
    // The quadratic blossom gives the exact control point between any
    // two parameters on the centerline, even when the strip turns back.
    function control(a, b, offset = 0) {
      const coord = (k) =>
        (1 - a) * (1 - b) * base[k] +
        (a + b - 2 * a * b) * mid[k] +
        a * b * tip[k] +
        offset * (left[k] - mid[k])
      return point(1000 * coord('x'), -1000 * coord('y'))
    }
    const start = control(0, 0)
    const end = control(1, 1)
    const rim = `M${start}Q${control(0, 1, 1)} ${end}Q${control(0, 1, -1)} ${start}Z`
    // Dense spikes can contain thousands of florets. Give tiny pieces
    // one pinched loop and reserve the nested strip for wider petals.
    if (width < 13 || length < 26)
      return `<path d="${rim}" fill="${palette.wall}" stroke="${palette.edge}" stroke-width="1.5"/>`
    const steps = Math.min(10, Math.max(2, round(width / pitch)))
    const thickness = Math.min(band, Math.max(2, round(width * 0.09)))
    let curl = 'M' + start
    let from = 0
    for (let i = 1; i <= steps; i++) {
      const sign = i % 2 ? 1 : -1
      const t = 0.5 + 0.5 * sign * (1 - i / steps)
      const offset = (rank < 0.5 ? 1 : -1) * sign * (1 - i / (steps + 1))
      curl += 'Q' + control(from, t, offset) + ' ' + control(t, t)
      from = t
    }
    return recess(rim, palette, thickness) + strip(rim + curl, palette, thickness)
  }

  // Use repeating scrolls inside irregular forms such as bark, citrus and
  // rose petals. Recolor the original paths in place so moving branches
  // still correspond one-to-one with the stem rig.
  function finish(art) {
    const patterns = new Map()
    const pieces = art.replace(/fill="(#[a-f\d]{6})"/gi, (_, hex) => {
      if (!patterns.has(hex)) patterns.set(hex, 'scroll-' + patterns.size)
      return 'fill="url(#' + patterns.get(hex) + ')"'
    })
    let defs = '<defs>'
    if (pieces.includes('url(#coil-light)'))
      defs += `<linearGradient id="coil-light" x1="0" y1="0" x2=".7" y2="1">
        <stop stop-color="#120921" stop-opacity=".55"/>
        <stop offset=".5" stop-color="#481d43" stop-opacity="0"/>
        <stop offset="1" stop-color="#ffdb86" stop-opacity=".36"/>
      </linearGradient>`
    const d =
      'M0 72Q0 1 36 1A35 35 0 0 1 36 71A27 27 0 0 1 36 17A19 19 0 0 1 36 55A11 11 0 0 1 36 33A4 4 0 0 1 36 41'
    for (const [hex, id] of patterns) {
      const palette = colors(hex)
      defs += `<pattern id="${id}" width="72" height="72" patternUnits="userSpaceOnUse" patternTransform="rotate(22) scale(${scale})"><rect width="72" height="72" fill="${palette.bed}"/>${strip(d, palette, 7)}</pattern>`
    }
    return {
      defs: defs + '</defs>',
      art: `<g id="quilling" stroke="#322236" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${pieces}</g>`,
    }
  }
  return { canopy, blade, finish }
}
