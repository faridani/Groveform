// Hevea grows in flushes. A single leader and its upright branches
// repeat the same pattern of crowded nodes between clear internodes.
export function growRubberTree({
  p,
  form,
  w,
  roots,
  trunk,
  kink,
  limb,
  fork,
  crown,
  rand,
  radial,
  offset,
  phi,
  tau,
  v,
  cluster,
  decoration,
  fullness,
  ornaments,
}) {
  roots()
  const stage = form.stages[p.season]
  const spring = p.season === 'Spring'
  const age = p.maturity / 100
  const levels = Math.ceil(p.branches / 3)
  const lean = rand(-0.031, 0.031) * kink
  const axis = [v()]
  for (let i = 1; i <= 12; i++) {
    const t = i / 12
    axis.push(radial(offset, lean * t, 0.925 * t).add(radial(i * phi, 0.012 * kink * t * t)))
  }
  const stem = limb(axis, trunk, 0.0011, 'trunk', 96)
  function flush(shoot, a, spread) {
    const rx = w * spread * rand(0.115, 0.172)
    const ry = spread * rand(0.068, 0.103)
    const end = shoot.at(-1)
    const c = end.clone().add(radial(a, 0.16 * rx, 0.14 * ry))
    const spray = crown(c, rx, ry, 0.913 * rx, a, rand(0.84, 1.23), end)
    // The soft copper flush hangs down before the mature leaves lift.
    if (spring) spray.pendant = true

    const side = a + rand(-1.3, 1.3)
    const at = shoot.at(-4)
    const node = at.clone().add(radial(side, 0.81 * rx, 0.054 * ry))
    limb([at, node], 0.00097, 0.00042)
    const site = cluster()
    const size = decoration(0.83, 1.17) * Math.sqrt(p.size / 100)
    if (!stage || site.density >= stage.density * fullness) return
    const r = size * stage.size
    ornaments.push({
      street: stage.kind,
      center: node,
      axis: radial(side, spring ? 0.86 : 0.21, spring ? 0.67 : -1).normalize(),
      radii: v(r, r, r),
      tint: stage.color,
      rank: 0.032 + site.rank * 0.66,
      shade: 0.84 + site.rank * 0.38,
    })
  }

  const start = 0.217 + 0.103 * age
  for (let i = 0; i < levels; i++) {
    const t = i / Math.max(1, levels - 1)
    const h = start + (0.785 - start) * t
    const arms = Math.min(3, p.branches - i * 3)
    const turn = offset + i * phi + rand(-0.26, 0.26)
    const spread = 1 - 0.23 * t - 0.32 * t * t
    for (let j = 0; j < arms; j++) {
      const a = turn + (j * tau) / arms + rand(-0.186, 0.186)
      const at = stem[Math.round(96 * h) + j - 1]
      const reach = w * spread * rand(0.248, 0.352) * (0.83 + 0.17 * age)
      const rise = rand(0.268, 0.364) * (1 - 0.54 * t)
      const bend = rand(-0.36, 0.36) * kink
      const arm = limb(
        [
          at,
          at.clone().add(radial(a, 0.445 * reach, 0.197 * rise)),
          at.clone().add(radial(a + 0.33 * bend, 0.73 * reach, 0.47 * rise)),
          at.clone().add(radial(a + 0.85 * bend, 0.93 * reach, 0.71 * rise)),
          at.clone().add(radial(a + bend, reach, rise)),
        ],
        trunk * (0.46 - 0.259 * t),
        0.00108,
        'branch',
        16,
      )
      // Each bough carries two nodes of lateral shoots and an upright tip.
      for (let k = 0; k < 4; k++) {
        const joint = arm[6 + Math.floor(k / 2) * 6 + (k % 2)]
        const dir = a + bend + (k % 2 ? 1 : -1) * rand(0.666, 1.72)
        const end = joint
          .clone()
          .add(radial(dir, spread * w * rand(0.071, 0.167), rand(0.075, 0.158) * (1 - 0.46 * t)))
        const shoot = fork(joint, end, trunk * (0.153 - 0.074 * t), 0.00071, -0.014, 4, 0.047)
        flush(shoot, dir, 1 - 0.22 * t)
      }
      flush(arm, a + bend, 1 - 0.24 * t)
    }
  }
  flush(stem, offset, 0.84)
}
