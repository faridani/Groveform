import { Vector3 } from 'three'
import { stress } from './parameters.js'

// Low, spreading shelves of foliage below ascending upper boughs.
// Short spur shoots carry separate pollen heads and paired female flowers.
export function growEuropeanBeech({
  p,
  form,
  w,
  trunk,
  roots,
  limb,
  fork,
  crown,
  kink,
  rand,
  offset,
  phi,
  radial,
  v,
  cluster,
  decoration,
  ornaments,
}) {
  roots()
  const stage = form.stages[p.season]
  const age = p.maturity / 100
  const set = Math.max(0, (age - 0.38) / 0.62)
  const density = set * (p.fullness / 100) * (1 - 0.48 * stress(p)) * (stage?.density ?? 0)
  const axis = [v()]
  const lean = kink * rand(-0.048, 0.048)
  for (let i = 1; i <= 12; i++) {
    const t = i / 12
    axis.push(
      radial(offset, t * lean, t * 0.873).add(radial(offset + 1.54 * i, t * kink * rand(0.011, 0.037))),
    )
  }
  const stem = limb(axis, trunk, 0.0018, 'trunk', 96)
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const at = stem[Math.round(96 * (0.173 + 0.827 * t))]
    const a = offset + phi * i + rand(-0.342, 0.342)
    const spread = (0.74 + 0.26 * age) * Math.sqrt(1 - (1.49 * t - 0.51) ** 2)
    const len = w * spread * rand(0.296, 0.389)
    const turn = rand(-0.517, 0.517) * kink
    const lift = (0.142 + 0.054 * Math.sin(Math.PI * t) - 0.043 * t) * rand(0.87, 1.13)
    const sag = age * rand(0.027, 0.089) * (1 - t)
    const arm = limb(
      [
        at,
        at.clone().add(radial(a, len * 0.217, lift * 0.32)),
        at.clone().add(radial(a + turn * 0.53, len * 0.498, lift * 0.52 - sag)),
        at.clone().add(radial(a + turn * 0.72, len * 0.766, lift * 0.726 - 0.63 * sag)),
        at.clone().add(radial(a + turn, len, lift)),
      ],
      trunk * (0.482 - 0.387 * t),
      0.0011,
      'branch',
      16,
    )
    for (let j = 0; j < 4; j++) {
      const at = arm[7 + j * 3]
      const dir = a + turn + rand(0.689, 1.48) * (j % 2 === 0 ? -1 : 1)
      const reach = w * spread * rand(0.094, 0.156)
      const rise = rand(0.018, 0.104) * (1 - 0.43 * t)
      const end = at.clone().add(radial(dir, reach, rise))
      const shoot = fork(at, end, 0.177 * trunk * spread, 0.00069, -0.014, 5, 0.079)
      const rx = w * (0.61 + 0.39 * spread) * rand(0.111, 0.182)
      const ry = rand(0.068, 0.106) * (0.86 + 0.14 * t)
      const c = shoot[8].clone().add(radial(dir, 0.112 * rx, 0.246 * ry))
      crown(c, rx, ry, 0.89 * rx, dir, rand(0.82, 1.19), shoot[8])
      // A narrow pointed terminal bud remains visible after leaf fall.
      limb([end, end.clone().add(radial(dir, 0.012, 0.015))], 0.00182, 0.00016)
      const spurDir = dir + rand(-1.13, 1.13)
      const site = shoot[7].clone().add(radial(spurDir, rx * 0.86, -ry * 0.59))
      limb([shoot[7], site], 0.00119, 0.0005)
      const { density: chance, rank } = cluster()
      const scale = decoration(0.86, 1.21) * Math.sqrt(p.size / 100)
      if (!stage || chance >= density) continue
      const spring = stage.kind === 'beechFlower'
      const r = stage.size * scale
      ornaments.push({
        street: stage.kind,
        center: site,
        axis: radial(spurDir, 0.27, spring ? -1 : -0.84).normalize(),
        radii: v(r, r, r),
        rank: 0.025 + 0.656 * rank,
        tint: stage.color,
        shade: 0.84 + 0.34 * rank,
      })
    }
  }
}

// Each seed has three edges around a triangular waist. Emit the same
// facets for the shaded mesh and the depth-sorted vector projection.
export function beechNutFaces({ axis, center, radii, rank }, emit) {
  const r = radii.x
  const u = new Vector3(0, 1, 0)
    .cross(axis)
    .normalize()
    .applyAxisAngle(axis, rank * Math.PI * 2)
  const v = axis.clone().cross(u)
  for (const sign of [-1, 1]) {
    const base = center
      .clone()
      .addScaledVector(axis, 0.72 * r)
      .addScaledVector(u, sign * r * 0.213)
    const tip = base
      .clone()
      .addScaledVector(axis, 1.382 * r)
      .addScaledVector(u, sign * r * 0.119)
    const ring = Array.from({ length: 3 }, (_, i) => {
      const a = (i * 2 * Math.PI) / 3
      return base
        .clone()
        .lerp(tip, 0.36)
        .addScaledVector(u, sign * Math.cos(a) * 0.392 * r)
        .addScaledVector(v, sign * Math.sin(a) * 0.392 * r)
    })
    for (let i = 0; i < 3; i++) {
      const a = ring[i],
        b = ring[(i + 1) % 3]
      emit(base, b, a, 0.67 + 0.12 * i)
      emit(tip, a, b, 0.93 + 0.166 * i)
    }
  }
}
