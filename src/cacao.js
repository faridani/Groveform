import { Color, Vector3 } from 'three'
import { leafTint } from './condition.js'

// A cacao leader gives rise to tiers of spreading fan branches. Floral
// cushions are attached to old wood, independently of the leafy shoots.
export function growCacao({
  p,
  form,
  trunk,
  w,
  kink,
  roots,
  limb,
  fork,
  crown,
  rand,
  offset,
  phi,
  tau,
  v,
  radial,
  mix,
  decoration,
  cluster,
  fullness,
  ornaments,
}) {
  roots()
  const stage = form.stages[p.season]
  const flower = stage.kind === 'cacaoFlower'
  const tiers = Math.ceil(p.branches / 5)
  const head = tiers === 1 ? 0.417 : 0.713
  const axis = Array.from({ length: 13 }, (_, j) => {
    const t = j / 12
    return radial(offset + t * 6.72, 0.036 * t * kink * Math.sin(7.2 * t), head * t)
  })
  const stem = limb(axis, trunk, 0.154 * trunk, 'trunk', 72)
  function cushion(at, a, reach, side) {
    const center = at.clone().add(radial(a, reach, side ? -0.013 : 0.003))
    limb([at, center], 0.0036, 0.0018)
    const { density, rank } = cluster()
    const r = stage.size * decoration(0.8, 1.12) * Math.sqrt(p.size / 100)
    const tilt = decoration(0.46, 0.94)
    if (density >= fullness * stage.density) return
    // A large low pod angles away from the soil without moving its stalk.
    // Include the raised ridges around the beak when estimating clearance.
    const span = (length + 0.24) * r * (p.bloomsize / 100)
    const outward = Math.sqrt(Math.max(0, (span / center.y) ** 2 - 1))
    ornaments.push({
      street: stage.kind,
      center,
      axis: radial(
        a,
        flower ? 1 : Math.max(outward, side ? tilt * 0.34 : tilt),
        flower ? 0.12 : -1,
      ).normalize(),
      radii: v(r, r, r),
      tint: stage.color,
      shade: 0.85 + 0.32 * rank,
      rank: 0.021 + 0.501 * rank,
    })
  }
  for (let i = 0; i < 12; i++) {
    const index = Math.round(((0.139 + i * 0.024) / head) * 72)
    const radius = trunk * (1 - (0.59 * index) / 72)
    cushion(stem[index], offset + i * phi, radius + 0.009, false)
  }
  for (let j = 0; j < tiers; j++) {
    const t = tiers === 1 ? 0 : j / (tiers - 1)
    const joint = stem[tiers === 1 ? 72 : Math.round(37 + 35 * t)]
    const n = Math.min(p.branches - 5 * j, 5)
    for (let i = 0; i < n; i++) {
      const a = offset + j * phi + (tau * i) / n + rand(-0.18, 0.18)
      const turn = kink * rand(-0.31, 0.31)
      const reach = w * rand(0.267, 0.361) * (1 - 0.55 * t * t)
      const lift = rand(0.204, 0.243) - 0.064 * t + (tiers === 1 ? 0.16 : 0)
      const elbow = joint.clone().add(radial(a, 0.37 * reach, 0.72 * lift))
      const end = joint.clone().add(radial(a + turn, reach, lift))
      const radius = trunk * (0.48 - 0.245 * t)
      const arm = limb(
        [joint, elbow, mix(elbow, end, 0.57).add(radial(a, 0.046 * reach, -0.025)), end],
        radius,
        0.0014,
        'branch',
        16,
      )
      for (let k = 0; k < 5; k++) {
        const origin = arm[4 + 3 * k]
        const dir = a + turn + (k % 2 ? 1 : -1) * rand(0.73, 1.45)
        const tip = origin.clone().add(radial(dir, w * rand(0.063, 0.142), rand(0.019, 0.104)))
        const shoot = fork(origin, tip, radius * 0.38, 0.00089, 0.018, 4)
        const rx = w * rand(0.096, 0.14)
        const ry = rand(0.069, 0.109)
        const c = shoot[6].clone().add(radial(dir, 0.15 * rx, 0.17 * ry))
        c.y = Math.min(1 - ry, c.y)
        crown(c, rx, ry, rx * 0.92, dir, rand(0.8, 1.19), shoot[4])
      }
      cushion(arm[5], a + 1.17, radius, true)
      cushion(arm[9], a - 1.17, radius * 0.84, true)
    }
  }
}

// A short stalk swells into a broad shoulder. The last rings taper
// into a beak. Both renderers follow this same axial section.
const rings = [
  [0.02, 0.082],
  [0.326, 0.109],
  [0.423, 0.386],
  [0.682, 0.711],
  [1.01, 0.886],
  [1.5, 0.991],
  [2.02, 0.95],
  [2.6, 0.84],
  [3.11, 0.621],
  [3.47, 0.357],
  [3.74, 0.176],
  [3.917, 0.088],
]
const length = 3.98
function colors(p, head) {
  const color = leafTint(new Color(head.tint).multiplyScalar(head.shade), p, head.rank)
  return [color, leafTint(new Color('#857233'), p, head.rank)]
}

export function cacaoPodMesh(buf, p, head, poly, detailed) {
  const { center, radii, axis, rank } = head
  const [color, stalk] = colors(p, head)
  const r = radii.x
  const u = new Vector3(0, 1, 0).cross(axis).normalize()
  const v = axis.clone().cross(u)
  const n = poly ? 10 : detailed ? 40 : 20
  const start = buf.n
  buf.point(center, 0.5, 0.5, stalk, center, rank)
  for (const [i, [h, w]] of rings.entries()) {
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * Math.PI) / n
      const ridge = Math.cos(10 * a)
      const radius = r * w * (1 + 0.092 * ridge + 0.048 * Math.cos(5 * a))
      const pt = center
        .clone()
        .addScaledVector(axis, r * h)
        .addScaledVector(u, radius * Math.cos(a))
        .addScaledVector(v, radius * Math.sin(a))
      const light = i < 2 ? stalk : color.clone().multiplyScalar(1.06 + 0.28 * ridge - 0.046 * h)
      buf.point(pt, 0.5 + Math.cos(a) * 0.054, 0.5 + Math.sin(a) * 0.054, light, center, rank)
      const left = start + 1 + i * n + j,
        right = start + 1 + i * n + ((j + 1) % n)
      if (!i) buf.face(start, right, left)
      else {
        buf.face(left - n, right - n, left)
        buf.face(right - n, right, left)
      }
    }
  }
  const pole = buf.n
  buf.point(center.clone().addScaledVector(axis, r * length), 0.5, 0.5, color, center, rank)
  for (let j = 0; j < n; j++) buf.face(pole - n + j, pole - n + ((j + 1) % n), pole)
}

export function drawCacaoPod(p, head) {
  const { center, axis, radii } = head
  const [color, stalk] = colors(p, head)
  const r = radii.x * 1000
  const point = (x, y) => Math.round(x * 10) / 10 + ',' + Math.round(y * 10) / 10
  function contour(side) {
    return rings.map(([h, w]) => point(r * w * side, r * h))
  }
  const path = (points, c) => '<path d="M' + points.join('L') + 'Z" fill="#' + c.getHexString() + '"/>'
  const end = point(0, length * r)
  let body = path([...contour(-1), end, ...contour(1).reverse()], color)
  for (const k of [-0.7, -0.26, 0.26, 0.7]) {
    body += path(
      [...contour(k - 0.056), end, ...contour(k + 0.056).reverse()],
      color.clone().multiplyScalar(0.51),
    )
  }
  body += path(
    [point(-r * 0.083, 0), point(r * 0.083, 0), point(r * 0.143, r * 0.37), point(-r * 0.143, r * 0.37)],
    stalk,
  )
  const angle = (Math.atan2(-axis.y, axis.x) * 180) / Math.PI - 90
  return (
    '<g transform="translate(' +
    Math.round(center.x * 1000) +
    ' ' +
    Math.round(-center.y * 1000) +
    ') rotate(' +
    angle +
    ')">' +
    body +
    '</g>'
  )
}
