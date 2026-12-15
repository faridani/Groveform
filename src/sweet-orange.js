import { Color } from 'three'
import { leafTint } from './condition.js'
import { citrusMesh } from './lemon.js'

// Washington navel habit. A short trunk carries a rounded crown with
// arched scaffold branches, a drooping skirt and upright central shoots.
export function growSweetOrange({
  p,
  form,
  w,
  trunk,
  roots,
  limb,
  fork,
  crown,
  rand,
  kink,
  offset,
  phi,
  v,
  radial,
  mix,
  cluster,
  decoration,
  fullness,
  ornaments,
}) {
  roots()
  const age = p.maturity / 100
  const stage = form.stages[p.season]
  const flower = stage.kind === 'orangeBloom'
  const stem = limb(
    [
      v(),
      radial(offset, 0.019 * kink, 0.163),
      radial(offset + 2.03, 0.034 * kink, 0.343),
      radial(offset + 2.32, 0.022 * kink, 0.53),
      radial(offset + 4.62, 0.04 * kink, 0.76),
    ],
    trunk,
    trunk * 0.143,
    'trunk',
    64,
  )

  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const a = offset + phi * i + rand(-0.21, 0.21)
    const base = stem[Math.round(64 * (0.249 + 0.751 * t))]
    const reach = w * rand(0.286, 0.349) * Math.sqrt(1 - (1.56 * t - 0.569) ** 2)
    const bend = kink * rand(-0.19, 0.19)
    const end = radial(a + bend, reach, 0.403 + 0.451 * t + rand(-0.031, 0.031))
    const arch = age * (1 - t) * 0.105
    const arm = limb(
      [
        base,
        mix(base, end, 0.34).add(radial(a + Math.PI / 2, w * bend * 0.31, arch * 0.82)),
        mix(base, end, 0.69).add(radial(a + Math.PI / 2, -w * bend * 0.13, arch)),
        end,
      ],
      trunk * (0.48 - 0.3 * t),
      0.0018,
      'branch',
      16,
    )
    for (let j = 0; j < 4; j++) {
      const origin = arm[7 + 3 * j]
      const angle = a + bend + (j % 2 ? -1 : 1) * rand(0.51, 1.56)
      const fall = j > 1 ? (1 - t) ** 2 * age * 0.091 : 0
      const y = Math.min(0.904, origin.y + rand(0.023, 0.103) - fall)
      const tip = origin.clone().add(radial(angle, rand(0.066, 0.122) * w, y - origin.y))
      const shoot = fork(origin, tip, trunk * 0.166, 0.00094, 0.028, 4, 0.042)
      const rx = rand(0.106, 0.139) * w
      const ry = rand(0.088, 0.126)
      const c = mix(shoot[5], tip, 0.73)
      crown(c, rx, ry, 0.96 * rx, angle, rand(0.81, 1.19), shoot[5])
      for (const side of [-1, 1]) {
        const dir = angle + 0.96 * side + rand(-0.26, 0.26)
        const center = c.clone().add(radial(dir, rx * rand(0.86, 1.12), rand(-0.79, 0.14) * ry))
        limb([side < 0 ? shoot[4] : tip, center], 0.0018, 0.00068)
        const { rank, density } = cluster()
        const r = stage.size * decoration(0.84, 1.17) * Math.sqrt(p.size / 100)
        if (density >= stage.density * fullness) continue
        ornaments.push({
          street: stage.kind,
          center,
          axis: radial(dir, flower ? 1 : 0.12 + 0.23 * rank, flower ? 0.35 : -1).normalize(),
          radii: v(r, r * 2.47, r),
          rank: 0.01 + 0.265 * rank,
          shade: 0.92 + rank * 0.29,
          tint: stage.color,
        })
      }
    }
  }
}

// Relative height and radius of the stalk, calyx, peel and recessed end.
const rings = [
  [0, 0.047],
  [0.127, 0.055],
  [0.153, 0.304],
  [0.17, 0.287],
  [0.19, 0.458],
  [0.259, 0.681],
  [0.361, 0.856],
  [0.48, 0.968],
  [0.58, 1],
  [0.683, 0.973],
  [0.779, 0.893],
  [0.873, 0.726],
  [0.939, 0.534],
  [0.974, 0.33],
  [0.995, 0.193],
  [0.982, 0.101],
]

export function orangeMesh(buf, p, fruit, poly, detailed) {
  citrusMesh(buf, p, fruit, poly, detailed, rings, 0.946)
}

export function drawOrange(p, head) {
  const { center, axis, radii, tint, shade, rank } = head
  const rind = leafTint(new Color(tint).multiplyScalar(shade), p, rank)
  const x = Math.round(center.x * 1000),
    y = -Math.round(center.y * 1000)
  const r = radii.x * 1000
  const angle = (Math.atan2(-axis.y, axis.x) * 180) / Math.PI - 90
  const pt = (a, b) => Math.round(a * r * 10) / 10 + ',' + Math.round(b * r * 10) / 10
  const arc = 'C' + pt(1.39, 0.338) + ' ' + pt(1.33, 2.42) + ' ' + pt(0, 2.44)
  const top = 'M' + pt(0, 0.37)
  const body = top + arc + 'C' + pt(-1.33, 2.42) + ' ' + pt(-1.39, 0.338) + ' ' + pt(0, 0.37) + 'Z'
  const shadow = top + arc + 'Q' + pt(0.96, 1.47) + ' ' + pt(0, 0.37) + 'Z'
  const stalk =
    'M' +
    pt(-0.055, 0) +
    'L' +
    pt(0.055, 0) +
    ' ' +
    pt(0.055, 0.28) +
    ' ' +
    pt(0.39, 0.5) +
    ' ' +
    pt(-0.39, 0.5) +
    ' ' +
    pt(-0.055, 0.28) +
    'Z'
  const path = (d, hex) => '<path d="' + d + '" fill="#' + hex + '"/>'
  return (
    '<g transform="translate(' +
    x +
    ' ' +
    y +
    ') rotate(' +
    angle +
    ')">' +
    path(body, rind.getHexString()) +
    path(shadow, rind.clone().multiplyScalar(0.63).getHexString()) +
    path(stalk, '51742b') +
    path(
      'M' +
        pt(-0.23, 2.29) +
        'Q' +
        pt(0, 2.12) +
        ' ' +
        pt(0.23, 2.29) +
        'Q' +
        pt(0, 2.39) +
        ' ' +
        pt(-0.23, 2.29) +
        'Z',
      rind.multiplyScalar(0.42).getHexString(),
    ) +
    '</g>'
  )
}
