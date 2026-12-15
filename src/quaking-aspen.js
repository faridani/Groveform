import { stress } from './parameters.js'

// A male clone starts with one leader. Two later shoots arise along
// shallow lateral roots, each with a shorter trunk and its own crown.
export function growQuakingAspen({
  p,
  form,
  trunk,
  w,
  kink,
  rand,
  roots,
  limb,
  fork,
  crown,
  v,
  radial,
  offset,
  phi,
  cluster,
  decoration,
  ornaments,
}) {
  roots()
  const age = p.maturity / 100
  const stage = form.stages[p.season]
  const fertility = (p.fullness / 100) * (1 - 0.48 * stress(p))
  const bearing = rand(-0.59, 0.59)
  const second = age >= 0.35 ? Math.max(1, Math.round(p.branches * (0.12 + 0.18 * age))) : 0
  const third = age >= 0.7 ? Math.max(1, Math.round(p.branches * (0.88 * age - 0.67))) : 0
  const counts = [p.branches - second - third, second, third]
  for (let j = 0; j < 3; j++) {
    if (!counts[j]) continue
    const a = bearing + (j === 1 ? Math.PI : 0) + rand(-0.23, 0.23)
    const length = j === 0 ? 1 : j === 1 ? 0.29 + 0.53 * age : 0.24 + 0.42 * age
    const foot = radial(a, j ? w * rand(0.181, 0.231) : 0)
    const radius = trunk * length
    if (j) {
      // Root reach preserves the first three nodes of a runner. Anchor the
      // sucker at the third node and extend the root beyond the new stem.
      const runner = [v(), foot.clone().multiplyScalar(0.55).setY(0.002), foot]
      for (let i = 1; i <= 8; i++) {
        const t = i / 8
        runner.push(foot.clone().add(radial(a, 0.096 * t, 0.004 * Math.sin(t * Math.PI))))
      }
      limb(runner, trunk * 0.53, 0.00031, 'root')
      for (const turn of [-1.61, -0.84, 0.84, 1.61]) {
        const dir = a + turn
        limb(
          [
            foot,
            foot.clone().add(radial(dir, 0.021, 0.007)),
            foot.clone().add(radial(dir + 0.12, 0.051, 0.003)),
            foot.clone().add(radial(dir + 0.21, 0.075)),
          ],
          radius * 0.41,
          0.00023,
          'root',
          10,
        )
      }
    }
    const sway = rand(0.009, 0.022) * kink * length
    const line = Array.from({ length: 13 }, (_, k) => {
      const t = k / 12
      const pull = j ? 0.074 * t : 0.014 * t * t
      return foot
        .clone()
        .add(radial(a, pull * w, 0.937 * length * t))
        .add(radial(offset + j * phi + 5 * t, sway * t * Math.sin(11 * t)))
    })
    const stem = limb(line, radius, 0.00074, 'trunk', 68)
    const start = 0.171 + 0.218 * age * length
    for (let i = 0; i < counts[j]; i++) {
      const t = counts[j] === 1 ? 0.83 : i / (counts[j] - 1)
      const angle = offset + (j * 0.71 + i) * phi + rand(-0.22, 0.22)
      const base = stem[Math.round(68 * (start + (0.972 - start) * t))]
      const spread = Math.sqrt(1 - (t * 1.68 - 0.696) ** 2)
      const reach = rand(0.111, 0.167) * spread * w * length
      const rise = (rand(0.084, 0.171) * (1 - t) + 0.037) * length
      const elbow = base.clone().add(radial(angle, 0.64 * reach, 0.29 * rise))
      const end = base.clone().add(radial(angle + rand(-0.38, 0.38) * kink, reach, rise))
      const arm = limb([base, elbow, end], radius * (0.33 - 0.211 * t), 0.00057, 'branch', 10)
      for (let k = 0; k < 3; k++) {
        const dir = angle + (k - 1) * rand(0.89, 1.49)
        const node = arm[[5, 10, 7][k]]
        const top = node
          .clone()
          .add(
            radial(
              dir,
              w * length * rand(0.028, 0.062) * (1 - 0.56 * t),
              length * rand(0.052, 0.097) * (1 - 0.82 * t),
            ),
          )
        const shoot = fork(node, top, radius * 0.129, 0.00035, -0.007, 4)
        const rx = rand(0.073, 0.112) * w * (1 - 0.29 * t) * Math.sqrt(length)
        const ry = rand(0.082, 0.118) * (1 - 0.51 * t) * length
        const c = shoot[6].clone().add(radial(dir, rx * 0.24, ry * 0.16))
        c.y = Math.min(length - ry, c.y)
        crown(c, rx, ry, rx, dir, rand(0.8, 1.23), shoot[5])

        // Flowering precedes leaf-out and follows the same shoots each year.
        const center = shoot[4].clone().add(radial(dir, rx * 0.84, -ry * 0.38))
        limb([shoot[4], center], 0.001, 0.0004)
        const { density, rank } = cluster()
        const size = decoration(0.75, 1.21) * Math.sqrt(p.size / 100)
        if (!stage || density >= fertility * stage.density) continue
        const r = stage.size * size
        ornaments.push({
          street: stage.kind,
          center,
          axis: radial(dir, 0.16, -1).normalize(),
          radii: v(r, r, r),
          tint: stage.color,
          shade: 0.85 + rank * 0.34,
          rank: 0.02 + rank * 0.47,
        })
      }
    }
  }
}
