// Young Scots pines have a conical crown. As the crown recedes up
// the trunk, the surviving arms reach outward and turn up at their tips.
export function growScotsPine({
  p,
  form,
  w,
  trunk,
  roots,
  limb,
  fork,
  crown,
  mix,
  radial,
  offset,
  phi,
  rand,
  kink,
  v,
  ornaments,
  cluster,
  fullness,
  decoration,
}) {
  const age = p.maturity / 100
  const crop = form.stages[p.season]
  roots()
  const axis = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16
    const bend = t * kink * (0.015 + 0.039 * age * t)
    return radial(offset + Math.sin(4 * t) * 0.95, bend * (0.43 + 0.67 * Math.cos(9 * t)), t * 0.942)
  })
  const stem = limb(axis, trunk, trunk * 0.093, 'trunk', 80)
  const base = 0.12 + age * 0.274
  // Short, weathered stubs mark former whorls below the living crown.
  for (let i = 0; i < Math.floor(7 * age); i++) {
    const at = stem[Math.round(80 * base * (0.41 + 0.088 * i))]
    const tip = at.clone().add(radial(offset + i * phi, w * rand(0.031, 0.093), rand(-0.016, 0.026)))
    fork(at, tip, trunk * 0.21, trunk * 0.057, -0.004, 3)
  }
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const a = offset + i * phi + rand(-0.19, 0.19)
    const at = stem[Math.round(80 * (base + (1 - base) * t))]
    const wide = (1 - t) ** (0.87 - 0.44 * age) * (1 + age * 0.31 * Math.sin(t * Math.PI))
    const reach = w * wide * rand(0.31, 0.43)
    const rise = (1 - t) * rand(0.085, 0.195) + 0.025
    const turn = rand(-0.48, 0.48) * kink
    const tip = at.clone().add(radial(a + turn, reach, rise))
    const knee = mix(at, tip, 0.5).add(radial(a + Math.PI / 2, -0.37 * turn * reach, -0.43 * rise))
    const radius = trunk * (0.38 - 0.29 * t)
    const arm = limb(
      [at, knee, mix(knee, tip, 0.64).add(radial(a, 0.068 * reach, -0.15 * rise)), tip],
      radius,
      0.001,
      'branch',
      12,
    )
    for (let j = 0; j < 4; j++) {
      const joint = arm[2 + Math.round(age * (3 - j)) + j * 3]
      const dir = a + turn + (j % 2 === 0 ? -1 : 1) * rand(0.51, 1.29)
      const span = w * (1 - 0.54 * t) * rand(0.063, 0.115)
      const end = joint.clone().add(radial(dir, span, rand(0.041, 0.095) * (1 - 0.64 * t)))
      const shoot = fork(joint, end, radius * 0.44, 0.00082, -0.022 * (1 - t), 4)
      for (const k of [4, 8]) {
        const anchor = shoot[k]
        const rx = w * rand(0.074, 0.116) * (1 - t * 0.28) * (1.5 - 0.5 * age)
        const ry = rand(0.04, 0.072) * (1 - t * 0.34) * (1.6 - 0.6 * age)
        const c = anchor.clone().add(radial(dir, rx * 0.16, ry * 0.26))
        crown(c, rx, ry, rx * 0.93, dir, rand(0.81, 1.23), anchor)
      }
      // Each cone hangs from its own persistent shoot. An independent
      // stream keeps the branch and needle layout fixed across seasons.
      const center = shoot[4].clone().add(radial(dir, 0.018 * w, -0.024))
      limb([shoot[4], center], 0.0013, 0.0005)
      const { density, rank } = cluster()
      const size = crop.size * decoration(0.77, 1.13) * Math.sqrt(p.size / 100)
      if (density < 0.69 * crop.density * fullness) {
        ornaments.push({
          street: crop.kind,
          center,
          axis: radial(dir, 0.47, -1).normalize(),
          radii: v(size, size, size),
          tint: crop.color,
          shade: 0.83 + 0.37 * rank,
          rank: 0.016 + rank * 0.49,
        })
      }
    }
  }
}

// Apply a warm shift over the user's chosen bark color as the grey
// outer plates give way to thinner copper-colored bark higher up.
export function pineBark(color, height) {
  const t = Math.min(1, Math.max(0, (height - 0.19) / 0.29))
  color.r *= 1 + 1.49 * t
  color.g *= 1 - 0.12 * t
  color.b *= 1 - 0.59 * t
  return color
}
