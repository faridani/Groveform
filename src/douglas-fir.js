// A straight leader carries staggered whorls. Old low boughs sag
// under their own weight while the young top shoots reach upward.
export function growDouglasFir({
  p,
  form,
  trunk,
  kink,
  w,
  roots,
  limb,
  fork,
  crown,
  radial,
  rand,
  offset,
  phi,
  tau,
  v,
  ornaments,
  fullness,
  cluster,
  decoration,
}) {
  roots()
  const age = p.maturity / 100
  const start = 0.094 + 0.15 * age
  const axis = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16
    return radial(offset + 3.4 * t, 0.009 * t * kink * Math.sin(8 * t), t)
  })
  const stem = limb(axis, trunk, 0.0005, 'trunk', 96)
  const stage = form.stages[p.season]
  const bud = stage.kind === 'firBud'
  for (let i = 0; i < p.branches; i++) {
    const t = i / p.branches
    const h = start + (0.995 - start) * t
    const arms = i % 3 === 0 ? 5 : 4
    const width = w * 0.435 * (1 - t) ** 0.78
    for (let j = 0; j < arms; j++) {
      const a = offset + phi * i + (j * tau) / arms + rand(-0.23, 0.23)
      const at = stem[Math.round(96 * (h + rand(-0.009, 0.009)))]
      const reach = width * rand(0.81, 1.13)
      const rise = reach * ((0.35 + 0.24 * age) * t - 0.27 * age + rand(-0.06, 0.06))
      const sag = reach * (1 - t) * age
      const side = kink * rand(-0.22, 0.22)
      const end = at.clone().add(radial(a + side, reach, rise))
      const line = limb(
        [
          at,
          at.clone().add(radial(a, 0.31 * reach, rise * 0.32 - 0.15 * sag)),
          at.clone().add(radial(a + 0.64 * side, 0.73 * reach, rise * 0.71 - 0.19 * sag)),
          end,
        ],
        trunk * (0.255 - 0.17 * t),
        0.0007,
        'branch',
        12,
      )
      // Each branch has flattened lateral sprays and an upturned tip.
      const spread = 1 - 0.6 * t - 0.26 * t ** 3
      let terminal
      for (let k = 0; k < 4; k++) {
        const anchor = line[3 + k * 3]
        const dir = k === 3 ? a + side : a + (k % 2 === 0 ? 1 : -1) * rand(0.84, 1.49)
        const length = w * spread * rand(0.066, 0.124)
        const lift = k === 3 ? 0.021 : length * (t - 0.61)
        const tip = anchor.clone().add(radial(dir, length, lift))
        const shoot = fork(anchor, tip, 0.086 * trunk * spread, 0.00039, -0.011 * spread, 3)
        if (k === 3) terminal = shoot.at(-1)
        const rx = spread * w * rand(0.106, 0.17)
        const ry = spread * rand(0.036, 0.065)
        const c = shoot[2].clone().add(radial(dir, rx * 0.07, 0.11 * ry))
        crown(c, rx, ry, rx * 0.94, dir, rand(0.8, 1.16), shoot[2])
      }
      // Conelets and mature cones use the same terminal bud sites.
      // Seasonal thinning cannot change the scaffold or the wind phase.
      const { rank, density } = cluster()
      const size = stage.size * decoration(0.84, 1.19) * Math.sqrt(p.size / 100)
      if (t < 0.24 || density >= fullness * stage.density) continue
      ornaments.push({
        street: stage.kind,
        center: terminal,
        axis: radial(a + side, 0.18, bud ? 1 : -1).normalize(),
        radii: v(size, size, size),
        rank: 0.025 + 0.53 * rank,
        tint: stage.color,
        shade: 0.83 + rank * 0.39,
      })
    }
  }
  const leader = stem.at(-1)
  crown(leader.clone(), 0.023 * w, 0.027, 0.023 * w, offset, 1.17, leader)
}
