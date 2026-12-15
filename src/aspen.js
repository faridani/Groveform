import { stress } from './parameters.js'

// A slender central leader carries nearly horizontal arms. The outer
// shoots turn upward, but the highest arms level out with age.
export function growAspen({
  p,
  form,
  roots,
  trunk,
  kink,
  w,
  limb,
  fork,
  rand,
  offset,
  phi,
  radial,
  mix,
  crown,
  cluster,
  decoration,
  ornaments,
  v,
}) {
  roots()
  const age = p.maturity / 100
  const drift = rand(-0.032, 0.032)
  const line = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16
    const pull = (0.5 + 0.5 * age) * Math.max(0, t - 0.72) ** 2
    return radial(
      offset,
      t * kink * (drift + 0.015 * Math.sin(t * 8)) + pull * 0.71 * w,
      0.962 * t - pull * 0.25,
    )
  })
  const stem = limb(line, trunk, 0.0013, 'trunk', 72)
  const stage = form.stages[p.season]
  // Female catkins precede leaf-out. Give fruiting sites their own
  // density so copper buds do not hide most of the early flowers.
  const fertility = (p.fullness / 100) * (1 - 0.48 * stress(p))
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const a = offset + phi * i + rand(-0.21, 0.21)
    const at = stem[Math.round(72 * ((0.19 + age * 0.123) * (1 - t) + t))]
    const reach = w * rand(0.305, 0.417) * Math.pow(1 - t, 0.59) * (1 + 0.27 * Math.sin(t * Math.PI))
    const lift = (1 - t) * rand(0.081, 0.164) + 0.018
    const end = at.clone().add(radial(a, reach, lift))
    const bend = rand(-0.25, 0.25) * kink
    const elbow = at.clone().add(radial(a + bend, 0.61 * reach, 0.14 * lift))
    const radius = trunk * (0.39 - 0.24 * t)
    const arm = limb(
      [at, elbow, mix(elbow, end, 0.62).add(radial(a, reach * 0.048, -0.11 * lift)), end],
      radius,
      0.00087,
      'branch',
      12,
    )
    for (let j = 0; j < 3; j++) {
      const dir = a + (j - 1) * rand(0.95, 1.7)
      const start = arm[[6, 12, 9][j]]
      const tip = start
        .clone()
        .add(radial(dir, w * rand(0.04, 0.103) * (1 - 0.69 * t), rand(0.069, 0.137) * (1 - 0.84 * t)))
      const shoot = fork(start, tip, radius * 0.5, 0.00056, -0.015 * (1 - t), 5, 0.046)
      const rx = w * rand(0.117, 0.17) * (1 - 0.29 * t)
      const ry = rand(0.071, 0.128) * (1 - 0.43 * t)
      const c = shoot[7].clone().add(radial(dir, rx * 0.14, ry * 0.18))
      c.y = Math.min(1 - ry, c.y)
      crown(c, rx, ry, rx * rand(0.89, 1.11), dir, rand(0.79, 1.19), shoot[5])
      for (const sign of [-1, 1]) {
        const angle = dir + sign * 1.11
        const center = shoot[4].clone().add(radial(angle, 0.83 * rx, -0.44 * ry))
        limb([shoot[4], center], 0.00114, 0.00039)
        const { density, rank } = cluster()
        const scale = decoration(0.74, 1.16) * Math.sqrt(p.size / 100)
        if (!stage || density >= fertility * stage.density) continue
        const r = scale * stage.size
        ornaments.push({
          street: stage.kind,
          center,
          axis: radial(angle, 0.155, -1).normalize(),
          radii: v(r, r, r),
          tint: stage.color,
          shade: 0.81 + rank * 0.39,
          rank: 0.018 + rank * 0.49,
        })
      }
    }
  }
}
