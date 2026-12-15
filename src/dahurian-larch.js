import { rng } from './catalog.js'
import { stress } from './parameters.js'

// Long, horizontal axes carry short lateral twigs. Each real node on
// these twigs holds a rosette that sheds together in autumn.
export function growDahurianLarch({
  p,
  form,
  w,
  trunk,
  roots,
  limb,
  rand,
  offset,
  kink,
  phi,
  tau,
  v,
  radial,
  crown,
  blade,
  leafSize,
  detail,
  cluster,
  decoration,
  ornaments,
}) {
  roots()
  const age = p.maturity / 100
  const stage = form.stages[p.season]
  const density = (p.fullness / 100) * (1 - 0.48 * stress(p)) * stage.density
  const leaves = rng(p.seed + 782919)
  const pitch = (p.clusterspread ?? 100) / 100
  function tuft(at, a, scale) {
    if (!detail) return
    const group = { rank: leaves(), density: leaves() }
    const len = leafSize * leaves(0.76, 1.18) * scale
    const shade = leaves(0.79, 1.27)
    const azimuth = a + leaves(-0.26, 0.26)
    const tilt = pitch * leaves(0.64, 1.19)
    // Turn the whole rosette toward the light in its own local plane.
    const hinge = radial(azimuth + leaves(-1.61, 1.61), 1)
    const angle = leaves(-0.86, 0.86)
    const n = detail === 2 ? 5 : 4
    for (let k = 0; k < n; k++) {
      const theta = azimuth + (k * tau) / n
      const arc = tilt * (0.86 + 0.15 * Math.sin(2.4 * k))
      const reach = len * (0.94 + 0.14 * Math.sin(4.7 * k + azimuth))
      const ray = radial(theta, reach * Math.sin(arc), reach * Math.cos(arc))
      const tip = at.clone().add(ray.applyAxisAngle(hinge, angle))
      const side = radial(theta + Math.PI / 2, 0.537 * len).applyAxisAngle(hinge, angle)
      blade(at, tip, side, 0.084 * len, shade * (0.91 + 0.07 * k), 'leaf', group)
    }
  }
  const lean = kink * rand(-0.036, 0.036)
  const axis = Array.from({ length: 16 }, (_, i) => {
    const t = i / 15
    return radial(offset, t * lean, t * 0.978).add(radial(offset + t * 9, t * 0.011 * kink))
  })
  const stem = limb(axis, trunk, 0.0005, 'trunk', 132)
  const start = 0.132 + 0.095 * age
  for (let i = 0; i < p.branches; i++) {
    const t = i / p.branches
    const level = start + (0.974 - start) * t
    const arms = Math.floor(rand(3, 6))
    const whorl = offset + i * phi + rand(-0.37, 0.37)
    const spread = (1 - t) ** 0.771
    for (let j = 0; j < arms; j++) {
      const a = whorl + (j * tau) / arms + rand(-0.161, 0.161)
      const at = stem[Math.round(132 * (level + rand(-0.014, 0.014)))]
      const run = w * spread * rand(0.356, 0.491)
      const rise = spread * (rand(0.031, 0.069) + 0.073 * t)
      const sag = age * (1 - t) * rand(0.021, 0.066)
      const bend = rand(-0.284, 0.284) * kink
      const line = [at]
      for (let k = 1; k <= 18; k++) {
        const u = k / 18
        const dir = a + bend * u + 0.021 * kink * Math.sin(11 * u)
        const y = rise * u ** 2.74 - sag * Math.sin(Math.PI * u)
        line.push(at.clone().add(radial(dir, run * u, y)))
      }
      limb(line, trunk * (0.108 + 0.173 * spread), 0.00061)
      const scale = 0.54 + 0.46 * spread
      for (let k = 3; k < line.length; k++) tuft(line[k], a, scale)
      for (let k = 0; k < 7; k++) {
        const origin = line[4 + 2 * k]
        const dir = a + bend + (k % 2 === 0 ? 1 : -1) * rand(0.869, 1.53)
        const len = run * rand(0.171, 0.343)
        const drop = rand(0.011, 0.071) * spread * age
        const end = origin.clone().add(radial(dir, len, -drop))
        const elbow = origin.clone().add(radial(dir, 0.62 * len, -drop * 0.89))
        const twig = limb([origin, elbow, end], 0.081 * trunk * scale, 0.00027, 'branch', 6)
        for (let s = 1; s <= 6; s++) tuft(twig[s], dir, scale)
        const rx = 0.436 * len + 0.021 * scale
        crown(twig[3].clone(), rx, scale * 0.033, rx * 0.918, dir, rand(0.84, 1.21), twig[3])
      }
      const tip = line.at(-1)
      const r = 0.035 * scale
      crown(tip.clone(), r, r, r, a, 1.17, tip)
      // The seed cones remain upright after the last needles are gone.
      const site = cluster()
      const size = stage.size * decoration(0.82, 1.13) * Math.sqrt(p.size / 100)
      if (t < 0.21 || site.density >= density) continue
      ornaments.push({
        street: stage.kind,
        center: line[15],
        axis: radial(a + bend, 0.187, 1).normalize(),
        radii: v(size, size, size),
        tint: stage.color,
        rank: 0.044 + 0.643 * site.rank,
        shade: 0.87 + 0.28 * site.rank,
      })
    }
  }
  for (let j = 117; j <= 132; j++) {
    tuft(stem[j], offset + j * phi, 0.82)
    if (j % 3 === 0) crown(stem[j].clone(), 0.023, 0.027, 0.023, offset, 1.14, stem[j])
  }
}
