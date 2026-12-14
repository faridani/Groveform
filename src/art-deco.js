import { Color, SRGBColorSpace } from 'three'
import { creamTint } from './condition.js'

const round = Math.round
const point = (x, y) => round(x) + ',' + round(y)
const ink = '#0a202e'
const foil = 'url(#deco-gold)'
const line = (d, stroke, width) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}"/>`
const shape = (d, fill) => `<path d="${d}" fill="${fill}" stroke="none"/>`

// Lacquer keeps warm seasonal reds, yellow and white flowers. Cool the
// greens to jade and use a deeper shade on alternating panels.
function enamel(hex, shade = 1) {
  const dye = new Color(hex)
  const { h, s, l } = dye.getHSL({}, SRGBColorSpace)
  const jade = Math.max(0, 1 - Math.abs(h - 0.31) / 0.19)
  dye.setHSL(h + 0.118 * jade, Math.min(1, s * 1.26 + 0.1), (0.075 + l * 0.83) * shade, SRGBColorSpace)
  return dye.getStyle()
}

export function artDeco(p) {
  const rays = p.fanrays ?? 7

  // Build each fan in the local frame of its spray. The three rims
  // share a silhouette, with a separate scallop for every radial panel.
  function canopy(x, y, w, h, rank, light, dark, willow, needles) {
    const angle = round(Math.sin(rank * 53) * (needles ? 6 : willow ? 10 : 23))
    const foot = willow ? 0.62 : 0.9
    const tilt = willow ? 180 + angle : angle
    const span = needles ? 1.46 : willow ? 0.96 : 1.25
    const width = (w * (needles ? 1.42 : 1.05)) / Math.sin(span)
    const height = h * (needles ? 2.42 : willow ? 2.96 : 1.91)
    const weight = Math.min(5, Math.max(1, round(Math.sqrt(w * h) * 0.036)))
    function at(i, t) {
      const u = (2 * i) / rays - 1
      const reach = needles ? 1 - 0.38 * Math.abs(u) : 1
      return point(width * Math.sin(u * span) * t, -height * Math.cos(u * span) * t * reach)
    }
    const curve = (i, t) =>
      needles
        ? 'L' + at(i + 0.5, t * 1.1) + 'L' + at(i + 1, t)
        : 'Q' + at(i + 0.5, t * (1 + 0.55 / rays)) + ' ' + at(i + 1, t)
    let edge = 'M' + at(0, 1),
      border = 'M' + at(0, 0.91),
      band = 'M' + at(0, 0.81)
    let alternate = '',
      spokes = '',
      accents = ''
    for (let i = 0; i < rays; i++) {
      edge += curve(i, 1)
      border += curve(i, 0.91)
      band += curve(i, 0.81)
      if (i % 2 === 0) alternate += 'M0,0L' + at(i, 1) + curve(i, 1) + 'Z'
      if (i) spokes += 'M0,0L' + at(i, 0.91)
      const m = i + 0.5
      accents +=
        'M' + at(m, 0.73) + 'L' + at(m - 0.11, 0.6) + 'L' + at(m, 0.36) + 'L' + at(m + 0.11, 0.6) + 'Z'
    }
    const outline = edge + 'L0,0Z'
    const sun = Math.max(3, round(Math.min(w, h) * 0.17))
    return `<g transform="translate(${x} ${y}) rotate(${tilt}) translate(0 ${round(foot * h)})">
      ${shape(outline, enamel(light))}
      ${shape(alternate, enamel(dark, 0.72))}
      ${line(outline, ink, weight * 2)}
      ${line(border, ink, weight * 2.9)}
      ${line(border, foil, weight * 1.7)}
      ${line(spokes, foil, weight * 0.78)}
      ${line(band, foil, weight * 0.65)}
      ${shape(accents, foil)}
      <circle cx="0" cy="0" r="${sun}" fill="${foil}" stroke="${ink}" stroke-width="${weight}"/>
      <circle cx="0" cy="0" r="${round(sun * 0.55)}" fill="rgb(10,32,46)" stroke="none"/>
    </g>`
  }

  // A pair of quadratic edges shares the blade's original midrib.
  // Sample both at the same parameter to fit the gold chevrons to
  // a curved leaf, even after its crown and stem are trained sideways.
  function blade(base, mid, tip, left, rank, hex, marking) {
    const project = (a, b, c, side) => {
      const coord = (k) => a * base[k] + b * (mid[k] + side * (left[k] - mid[k])) + c * tip[k]
      return point(1000 * coord('x'), -1000 * coord('y'))
    }
    const at = (t, side = 0) => project((1 - t) ** 2, 2 * t * (1 - t), t * t, side)
    const start = at(0),
      end = at(1)
    const arc = (side) => 'Q' + project(0, 1, 0, side) + ' '
    const outline = 'M' + start + arc(1) + end + arc(-1) + start + 'Z'
    const width = left.distanceTo(mid) * 1000
    const length = Math.hypot(tip.x - base.x, tip.y - base.y) * 1000
    const lip = marking ? creamTint(new Color(hex), Math.sqrt(marking)).getStyle() : foil
    // Border ticks keep even grass and fine palm leaflets adjustable.
    // A normalized perimeter makes one pair of marks per ray without
    // adding a separate SVG node to thousands of tiny florets.
    if (width < 14 || length < 24)
      return `<path d="${outline}" pathLength="${2 * rays}" fill="${enamel(hex)}" stroke="${lip}" stroke-dasharray=".56 .44" stroke-linecap="butt" stroke-width="1.8"/>`
    const weight = Math.max(1, Math.min(5, round(width * 0.063)))
    const half = 'M' + start + arc(rank < 0.5 ? 1 : -1) + end + arc(0) + start + 'Z'
    const inset = 'M' + start + arc(0.84) + end + arc(-0.84) + start + 'Z'
    let stripes = ''
    const count = Math.min(rays, Math.max(1, Math.floor(length / 14)))
    for (let i = 0; i < count; i++) {
      const t = 0.12 + (0.74 * (i + 0.5)) / count
      const shoulder = t + 0.39 * t * (1 - t)
      stripes += 'M' + at(shoulder, 0.84) + 'L' + at(t) + 'L' + at(shoulder, -0.84)
    }
    return (
      shape(outline, enamel(hex)) +
      shape(half, enamel(hex, 0.59)) +
      line(outline, ink, weight * 1.74) +
      line(inset, lip, weight) +
      line(stripes, foil, weight * 0.72) +
      line('M' + start + arc(0) + end, '#f6c766', weight)
    )
  }

  // Stems, pods and species-specific flowers use the original paths.
  // Reuse a diamond inlay for each pigment. The path count in the stem
  // group stays identical as its joints bend in wind.
  function finish(art) {
    const patterns = new Map()
    const pieces = art.replace(/fill="(#[a-f\d]{6})"/gi, (_, hex) => {
      if (!patterns.has(hex)) patterns.set(hex, 'inlay-' + patterns.size)
      return 'fill="url(#' + patterns.get(hex) + ')"'
    })
    let defs = '<defs>'
    if (pieces.includes(foil))
      defs += `<linearGradient id="deco-gold" x1="0" y1="0" x2="1" y2=".33">
        <stop stop-color="#ce862e"/><stop offset=".24" stop-color="#fff0aa"/>
        <stop offset=".5" stop-color="#ebb447"/><stop offset=".8" stop-color="#fff1b5"/>
        <stop offset="1" stop-color="#ce892e"/>
      </linearGradient>`
    const scale = round((100 * 7) / rays) / 100
    for (const [hex, id] of patterns) {
      defs += `<pattern id="${id}" width="52" height="88" patternUnits="userSpaceOnUse" patternTransform="scale(${scale})">
        <rect width="52" height="88" fill="${enamel(hex, 0.77)}"/>
        <path d="M26 0L52 44L26 88L0 44Z" fill="${enamel(hex)}" stroke="#daa252" stroke-width="2"/>
        <path d="M26 21L34 44L26 67L18 44Z" fill="#f9cf72"/>
      </pattern>`
    }
    return {
      defs: defs + '</defs>',
      art: `<g id="art-deco" data-rays="${rays}" stroke="${ink}" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${pieces}</g>`,
    }
  }

  return { canopy, blade, finish }
}
