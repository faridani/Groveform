import { Color, Vector3 } from 'three'
import { leafTint } from './condition.js'

const tau = Math.PI * 2

// Each bough splits into two blunt tips. The last internodes carry a spiral
// of leaves around a flower cluster. Only the first site sets a pair of pods.
export function growFrangipani({
  p,
  form,
  w,
  kink,
  trunk,
  rand,
  offset,
  phi,
  radial,
  mix,
  roots,
  limb,
  leaf,
  leafSize,
  cluster,
  decoration,
  fullness,
  ornaments,
  v,
}) {
  function shoot(start, knee, tip, r, end, role = 'branch') {
    const line = limb([start, knee, tip], r, end, role, 10)
    // Preserve joint identity through spline sampling and crown shaping.
    line[0] = start
    line[10] = tip
    return line
  }

  function rosette(line, a) {
    for (let i = 0; i < 10; i++) {
      const span = leafSize * rand(0.83, 1.15)
      const dir = a + i * phi + rand(-0.16, 0.16)
      const rise = (i / 9 - 0.56) * 0.82 + rand(-0.12, 0.12)
      leaf(
        line[7 + Math.floor(i / 3)],
        dir,
        span,
        span * rise,
        span * 0.235,
        span * 0.19,
        rand(0.68, 1.15) + 0.035 * i,
      )
    }
    const stage = p.season === 'Autumn' ? 'pod' : p.season === 'Spring' ? 'bud' : 'flower'
    for (let i = 0; i < 3; i++) {
      const { density, rank } = cluster()
      const radius = decoration(0.044, 0.055)
      const shade = decoration(0.81, 1.16)
      const dir = a + (i * tau) / 3 + decoration(-0.18, 0.18)
      const tilt = decoration(0.65, 1.15)
      if (density >= fullness || (stage === 'pod' && i !== 0)) continue
      const pod = stage === 'pod'
      ornaments.push({
        center: line.at(-1),
        stage,
        rank,
        shade,
        axis: radial(dir, 1, pod ? -1 : tilt).normalize(),
        radii: v(radius, radius * (pod ? 3.52 : stage === 'bud' ? 1.86 : 1.42), radius),
        tint: pod ? form.pod : form.petal,
      })
    }
  }

  roots()
  const stem = shoot(
    v(),
    radial(offset, 0.036 * kink, 0.21),
    radial(offset - 1.4, 0.041 * kink, 0.44),
    trunk,
    trunk * 0.49,
    'trunk',
  )
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const a = offset + i * phi + rand(-0.15, 0.15)
    const start = stem[5 + Math.round(5 * t)]
    const reach = w * (0.045 + 0.242 * Math.sqrt(1 - t)) * rand(0.88, 1.09)
    const joint = radial(a, reach, 0.404 + 0.244 * t + rand(-0.036, 0.045))
    const bend = mix(start, joint, 0.56).add(radial(a + 1.57, 0.046 * kink, -0.05))
    shoot(start, bend, joint, trunk * (0.63 - 0.14 * t), trunk * 0.4)
    for (const side of [-1, 1]) {
      const dir = a + side * rand(0.78, 1.36)
      const tip = joint.clone().add(radial(dir, w * rand(0.077, 0.124), rand(0.132, 0.215)))
      const knee = mix(joint, tip, 0.45).add(radial(dir + side * 0.69 * kink, 0.026, -0.017))
      rosette(shoot(joint, knee, tip, trunk * 0.41, trunk * 0.25), dir)
    }
  }
}

// Share the projected center and the shedding pivot between 2D and 3D.
// Under extreme droop keep even a full-size pod pair clear of the soil.
function frame({ center, stage, axis, radii, tint, shade, rank }, p) {
  const pod = stage === 'pod'
  const size = pod ? Math.min(1, (0.96 * center.y) / radii.y) : 1
  const length = size * radii.y
  const radius = size * radii.x
  const pivot = center.clone()
  if (pod) pivot.y -= length * 0.42
  else pivot.addScaledVector(axis, length * (stage === 'bud' ? 0.68 : 1))
  const pigment = (color) => leafTint(new Color(color).multiplyScalar(shade), p, rank)
  return {
    pivot,
    radius,
    length,
    edge: pigment(tint),
    ivory: pigment('#fff7e9'),
    gold: pigment('#ffb309'),
    neck: pigment('#b29950'),
  }
}

export function frangipaniMesh(buf, p, head, poly, detailed) {
  const { center, axis, stage, rank } = head
  const { pivot, radius, length, edge, ivory, gold, neck } = frame(head, p)
  const side = new Vector3(-axis.z, 0, axis.x).normalize()
  const up = axis.clone().cross(side)
  const count = detailed ? 16 : poly ? 6 : 10

  // Each profile row gives a point on the spine, the two cross-section
  // radii, and its pigment. Petal edges curl up and roll over one another.
  function sweep(rows, x, y, petal = false) {
    const start = buf.n
    for (const [j, [point, width, depth, color]] of rows.entries()) {
      for (let i = 0; i < count; i++) {
        const a = (tau * i) / count
        const u = Math.cos(a),
          v = Math.sin(a)
        const fold = petal ? width * (0.24 * u + 0.28 * u * u) : 0
        const pos = point
          .clone()
          .addScaledVector(x, radius * width * u)
          .addScaledVector(y, radius * (depth * v + fold))
        const pigment = petal
          ? color.clone().lerp(edge, Math.pow(Math.max(u, 0), 4) * 0.89)
          : color.clone().multiplyScalar(stage === 'pod' && Math.abs(v) > 0.96 ? 2.15 : 0.89 + 0.16 * v)
        buf.point(pos, 0.57 + 0.05 * u, 0.42 + (0.11 * j) / (rows.length - 1), pigment, pivot, rank)
        if (!j) continue
        const prev = start + (j - 1) * count
        const l = prev + i,
          r = prev + ((i + 1) % count)
        buf.face(l, r, l + count)
        buf.face(r, r + count, l + count)
      }
    }
    const end = buf.n - count
    for (let i = 1; i < count - 1; i++) {
      buf.face(start, start + i + 1, start + i)
      buf.face(end, end + i, end + i + 1)
    }
  }

  if (stage === 'pod') {
    const across = new Vector3(axis.x, 0, axis.z).normalize()
    const vertical = new Vector3(0, -1, 0)
    for (const sign of [-1, 1]) {
      const pod = (t, s) =>
        center
          .clone()
          .addScaledVector(vertical, length * t)
          .addScaledVector(across, length * sign * s)
      sweep(
        [
          [pod(0, 0), 0.05, 0.05, neck],
          [pod(0.19, 0.16), 0.167, 0.17, edge],
          [pod(0.44, 0.3), 0.237, 0.26, edge],
          [pod(0.72, 0.42), 0.185, 0.196, edge],
          [pod(0.97, 0.46), 0.012, 0.013, edge],
        ],
        across,
        side,
      )
    }
    return
  }

  const at = (h) => center.clone().addScaledVector(axis, length * h)
  const stem = [
    [center, 0.046, 0.046, neck],
    [at(0.43), 0.058, 0.058, edge],
  ]
  if (stage === 'bud') {
    sweep(
      [
        ...stem,
        [at(0.68), 0.202, 0.21, edge],
        [at(0.87).addScaledVector(side, 0.053 * radius), 0.153, 0.14, edge],
        [at(1).addScaledVector(side, -0.06 * radius), 0.014, 0.014, ivory],
      ],
      side,
      up,
    )
    return
  }
  sweep([...stem, [at(0.86), 0.12, 0.12, gold], [pivot, 0.17, 0.17, gold]], side, up)
  for (let i = 0; i < 5; i++) {
    const out = side.clone().applyAxisAngle(axis, (rank + i / 5) * tau)
    const across = axis.clone().cross(out)
    const point = (r, offset, h) =>
      pivot
        .clone()
        .addScaledVector(out, radius * r)
        .addScaledVector(across, radius * offset)
        .addScaledVector(axis, radius * h)
    sweep(
      [
        [point(0.06, 0, -0.045), 0.065, 0.02, gold],
        [point(0.29, -0.08, 0.063), 0.229, 0.042, gold],
        [point(0.51, -0.078, 0.127), 0.335, 0.052, ivory],
        [point(0.76, -0.01, 0.18), 0.329, 0.044, ivory],
        [point(0.93, 0.12, 0.168), 0.21, 0.03, ivory],
        [point(1, 0.233, 0.13), 0.023, 0.012, edge],
      ],
      across,
      axis,
      true,
    )
  }
}

export function drawFrangipani(p, head) {
  const { center, axis, stage, rank } = head
  const { pivot, radius, length, edge, ivory, gold, neck } = frame(head, p)
  const hex = (color, scale = 1) => '#' + color.clone().multiplyScalar(scale).getHexString()
  const path = (d, color, shade) => `<path d="${d}" fill="${hex(color, shade)}"/>`
  const translate = (v) => `translate(${Math.round(v.x * 1000)} ${Math.round(-v.y * 1000)})`
  const angle = (Math.atan2(axis.x, axis.y) * 180) / Math.PI
  const width = 10 * radius
  const height = 10 * length * Math.hypot(axis.x, axis.y)
  let art = ''
  if (stage === 'pod') {
    const spread = 0.37 + 0.63 * Math.abs(axis.x) * Math.SQRT2
    for (const sign of [-1, 1]) {
      art += `<g transform="${translate(center)} scale(${sign * spread * length * 10} ${length * 10})">`
      art += path('M-2,0Q46,17 46,97Q35,92 23,48Q15,22 -2,0Z', edge)
      art += path('M11,12Q44,46 45,93Q35,46 11,12Z', edge, 1.74) + '</g>'
    }
  } else {
    art += `<g transform="${translate(center)} rotate(${angle.toFixed(2)}) scale(${width} ${height})">`
    art += path('M-4,0H4L8,-100H-8Z', neck)
    if (stage === 'bud') {
      art += path('M-6,-36Q-37,-79 -5,-100Q33,-81 7,-36Z', edge)
      art += path('M-5,-100Q20,-76 -7,-50Q6,-75 -5,-100Z', ivory)
    }
    art += '</g>'
    if (stage === 'flower') {
      art += `<g transform="${translate(pivot)} scale(${width} ${width * (0.68 + 0.32 * Math.abs(axis.z))}) rotate(${Math.round(rank * 360)})">`
      for (let i = 0; i < 5; i++) {
        art += `<g transform="rotate(${i * 72})">`
        art += path('M0,0C-55,-47 -40,-100 22,-100Q60,-60 0,0Z', edge)
        art += path('M0,0C-44,-42 -41,-93 22,-100Q33,-57 0,0Z', ivory)
        art += path('M0,0Q-28,-23 -20,-57Q5,-42 9,-16Z', gold) + '</g>'
      }
      art += `<circle r="13" fill="${hex(gold, 0.83)}"/></g>`
    }
  }
  return { pivot, art }
}
