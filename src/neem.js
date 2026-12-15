// Widely spaced limbs form a spreading dome. Flushes at the ends of
// each bough bend outwards, while the central shoots grow upright.
export function growNeem({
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
  v,
  radial,
  phi,
  cluster,
  decoration,
  ornaments,
  fullness,
}) {
  roots()
  const age = p.maturity / 100
  const stage = form.stages[p.season]
  const lean = rand(0.017, 0.068) * kink
  const trunkPath = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10
    return radial(offset, lean * t ** 1.25, 0.724 * t).add(
      radial(offset + 1.49, t * 0.023 * kink * Math.sin(10 * t)),
    )
  })
  const stem = limb(trunkPath, trunk, 0.098 * trunk, 'trunk', 72)
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const a = offset + phi * i + rand(-0.238, 0.238)
    const base = stem[21 + Math.round(51 * t)]
    const profile = Math.sqrt(1 - (1.55 * t - 0.57) ** 2)
    const span = w * profile * rand(0.247, 0.377) * (0.74 + 0.26 * age)
    const rise = rand(0.123, 0.241) * (1 - 0.47 * t)
    const bend = kink * rand(-0.412, 0.412)
    const shoulder = base.clone().add(radial(a, span * 0.288, rise * 0.67))
    const arm = limb(
      [
        base,
        shoulder,
        base.clone().add(radial(a + bend * 0.58, span * 0.63, rise * 0.773)),
        base.clone().add(radial(a + bend, span * 0.87, rise * 0.858)),
        base.clone().add(radial(a + bend * 0.86, span, rise)),
      ],
      trunk * (0.391 - 0.31 * t),
      0.00178,
      'branch',
      18,
    )
    for (let k = 0; k < 5; k++) {
      const at = arm[6 + 3 * k]
      const sign = k % 2 === 0 ? 1 : -1
      const dir = a + bend + sign * rand(0.633, 1.582)
      const len = rand(0.069, 0.166) * w * (0.581 + 0.419 * profile)
      const drop = age * (1 - t) * k * 0.021
      const up = rand(0.064, 0.154) - drop
      const tip = at.clone().add(radial(dir, len, up))
      const shoot = fork(
        at,
        tip,
        trunk * (0.103 + 0.042 * profile),
        0.00058,
        0.023 + drop * 0.25,
        6,
        0.059,
      )
      const radius = w * rand(0.084, 0.125) * (0.84 + 0.16 * profile)
      const height = rand(0.066, 0.106)
      const c = shoot[9].clone().add(radial(dir, radius * 0.18, 0.17 * height))
      crown(c, radius, height, radius * 0.829, dir, rand(0.89, 1.22), shoot[9])
      // Axillary panicles hang below each outer flush. Preserve the spur
      // even after its last fruit falls and the dry-season canopy thins.
      const axis = dir + sign * rand(-0.79, 0.79)
      const spur = shoot[10].clone().add(radial(axis, rand(1.02, 1.35) * radius, -0.66 * height))
      limb([shoot[10], spur], 0.00116, 0.00046)
      const site = cluster()
      const scale = decoration(0.824, 1.17) * Math.sqrt(p.size / 100)
      if (!stage || site.density >= stage.density * fullness) continue
      const r = stage.size * scale
      ornaments.push({
        street: stage.kind,
        center: spur,
        axis: radial(axis, 0.39 + 0.36 * site.rank, -1).normalize(),
        radii: v(r, r, r),
        tint: stage.color,
        rank: 0.029 + 0.541 * site.rank,
        shade: 0.887 + 0.32 * site.rank,
      })
    }
  }
}
