import { Color, SRGBColorSpace } from 'three'
import { creamTint } from './condition.js'

const point = (x, y) => Math.round(x) + ',' + Math.round(y)
const width = (v) => Math.round(v * 100) / 100
const path = (d, stroke, size, fill = 'none') =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width(size)}"/>`

// Keep seasonal hue and shading, shifting greens toward mint and reds
// toward pink. White flowers retain their cool white tube.
function glass(hex) {
  const c = new Color(hex)
  const { h, s, l } = c.getHSL({}, SRGBColorSpace)
  const green = Math.max(0, 1 - Math.abs(h - 0.31) / 0.18)
  const red = Math.max(0, 1 - Math.min(h, 1 - h) / 0.09)
  const white = l > 0.84 && s * (1 - l) < 0.02
  const hue = white ? 0.57 : h + 0.117 * green - 0.045 * red
  const sat = white ? 0.5 : Math.min(1, s * 1.52 + 0.34)
  const shade = (light, chroma) => c.setHSL(hue, chroma, light, SRGBColorSpace).getStyle()
  return {
    body: shade(0.055 + 0.105 * l, sat * 0.76),
    tube: shade(white ? 0.84 : 0.37 + 0.3 * l, sat),
    core: shade(0.73 + 0.23 * l, 0.94),
  }
}

// Light paths are in the local coordinates of a single spray. The dark
// interior masks tubes behind this spray. Open ends suggest bent glass.
const signs = {
  maple: [
    'M0 77L-68 89L-58 64L-104 25L-85 17L-91 -12L-48 -5L-38 -26L-29 -12L-38 -77L-15 -63L0 -108L15 -63L38 -77L29 -12L38 -26L48 -5L91 -12L85 17L104 25L58 64L68 89Z',
    'M0 91V-72M-11 52L-68 9M11 52L68 9M-10 10L-20 -33M10 10L20 -33',
  ],
  crown: [
    'M-19 88C-75 100 -119 64 -89 11C-109 -37 -73 -66 -44 -62C-17 -119 47 -106 59 -56C109 -45 113 9 84 29C92 70 43 102 -19 88Z',
    'M-7 70Q-19 -4 12 -72M-18 24Q-45 -13 -65 -23M4 3Q25 -26 57 -26M6 49Q40 25 60 25',
  ],
  needles: [
    'M0 -119L-66 -20L-36 -28L-85 39L-48 31L-104 100Q-5 66 104 100L48 31L85 39L36 -28L66 -20Z',
    'M0 65V-68M-7 -29L-23 -9M7 -29L23 -9M-9 8L-43 35M9 8L43 35M-9 45L-48 65M9 45L48 65',
  ],
  willow: [
    'M0 -104C-107 -90 -108 55 -70 121Q-70 60 -40 21Q-65 122 -20 173Q-18 82 11 33Q-3 127 52 152Q30 43 49 -8Q74 11 83 78C109 -13 68 -106 0 -104Z',
    'M-69 35Q-57 -52 -6 -80M-35 -9Q-23 -37 14 -55M9 -17Q14 -39 33 -49M64 -17Q54 -57 23 -70',
  ],
}

export function neon(p) {
  const thickness = (p.tubewidth ?? 100) / 100
  const glow = (p.neonglow ?? 65) / 100
  const panel = (p.neonpanel ?? 100) / 100
  const palette = new Map()
  function lights(hex) {
    if (!palette.has(hex)) palette.set(hex, glass(hex))
    return palette.get(hex)
  }

  function canopy(x, y, w, h, rank, light, dark, willow, needles) {
    const kind = needles ? 'needles' : willow ? 'willow' : p.id === 'maple' ? 'maple' : 'crown'
    const [edge, veins] = signs[kind]
    const angle = Math.round(Math.sin(rank * 67) * (needles ? 4 : willow ? 9 : 32))
    const bright = lights(light)
    const shadow = lights(dark)
    const size = Math.max(5, Math.min(14, 1010 / Math.max(1, Math.sqrt(w * h)))) * thickness
    return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${Math.max(1, w) / 100} ${Math.max(1, h) / 100})">
      ${path(edge, 'rgb(9,10,35)', size * 2, shadow.body)}
      ${path(edge, bright.tube, size)}
      ${path(edge, bright.core, size * 0.3)}
      ${path(veins, shadow.tube, size * 0.7)}
      ${path(veins, bright.core, size * 0.23)}
    </g>`
  }

  function blade(base, mid, tip, left, rank, hex, marking) {
    // Project the tube through a pair of quadratic edges. Sample the
    // same curve for the interrupted midrib, even on arched petals.
    const at = (t) => {
      const coord = (axis) => (1 - t) ** 2 * base[axis] + 2 * t * (1 - t) * mid[axis] + t * t * tip[axis]
      return point(1000 * coord('x'), -1000 * coord('y'))
    }
    const start = at(0),
      end = at(1)
    const outer = point(1000 * left.x, -1000 * left.y)
    const inner = point(1000 * (2 * mid.x - left.x), -1000 * (2 * mid.y - left.y))
    const outline = 'M' + start + 'Q' + outer + ' ' + end + 'Q' + inner + ' ' + start + 'Z'
    const breadth = left.distanceTo(mid) * 1000
    const length = Math.hypot(tip.x - base.x, tip.y - base.y) * 1000
    const color = lights(hex)
    const rim = marking ? lights(creamTint(new Color(hex), marking).getStyle()) : color
    const size = Math.max(1.25, Math.min(10, breadth * 0.16, length * 0.075)) * thickness
    const face = path(outline, rim.tube, size, color.body)
    if (breadth < 12 || length < 22) return face
    const edge = path(outline, rim.core, size * 0.32)
    // De Casteljau subdivision gives the exact control of a shortened
    // midrib without putting tube ends across the outline.
    const segment = (a, b) => {
      const control = (axis) =>
        (1 - a) * (1 - b) * base[axis] + (a + b - 2 * a * b) * mid[axis] + a * b * tip[axis]
      return 'M' + at(a) + 'Q' + point(1000 * control('x'), -1000 * control('y')) + ' ' + at(b)
    }
    const breakAt = 0.32 + 0.31 * rank
    const inside = segment(0.14, breakAt - 0.046) + segment(breakAt + 0.046, 0.86)
    return face + edge + path(inside, color.tube, size * 0.76) + path(inside, color.core, size * 0.24)
  }

  function finish(art, width, top) {
    // Recolor the original paths of the trunk and specialty flowers.
    // Keep each stem a single element so its joint index stays stable.
    const pieces = art.replace(/<(?:path|ellipse|circle|polygon)\b[^>]*>/g, (tag) => {
      const match = tag.match(/fill="(#[\da-f]{6})"/i)
      if (!match) return tag
      const c = lights(match[1])
      const fill = 'fill="' + c.body + '"'
      if (tag.includes('stroke="'))
        return tag.replace(match[0], fill).replace(/stroke="#[\da-f]{6}"/i, 'stroke="' + c.tube + '"')
      return tag.replace(match[0], fill + ' stroke="' + c.tube + '"')
    })
    // One blur for the assembled sign leaves the dark backing stationary
    // through wind, shedding and death. Zero glow removes the filter.
    const halo = glow
      ? `<filter id="neon-glow" x="-50%" y="-50%" width="200%" height="200%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceGraphic" stdDeviation="${(3 + 7 * glow).toFixed(2)}"/>
      <feColorMatrix values="1.45 0 0 0 0 0 1.45 0 0 0 0 0 1.45 0 0 0 0 0 ${(1.5 * glow).toFixed(2)} 0" result="halo"/>
      <feBlend in="SourceGraphic" in2="halo" mode="screen"/>
    </filter>`
      : ''
    const sky = panel
      ? `<radialGradient id="neon-sky" cx="50%" cy="45%" r="68%">
      <stop stop-color="#171737"/><stop offset="1" stop-color="#06071b"/>
    </radialGradient>`
      : ''
    const plate = panel
      ? `<rect id="neon-panel" x="${-width / 2}" y="${-top}" width="${width}" height="${top + 130}" rx="44" fill="url(#neon-sky)" opacity="${panel}"/>`
      : ''
    return {
      defs: '<defs>' + sky + halo + '</defs>' + plate,
      art: `<g id="neon" stroke-linejoin="round" stroke-linecap="round" stroke-width="${(3.2 * thickness).toFixed(2)}"${glow ? ' filter="url(#neon-glow)"' : ''}>${pieces}</g>`,
    }
  }

  return { canopy, blade, finish }
}
