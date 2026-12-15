import { stress } from './parameters.js'

// An open-center orchard tree has no central leader above the main fork.
// The same fruiting spurs carry early blossoms, green hulls and dry nuts.
export function growAlmond({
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
  const stage = form.stages[p.season]
  // Flowers open before leaf break. Keep bloom density independent of
  // seasonal foliage so that a full crown of blossoms can still shake.
  const density = (p.fullness / 100) * (1 - 0.48 * stress(p)) * (stage?.density ?? 0)
  const age = p.maturity / 100
  const trunkLine = limb(
    [
      v(),
      radial(offset, 0.009 * kink, 0.081),
      radial(offset + 1.17, 0.027 * kink, 0.171),
      radial(offset + 2.13, 0.036 * kink, 0.276),
    ],
    trunk,
    trunk * 0.588,
    'trunk',
    28,
  )

  const count = p.branches < 8 ? 3 : 4
  for (let i = 0; i < count; i++) {
    const a = offset + (i * tau) / count + rand(-0.19, 0.19)
    const origin = trunkLine[16 + Math.round((12 * i) / (count - 1))]
    const span = w * rand(0.124, 0.199) * (0.74 + age * 0.26)
    const rise = rand(0.218, 0.313)
    const turn = rand(-0.524, 0.524) * kink
    const scaffold = limb(
      [
        origin,
        origin.clone().add(radial(a, span * 0.31, rise * 0.261)),
        origin.clone().add(radial(a + turn * 0.33, span * 0.61, rise * 0.427)),
        origin.clone().add(radial(a + turn * 0.9, span * 0.91, rise * 0.76)),
        origin.clone().add(radial(a + turn, span, rise)),
      ],
      trunk * 0.563,
      trunk * 0.207,
      'branch',
      18,
    )
    const arms = Math.ceil((p.branches - i) / count)
    for (let j = 0; j < arms; j++) {
      const t = arms === 1 ? 1 : j / (arms - 1)
      const base = scaffold[Math.round(7 + 11 * t)]
      const dir = a + turn * t + (j % 2 ? 1 : -1) * rand(0.393, 1.138)
      const reach = w * (0.236 - 0.108 * t) * rand(0.763, 1.16)
      const lift = rand(0.081, 0.134) + 0.083 * t
      const elbow = base.clone().add(radial(dir, reach, lift))
      const arm = fork(base, elbow, 0.304 * trunk, 0.00213, -0.035, 7, 0.074)

      for (let k = 0; k < 5; k++) {
        const joint = arm[4 + Math.round(2.5 * k)]
        const side = dir + (k % 2 ? 1 : -1) * rand(0.751, 1.512)
        const length = w * rand(0.056, 0.125)
        const end = joint.clone().add(radial(side, length, rand(0.084, 0.182)))
        const shoot = fork(joint, end, trunk * 0.119, 0.00061, 0.003, 6, 0.104)
        const rx = rand(0.063, 0.112) * w
        const ry = rand(0.072, 0.114)
        const c = shoot[9].clone().add(radial(side, 0.15 * rx, 0.19 * ry))
        crown(c, rx, ry, 0.86 * rx, side, rand(0.91, 1.22), shoot[9])
        for (let m = 0; m < 7; m++) {
          const at = shoot[2 + Math.round((10 * m) / 6)]
          const angle = side + phi * m + rand(-0.33, 0.33)
          const tip = at.clone().add(radial(angle, rand(0.023, 0.079) * w, rand(-0.034, 0.063)))
          fork(at, tip, 0.00139, 0.00038, 0.004, 3, 0.046)
          const site = cluster()
          const scale = decoration(0.763, 1.186) * Math.sqrt(p.size / 100)
          const pitch = decoration(-0.33, 1.23)
          if (!stage || site.density >= density) continue
          const r = stage.size * scale
          const bloom = stage.kind === 'almondBloom'
          ornaments.push({
            street: stage.kind,
            center: tip,
            axis: radial(angle, bloom ? 0.86 : 0.322, bloom ? pitch : -1).normalize(),
            radii: v(r, r, r),
            rank: 0.021 + site.rank * 0.69,
            tint: stage.color,
            shade: 0.817 + site.rank * 0.389,
          })
        }
      }
    }
  }
}
