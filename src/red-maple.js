import { stress } from './parameters.js'

// Opposing main limbs leave the same trunk node. Young crowns taper
// strongly, then broaden into a rounded oval as lower boughs lengthen.
export function growRedMaple({
  p,
  form,
  trunk,
  w,
  kink,
  roots,
  limb,
  fork,
  rand,
  radial,
  offset,
  phi,
  v,
  mix,
  crown,
  cluster,
  decoration,
  ornaments,
}) {
  roots()
  const age = p.maturity / 100
  const stage = form.stages[p.season]
  const fertility = (p.fullness / 100) * (1 - 0.48 * stress(p))
  const axis = Array.from({ length: 13 }, (_, k) => {
    const t = k / 12
    return radial(offset + 4 * t, t * 0.026 * kink * (0.52 + Math.sin(t * 9)), 0.859 * t)
  })
  const stem = limb(axis, trunk, trunk * 0.137, 'trunk', 80)
  const levels = Math.ceil(p.branches / 2)
  for (let level = 0; level < levels; level++) {
    const t = level / (levels - 1)
    const height = 0.159 + 0.165 * age
    const base = stem[Math.round(80 * (height + (1 - height) * t))]
    const bearing = offset + (level * Math.PI) / 2 + kink * rand(-0.36, 0.36)
    const spread = (1 - t) ** (0.84 - 0.33 * age) * (1 + 0.49 * age * Math.sin(Math.PI * t))
    for (let side = 0; side < 2; side++) {
      if (level * 2 + side >= p.branches) break
      const angle = bearing + side * Math.PI
      const reach = w * (spread * rand(0.227, 0.316) + 0.022)
      const rise = rand(0.124, 0.216) * (1 - t) + 0.052
      const turn = rand(-0.34, 0.34) * kink
      const end = base.clone().add(radial(angle + turn, reach, rise))
      const mid = base.clone().add(radial(angle, 0.52 * reach, 0.32 * rise))
      const radius = trunk * (0.435 - 0.31 * t)
      const arm = limb(
        [base, mid, mix(mid, end, 0.59).add(radial(angle, reach * 0.086, -0.062 * rise)), end],
        radius,
        0.00097,
        'branch',
        12,
      )
      for (let j = 0; j < 4; j++) {
        const origin = arm[j < 2 ? 7 : 12]
        const dir = angle + turn + (j % 2 ? -1 : 1) * (j < 2 ? 1.28 : 0.66)
        const span = w * rand(0.062, 0.135) * (1 - 0.53 * t)
        const tip = origin.clone().add(radial(dir, span, rand(0.024, 0.119) * (1 - 0.71 * t)))
        const shoot = fork(origin, tip, 0.379 * radius, 0.00081, -0.013, 5)
        const rx = rand(0.104, 0.155) * w * (1 - 0.26 * t)
        const ry = rand(0.081, 0.135) * (1 - 0.41 * t)
        const c = shoot[7].clone().add(radial(dir, 0.116 * rx, 0.185 * ry))
        c.y = Math.min(1 - ry, c.y)
        crown(c, rx, ry, rx * 0.94, dir, rand(0.74, 1.23), shoot[5])
        for (const sign of [-1, 1]) {
          const a = dir + (sign * phi) / 2
          const node = shoot[6].clone().add(radial(a, 0.96 * rx, -0.38 * ry))
          limb([shoot[6], node], 0.00119, 0.00042)
          const { rank, density } = cluster()
          const scale = decoration(0.72, 1.15) * Math.sqrt(p.size / 100)
          if (!stage || density >= fertility * stage.density) continue
          const size = stage.size * scale
          ornaments.push({
            street: stage.kind,
            center: node,
            axis: radial(a, 0.25, -1).normalize(),
            radii: v(size, size, size),
            shade: 0.86 + rank * 0.33,
            rank: 0.016 + rank * 0.25,
            tint: stage.color,
          })
        }
      }
    }
  }
}
