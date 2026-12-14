import { Color, SRGBColorSpace } from 'three'
import { rng } from './catalog.js'

const navy = '#142941'
const cream = '#fff0c0'
// Select a spot ink by hue, then vary its coverage with dot size.
// Adjacent leaves share screens, even on crowns with thousands of shapes.
const inks = [
  [12, '#e9443e'],
  [33, '#ed7732'],
  [55, '#f2b629'],
  [83, '#9ab434'],
  [133, '#43984a'],
  [168, '#17986a'],
  [190, '#008c86'],
  [214, '#2988ae'],
  [249, '#4664b6'],
  [286, '#7458a5'],
  [326, '#ac4b94'],
  [350, '#e54473'],
  [361, '#e9443e'],
]
export function screenPrint(markup) {
  const screens = new Map()
  const colors = new Map()
  function paint(hex) {
    if (colors.has(hex)) return colors.get(hex)
    const color = new Color(hex)
    const { h, s, l } = color.getHSL({}, SRGBColorSpace)
    const ink = s < 0.14 ? '#879795' : inks.find(([limit]) => h * 360 < limit)[1]
    const tone = Math.round(l * 10)
    const shadow = tone < 5
    const ground = shadow ? navy : cream
    const mix = Math.min(1, Math.abs(tone - 5) / 5)
    // Mix in display space to keep dark bark and shaded leaves distinct.
    const tint =
      '#' +
      color
        .set(ink)
        .convertLinearToSRGB()
        .lerp(new Color(ground).convertLinearToSRGB(), mix)
        .convertSRGBToLinear()
        .getHexString()
    let fill = tint
    if (tone !== 0 && tone !== 10 && tone !== 5) {
      const key = tint + ground + tone
      if (!screens.has(key))
        screens.set(key, { id: 'screen-' + screens.size, ground, tint, radius: 1.2 + mix * 4.4 })
      fill = 'url(#' + screens.get(key).id + ')'
    }
    colors.set(hex, fill)
    return fill
  }
  const art = markup.replace(/fill="(#[0-9a-f]{6})"/gi, (_, hex) => 'fill="' + paint(hex) + '"')
  const defs =
    '<defs>' +
    Array.from(
      screens.values(),
      ({ id, ground, tint, radius }) =>
        `<pattern id="${id}" patternUnits="userSpaceOnUse" width="12" height="12" patternTransform="rotate(28)"><rect width="12" height="12" fill="${tint}"/><circle cx="6" cy="6" r="${radius.toFixed(2)}" fill="${ground}"/></pattern>`,
    ).join('') +
    '</defs>'
  return { art, defs }
}

// One offset gold plate peeks past the solid edge. Keep each plate inside
// its parent layer so the entire print moves together in wind and shedding.
export function printedCanopy(x, y, w, h, light, dark, rank, weeping) {
  const random = rng(Math.floor(rank * 2147483647))
  const point = (u, v) => Math.round(x + w * u) + ',' + Math.round(y + h * v)
  let top = 'M' + point(-1, 0.12)
  const count = 5 + Math.floor(random(0, 3))
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * (i + 0.5)) / count
    const b = (Math.PI * (i + 1)) / count
    const reach = random(1.22, 1.57)
    top +=
      'Q' +
      point(-Math.cos(a) * reach, 0.1 - Math.sin(a) * reach) +
      ' ' +
      point(-Math.cos(b), 0.12 - Math.sin(b) * 0.85)
  }
  let outline = top
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * (i + 0.5)) / count
    const b = (Math.PI * (i + 1)) / count
    outline +=
      'Q' +
      point(Math.cos(a) * 1.24, Math.sin(a) * 1.3 + (weeping ? random(1.5, 3.5) : 0.13)) +
      ' ' +
      point(Math.cos(b), 0.12 + Math.sin(b) * 0.68)
  }
  const face = top + 'Q' + point(0.54, -0.28) + ' ' + point(-0.08, 0.19) + 'T' + point(-1, 0.12) + 'Z'
  let art = `<path d="${outline}Z" transform="translate(-6 -5)" fill="#ffbf30" stroke="none"/><path d="${outline}Z" fill="${dark}"/><path d="${face}" fill="${light}" stroke="none"/>`
  for (let i = 0; i < 3; i++) {
    const u = random(-0.56, 0.54),
      v = random(-0.6, -0.17)
    const dir = i === 1 ? -1 : 1
    art += `<path d="M${point(u, v)}q${dir * 6},-21 ${dir * 23},-18q${dir * -4},16 ${dir * -23},18Z" fill="#ffefbf" stroke="none"/>`
  }
  return art
}
