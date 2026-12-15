// An upright, gnarled trunk carries ascending limbs into an irregular
// oval crown, narrower than its spreading pōhutukawa relative. Lehua
// clusters and the woody capsules that follow them sit at the shoot
// tips, where the terminal corymbs form in the living tree.
export function growOhiaLehua({
  p,
  form,
  fullness,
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
  const stage = form.stages[p.season]
  const axis = [v()]
  for (let j = 1; j <= 12; j++) {
    const t = j / 12
    const bend = 0.026 * kink * t * Math.sin(t * 7.3 + offset)
    axis.push(radial(offset + 1.31 * j, Math.abs(bend) * rand(0.72, 1.18), t * 0.7))
  }
  const stem = limb(axis, trunk, trunk * 0.1, 'trunk', 72)
  // Short, weathered stubs mark old breaks on the lower trunk.
  for (let j = 0; j < 4; j++) {
    const a = offset + j * phi + rand(-0.4, 0.4)
    const base = stem[Math.round(72 * rand(0.24, 0.52))]
    const tip = base.clone().add(radial(a, rand(0.035, 0.07), rand(-0.012, 0.03)))
    limb(
      [base, mix(base, tip, 0.55).add(radial(a + 1.2, 0.008 * kink, 0.006)), tip],
      trunk * 0.24,
      0.0016,
    )
  }
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const a = offset + i * phi + rand(-0.3, 0.3)
    const start = stem[Math.round(72 * (0.26 + 0.5 * t))]
    const profile = Math.sqrt(Math.max(0.08, 1 - (1.62 * t - 0.62) ** 2))
    const reach = w * profile * rand(0.27, 0.37)
    const rise = (1 - t) * rand(0.08, 0.17) + 0.06 + t * 0.07
    const bend = kink * rand(-0.42, 0.42)
    const armEnd = start.clone().add(radial(a + bend, reach, rise))
    const arm = limb(
      [
        start,
        start.clone().add(radial(a, reach * 0.32, rise * 0.16)),
        start.clone().add(radial(a + bend * 0.4, reach * 0.58, rise * 0.52)),
        start.clone().add(radial(a + bend * 1.08, reach * 0.86, rise * 0.8)),
        armEnd,
      ],
      trunk * (0.42 - 0.27 * t),
      0.0014,
      'branch',
      18,
    )
    for (let j = 0; j < 3; j++) {
      const base = arm[8 + j * 4]
      const dir = a + bend + (j - 1) * rand(0.5, 0.95)
      const end = base.clone().add(radial(dir, rand(0.05, 0.11) * w, rand(0.045, 0.11) * (1 - 0.45 * t)))
      const shoot = fork(base, end, 0.15 * trunk, 0.0009, 0.012, 5, 0.07)
      const rx = rand(0.082, 0.12) * w
      const ry = rand(0.058, 0.088) * (1 - 0.18 * t)
      const c = mix(shoot[7], shoot[10], 0.55).add(radial(dir, 0.1 * rx, 0.22 * ry))
      crown(c, rx, ry, 0.88 * rx, dir, rand(0.84, 1.18), shoot[7])
      // Two terminal sites per shoot. Changing season, bloom density or
      // health only changes what grows there, never the woody structure.
      for (let k = 0; k < 2; k++) {
        const angle = dir + (k ? 1 : -1) * rand(0.45, 0.9)
        const center = end.clone().add(radial(angle, rand(0.04, 0.07), rand(0.035, 0.065)))
        limb([end, center], 0.0012 * Math.sqrt(p.girth / 100), 0.0004)
        const site = cluster()
        const size = decoration(0.8, 1.22) * Math.sqrt(p.size / 100)
        const shade = decoration(0.82, 1.2)
        if (!stage || site.density >= fullness * stage.density) continue
        const r = size * stage.size
        ornaments.push({
          street: stage.kind,
          center,
          axis: radial(angle, 0.52, 0.86).normalize(),
          radii: v(r, r, r),
          tint: stage.color,
          rank: 0.01 + site.rank * 0.56,
          shade,
        })
      }
    }
  }
}
