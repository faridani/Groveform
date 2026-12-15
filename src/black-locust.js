import { stress } from './parameters.js'

// A narrow, broken crown on crooked, ascending limbs. Each nodal spur
// carries paired stipular spines and a pendant flower or pod site.
export function growBlackLocust({
  p,
  form,
  trunk,
  w,
  roots,
  fork,
  limb,
  radial,
  offset,
  phi,
  kink,
  rand,
  mix,
  v,
  crown,
  cluster,
  ornaments,
  decoration,
}) {
  roots()
  const age = p.maturity / 100
  const stage = form.stages[p.season]
  // Pods remain after leaf fall. Crop survival and leaf area have separate
  // seasonal curves so that an unfertilized raceme cannot reappear as a pod.
  const density = (p.fullness / 100) * (1 - 0.48 * stress(p)) * stage.density
  const axis = [v()]
  for (let j = 1; j <= 10; j++) {
    const t = j / 10
    const bend = 0.033 * kink * t * (0.52 + age)
    axis.push(radial(offset + 1.12 * j, bend * rand(0.59, 1.14), t * 0.834))
  }
  const stem = limb(axis, trunk, trunk * 0.119, 'trunk', 80)
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const a = offset + i * phi + rand(-0.34, 0.34)
    const start = stem[Math.round(80 * (0.201 + age * 0.084 + (0.799 - age * 0.084) * t))]
    const spread = Math.sqrt(1 - (1.77 * t - 0.82) ** 2)
    const reach = w * spread * rand(0.21, 0.427)
    const rise = (1 - t) * rand(0.058, 0.216) + 0.082
    const bend = kink * rand(-0.51, 0.51)
    const armEnd = start.clone().add(radial(a + bend, reach, rise))
    const arm = limb(
      [
        start,
        start.clone().add(radial(a, reach * 0.34, rise * 0.21)),
        start.clone().add(radial(a + bend * 0.33, reach * 0.53, rise * 0.55)),
        start.clone().add(radial(a + bend * 1.12, reach * 0.87, rise * 0.68)),
        armEnd,
      ],
      trunk * (0.44 - 0.31 * t),
      0.00125,
      'branch',
      16,
    )
    for (let j = 0; j < 4; j++) {
      const base = arm[7 + j * 3]
      const dir = a + bend + (j % 2 ? -1 : 1) * rand(0.56, 1.46)
      const end = base
        .clone()
        .add(radial(dir, rand(0.047, 0.144) * w, rand(0.037, 0.121) * (1 - 0.61 * t)))
      const shoot = fork(base, end, 0.171 * trunk, 0.0009, -0.009, 5, 0.078)
      const rx = rand(0.078, 0.14) * w
      const ry = rand(0.054, 0.084) * (1 - 0.24 * t)
      const c = mix(shoot[7], shoot[10], 0.51).add(radial(dir, 0.13 * rx, 0.17 * ry))
      crown(c, rx, ry, 0.85 * rx, dir, rand(0.84, 1.21), shoot[7])
      for (const side of [-1, 1]) {
        const joint = shoot[side === 1 ? 9 : 5]
        const angle = dir + side * rand(0.88, 1.73)
        const spur = joint.clone().add(radial(angle, 0.96 * rx, -0.45 * ry))
        limb([joint, spur], 0.00104, 0.00039)
        for (const sign of [-1, 1]) {
          const point = joint.clone().add(radial(angle + sign * 0.81, 0.009, 0.006))
          limb([joint, point], 0.00125, 0.00011)
        }
        const site = cluster()
        const size = stage.size * decoration(0.75, 1.16) * Math.sqrt(p.size / 100)
        if (site.density >= density) continue
        ornaments.push({
          street: stage.kind,
          center: spur,
          axis: radial(angle, 0.19 + site.rank * 0.28, -1).normalize(),
          radii: v(size, size, size),
          tint: stage.color,
          shade: 0.89 + 0.26 * site.rank,
          rank: 0.013 + site.rank * 0.67,
        })
      }
    }
  }
}
