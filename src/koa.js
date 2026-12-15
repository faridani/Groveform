// Koa habit. A tall, straight bole carries a spreading, flattened crown
// of ascending boughs. The adult foliage is sickle-shaped phyllodes, drawn
// by the 'koa' leaf texture and hung pendant from each shoot. Flower and
// pod sites sit on short spurs at the crown edge, so the pale winter
// puffballs and the flat pods that follow share the same attachments.
export function growKoa({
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
  phi,
  v,
  radial,
  mix,
  cluster,
  decoration,
  fullness,
  ornaments,
}) {
  roots()
  const age = p.maturity / 100
  const stage = form.stages[p.season]
  const bloom = stage.kind === 'koaBloom'
  // A long clear trunk, only gently bent, rising into the crown.
  const axis = [v()]
  for (let j = 1; j <= 10; j++) {
    const t = j / 10
    axis.push(radial(offset + 1.31 * j, 0.011 * kink * t * t, t * 0.86))
  }
  const stem = limb(axis, trunk, trunk * 0.09, 'trunk', 80)
  const bole = 0.34 + 0.1 * age
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const a = offset + i * phi + rand(-0.24, 0.24)
    const start = stem[Math.round(80 * ((bole + (0.86 - bole) * t) / 0.86))]
    // Lower boughs spread widest and flatten; upper ones ascend and
    // shorten, giving the open umbrella outline of a mature tree.
    const reach = w * (0.47 - 0.24 * t) * (0.84 + 0.16 * age) * rand(0.88, 1.05)
    const rise = 0.3 - 0.17 * t + rand(-0.02, 0.03)
    const bend = kink * rand(-0.16, 0.16)
    const end = start.clone().add(radial(a + bend, reach, rise))
    end.y = Math.min(0.91, end.y)
    const arm = limb(
      [
        start,
        start.clone().add(radial(a, reach * 0.36, rise * 0.52)),
        start.clone().add(radial(a + bend * 0.4, reach * 0.68, rise * 0.86)),
        start.clone().add(radial(a + bend * 0.8, reach * 0.9, rise * 0.99)),
        end,
      ],
      trunk * (0.46 - 0.28 * t),
      0.0014,
      'branch',
      16,
    )
    for (let j = 0; j < 4; j++) {
      const base = arm[6 + j * 3]
      const dir = a + bend + (j % 2 ? -1 : 1) * rand(0.42, 1.18)
      const tip = base
        .clone()
        .add(radial(dir, rand(0.05, 0.11) * w, rand(0.015, 0.075) * (1 - 0.5 * t)))
      tip.y = Math.min(0.92, tip.y)
      const shoot = fork(base, tip, trunk * 0.17, 0.0009, 0.012, 5, 0.05)
      const rx = rand(0.085, 0.125) * w
      const ry = rand(0.05, 0.075)
      const c = mix(shoot[7], tip, 0.55).add(radial(dir, 0.24 * rx, 0.32 * ry))
      c.y = Math.min(0.95 - ry, c.y)
      crown(c, rx, ry, 0.88 * rx, dir, rand(0.84, 1.18), shoot[7])
      for (const side of [-1, 1]) {
        const angle = dir + side * rand(0.55, 1.25)
        const center = c.clone().add(radial(angle, rx * rand(1.02, 1.22), rand(-0.55, 0.35) * ry))
        limb([side < 0 ? shoot[6] : tip, center], 0.0011, 0.0005)
        const site = cluster()
        const size = stage.size * decoration(0.78, 1.18) * Math.sqrt(p.size / 100)
        if (site.density >= stage.density * fullness) continue
        ornaments.push({
          street: stage.kind,
          center,
          axis: bloom
            ? radial(angle, 0.62, 0.52).normalize()
            : radial(angle, 0.45 + 0.12 * site.rank, -1).normalize(),
          radii: v(size, size, size),
          tint: stage.color,
          shade: 0.9 + 0.24 * site.rank,
          rank: 0.011 + 0.31 * site.rank,
        })
      }
    }
  }
}
