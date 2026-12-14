import { rng } from './catalog.js'

// Irregular edges and transparent overlaps suggest wet brush strokes even
// when an SVG reader does not implement filters. Keep all pigment on the
// animated plant so a bare branch never retains a ghost of its leaves.
function dab(r, x, y, w, h, color, opacity) {
  const rim = []
  for (let j = 0; j < 19; j++) {
    const a = (j * Math.PI * 2) / 19
    const spread = r(0.64, 1.24)
    rim.push([Math.round(x + w * Math.cos(a) * spread), Math.round(y + h * Math.sin(a) * spread)])
  }
  function between(i) {
    const a = rim[i],
      b = rim[(i + 1) % rim.length]
    return Math.round((a[0] + b[0]) / 2) + ',' + Math.round((a[1] + b[1]) / 2)
  }
  let d = 'M' + between(rim.length - 1)
  for (let i = 0; i < rim.length; i++) d += 'Q' + rim[i].join(',') + ' ' + between(i)
  return `<path d="${d}Z" fill="${color}" fill-opacity="${opacity}" stroke="${color}" stroke-opacity=".24" stroke-width="1.4"/>`
}

export function canopyWash(x, y, w, h, light, dark, rank, weeping) {
  const r = rng(Math.floor(rank * 2147483647))
  let art = dab(r, x, y, w, h, dark, 0.45)
  for (let i = 0; i < 7; i++) {
    const a = (i * Math.PI * 2) / 7
    const dx = Math.cos(a) * w * 0.66,
      dy = Math.sin(a) * h * 0.58
    const drip = weeping && i % 2 === 0 ? 129 : 0
    const hue = dy + dx * 0.31 > 0 ? dark : light
    art += dab(
      r,
      x + dx,
      y + dy + drip,
      w * (drip ? 0.23 : r(0.46, 0.67)),
      h * r(0.49, 0.78) + drip,
      hue,
      0.51,
    )
    for (let j = 0; j < 3; j++) {
      const u = Math.round(x + dx * r(1.35, 2.05))
      const v = Math.round(y + dy * r(1.35, 2.1))
      const size = Math.max(1, Math.round(r(0.014, 0.071) * Math.min(w, h)))
      art += `<circle cx="${u}" cy="${v}" r="${size}" fill="${hue}" fill-opacity=".44"/>`
    }
  }
  return art + dab(r, x - w * 0.2, y - h * 0.36, w * 0.78, h * 0.62, light, 0.38)
}

// A single filter over all the vector paths avoids a filter pass per leaf.
// Warp the pigment, pool it along the edges and modulate only its opacity.
export function watercolorDefs(seed) {
  return `<defs>
    <filter id="watercolor" x="-12%" y="-12%" width="124%" height="124%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency=".034 .047" numOctaves="3" seed="${seed}" result="grain"/>
      <feDisplacementMap in="SourceGraphic" in2="grain" scale="22" xChannelSelector="R" yChannelSelector="G" result="paint"/>
      <feGaussianBlur in="paint" stdDeviation="3.4" result="bleed"/>
      <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .94 .46 .18 0 .03" result="density"/>
      <feComposite in="paint" in2="density" operator="in" result="pigment"/>
      <feComponentTransfer in="bleed" result="halo"><feFuncA type="linear" slope=".42"/></feComponentTransfer>
      <feMerge><feMergeNode in="halo"/><feMergeNode in="pigment"/></feMerge>
    </filter>
  </defs>`
}
