import { rng } from './catalog.js'

// A stand-grown, inland lodgepole. Shaded lower whorls die back with age,
// leaving short branch collars on a slim pole below the live crown.
export function growLodgepolePine({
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
  radial,
  crown,
  blade,
  leafSize,
  detail,
  v,
  cluster,
  decoration,
  ornaments,
  fullness,
}) {
  roots()
  const age = p.maturity / 100
  const base = 0.094 + age * 0.273
  const slant = kink * rand(-0.019, 0.019)
  const path = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12
    return radial(offset, slant * t, 0.986 * t).add(
      radial(offset + t * 5, 0.004 * kink * Math.sin(9 * t)),
    )
  })
  const stem = limb(path, trunk, 0.00047, 'trunk', 160)
  for (let i = 0; i < Math.floor(11 * age); i++) {
    const at = stem[Math.round(160 * base * (0.21 + 0.066 * i))]
    const a = offset + i * phi
    const tip = at.clone().add(radial(a, trunk * rand(1.42, 3.19), rand(-0.011, 0.008)))
    limb([at, tip], 0.137 * trunk, 0.061 * trunk)
  }

  // Turn short pairs around the shoot in a spiral. Extra pairs at high
  // detail use their own random stream so existing pairs keep their ranks.
  const needles = rng(p.seed + 312319)
  const extra = rng(p.seed + 312323)
  const spread = (p.clusterspread ?? 100) / 100
  function brush(points, start, dir, scale) {
    if (!detail) return
    const lateral = radial(dir + Math.PI / 2, 1)
    const phase = needles(0, tau)
    for (let i = start; i < points.length; i++) {
      const at = points[i]
      const forward = at
        .clone()
        .sub(points[i - 1])
        .normalize()
      const normal = forward.clone().cross(lateral).normalize()
      for (let j = 0; j < (detail === 2 ? 4 : 3); j++) {
        const random = j === 3 ? extra : needles
        const group = { rank: random(), density: random() }
        const a = phase + phi * i + 2.094 * j + random(-0.173, 0.173)
        const side = lateral.clone().multiplyScalar(Math.cos(a)).addScaledVector(normal, Math.sin(a))
        const tangent = side.clone().cross(forward).normalize()
        const len = leafSize * random(0.76, 1.19) * scale
        const separation = random(0.102, 0.201)
        const pitch = spread * random(0.51, 1.31)
        const light = random(0.71, 1.19) * (0.91 + (i / points.length) * 0.23)
        for (const sign of [-1, 1]) {
          const ray = forward
            .clone()
            .multiplyScalar(Math.cos(pitch))
            .addScaledVector(side, Math.sin(pitch))
          const tip = at.clone().add(ray.addScaledVector(tangent, sign * separation).setLength(len))
          const edge = tangent
            .clone()
            .addScaledVector(side, sign * 0.246)
            .setLength(0.088 * len)
          blade(at, tip, edge, 0.058 * len, light + sign * 0.062, 'leaf', group)
        }
      }
    }
  }

  const stage = form.stages[p.season]
  function cone(at, dir, kind, size, tint, angle, chance) {
    const group = cluster()
    const r = size * decoration(0.84, 1.16) * Math.sqrt(p.size / 100)
    if (group.density >= fullness * chance) return
    ornaments.push({
      street: kind,
      center: at,
      axis: radial(dir, Math.cos(angle), Math.sin(angle)),
      radii: v(r, r, r),
      tint,
      rank: 0.023 + 0.61 * group.rank,
      shade: 0.86 + group.rank * 0.39,
    })
  }
  for (let i = 0; i < p.branches; i++) {
    const t = i / p.branches
    const level = base + (0.989 - base) * t
    const whorl = offset + i * phi + rand(-0.22, 0.22)
    const arms = Math.floor(rand(4, 7))
    const profile = (1 - t) ** (0.88 - 0.38 * age) * (0.758 + 0.391 * Math.sin(Math.PI * t))
    const scale = 0.44 + 0.56 * profile
    for (let j = 0; j < arms; j++) {
      const dir = whorl + (j * tau) / arms + rand(-0.226, 0.226)
      const at = stem[Math.round(160 * (level + rand(-0.009, 0.009)))]
      const reach = w * profile * rand(0.318, 0.484)
      const rise = reach * (0.47 * t - 0.083 * age + rand(-0.14, 0.099))
      const turn = kink * rand(-0.186, 0.186)
      const line = [at]
      for (let k = 1; k <= 14; k++) {
        const u = k / 14
        const lift = rise * u + scale * (0.021 * u ** 3 - 0.013 * Math.sin(u * Math.PI))
        line.push(at.clone().add(radial(dir + turn * u, reach * u, lift)))
      }
      limb(line, trunk * (0.104 + profile * 0.152), 0.00052)
      brush(line, 6, dir + turn, scale)
      for (let k = 0; k < 5; k++) {
        const joint = line[6 + 2 * k]
        const a = dir + turn + (k === 4 ? 0 : (k % 2 ? -1 : 1) * rand(0.756, 1.472))
        const len = reach * rand(0.175, 0.358)
        const rise = scale * rand(0.016, 0.054)
        const twig = limb(
          [
            joint,
            joint.clone().add(radial(a, len * 0.71, rise * 0.32)),
            joint.clone().add(radial(a, len, rise)),
          ],
          0.00104 * scale,
          0.00026,
          'branch',
          7,
        )
        brush(twig, 1, a, scale)
        const radius = 0.031 * scale
        crown(
          twig[5].clone(),
          radius + len * 0.39,
          radius + rise * 0.35,
          radius,
          a,
          rand(0.91, 1.19),
          twig[5],
        )
      }

      // Overlapping cohorts keep mature cones on the older wood even
      // while yellow pollen clusters and ruby conelets appear at the tips.
      const mature = stage.kind === 'lodgepoleCone'
      cone(
        line[6],
        dir + 0.59,
        'lodgepoleCone',
        mature ? stage.size : 0.013,
        mature ? stage.color : '#946135',
        -0.93,
        0.65,
      )
      const pollen = stage.kind === 'pinePollen'
      const active = !mature && (pollen ? t < 0.64 : t > 0.31)
      cone(line[14], dir + turn, stage.kind, stage.size, stage.color, 1.17, active ? 1 : 0)
    }
  }
  brush(stem, 152, offset, 0.74)
  crown(stem.at(-1).clone(), 0.019, 0.029, 0.019, offset, 1.14, stem.at(-1))
}
