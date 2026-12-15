// Short, bowed branches form an open spire. Crowded shoots at the
// leader carry the distinctive dense top of a mature black spruce.
export function growBlackSpruce({
  p,
  form,
  w,
  trunk,
  kink,
  roots,
  limb,
  fork,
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
  const lean = kink * rand(-0.029, 0.029)
  const axis = Array.from({ length: 18 }, (_, i) => {
    const t = i / 17
    return radial(offset, lean * t * t, 0.979 * t).add(radial(offset + 1.33 * i, kink * 0.006 * t))
  })
  const stem = limb(axis, trunk, 0.00062, 'trunk', 126)
  const base = 0.131 + 0.118 * age
  for (let j = 0; j < Math.floor(9 * age); j++) {
    const a = offset + j * phi
    const at = stem[7 + 2 * j]
    const tip = at.clone().add(radial(a, w * rand(0.061, 0.168), -rand(0.011, 0.046)))
    fork(at, tip, trunk * 0.127, 0.00036, -0.004, 3)
  }

  // Old cones can outlast several new crops. Each group has a current
  // terminal cone and older, downward-facing cones farther in.
  function cone(at, a, old) {
    const { density, rank } = cluster()
    const bud = !old && stage.kind === 'blackSpruceBud'
    const r = (old ? 0.013 : stage.size) * decoration(0.81, 1.14) * Math.sqrt(p.size / 100)
    if (density >= fullness * (old ? age : 1)) return
    ornaments.push({
      street: old ? 'blackSpruceCone' : stage.kind,
      center: at,
      axis: radial(a, old ? 0.59 : 0.21, bud ? 1 : -1).normalize(),
      radii: v(r, r, r),
      rank: 0.014 + rank * 0.579,
      tint: old ? '#79624c' : stage.color,
      shade: 0.83 + rank * 0.36,
    })
  }

  for (let i = 0; i < p.branches; i++) {
    const t = i / p.branches
    const h = base + (0.896 - base) * t
    const whorl = offset + i * phi + rand(-0.293, 0.293)
    const arms = Math.floor(rand(3, 6))
    const spread = (1 - 0.62 * t - 0.32 * t ** 4) * (0.74 + age * 0.26)
    for (let j = 0; j < arms; j++) {
      const a = whorl + (j * tau) / arms + rand(-0.261, 0.261)
      const at = stem[Math.round(126 * (h + rand(-0.012, 0.012)))]
      const run = w * spread * rand(0.274, 0.445)
      const side = kink * rand(-0.217, 0.217)
      const dip = (1 - t) ** 1.4 * (0.42 + 0.58 * age) * rand(0.041, 0.117)
      const rise = rand(0.022, 0.05)
      const path = limb(
        [
          at,
          at.clone().add(radial(a, 0.27 * run, -0.59 * dip)),
          at.clone().add(radial(a + 0.36 * side, 0.67 * run, -dip)),
          at.clone().add(radial(a + 0.82 * side, 0.91 * run, -dip + rise * 0.36)),
          at.clone().add(radial(a + side, run, -dip + rise)),
        ],
        trunk * (0.106 + 0.173 * spread),
        0.00048,
        'branch',
        12,
      )
      for (let k = 0; k < 3; k++) {
        const joint = path[4 + 4 * k]
        const dir = a + side + (k === 2 ? 0 : (k ? 1 : -1) * rand(0.88, 1.45))
        const end = joint.clone().add(radial(dir, w * spread * rand(0.041, 0.109), rand(0.012, 0.033)))
        const shoot = fork(joint, end, 0.091 * trunk * spread, 0.0003, 0.002, 3)
        const rx = w * spread * rand(0.081, 0.141)
        const ry = rand(0.026, 0.05) * (1 - 0.69 * t)
        const c = shoot[2].clone().add(radial(dir, 0.06 * rx, 0.14 * ry))
        crown(c, rx, ry, 0.88 * rx, dir, rand(0.81, 1.23), shoot[2])
      }
    }
  }
  // Densely spaced, short, upright shoots form a club above the narrow neck.
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 5; j++) {
      const at = stem[111 + i * 5 + (j % 2)]
      const a = offset + phi * i + (j * tau) / 5 + rand(-0.144, 0.144)
      const spread = (0.63 + 0.37 * age) * (1 - 0.182 * i)
      const run = w * spread * rand(0.158, 0.216)
      const tip = at.clone().add(radial(a, run, rand(0.028, 0.046)))
      const shoot = fork(at, tip, 0.11 * trunk, 0.00051, -0.009, 4)
      const rx = w * spread * 0.074
      crown(shoot[5].clone(), rx, 0.047, rx, a, rand(0.89, 1.21), shoot[5])
      cone(shoot[8], a, false)
      cone(shoot[6], a + 1.07, true)
      if (j % 2 === 0) cone(shoot[4], a - 1.13, true)
    }
  }
  const tip = stem.at(-1)
  crown(tip.clone(), 0.055 * w, 0.036, 0.055 * w, offset, 1.17, tip)
}
