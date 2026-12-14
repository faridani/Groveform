import { Color } from 'three'
import { grow } from './grow.js'
import { rng, leafAmount, byID } from './catalog.js'

const q = (n) => Math.round(n * 1000)
const pair = (p) => q(p.x) + ',' + q(-p.y)
const tint = (hex, m) => '#' + new Color(hex).multiplyScalar(m).getHexString()
const path = (d, c) => '<path d="' + d + '" fill="' + c + '"/>'

// The vector view uses cut paper shapes along the same boughs as the 3D mesh.
export function illustration(p) {
  const { limbs, sprays, blades, ornaments } = grow(p, 0)
  const sp = byID(p.id)
  const r = rng(p.seed + 55),
    amount = leafAmount(p)
  const trunk = p.dead ? '#705944' : p.bark
  let twigs = '',
    back = '',
    front = ''
  for (const limb of limbs) {
    const { points, radius, end } = limb
    const left = [],
      right = []
    for (let k = 0; k < points.length; k++) {
      const f = k / (points.length - 1)
      const rad = radius * (1 - f) + end * f
      const dir = points[Math.min(points.length - 1, k + 1)].clone().sub(points[Math.max(0, k - 1)])
      const a = Math.atan2(dir.y, dir.x) + Math.PI / 2
      const x = points[k].x,
        y = points[k].y
      left.push(pair({ x: x + Math.cos(a) * rad, y: y + Math.sin(a) * rad }))
      right.unshift(pair({ x: x - Math.cos(a) * rad, y: y - Math.sin(a) * rad }))
    }
    twigs += path('M' + [...left, ...right].join('L') + 'Z', tint(trunk, 0.74 + points[0].y * 0.6))
    if (radius > 0.006)
      twigs += path(
        'M' + left.join('L') + 'L' + points.map(pair).reverse().join('L') + 'Z',
        tint(trunk, 1.22),
      )
  }
  function layer(rank, x, y, markup) {
    return `<g data-r="${rank.toFixed(5)}" data-x="${x}" data-y="${y}">${markup}</g>`
  }
  const sorted = sprays.sort((a, b) => a.c.z - b.c.z)
  if (amount > 0)
    for (const { c, rx, ry, shade } of sorted) {
      const rank = r(),
        x = q(c.x),
        y = -q(c.y),
        s = (0.28 + Math.sqrt(amount) * 0.84) * Math.sqrt(p.size / 100)
      const w = q(rx * s),
        h = q(ry * s),
        lit = shade * (0.82 + c.z * 0.68 + r(-0.18, 0.22))
      const light = tint(p.color, lit * 1.32),
        dark = tint(p.color, lit * 0.73)
      let mark = ''
      if (p.id === 'spruce' || sp.kind === 'evergreen') {
        mark = path(
          `M${x - w * 1.6},${y + h} L${x},${y - h * 1.63} L${x + w * 1.6},${y + h} Q${x},${y + 0.55 * h} ${x - w * 1.6},${y + h}`,
          dark,
        )
        mark += path(
          `M${x - w},${y + 0.1 * h} L${x},${y - h * 1.63} L${x + 0.5 * w},${y + 0.1 * h}Z`,
          light,
        )
      } else {
        mark = `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${dark}"/>`
        for (let i = 0; i < 10; i++) {
          const a = i * 0.62832,
            dx = Math.cos(a) * w * 0.72,
            dy = Math.sin(a) * h * 0.71
          const sag = p.id === 'willow' && i % 2 === 0 ? 145 : 0
          mark += `<ellipse cx="${Math.round(x + dx)}" cy="${Math.round(y + dy + sag)}" rx="${Math.round(w * (sag ? 0.19 : r(0.29, 0.48)))}" ry="${Math.round(h * r(0.29, 0.46) + sag)}" fill="${dy < 0 ? light : dark}"/>`
        }
        mark += `<ellipse cx="${x}" cy="${Math.round(y - h * 0.25)}" rx="${w * 0.76}" ry="${h * 0.65}" fill="${light}"/>`
        for (let k = 0; k < 5; k++) {
          const u = x + Math.round(r(-w * 0.7, w * 0.54)),
            v = y + Math.round(r(-h * 0.65, h * 0.08))
          mark += path(`M${u},${v}q-5,-18 17,-21q1,16 -17,21`, tint(p.color, lit * 1.72))
        }
        if (p.id === 'shrub' && p.season === 'Summer')
          mark += `<circle cx="${x}" cy="${y - h}" r="42" fill="#baa1f4"/>`
      }
      if (c.z < -0.08) back += layer(rank, x, y, mark)
      else front += layer(rank, x, y, mark)
    }
  for (const { base, tip, side, bow, shade, rank, part } of blades) {
    const mid = tip.clone().lerp(base, 0.5)
    mid.y += bow
    const breadth = Math.max(side.length(), 0.006)
    const a = Math.atan2(tip.y - base.y, tip.x - base.x)
    const left = mid.clone(),
      right = mid.clone()
    left.x -= breadth * Math.sin(a)
    left.y += breadth * Math.cos(a)
    right.x += breadth * Math.sin(a)
    right.y -= breadth * Math.cos(a)
    const c = part.startsWith('#')
      ? part
      : part === 'pollen'
        ? '#d48527'
        : part === 'petal'
          ? '#f279ac'
          : p.color
    const d =
      'M' + pair(base) + 'Q' + pair(left) + ' ' + pair(tip) + 'Q' + pair(right) + ' ' + pair(base)
    front += layer(rank, q(mid.x), -q(mid.y), path(d, tint(c, shade)))
  }
  for (const { center, radii, tint: hex, rank, shade } of ornaments) {
    const x = q(center.x),
      y = -q(center.y)
    front += layer(
      rank,
      x,
      y,
      `<ellipse cx="${x}" cy="${y}" rx="${q(radii.x)}" ry="${q(radii.y)}" fill="${tint(hex, shade)}"/>`,
    )
  }
  const width = Math.max(1050, q(p.width * 1.38))
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-width / 2} -1180 ${width} 1310" width="${width}" height="1310"><g id="crown">${back}${twigs}${front}</g></svg>`
}
export function animateSVG(element, m) {
  const { clock, breeze, loss, previousLoss, lifetime, impact } = m
  const sway = breeze.value * Math.sin(clock.value * 1.57)
  element
    .querySelector('#crown')
    ?.setAttribute('transform', 'skewX(' + (-sway * 2.7 - impact.value * 64) + ')')
  for (const node of element.querySelectorAll('[data-r]')) {
    const { r, x, y } = node.dataset
    if (+r < loss.value) {
      const t = Math.min(1, Math.max(0, (lifetime.value - r * 0.66) / (1.57 + 0.63 * r)))
      if (t >= 1 || +r < previousLoss.value) node.setAttribute('display', 'none')
      else {
        node.removeAttribute('display')
        node.setAttribute(
          'transform',
          `translate(${+x + 85 * t * Math.cos(r * 58)},${+y * (1 - t)}) scale(${1 - t * 0.94}) rotate(${t * 230}) translate(${-x},${-y})`,
        )
      }
    } else {
      node.removeAttribute('display')
      node.setAttribute(
        'transform',
        'translate(' + breeze.value * 6 * Math.sin(clock.value * 4 + 65 * r) + ',0)',
      )
    }
  }
}
