import { stress } from './parameters.js'

// A broad, domed umbrella crown on a short, fluted bole. Older trees
// grow plank buttresses, and the long outer limbs arch over so their
// tips droop in curtains past the leaf sprays.
export function growNarra({
  p,
  form,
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
  const age = p.maturity / 100
  const stage = form.stages[p.season]
  // The dry-season leaf drop leaves the spring panicles exposed, and
  // the winged pods hang on after the leaves thin again. Crop survival
  // has its own curve so a thinned panicle cannot reappear as a pod.
  const density = (p.fullness / 100) * (1 - 0.48 * stress(p)) * stage.density
  const axis = [v()]
  for (let j = 1; j <= 10; j++) {
    const t = j / 10
    const bend = 0.02 * kink * t * (0.4 + age)
    axis.push(radial(offset + 1.12 * j, bend * rand(0.59, 1.14), t * 0.7))
  }
  const stem = limb(axis, trunk, trunk * 0.34, 'trunk', 80)
  // Plank buttresses flare from the bole with age. Each fin runs from
  // high on the trunk down and out to a foot on the soil.
  const fins = 6
  for (let i = 0; i < fins; i++) {
    const a = offset + (i * Math.PI * 2) / fins + rand(-0.22, 0.22)
    const top = 0.05 + 0.13 * age * rand(0.72, 1.12)
    const foot = rand(0.09, 0.15) * (0.45 + 0.75 * age)
    limb(
      [
        radial(a, trunk * 0.55, top),
        radial(a, trunk + foot * 0.34, top * 0.52),
        radial(a, trunk + foot * 0.78, top * 0.16),
        radial(a, trunk + foot, 0.001),
      ],
      trunk * (0.3 + 0.22 * age),
      0.0011,
      'root',
      12,
    )
  }
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const a = offset + i * phi + rand(-0.3, 0.3)
    const start = stem[Math.round(80 * (0.52 + 0.44 * t))]
    // Lower boughs reach widest and the crown domes over them, so the
    // silhouette is a spreading umbrella rather than a ball.
    const reach = w * (0.38 - 0.16 * t * t) * rand(0.86, 1.08)
    const rise = 0.42 - 0.2 * t + rand(-0.02, 0.03)
    const bend = kink * rand(-0.42, 0.42)
    const armEnd = start.clone().add(radial(a + bend, reach, rise - 0.055))
    const arm = limb(
      [
        start,
        start.clone().add(radial(a, reach * 0.36, rise * 0.42)),
        start.clone().add(radial(a + bend * 0.4, reach * 0.62, rise * 0.82)),
        start.clone().add(radial(a + bend * 0.85, reach * 0.88, rise)),
        armEnd,
      ],
      trunk * (0.46 - 0.3 * t),
      0.0013,
      'branch',
      16,
    )
    for (let j = 0; j < 4; j++) {
      const base = arm[7 + j * 3]
      const dir = a + bend + (j % 2 ? -1 : 1) * rand(0.5, 1.3)
      const end = base
        .clone()
        .add(radial(dir, rand(0.06, 0.15) * w, rand(0.01, 0.07) - 0.035 * j))
      const shoot = fork(base, end, 0.17 * trunk, 0.0009, -0.012, 5, 0.07)
      const rx = rand(0.1, 0.155) * w
      const ry = rand(0.045, 0.072) * (1 - 0.18 * t)
      const c = mix(shoot[7], shoot[10], 0.51).add(radial(dir, 0.13 * rx, 0.2 * ry))
      c.y = Math.min(0.995 - ry, c.y)
      crown(c, rx, ry, 0.88 * rx, dir, rand(0.84, 1.21), shoot[7])
      for (const side of [-1, 1]) {
        const joint = shoot[side === 1 ? 9 : 5]
        const angle = dir + side * rand(0.8, 1.6)
        const spur = joint.clone().add(radial(angle, 0.98 * rx, 0.34 * ry))
        limb([joint, spur], 0.00104, 0.00039)
        const site = cluster()
        const size = stage.size * decoration(0.75, 1.16) * Math.sqrt(p.size / 100)
        if (site.density >= density) continue
        // Panicles stand out from the twig ends in spring. The same
        // sites later carry the disc pods, which hang and swing.
        const bloom = stage.kind === 'narraBloom'
        ornaments.push({
          street: stage.kind,
          center: spur,
          axis: bloom
            ? radial(angle, 0.82, 0.58).normalize()
            : radial(angle, 0.3 + site.rank * 0.32, -1).normalize(),
          radii: v(size, size, size),
          tint: stage.color,
          shade: 0.9 + 0.24 * site.rank,
          rank: 0.013 + site.rank * 0.67,
        })
      }
    }
  }
}
