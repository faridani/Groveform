// In the open, the young spire rounds off as long ascending limbs
// catch up with the leader. Twist controls exposure to a prevailing wind.
export function growMontereyPine({
  p,
  form,
  w,
  trunk,
  kink,
  roots,
  limb,
  fork,
  crown,
  radial,
  rand,
  offset,
  phi,
  ornaments,
  fullness,
  decoration,
  cluster,
  v,
}) {
  roots()
  const age = p.maturity / 100
  const exposure = age * kink * rand(0.78, 1.15)
  const stage = form.stages[p.season]
  const axis = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16
    const lean = exposure * t * t * (0.103 + 0.026 * Math.sin(8 * t))
    return radial(offset, lean, 0.918 * t).add(
      radial(offset + Math.PI / 2, t * exposure * 0.021 * Math.sin(11 * t)),
    )
  })
  const stem = limb(axis, trunk, trunk * 0.083, 'trunk', 96)
  const base = 0.125 + 0.22 * age
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const a = offset + i * phi + rand(-0.25, 0.25)
    const joint = stem[Math.round(96 * (base + (0.97 - base) * t))]
    const breadth = (1 - t) ** (0.84 - 0.52 * age)
    const radius = trunk * (0.45 - 0.327 * t)
    const reach = w * rand(0.28, 0.402) * breadth * (1 + 0.22 * exposure * Math.cos(a - offset))
    const rise = (1 - t) * (0.055 + age * rand(0.09, 0.215)) + 0.031
    const bend = kink * rand(-0.34, 0.34)
    const drift = w * exposure * (0.042 + 0.052 * Math.sin(Math.PI * t))
    const segments = [joint]
    for (const k of [0.26, 0.49, 0.77, 1]) {
      const cp = joint.clone().add(radial(a + bend * k, reach * k, rise * k ** 1.52))
      cp.add(radial(offset, drift * k ** 2))
      segments.push(cp)
    }
    const arm = limb(segments, radius, 0.00094, 'branch', 16)
    // Secondary branches sweep upwards, ending in broad fans of shoots.
    for (let j = 0; j < 5; j++) {
      const start = arm[4 + j * 3]
      const angle = j === 4 ? a + bend : a + bend + (j % 2 ? -1 : 1) * rand(0.78, 1.52)
      const scale = 1 - 0.5 * t
      const end = start
        .clone()
        .add(radial(angle, w * rand(0.06, 0.123) * scale, rand(0.057, 0.114) * scale))
      end.add(radial(offset, 0.034 * w * exposure))
      const shoot = fork(start, end, 0.46 * radius, 0.00056, -0.018 * scale, 4)
      for (const k of [5, 8]) {
        const anchor = shoot[k]
        const rx = w * (0.64 + 0.36 * breadth) * rand(0.08, 0.132)
        const ry = rand(0.054, 0.087) * (1 - 0.31 * age)
        const c = anchor.clone().add(radial(offset, 0.14 * exposure * rx, ry * 0.11))
        crown(c, rx, ry, rx * 0.9, angle, rand(0.77, 1.18), anchor)
      }
      if (j !== 1 && j !== 3) continue
      // Paired cones sit directly on older wood, behind the live tips.
      // Keep both cones at a site when varying the crop density.
      const { rank, density } = cluster()
      const size = stage.size * decoration(0.8, 1.16) * Math.sqrt(p.size / 100)
      if (density >= stage.density * fullness) continue
      for (const side of [-1, 1]) {
        const r = size * (1 + side * 0.08)
        ornaments.push({
          street: stage.kind,
          center: start,
          axis: radial(angle + side * 0.73, 0.91, -0.81).normalize(),
          radii: v(r, r, r),
          rank: 0.05 + rank * 0.72,
          shade: 0.91 + side * 0.1,
          tint: stage.color,
        })
      }
    }
  }
  const tip = stem.at(-1)
  crown(tip.clone(), 0.088 * w, 0.062, 0.08 * w, offset, 1.1, tip)
}
