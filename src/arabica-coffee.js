// A trained, single-stem Arabica. Opposite laterals carry the cherries
// at the same leaf axils where the white flowers opened.
export function growArabicaCoffee({
  p,
  form,
  w,
  trunk,
  roots,
  limb,
  fork,
  blade,
  leafSize,
  kink,
  rand,
  offset,
  radial,
  v,
  cluster,
  decoration,
  ornaments,
  fullness,
  tau,
}) {
  roots()
  const stage = form.stages[p.season]
  const age = p.maturity / 100
  const axis = [v()]
  for (let i = 1; i <= p.branches + 1; i++) {
    const h = 0.149 + (0.807 * i) / (p.branches + 1)
    axis.push(radial(offset + 0.74 * i, kink * h * rand(0.009, 0.043), h))
  }
  const stem = limb(axis, trunk, 0.0019, 'trunk', 4 * (p.branches + 1))

  function pair(node, angle, scale, light, tilt) {
    const group = cluster()
    const size = leafSize * scale * rand(0.83, 1.14)
    const roll = rand(-0.56, 0.56)
    for (const sign of [-1, 1]) {
      const a = angle + (sign * Math.PI) / 2
      const len = size * rand(0.9, 1.08)
      const tip = node.clone().add(radial(a, len, tilt * len))
      const dir = tip.clone().sub(node).normalize()
      const side = radial(a + Math.PI / 2, len * 0.268).applyAxisAngle(dir, roll * sign)
      blade(node, tip, side, len * 0.184, light * rand(0.87, 1.22), 'leaf', group)
    }
  }

  function crop(node, a) {
    // A separate decorative stream keeps every flower and surviving
    // cherry on its original node when switching season or crop load.
    const n = Math.floor(decoration(4, 8))
    const turn = decoration(0, tau)
    for (let i = 0; i < n; i++) {
      const site = cluster()
      const angle = turn + (i * tau) / n
      const r = stage.size * decoration(0.857, 1.108) * Math.sqrt(p.size / 100)
      const side = radial(a + Math.PI / 2, Math.cos(angle), Math.sin(angle))
      const axis = side.add(radial(a, decoration(-0.49, 0.49))).normalize()
      if (site.density >= stage.density * fullness) continue
      ornaments.push({
        street: stage.kind,
        center: node,
        axis,
        radii: v(r, r, r),
        tint: stage.color,
        rank: 0.015 + 0.683 * site.rank,
        shade: 0.78 + site.rank * 0.512,
      })
    }
  }

  for (let i = 0; i < p.branches; i++) {
    const t = i / p.branches
    const origin = stem[4 * (i + 1)]
    const level = offset + (i * Math.PI) / 2 + rand(-0.241, 0.241)
    const span = (1 - 0.694 * t ** 1.64) * (0.88 + 0.12 * Math.sin(Math.PI * t))
    const light = 0.71 + 0.41 * t
    for (let j = 0; j < 2; j++) {
      const a = level + j * Math.PI
      const length = span * w * rand(0.389, 0.461)
      const droop = age * span * rand(0.054, 0.116)
      const lift = rand(0.032, 0.065)
      const bend = kink * rand(-0.26, 0.26)
      const nodes = 6 + Math.round(span * 6)
      const line = [origin]
      for (let k = 1; k <= nodes; k++) {
        const u = k / nodes
        const height = lift * u * u - droop * Math.sin(u * 2.37)
        const pos = radial(a + bend * u, length * u, height)
        line.push(origin.clone().add(pos))
      }
      limb(line, trunk * (0.19 + 0.172 * span), 0.00082)
      for (let k = 1; k <= nodes; k++) {
        const u = k / nodes
        const dir = a + bend * u
        if (k >= 2 && k <= nodes - 2 && k % 2 === 0 && t < 0.83) crop(line[k], dir)
        if (k >= 3)
          pair(line[k], dir + rand(-0.21, 0.21), 0.78 + 0.21 * span, light + 0.14 * u, rand(-0.68, 0.11))
      }
      // Short secondary shoots fill the lower, older fruiting tiers.
      if (t < 0.72) {
        for (const sign of [-1, 1]) {
          const joint = line[sign === 1 ? 4 : 7]
          const dir = a + sign * rand(0.74, 1.31)
          const tip = joint.clone().add(radial(dir, w * span * rand(0.11, 0.203), rand(0.011, 0.074)))
          const shoot = fork(joint, tip, trunk * 0.152, 0.00065, -0.018, 4)
          for (let k = 2; k <= 8; k += 2) pair(shoot[k], dir, 0.84, light, rand(-0.56, 0.063))
        }
      }
    }
  }
  const top = stem.at(-1)
  for (let j = 0; j < 3; j++)
    pair(
      j === 2 ? top : stem.at(-5 + 2 * j),
      offset + (j * Math.PI) / 2,
      0.88 - j * 0.119,
      1.32,
      0.17 + j * 0.31,
    )
}
