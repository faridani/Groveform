import { Color } from 'three'
import { rng } from './catalog.js'

// Reuse a small set of thread colors, including on plants with thousands
// of individual leaves. Offsetting the two rows staggers the stitch ends.
export function embroidery() {
  const spools = new Map()
  const colors = new Map()
  const channel = (v) => Math.round(v * 16) / 16
  function fill(hex, angle = -30) {
    if (!colors.has(hex)) {
      const color = new Color(hex).convertLinearToSRGB()
      color.setRGB(channel(color.r), channel(color.g), channel(color.b))
      colors.set(hex, '#' + color.convertSRGBToLinear().getHexString())
    }
    // Six stitch directions follow individual blades without creating a
    // new SVG pattern for every petal.
    const direction = (((Math.round(angle / 30) % 6) + 6) % 6) * 30
    const dye = colors.get(hex)
    const key = dye + direction
    if (!spools.has(key)) spools.set(key, { id: 'thread-' + spools.size, dye, direction })
    return 'url(#' + spools.get(key).id + ')'
  }

  function finish(markup) {
    // Use the default bias for details such as pollen and fruit.
    const art = markup.replace(/fill="(#[0-9a-f]{6})"/gi, (_, hex) => 'fill="' + fill(hex) + '"')
    let defs = '<defs>'
    for (const { dye, id, direction } of spools.values()) {
      defs += `<pattern id="${id}" patternUnits="userSpaceOnUse" width="32" height="20" patternTransform="rotate(${direction})">
      <rect width="32" height="20" fill="${dye}"/>
      <path d="M0 9H32M0 19H32M1 0V9M17 10V19" stroke="#190f21" stroke-opacity=".46" stroke-width="2"/>
      <path d="M5 3H28M0 13H12M21 13H32" stroke="#fff2cf" stroke-opacity=".39" stroke-width="2.8" stroke-linecap="round"/>
    </pattern>`
    }
    return { art, defs: defs + '</defs>' }
  }
  return { fill, finish }
}

const thread = '#ffebbb'
const outline = '#472d30'

export function seam(d, width = 3) {
  return `<path d="${d}" fill="none" stroke="${thread}" stroke-width="${width}" stroke-dasharray="8 8" stroke-linecap="round"/>`
}

// A scalloped patch and a chain of fern stitches share the same shake
// and wind transform. Pointed boughs keep the conifer silhouette.
export function sewnCanopy(x, y, w, h, light, dark, rank, weeping, conifer) {
  const r = rng(Math.floor(rank * 2147483647))
  const pt = (u, v) => Math.round(x + w * u) + ',' + Math.round(y + h * v)
  let border = ''
  if (conifer) {
    border =
      'M' +
      pt(0, -1.61) +
      'Q' +
      pt(0.38, -0.62) +
      ' ' +
      pt(1.45, 0.84) +
      'Q' +
      pt(1.13, 1.32) +
      ' ' +
      pt(0.62, 0.83) +
      'Q' +
      pt(0, 1.38) +
      ' ' +
      pt(-0.62, 0.83) +
      'Q' +
      pt(-1.13, 1.32) +
      ' ' +
      pt(-1.45, 0.84) +
      'Q' +
      pt(-0.38, -0.62) +
      ' ' +
      pt(0, -1.61)
  } else {
    const lobes = Math.floor(r(7, 11))
    const angle = (2 * Math.PI) / lobes
    const phase = rank * 6.28
    const polar = (a, radius) => {
      const v = Math.sin(a)
      return pt(radius * Math.cos(a), radius * v * (weeping && v > 0 ? 2.25 : 1))
    }
    border = 'M' + polar(phase, 0.92)
    for (let i = 0; i < lobes; i++) {
      const a = phase + i * angle
      border += 'Q' + polar(a + angle * 0.5, r(1.29, 1.53)) + ' ' + polar(a + angle, 0.92)
    }
  }
  border += 'Z'
  const face = conifer
    ? 'M' + pt(0, -1.54) + 'L' + pt(0, 0.77) + 'Q' + pt(-0.57, 0.91) + ' ' + pt(-1.34, 0.82) + 'Z'
    : 'M' +
      pt(-0.82, 0.1) +
      'Q' +
      pt(-0.51, -1.38) +
      ' ' +
      pt(0.62, -0.55) +
      'Q' +
      pt(0.85, 0.25) +
      ' ' +
      pt(0.34, 0.38) +
      'Q' +
      pt(-0.4, 0.86) +
      ' ' +
      pt(-0.82, 0.1) +
      'Z'
  let art = `<path d="${border}" fill="${dark}" stroke="${outline}" stroke-width="7" stroke-linejoin="round"/><path d="${face}" fill="${light}" stroke="none"/>`
  art += seam(border, 3.5)
  if (w > 47 && h > 35) {
    const lean = r(-0.27, 0.27)
    let sprig = 'M' + pt(-lean, 0.55) + 'L' + pt(lean, -0.57)
    for (let i = 0; i < 3; i++) {
      const a = (i - 1) * 0.24
      const u = (lean * (a - 0.13)) / 0.56
      const span = 0.19 + i * 0.074
      sprig += 'M' + pt(u - span, -a - 0.13) + 'L' + pt(u, -a + 0.12) + 'L' + pt(u + span, -a - 0.13)
    }
    art += `<path d="${sprig}" stroke="${thread}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`
  }
  return art
}
