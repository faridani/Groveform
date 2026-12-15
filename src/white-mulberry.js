import { leafAmount } from './catalog.js'

// A short trunk forks into stout, spreading arms with elbowed joints.
// Long upright extension shoots rise above the short, hanging fruiting wood.
export function growWhiteMulberry({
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
}) {
  roots()
  const age = p.maturity / 100
  const stage = form.stages[p.season]
  // Catkins can open before full leaf-out. Use the same potential sites in both seasons.
  const fullness = leafAmount({ ...p, season: 'Summer' })
  const stem = limb(
    [
      v(),
      radial(offset, 0.011 * kink, 0.065),
      radial(offset - 0.69, 0.034 * kink, 0.171),
      radial(offset + 0.641, 0.029 * kink, 0.246),
      radial(offset + 1.55, 0.044 * kink, 0.327),
    ],
    trunk,
    0.537 * trunk,
    'trunk',
    30,
  )
  const count = Math.min(5, Math.max(3, Math.floor(p.branches / 3)))
  for (let i = 0; i < count; i++) {
    const a = offset + (tau * i) / count + rand(-0.29, 0.29)
    const base = stem[Math.round(16 + (14 * i) / (count - 1))]
    const outward = w * rand(0.109, 0.211) * (0.76 + 0.24 * age)
    const bend = rand(-0.458, 0.458) * kink
    const height = rand(0.198, 0.279)
    const arm = limb(
      [
        base,
        base.clone().add(radial(a, outward * 0.32, height * 0.42)),
        base.clone().add(radial(a + bend, outward * 0.72, height * 0.588)),
        base.clone().add(radial(a + 0.81 * bend, outward * 0.87, height * 0.873)),
        base.clone().add(radial(a + 0.55 * bend, outward, height)),
      ],
      trunk * (0.567 - 0.029 * i),
      trunk * 0.195,
      'branch',
      20,
    )
    const forks = Math.ceil((p.branches - i) / count)
    for (let j = 0; j < forks; j++) {
      const t = forks === 1 ? 1 : j / (forks - 1)
      const joint = arm[8 + Math.round(12 * t)]
      const sign = j % 2 ? 1 : -1
      const dir = a + bend + sign * rand(0.519, 1.28)
      const reach = w * rand(0.181, 0.269) * (1 - 0.63 * t)
      const lift = rand(0.057, 0.107) + t * 0.139
      const tip = joint.clone().add(radial(dir, reach, lift))
      const arch = fork(joint, tip, trunk * 0.281, 0.00195, 0.063 * (1 - t), 8, 0.072)

      // New upright growth at the inside of each bend.
      const start = arch[7]
      const up = start.clone().add(radial(dir + 1.43 * sign, w * rand(0.018, 0.062), rand(0.151, 0.258)))
      const shoot = fork(start, up, trunk * 0.109, 0.00057, -0.008, 5, 0.064)
      crown(shoot[8].clone(), w * 0.075, 0.126, w * 0.082, dir, rand(1.03, 1.19), shoot[8])

      for (let k = 0; k < 4; k++) {
        const at = arch[7 + 3 * k]
        const angle = dir + (k % 2 ? 1 : -1) * rand(0.463, 1.448)
        const run = w * rand(0.091, 0.172)
        const sag = age * rand(0.036, 0.109) * (1 - 0.78 * t)
        const rise = rand(0.016, 0.104)
        const lateral = limb(
          [
            at,
            at.clone().add(radial(angle, run * 0.38, rise * 0.81)),
            at.clone().add(radial(angle + 0.11 * kink, run * 0.73, rise - sag * 0.32)),
            at.clone().add(radial(angle, run, rise - sag)),
          ],
          0.101 * trunk,
          0.00038,
          'branch',
          12,
        )
        const rx = rand(0.084, 0.136) * w,
          ry = rand(0.079, 0.115)
        const c = lateral[8].clone().add(radial(angle, 0.061 * rx, 0.257 * ry))
        crown(c, rx, ry, rx * 0.83, angle, rand(0.83, 1.11), lateral[8])
        for (let n = 0; n < 3; n++) {
          const node = lateral[6 + 3 * n]
          const side = angle + n * phi + rand(-0.25, 0.25)
          const point = node.clone().add(radial(side, rx * rand(0.31, 0.79), -ry * rand(0.28, 0.67)))
          limb([node, point], 0.00131, 0.0005)
          const site = cluster()
          const size = decoration(0.76, 1.17) * Math.sqrt(p.size / 100)
          const tone = decoration()
          if (!stage || site.density >= fullness * stage.density) continue
          const r = size * stage.size
          const fruit = stage.kind === 'mulberry'
          const tint = fruit && tone < 0.58 ? (tone < 0.23 ? '#f0dfac' : '#c34662') : stage.color
          ornaments.push({
            street: stage.kind,
            center: point,
            axis: radial(side, 0.112 + 0.27 * site.rank, -1).normalize(),
            radii: v(r, r, r),
            rank: 0.028 + 0.459 * site.rank,
            tint,
            shade: 0.9 + 0.274 * site.rank,
          })
        }
      }
    }
  }
}
