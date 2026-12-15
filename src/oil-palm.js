// The old frond bases stay on the upper trunk. The crown opens from
// an upright spear to long drooping fronds, with pinnae in several planes.
export function growOilPalm({
  p,
  form,
  trunk,
  w,
  roots,
  limb,
  blade,
  leafSize,
  kink,
  offset,
  phi,
  radial,
  rand,
  v,
  ornaments,
  cluster,
  decoration,
  fullness,
}) {
  roots()
  const age = p.maturity / 100
  const stage = form.stages[p.season]
  const height = 0.383 + 0.202 * age
  const axis = Array.from({ length: 11 }, (_, j) => {
    const t = j / 10
    return radial(offset + t * 1.7, 0.022 * kink * t * t, height * t)
  })
  const stem = limb(axis, trunk, 0.62 * trunk, 'trunk', 80)
  const count = Math.round(23 + age * 24)
  for (let j = 0; j < count; j++) {
    const t = j / count
    const a = offset + j * phi
    const base = stem[Math.round(80 * (0.205 + 0.612 * t))]
    const heel = base.clone().add(radial(a, 0.92 * trunk, 0.46 * trunk))
    const tip = heel.clone().add(radial(a, rand(0.13, 0.52) * trunk, (0.26 + 0.61 * t) * trunk))
    limb([base, heel, tip], trunk * 0.49, trunk * 0.21, 'stubble')
  }

  for (let j = 0; j < p.branches; j++) {
    const t = (j + 0.5) / p.branches
    const a = offset + j * phi + rand(-0.087, 0.087)
    const base = stem[Math.round(80 * (0.818 + 0.182 * t))]
    const reach = w * (0.416 + 0.062 * Math.sin(t * Math.PI) - 0.39 * t ** 2.36) * rand(0.91, 1.04)
    const rise = (-0.184 + 0.594 * t + rand(-0.018, 0.018)) * (1.38 - 0.38 * age)
    const arch = rand(0.126, 0.198) * (1 - t ** 1.4)
    const turn = rand(-0.231, 0.231) * kink
    const path = [base]
    for (let k = 1; k <= 40; k++) {
      const u = k / 40
      path.push(
        base.clone().add(radial(a + turn * u, reach * u, rise * u + arch * Math.sin(Math.PI * u))),
      )
    }
    limb(path, trunk * 0.259, 0.00063)
    const shade = rand(0.69, 0.94) + 0.31 * t
    for (let k = 4; k < 40; k++) {
      const u = k / 40
      const mid = path[k]
      const forward = path[k + 1]
        .clone()
        .sub(path[k - 1])
        .normalize()
      const lateral = radial(a + turn * u + Math.PI / 2, 1)
      const normal = lateral.clone().cross(forward).normalize()
      const span = leafSize * Math.sin(Math.PI * u) ** 0.62 * (1.1 - 0.44 * t ** 3)
      for (const sign of [-1, 1]) {
        // Groups of four alternate between splayed and lifted leaflets.
        const tilt = (k % 4 < 2 ? 0.46 : -0.28) + rand(-0.33, 0.25)
        const dir = lateral
          .clone()
          .multiplyScalar(sign)
          .addScaledVector(normal, tilt)
          .addScaledVector(forward, 0.23 + 0.68 * u)
          .normalize()
        const tip = mid.clone().addScaledVector(dir, span * rand(0.82, 1.13))
        tip.y -= span * (0.44 - 0.35 * t)
        const width = leafSize * (0.086 - 0.04 * u)
        const side = dir.clone().cross(normal).setLength(width)
        blade(mid, tip, side, span * 0.153, shade * rand(0.77, 1.29))
      }
    }
    // Short, stout stalks nestle in the lower frond axils. Give the
    // whole inflorescence one release rank and keep its woody support.
    if (j >= Math.ceil(p.branches * 0.35)) continue
    const center = base.clone().add(radial(a + 0.39, 1.37 * trunk, 0.004))
    limb([base, center], 0.22 * trunk, 0.13 * trunk)
    const { rank, density } = cluster()
    const r = stage.size * decoration(0.82, 1.13) * Math.sqrt(p.size / 100)
    if (density >= fullness * stage.density) continue
    ornaments.push({
      street: stage.kind,
      center,
      axis: radial(a + 0.39, 1, stage.kind === 'palmBloom' ? 0.81 : -0.19).normalize(),
      radii: v(r, r, r),
      shade: 0.82 + 0.36 * rank,
      tint: stage.color,
      rank: 0.02 + 0.49 * rank,
    })
  }
}
