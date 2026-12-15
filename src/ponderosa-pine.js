// Young "blackjack" stems darken the chosen pigment. The clear bole
// reveals the full orange bark color as thick plates develop with age.
export function ponderosaBark(color, maturity, stem) {
  const age = stem ? (maturity / 100) ** 2 : 0.14
  color.r *= 0.16 + 0.84 * age
  color.g *= 0.22 + 0.78 * age
  color.b *= 0.31 + 0.69 * age
  return color
}

export function growPonderosaPine({
  p,
  form,
  w,
  trunk,
  roots,
  limb,
  fork,
  crown,
  kink,
  offset,
  phi,
  tau,
  rand,
  radial,
  v,
  ornaments,
  cluster,
  decoration,
  fullness,
}) {
  roots()
  const age = p.maturity / 100
  const base = 0.102 + 0.284 * age
  const lean = kink * rand(-0.024, 0.024)
  const leader = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12
    return radial(offset, lean * t ** 2, t).add(radial(offset + 1.5, kink * 0.006 * t * Math.sin(9 * t)))
  })
  const stem = limb(leader, trunk, 0.0011, 'trunk', 120)

  // Short broken remnants of shaded whorls below the live crown.
  for (let i = 0; i < Math.floor(7 * age); i++) {
    const at = stem[Math.round(120 * base * (0.36 + i * 0.092))]
    const dir = offset + phi * i
    const tip = at.clone().add(radial(dir, trunk * rand(1.41, 2.8), rand(-0.006, 0.016)))
    fork(at, tip, trunk * 0.21, trunk * 0.124, -0.002, 2)
  }

  const stage = form.stages[p.season]
  const pollen = stage.kind === 'pinePollen'
  for (let i = 0; i < p.branches; i++) {
    const t = i / p.branches
    const h = base + (0.979 - base) * t
    // The juvenile spire broadens into a rounded, uneven old crown.
    const spread = (1 - t) ** (0.91 - 0.41 * age) * (1 + age * 0.16 * Math.sin(t * Math.PI))
    const arms = Math.floor(rand(3, 6))
    const stagger = offset + i * phi + rand(-0.35, 0.35)
    for (let j = 0; j < arms; j++) {
      const a = stagger + (tau * j) / arms + rand(-0.21, 0.21)
      const at = stem[Math.round(120 * (h + rand(-0.012, 0.012)))]
      const reach = w * spread * rand(0.241, 0.389)
      const lift = reach * (0.39 * t - 0.106 * age + rand(-0.113, 0.092))
      const turn = kink * rand(-0.284, 0.284)
      const dip = reach * age * (1 - t) * 0.12
      const line = limb(
        [
          at,
          at.clone().add(radial(a, reach * 0.34, lift * 0.35 - dip * 0.68)),
          at.clone().add(radial(a + turn * 0.65, reach * 0.69, lift * 0.73 - dip)),
          at.clone().add(radial(a + turn, reach, lift)),
        ],
        trunk * (0.316 - 0.21 * t),
        0.00085,
        'branch',
        14,
      )

      // Keep the branch bases open. Upright, forked candles carry
      // separate terminal tufts of long needles on the outer half.
      const size = 0.158 + 0.842 * spread
      for (let k = 0; k < 4; k++) {
        const joint = line[6 + Math.round((k * 8) / 3)]
        const dir = a + turn + (k === 3 ? 0 : (k % 2 ? -1 : 1) * rand(0.62, 1.38))
        const len = w * size * rand(0.075, 0.146)
        const tip = joint.clone().add(radial(dir, len, rand(0.029, 0.061) * size))
        const shoot = fork(joint, tip, trunk * size * 0.12, 0.00041, -0.012 * size, 3)
        const rx = w * size * rand(0.099, 0.166)
        const ry = size * rand(0.039, 0.072)
        const c = shoot[2].clone().add(radial(dir, rx * 0.146, ry * 0.32))
        crown(c, rx, ry, 0.91 * rx, dir, rand(0.81, 1.19), shoot[2])

        // Pollen clusters sit below a new candle. Seed cones hang from
        // older wood, persisting at the same attachment through winter.
        if (k !== 3) continue
        const { density, rank } = cluster()
        const r = stage.size * decoration(0.8, 1.17) * Math.sqrt(p.size / 100)
        if (density >= fullness * stage.density || (pollen ? t > 0.65 : t < 0.21)) continue
        ornaments.push({
          street: stage.kind,
          center: pollen ? shoot[2] : joint,
          axis: radial(dir, pollen ? 0.24 : 0.46, pollen ? 1 : -1).normalize(),
          radii: v(r, r, r),
          tint: stage.color,
          rank: 0.016 + rank * 0.536,
          shade: 0.87 + rank * 0.31,
        })
      }
    }
  }
  const tip = stem.at(-1)
  crown(tip.clone(), w * 0.055, 0.036, w * 0.055, offset, 1.12, tip)
}
