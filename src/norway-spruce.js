// On older boughs the lateral twigs hang in rows below the long main
// axis. Terminal growth turns up, especially high in the crown.
export function growNorwaySpruce({
  p,
  form,
  w,
  trunk,
  kink,
  roots,
  limb,
  rand,
  offset,
  phi,
  tau,
  radial,
  v,
  ornaments,
  cluster,
  decoration,
  fullness,
  crown,
}) {
  roots()
  const age = p.maturity / 100
  const stage = form.stages[p.season]
  const bud = stage.kind === 'spruceBud'
  const axis = Array.from({ length: 17 }, (_, i) => {
    const t = i / 16
    return radial(offset + 2.8 * t, kink * 0.011 * t * Math.sin(5 * t), t * 0.986)
  })
  const stem = limb(axis, trunk, 0.00049, 'trunk', 112)
  const base = 0.111 + age * 0.142
  for (let i = 0; i < p.branches; i++) {
    const t = i / p.branches
    const h = base + (0.964 - base) * t
    const reach = w * 0.442 * (1 - t) ** 0.844
    const spread = (1 - t) ** 0.67
    const n = i % 2 === 0 ? 5 : 4
    for (let j = 0; j < n; j++) {
      const a = offset + phi * i + (tau * j) / n + rand(-0.119, 0.119)
      const at = stem[Math.round(112 * (h + rand(-0.006, 0.006)))]
      const length = reach * rand(0.79, 1.175)
      const turn = kink * rand(-0.24, 0.24)
      const sag = age * (1 - t) ** 1.7 * rand(0.072, 0.104)
      const lift = (0.05 + 0.077 * t) * spread * (1 - 0.22 * age)
      const path = [at]
      for (let k = 1; k <= 14; k++) {
        const u = k / 14
        const rise = lift * u ** 2.42 - sag * Math.sin(u * 2.04)
        path.push(at.clone().add(radial(a + turn * u, length * u, rise)))
      }
      limb(path, trunk * (0.31 - 0.224 * t), 0.00048)
      for (let k = 0; k < 4; k++) {
        const origin = path[3 + k * 3]
        const dir = a + (k % 2 ? 1 : -1) * rand(0.84, 1.39)
        const run = w * spread * rand(0.047, 0.094)
        const drop = age * (1 - t) ** 1.26 * rand(0.067, 0.124)
        const fall = Math.min(origin.y * 0.57, drop)
        const start = origin.clone().add(radial(dir, run * 0.54, 0.012 * spread))
        const knee = origin.clone().add(radial(dir, run, -fall * 0.29))
        const tip = knee.clone().add(radial(dir + turn, run * 0.15, -fall * 0.71 + 0.018 * spread))
        const line = limb(
          [origin, start, knee, tip],
          0.109 * trunk * spread,
          0.029 * trunk * spread,
          'branch',
          8,
        )
        const radius = w * spread * rand(0.061, 0.099)
        const c = line[5].clone()
        const curtain = crown(
          c,
          radius,
          fall * 0.53 + 0.018 * spread,
          radius * 0.85,
          dir,
          rand(0.72, 1.1),
          line[4],
        )
        curtain.pendant = fall > 0.022
      }
      const end = path.at(-1)
      const r = w * 0.08 * spread
      crown(end.clone(), r, 0.036 * spread, r, a + turn, rand(1, 1.29), end)
      // Cones occur near the top. Their orientation and size change at the
      // same terminal junction without rearranging any supporting shoots.
      const { rank, density } = cluster()
      const size = stage.size * decoration(0.82, 1.15) * Math.sqrt(p.size / 100)
      if (t < 0.44 || density >= stage.density * fullness) continue
      ornaments.push({
        street: stage.kind,
        center: end,
        axis: radial(a + turn, 0.156, bud ? 1 : -1).normalize(),
        radii: v(size, size, size),
        rank: 0.017 + 0.46 * rank,
        tint: stage.color,
        shade: 0.86 + 0.27 * rank,
      })
    }
  }
  // The last growing tip has short needles between it and the top whorl.
  for (let i = 0; i < 4; i++) {
    const leader = stem[102 + 3 * i]
    const r = w * (0.058 - 0.015 * i)
    crown(leader.clone(), r, 0.016, r, offset + phi * i, 1.06 + 0.061 * i, leader)
  }
}
