import { Color, Vector3 } from 'three'
import { creamTint, leafTint, showBloom } from './condition.js'
import { stress } from './parameters.js'

const tau = 2 * Math.PI
const golden = 2.39996322973
const up = new Vector3(0, 1, 0)
const right = new Vector3(1, 0, 0)
const mix = (a, b, t) => a.clone().lerp(b, t)
const offset = (base, dir, length) => base.clone().addScaledVector(dir, length)

// Each unbranched scape carries one composite head. Use the same stem
// and cluster samples across seasons so its bud opens in place.
export function growDandelion({
  p,
  form,
  w,
  trunk,
  kink,
  leafSize,
  limb,
  blade,
  radial,
  offset: spin,
  v,
  rand,
  decoration,
  cluster,
  ornaments,
  fullness,
}) {
  const winter = p.season === 'Winter'
  const count = p.branches
  let shedding = false
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    const a = spin + 0.49 + i * golden + rand(-0.15, 0.15)
    const foot = radial(a, rand(0.006, 0.029) * w)
    const reach = (0.044 + 0.319 * (1 - t) ** 0.4) * w * rand(0.89, 1.06)
    const rise = 0.51 + 0.37 * t + 0.04 * t ** 5 + rand(-0.041, 0.041)
    const tip = radial(a, reach * (winter ? 0.53 : 1), rise * (winter ? 0.24 : 1))
    const bend = radial(a + 0.7, rand(0.025, 0.067) * kink)
    const scape = limb(
      [foot, mix(foot, tip, 0.25).addScaledVector(bend, 0.35), mix(foot, tip, 0.65).add(bend), tip],
      trunk,
      trunk * 0.74,
      'branch',
      18,
    )
    const group = cluster()
    const size = decoration(0.9, 1.07)
    const tilt = decoration(0.14, 0.43)
    if (winter || group.density * 0.7 >= fullness) continue
    const stage =
      p.season === 'Spring'
        ? i % 3 === 1
          ? 'bud'
          : 'flower'
        : p.season === 'Autumn' || i % 3 === 1
          ? 'globe'
          : 'flower'
    const axis = radial(a, tilt, 1)
    axis.z += stage === 'flower' ? 0.47 : 0.24
    axis.normalize()
    const rank =
      stage === 'globe'
        ? 0.82 + 0.17 * group.rank
        : p.season === 'Summer'
          ? 0.64 + 0.17 * group.rank
          : group.rank
    const r = size * (stage === 'globe' ? 0.126 : 0.128)
    const tint = stage === 'globe' ? form.silk : form.petal
    ornaments.push({
      center: scape.at(-1),
      axis,
      rank,
      stage,
      tint,
      radii: v(r, r, r),
      shade: 0.89 + 0.19 * t,
    })
    if (stage === 'globe' && showBloom(rank, p.bloom / 100)) shedding = true
  }

  // The youngest leaves rise in the middle. Reserve the early release
  // ranks for ripe seeds when the rosette supports an intact seed head.
  const n = 10 + Math.round(Math.sqrt(count) * 4)
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1)
    const a = spin + i * golden
    const base = radial(a, 0.014 * w, 0.008)
    const size = leafSize * rand(0.85, 1.16) * (winter ? 0.71 : 1)
    const tip = base.clone().add(radial(a, size * w * (1 - 0.61 * t), size * (0.068 + 0.79 * t * t)))
    const side = radial(a + tau / 4, size * rand(0.122, 0.17), size * rand(-0.055, 0.055))
    const group = cluster()
    if (shedding) group.rank = 0.65 + 0.34 * group.rank
    blade(base, tip, side, size * (0.09 + 0.14 * (1 - t)), rand(0.72, 1.03) + 0.18 * t, 'leaf', group)
  }
}

// Each lobe has a swept-back tooth and a deep notch at the next vein.
// The last, larger lobe closes over the end of the midrib.
function leafRows(leaf, flat, fine) {
  const { base, tip, side, bow, arcX = 0, rank } = leaf
  const dir = tip.clone().sub(base)
  const across = side.clone()
  if (flat) {
    across.set(-dir.y, dir.x, 0)
    if (across.lengthSq() < 1e-10) across.copy(right)
    across.setLength(side.length() * 0.87)
  }
  const rows = [
    [0, 0.045, 0],
    [0.14, 0.095, 0],
  ]
  for (let i = 0; i < 5; i++) {
    const t = 0.21 + i * 0.119
    const width = (0.57 + 0.1 * i) * (1 + 0.13 * Math.sin(17 * rank + 5 * i))
    rows.push([t, width, -0.087], [t + 0.048, width * 0.54, 0])
    if (fine) rows.push([t + 0.058, width * 0.59, 0])
    rows.push([t + 0.089, 0.21, 0])
  }
  rows.push([0.828, 0.93, -0.063], [0.925, 0.54, 0], [1, 0.025, 0])
  return rows.map(([t, width, sweep]) => {
    const mid = mix(base, tip, t)
    const rise = 4 * t * (1 - t)
    mid.x += arcX * rise
    mid.y += bow * rise
    const sides = [-1, 1].map((sign) => {
      const pt = offset(mid, across, sign * width).addScaledVector(dir, sweep * (1 + 0.13 * sign))
      if (!flat) pt.y += side.length() * width * 0.14
      pt.y = Math.max(0.0005, pt.y)
      return pt
    })
    return { mid, sides, t }
  })
}

export function toothMesh(buf, leaf, color, marking, detailed) {
  const { base, tip, bow, arcX = 0, rank } = leaf
  const pivot = mix(base, tip, 0.5)
  pivot.x += arcX
  pivot.y += bow
  for (const { mid, sides, t } of leafRows(leaf, false, detailed)) {
    const c = color.clone().multiplyScalar(0.72 + 0.44 * t)
    for (const [i, pt] of [sides[0], mid, sides[1]].entries()) {
      const edge = i === 1 ? c : creamTint(c.clone().multiplyScalar(i === 0 ? 0.84 : 1.09), marking)
      const n = buf.n
      buf.point(pt, i / 2, t, edge, pivot, rank)
      if (t && i) {
        buf.face(n - 4, n - 1, n - 3)
        buf.face(n - 3, n - 1, n)
      }
    }
  }
}

const pair = (pt) => Math.round(pt.x * 1000) + ',' + Math.round(-pt.y * 1000)
const hex = (c) => '#' + c.getHexString()
const path = (pts, c) => '<path d="M' + pts.map(pair).join('L') + 'Z" fill="' + hex(c) + '"/>'

export function drawTooth(leaf, fill, marking) {
  const rows = leafRows(leaf, true, false)
  const color = new Color(fill)
  const mid = rows.map((r) => r.mid)
  let art = ''
  for (const i of [0, 1]) {
    const edge = rows.map((r) => r.sides[i])
    art += path([...edge, ...mid.slice().reverse()], color.clone().multiplyScalar(i ? 1.13 : 0.81))
    if (marking)
      art += path(
        [...edge, ...edge.map((p, j) => mix(p, mid[j], 0.41 * marking)).reverse()],
        creamTint(color.clone(), marking),
      )
  }
  const rib = rows.map((r) => mix(r.mid, r.sides[1], 0.15))
  return art + path([...mid, ...rib.reverse()], creamTint(color.clone(), 0.39))
}

// A part has a single pivot and release rank, shared by both renderers.
// Rows of two points describe a curled floret, bract or strand of silk.
function part(pivot, rank) {
  const strips = []
  function strip(axis, rows, color, base = color) {
    strips.push({
      rows: rows.map(([at, width]) => [offset(at, axis, -width), offset(at, axis, width)]),
      color,
      base,
    })
  }
  return { pivot, rank, strips, strip }
}

function across(axis) {
  return axis
    .clone()
    .cross(Math.abs(axis.y) > 0.9 ? right : up)
    .normalize()
}

function radial(u, v, angle) {
  return u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v, Math.sin(angle))
}

// The outer florets spread almost horizontally. Shorter inner rings
// point up and curl toward the center, with warmer color at the throat.
function flower(core, head, r, u, v, tint, green, level) {
  const { axis, stage, rank } = head
  const bud = stage === 'bud'
  const orange = tint.clone().lerp(new Color('#dd7408'), 0.47)
  const count = bud ? 13 : [40, 74, 108][level]
  for (let j = 0; j < count; j++) {
    const a = j * golden + rank * tau
    const dir = radial(u, v, a)
    const side = radial(u, v, a + tau / 4)
    const t = j / count
    const reach = (bud ? 0.19 : 1 - 0.92 * t) * r
    const height = r * (bud ? 0.9 : 0.14 + 0.45 * t + 0.065 * Math.sin(17 * j + rank))
    const width = r * (bud ? 0.077 : level === 0 ? 0.142 : 0.096) * (1 - 0.36 * t)
    const rows = []
    const n = level === 2 ? 6 : level === 1 ? 4 : 3
    for (let k = 0; k <= n; k++) {
      const f = k / n
      const at = offset(core.pivot, dir, reach * (0.15 + 0.85 * f))
      at.addScaledVector(axis, height * f + 0.13 * r * Math.sin(Math.PI * f))
      at.addScaledVector(side, 0.055 * r * Math.sin(4 * f + 7 * j) * f)
      rows.push([at, width * (0.19 + 0.81 * Math.sin(2.09 * f))])
    }
    const c = tint
      .clone()
      .lerp(orange, t * t)
      .multiplyScalar(0.98 + 0.21 * Math.sin(j * 12.41) + 0.24 * (1 - t))
    core.strip(side, rows, c, orange)
  }
  const n = bud ? 13 : 10
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n
    const out = radial(u, v, a)
    const base = offset(core.pivot, axis, -0.15 * r)
    const rim = offset(core.pivot, out, (bud ? 0.32 : 0.31) * r)
    const tip = offset(core.pivot, out, (bud ? 0.2 : 0.64) * r).addScaledVector(
      axis,
      (bud ? 0.72 : -0.18) * r,
    )
    core.strip(
      radial(u, v, a + tau / 4),
      [
        [base, r * 0.038],
        [rim, r * 0.124],
        [tip, r * 0.009],
      ],
      green,
      green.clone().multiplyScalar(0.48),
    )
  }
}

// Fibonacci directions on a sphere leave a small opening for the stem.
// Every seed retains its body, stalk and hairs during a shake. Raising
// mesh detail adds strands without changing which seeds will release.
function* seedTufts(p, head, origin, r, u, v, tint, level) {
  const { axis, rank } = head
  const brown = leafTint(new Color('#9b6231'), p, rank)
  const n = 64
  const count = [5, 9, 14][level]
  for (let j = 0; j < n; j++) {
    const a = j * golden + rank * tau
    const h = 1 - (1.87 * (j + 0.5)) / n
    const dir = radial(u, v, a)
      .multiplyScalar(Math.sqrt(1 - h * h))
      .addScaledVector(axis, h)
    const side = across(dir)
    const cross = dir.clone().cross(side)
    // Permute the release order independently of the golden-angle
    // positions. A light shake should thin all sides of the sphere.
    const slot = (23 * j + Math.floor(rank * 997)) % n
    const phase = (slot + 0.5 + 0.4 * Math.sin(39 * j + rank * 317)) / n
    const release = 0.008 + 0.6 * phase
    const length = r * (0.79 + 0.045 * Math.sin(j * 21 + rank * 237))
    const root = offset(origin, dir, r * 0.13)
    const husk = offset(origin, dir, r * 0.29)
    const tuft = offset(origin, dir, length)
    const seed = part(mix(root, tuft, 0.68), release)
    const silk = tint.clone().multiplyScalar(0.78 + 0.25 * h + 0.14 * Math.cos(7 * a))
    const stalk = silk.clone().lerp(brown, 0.29)
    seed.strip(
      side,
      [
        [root, r * 0.017],
        [mix(root, husk, 0.42), r * 0.034],
        [husk, r * 0.014],
      ],
      brown,
    )
    for (const plane of [side, cross])
      seed.strip(
        plane,
        [
          [husk, r * 0.009],
          [tuft, r * 0.007],
        ],
        stalk,
      )
    for (let k = 0; k < count; k++) {
      const angle = (k * tau) / count + phase
      const ray = radial(side, cross, angle)
      const width = r * [0.036, 0.023, 0.015][level]
      const edge = offset(tuft, dir, r * (0.14 + 0.07 * Math.sin(k * 29 + j))).addScaledVector(
        ray,
        0.238 * r,
      )
      const shoulder = mix(tuft, edge, 0.57).addScaledVector(dir, 0.038 * r)
      seed.strip(
        radial(side, cross, angle + tau / 4),
        [
          [tuft, width * 0.24],
          [shoulder, width],
          [edge, width * 0.52],
        ],
        silk,
        stalk,
      )
    }
    yield seed
  }
}

export function* dandelionParts(p, head, level = 1) {
  const { center, axis, radii, tint, shade, rank, stage } = head
  // A low, drooping stalk may have less clearance than a full globe.
  // Reduce the whole head uniformly so every fiber stays above ground.
  const r = Math.min(radii.x * (1 - 0.19 * stress(p)), 0.83 * center.y)
  const tone = leafTint(new Color(tint).multiplyScalar(shade), p, rank)
  const green = leafTint(new Color('#719036'), p, rank)
  const origin = offset(center, axis, r * 0.15)
  const core = part(origin, rank)
  const u = across(axis)
  const v = axis.clone().cross(u)
  if (stage !== 'globe') flower(core, head, r, u, v, tone, green, level)
  else {
    // The bare receptacle stays visible after the first shake.
    const n = level === 0 ? 8 : 14
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n
      const rim = offset(origin, radial(u, v, a), r * 0.16)
      const peak = offset(origin, axis, r * 0.15)
      core.strip(
        radial(u, v, a + tau / 4),
        [
          [center, r * 0.021],
          [rim, (r * 0.59) / n],
          [peak, r * 0.012],
        ],
        tone.clone().lerp(new Color('#b38b50'), 0.51),
        green,
      )
    }
  }
  yield core
  if (stage === 'globe') yield* seedTufts(p, head, origin, r, u, v, tone, level)
}

export function dandelionMesh(buf, p, head, poly, detailed) {
  for (const { pivot, rank, strips } of dandelionParts(p, head, poly ? 0 : detailed ? 2 : 1)) {
    for (const { rows, color, base } of strips) {
      for (const [i, [left, right]] of rows.entries()) {
        const t = i / (rows.length - 1)
        const c = base.clone().lerp(color, t)
        const n = buf.n
        // Intersecting strips share their flutter weight at the seam.
        // The distal tuft flutters more freely than the attached seed.
        const weight =
          0.06 + (0.82 * mix(left, right, 0.5).distanceTo(head.center)) / (head.radii.x * 1.3)
        buf.point(left, 0.37, weight, c, pivot, rank)
        buf.point(right, 0.63, weight, c, pivot, rank)
        if (i) {
          buf.face(n - 2, n, n - 1)
          buf.face(n - 1, n, n + 1)
        }
      }
    }
  }
}

export function drawDandelion(p, head, layer) {
  const parts = [...dandelionParts(p, head, 0)]
  parts.sort((a, b) => a.pivot.z - b.pivot.z)
  return parts
    .map(({ pivot, rank, strips }) => {
      const art = strips
        .map(({ rows, color }) =>
          path([...rows.map((r) => r[0]), ...rows.map((r) => r[1]).reverse()], color),
        )
        .join('')
      return layer(
        rank,
        Math.round(pivot.x * 1000),
        Math.round(-pivot.y * 1000),
        art,
        head.center,
        pivot,
      )
    })
    .join('')
}
