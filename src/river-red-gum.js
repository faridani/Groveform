// The young bole is fairly upright. Older trees lean out over a bank,
// with heavy low limbs that sweep sideways and turn back into the light.
export function growRiverRedGum({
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
  radial,
  offset,
  phi,
  v,
  cluster,
  decoration,
  fullness,
  ornaments,
}) {
  roots()
  const age = p.maturity / 100
  const stage = form.stages[p.season]
  const crooked = kink * (0.16 + 0.84 * age)
  const slant = rand(0.096, 0.157) * crooked
  const axis = [v()]
  for (let i = 1; i <= 9; i++) {
    const t = i / 9
    const bend = crooked * t * rand(0.024, 0.061)
    axis.push(radial(offset, slant * t, t * 0.725).add(radial(offset + 1.66 * i, bend)))
  }
  const stem = limb(axis, trunk, 0.0037, 'trunk', 90)

  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const dir = offset + Math.PI + i * phi + rand(-0.364, 0.364)
    const at = stem[Math.round(90 * (0.344 + 0.656 * t))]
    const lower = (1 - t) ** 0.7
    const span = w * (0.094 + 0.292 * lower) * rand(0.73, 1.11)
    const lift = rand(0.188, 0.271) - 0.083 * t
    const wave = lower * crooked * rand(0.035, 0.129)
    const turn = crooked * rand(-0.62, 0.62)
    const path = [
      at,
      at.clone().add(radial(dir, span * 0.19, lift * 0.317)),
      at.clone().add(radial(dir + turn * 0.49, span * 0.39, lift * 0.52 - wave * 0.24)),
      at.clone().add(radial(dir + turn * 0.33, span * 0.65, lift * 0.59 - wave)),
      at.clone().add(radial(dir + turn * 0.76, span * 0.815, lift * 0.71 - wave * 0.55)),
      at.clone().add(radial(dir + turn, span, lift)),
    ]
    const radius = trunk * (0.169 + 0.381 * lower)
    const arm = limb(path, radius, 0.0017, 'branch', 20)
    if (i % 3 === 0 && age > 0.48) {
      // A broken lateral spur leaves a blunt end below the living sprays.
      const base = arm[6]
      const spur = base.clone().add(radial(dir - 1.66, 0.069 * lower + 0.011, 0.041))
      fork(base, spur, 0.43 * radius, 0.23 * radius, 0.008, 3, 0.121)
    }
    for (let j = 0; j < 5; j++) {
      const joint = arm[12 + 2 * j]
      const a = dir + turn * (0.52 + 0.12 * j) + (j % 2 ? -1 : 1) * rand(0.375, 1.57)
      const reach = w * rand(0.063, 0.137) * (0.67 + 0.33 * lower)
      const rise = rand(0.032, 0.107) * (1 - 0.43 * t) + (j % 3 === 0 ? 0.044 : 0)
      const end = joint.clone().add(radial(a, reach, rise))
      const shoot = fork(joint, end, 0.32 * radius, 0.00076, rand(-0.023, 0.018), 5, 0.109)
      const rx = w * rand(0.062, 0.099) * (1 - 0.23 * t)
      const ry = rand(0.062, 0.103) * (1 - 0.21 * t)
      const c = shoot[9].clone().add(radial(a, 0.155 * rx, 0.086 * ry))
      crown(c, rx, ry, rx * 0.873, a, rand(0.861, 1.26), shoot[9])

      if (j !== 1 && j !== 4) continue
      const side = a + rand(-1.25, 1.25)
      const node = shoot[8].clone().add(radial(side, rx * 0.91, -0.74 * ry))
      limb([shoot[8], node], 0.00102, 0.00039)
      const { rank, density } = cluster()
      const r = stage.size * decoration(0.89, 1.25) * Math.sqrt(p.size / 100)
      if (density >= stage.density * fullness) continue
      ornaments.push({
        street: stage.kind,
        center: node,
        axis: radial(side, 0.91, rank * 1.36 - 0.87).normalize(),
        radii: v(r, r, r),
        tint: stage.color,
        rank: 0.021 + rank * 0.641,
        shade: 0.91 + rank * 0.283,
      })
    }
  }
}
