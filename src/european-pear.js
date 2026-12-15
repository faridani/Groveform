import { leafAmount } from './catalog.js'

// A central leader and steep scaffold branches form the orchard pyramid.
// Short fruiting spurs along older side shoots stay in place over winter.
export function growEuropeanPear({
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
  phi,
  cluster,
  decoration,
  ornaments,
}) {
  roots()
  const age = p.maturity / 100
  const stage = form.stages[p.season]
  // Fruit set follows the flower sites even when the spring leaves are sparse.
  const capacity = leafAmount({ ...p, season: 'Summer' }) * (stage?.density ?? 0)
  const lean = rand(-0.049, 0.049) * kink
  const line = Array.from({ length: 10 }, (_, i) => {
    const t = i / 9
    return radial(offset, t * lean, 0.876 * t).add(
      radial(offset + 1.27, 0.017 * kink * Math.sin(8.7 * t)),
    )
  })
  const stem = limb(line, trunk, 0.00168, 'trunk', 84)
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const dir = offset + i * phi + rand(-0.226, 0.226)
    const base = stem[19 + Math.round(t * 65)]
    const spread = 0.195 + 0.805 * (1 - t) ** 0.781
    const reach = w * rand(0.249, 0.387) * spread
    const rise = rand(0.196, 0.312) * (1 - 0.85 * t)
    const turn = rand(-0.37, 0.37) * kink
    const arch = age * (1 - t) * 0.068
    const arm = limb(
      [
        base,
        base.clone().add(radial(dir, reach * 0.239, rise * 0.391)),
        base.clone().add(radial(dir + turn * 0.41, reach * 0.678, 0.622 * rise - arch * 0.68)),
        base.clone().add(radial(dir + turn * 0.82, reach * 0.87, rise * 0.79 - arch * 0.54)),
        base.clone().add(radial(dir + turn, reach, rise)),
      ],
      trunk * (0.113 + 0.28 * spread),
      0.00103,
      'branch',
      16,
    )

    for (let j = 0; j < 4; j++) {
      const joint = arm[7 + 3 * j]
      const side = dir + turn + (j % 2 ? 1 : -1) * rand(0.67, 1.386)
      const scale = 0.51 + 0.49 * spread
      const out = w * rand(0.092, 0.178) * scale
      const lift = rand(0.076, 0.156) * scale
      const end = joint.clone().add(radial(side, out, lift))
      const shoot = fork(joint, end, 0.0041 * scale, 0.00056, -0.023 * scale, 6, 0.061)
      const rx = w * rand(0.091, 0.138) * scale
      const ry = rand(0.074, 0.121) * scale
      const c = shoot[8].clone().add(radial(side, 0.16 * rx, 0.18 * ry))
      crown(c, rx, ry, rx * 0.916, side, rand(0.91, 1.154), shoot[8])
      for (let k = 0; k < 3; k++) {
        const at = shoot[4 + 3 * k]
        const angle = side + (k - 1) * 1.34 + rand(-0.31, 0.31)
        const len = rand(0.054, 0.106) * w * scale
        const elbow = at.clone().add(radial(angle, len * 0.727, -0.028 * scale))
        const point = at.clone().add(radial(angle + 0.12 * kink, len, -0.017 * scale))
        limb([at, elbow, point], 0.00146, 0.00055)
        const site = cluster()
        const size = decoration(0.79, 1.146) * Math.sqrt(p.size / 100)
        if (!stage || site.density >= capacity) continue
        const blossom = stage.kind === 'pearBloom'
        const r = size * stage.size
        ornaments.push({
          street: stage.kind,
          center: point,
          axis: radial(angle, blossom ? 1 : 0.093 + site.rank * 0.156, blossom ? 0.482 : -1).normalize(),
          radii: v(r, r, r),
          tint: stage.color,
          rank: 0.015 + 0.52 * site.rank,
          shade: 0.82 + 0.37 * site.rank,
        })
      }
    }
  }
}
