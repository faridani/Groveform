// A short bole forks into ascending, unequal leaders. The low fruiting
// boughs sag outwards, while the youngest flush turns back toward the sun.
export function growAvocado({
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
  tau,
  phi,
  cluster,
  decoration,
  ornaments,
  fullness,
}) {
  roots()
  const stage = form.stages[p.season]
  const bloom = stage.kind === 'avocadoBloom'
  const stem = limb(
    [
      v(),
      radial(offset, 0.012 * kink, 0.084),
      radial(offset + 0.86, 0.017 * kink, 0.169),
      radial(offset + 1.38, 0.027 * kink, 0.259),
    ],
    trunk,
    0.69 * trunk,
    'trunk',
    24,
  )
  const leaders = Math.min(p.branches, 4)
  const spread = w * (0.68 + (0.32 * p.maturity) / 100)
  for (let i = 0; i < leaders; i++) {
    const a = offset + (i * tau) / leaders + rand(-0.27, 0.27)
    const origin = stem[Math.round(13 + (11 * i) / (leaders - 1))]
    const sweep = rand(-0.46, 0.46) * kink
    const span = spread * rand(0.113, 0.195)
    const rise = rand(0.306, 0.404) - i * 0.014
    const main = limb(
      [
        origin,
        origin.clone().add(radial(a, span * 0.22, rise * 0.19)),
        origin.clone().add(radial(a + sweep, span * 0.65, rise * 0.48)),
        origin.clone().add(radial(a + 0.64 * sweep, span * 0.88, rise * 0.76)),
        origin.clone().add(radial(a + 0.37 * sweep, span, rise)),
      ],
      trunk * 0.58,
      trunk * 0.192,
      'branch',
      21,
    )

    const arms = Math.ceil((p.branches - i) / leaders)
    for (let j = 0; j < arms; j++) {
      const t = arms > 1 ? j / (arms - 1) : 1
      const joint = main[Math.round(6 + 15 * t)]
      const dir = a + (j % 2 ? 1 : -1) * rand(0.31, 1.19) + sweep * 0.25
      const reach = spread * rand(0.213, 0.284) * (1 - 0.61 * t)
      const rise = rand(0.062, 0.116) + 0.127 * t
      const tip = joint.clone().add(radial(dir, reach, rise))
      const arch = fork(joint, tip, trunk * 0.314, 0.0021, 0.039 - 0.051 * t, 7, 0.051)
      for (let k = 0; k < 4; k++) {
        const at = arch[5 + 3 * k]
        const side = dir + (k % 2 ? 1 : -1) * rand(0.66, 1.62)
        const out = rand(0.065, 0.143) * spread
        const lift = rand(0.039, 0.105) + 0.029 * t
        const elbow = at.clone().add(radial(side, out * 0.83, lift * 0.23))
        const end = at.clone().add(radial(side, out, lift))
        const shoot = limb([at, elbow, end], 0.0036, 0.00062, 'branch', 8)
        const rx = rand(0.096, 0.143) * w
        const ry = rand(0.083, 0.126)
        const center = shoot[6].clone().add(radial(side, 0.14 * rx, 0.13 * ry))
        crown(center, rx, ry, rx * 0.91, side, rand(0.85, 1.18), shoot[6])

        // A pair of lateral tips at each flush. All four stages keep the
        // same attachment sites, even as the visible crop thins out.
        for (let m = 0; m < 2; m++) {
          const a = side + phi * (m - 0.5) * 0.57 + rand(-0.24, 0.24)
          const fruitAt = shoot[4 + m * 2]
            .clone()
            .add(radial(a, rx * rand(0.77, 1.27), ry * rand(-0.43, 0.13)))
          limb([shoot[4 + m * 2], fruitAt], 0.00155, 0.00051)
          const site = cluster()
          const scale = decoration(0.79, 1.14) * Math.sqrt(p.size / 100)
          if (site.density >= stage.density * fullness) continue
          const r = stage.size * scale
          ornaments.push({
            street: stage.kind,
            center: fruitAt,
            axis: radial(a, bloom ? 0.57 : 0.084, bloom ? 0.79 : -1).normalize(),
            radii: v(r, r, r),
            rank: 0.014 + 0.58 * site.rank,
            tint: stage.color,
            shade: 0.82 + 0.44 * site.rank,
          })
        }
      }
    }
  }
}
