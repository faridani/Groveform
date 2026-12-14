import { Color, Vector3 } from 'three'
import { creamTint, leafTint } from './condition.js'

// A single leader carries successively shorter boughs. Leaf bases and
// fruit stalks share the actual shoot nodes through shaping and training.
export function growHolly({
  p,
  w,
  form,
  roots,
  limb,
  mix,
  radial,
  v,
  offset,
  phi,
  tau,
  kink,
  trunk,
  leafSize,
  rand,
  blade,
  cluster,
  ornaments,
  fullness,
  decoration: d,
}) {
  roots()
  const leader = limb(
    Array.from({ length: 41 }, (_, i) => {
      const t = i / 40
      return radial(offset + 5 * t, 0.023 * kink * Math.sin(5 * t), 0.91 * t)
    }),
    trunk,
    trunk * 0.095,
    'trunk',
  )

  function sprig(nodes, heading, first = 1) {
    for (let j = first; j < nodes.length; j++) {
      const base = nodes[j]
      const top = j === nodes.length - 1
      const a = heading + (j % 2 === 0 ? -1 : 1) * rand(0.84, 1.5) * (top ? 0.25 : 1)
      const dir = radial(a, 1, top ? rand(0.7, 1.35) : rand(-0.46, 0.78)).normalize()
      const length = leafSize * rand(0.8, 1.16)
      const side = radial(a + Math.PI / 2, length * rand(0.28, 0.36)).applyAxisAngle(
        dir,
        rand(-0.98, 0.98),
      )
      const group = cluster()
      // A light shake releases the crop before the leathery foliage.
      group.rank = 0.44 + 0.55 * group.rank
      blade(
        base,
        base.clone().addScaledVector(dir, length),
        side,
        length * rand(0.07, 0.16),
        rand(0.71, 1.42),
        'leaf',
        group,
      )
    }
  }

  function crop(center, a) {
    const forward = radial(a, 1, 0.4).normalize()
    const right = radial(a + Math.PI / 2, 1)
    const up = right.clone().cross(forward)
    const start = d(0, tau)
    const flowers = p.season === 'Spring'
    for (let i = 0; i < 3; i++) {
      const theta = start + (i * tau) / 3
      const axis = forward
        .clone()
        .multiplyScalar(0.76)
        .addScaledVector(right, 0.71 * Math.cos(theta))
        .addScaledVector(up, 0.71 * Math.sin(theta))
        .normalize()
      const { density, rank } = cluster()
      const radius = d(0.014, 0.018) * (flowers ? 1.17 : p.season === 'Summer' ? 0.82 : 1)
      const shade = d(0.84, 1.19)
      if (density < fullness)
        ornaments.push({
          center,
          axis,
          rank: 0.01 + 0.37 * rank,
          tint: flowers ? form.petal : form.berries[p.season],
          radii: v(radius, radius, radius),
          shade,
        })
    }
  }

  for (let i = 0; i < p.branches; i++) {
    const f = i / (p.branches - 1)
    const base = leader[Math.round(6 + 30 * f)]
    const a = offset + phi * i + kink * rand(-0.14, 0.14)
    const end = base
      .clone()
      .add(radial(a, w * (0.342 - 0.29 * f) * rand(0.91, 1.1), rand(0.08, 0.135) - 0.04 * f))
    const r = trunk * (0.37 - 0.21 * f)
    const branch = limb(
      Array.from({ length: 9 }, (_, j) => {
        const t = j / 8
        const pos = mix(base, end, t)
        pos.y -= 0.029 * (1 - 0.66 * f) * 4 * t * (1 - t)
        return j ? pos : base
      }),
      r,
      r * 0.28,
    )
    for (let j = 0; j < 4; j++) {
      const start = branch[2 + j * 2]
      const heading = a + (j % 2 ? -1 : 1) * rand(0.74, 1.3) * (j === 3 ? 0.24 : 1)
      const tip = start
        .clone()
        .add(radial(heading, w * rand(0.08, 0.135) * (1 - 0.58 * f), rand(0.07, 0.117) - 0.041 * f))
      const shoot = limb(
        Array.from({ length: 9 }, (_, k) => (k ? mix(start, tip, k / 8) : start)),
        r * 0.53,
        r * 0.14,
      )
      sprig(shoot, heading)
      crop(shoot[7], heading)
    }
  }
  sprig(leader, offset, 34)
}

// Sample the same scallops in the drawing and the mesh. The short,
// recurved points at the ends of the lobes are part of the silhouette.
function outline(rank, detailed = false) {
  const n = rank < 0.68 ? 3 : 4
  const rows = [
    [0, 0.025, 0],
    [0.07, 0.19, 0],
  ]
  for (let i = 0; i < n; i++) {
    const t = 0.15 + (0.69 * i) / (n - 1)
    const span = 0.69 / (n - 1)
    const size = Math.sin(Math.PI * t) ** 0.5
    rows.push([t, size * 1.24, 1])
    if (i === n - 1) break
    const steps = detailed ? 6 : 3
    for (let j = 1; j < steps; j++) {
      const f = j / steps
      const s = t + f * span
      rows.push([s, Math.sin(Math.PI * s) ** 0.5 * (0.69 + 0.44 * (2 * f - 1) ** 2), 0])
    }
  }
  rows.push([0.906, 0.4, 0], [1, 0.012, 0])
  return rows
}
function midrib({ base, tip, bow }, t) {
  const pt = base.clone().lerp(tip, t)
  pt.y += 4 * t * (1 - t) * bow
  return pt
}

export function hollyLeafMesh(buf, blade, color, marking, poly, detailed) {
  const { base, tip, side, rank } = blade
  const dir = tip.clone().sub(base).normalize()
  const across = side.clone().projectOnPlane(dir)
  if (across.lengthSq() < 1e-12)
    across.set(0, Math.abs(dir.y) < 0.95 ? 1 : 0, Math.abs(dir.y) < 0.95 ? 0 : 1).cross(dir)
  const width = side.length()
  across.setLength(width)
  const normal = across.clone().cross(dir).normalize()
  const pivot = midrib(blade, 0.5)
  const rim = 0.94 - 0.18 * marking
  const cols =
    poly && !marking
      ? [-1, 0, 1]
      : detailed
        ? [-1, -rim, -0.035, 0, 0.035, rim, 1]
        : [-1, -rim, 0, rim, 1]
  for (const [i, [t, scale, spine]] of outline(rank, detailed).entries()) {
    const center = midrib(blade, t)
    for (const [j, u] of cols.entries()) {
      const edge = Math.abs(u) === 1
      const curl =
        (-0.24 * u * u + (edge ? spine * 0.32 * Math.sign(u) * Math.sin(22 * t + 13 * rank) : 0)) * scale
      const point = center
        .clone()
        .addScaledVector(across, scale * u)
        .addScaledVector(normal, width * curl)
      point.y = Math.max(0.0001, point.y)
      const c = color.clone().multiplyScalar(0.77 + 0.36 * t + 0.17 * u)
      if (u === 0) creamTint(c, detailed ? 0.36 : 0.065)
      if (edge) creamTint(c, Math.max(Math.sqrt(marking), 0.05 * spine))
      const idx = buf.n
      buf.point(point, 0.5 + 0.4 * u, t, c, pivot, rank)
      if (!i || !j) continue
      const prev = idx - cols.length
      buf.face(prev - 1, prev, idx - 1)
      buf.face(prev, idx, idx - 1)
    }
  }
}

const x = (pt) => Math.round(1000 * pt.x)
const y = (pt) => Math.round(-1000 * pt.y)
const pair = (pt) => x(pt) + ',' + y(pt)
const path = (points, c) =>
  '<path d="M' + points.map(pair).join('L') + 'Z" fill="#' + c.getHexString() + '"/>'

export function drawHollyLeaf(blade, pigment, marking) {
  const { base, tip, side, rank } = blade
  const across = new Vector3(base.y - tip.y, tip.x - base.x, 0).setLength(side.length() * 0.94)
  const rows = outline(rank)
  const edge = (u) => rows.map(([t, width]) => midrib(blade, t).addScaledVector(across, width * u))
  const color = new Color(pigment)
  let art = ''
  for (const sign of [-1, 1]) {
    const border = edge(sign).reverse()
    art += path([...edge(0), ...border], color.clone().multiplyScalar(1 + 0.21 * sign))
    if (marking)
      art += path(
        [...edge(sign * (0.94 - 0.2 * marking)), ...border],
        creamTint(color.clone(), Math.sqrt(marking)),
      )
  }
  return (
    art +
    path(
      [base, midrib(blade, 0.46).addScaledVector(across, 0.07), tip, midrib(blade, 0.46)],
      creamTint(color, 0.46),
    )
  )
}

const pivotOf = ({ center, axis, radii }) => center.clone().addScaledVector(axis, 2.15 * radii.x)
const colorOf = (p, head, hex = head.tint) =>
  leafTint(new Color(hex).multiplyScalar(head.shade), p, head.rank)

// Use a common pivot and release rank for every part of one flower or
// berry, including its stalk. The neighbouring berries fall separately.
export function hollyCropMesh(buf, p, head, poly, detailed) {
  const { center, axis, rank, radii } = head
  const pivot = pivotOf(head)
  const r = radii.x
  const u = new Vector3(0, 1, 0)
  if (Math.abs(axis.y) > 0.99) u.set(1, 0, 0)
  u.cross(axis).normalize()
  const v = axis.clone().cross(u)
  function oval(origin, rx, ry, rz, color, sides, rows) {
    const point = (a, b, c) => {
      const pt = origin
        .clone()
        .addScaledVector(u, a * r * rx)
        .addScaledVector(v, b * r * ry)
        .addScaledVector(axis, c * r * rz)
      const light = 0.84 + 0.36 * b + 0.14 * c - 0.1 * a
      buf.point(pt, 0.04 + 0.03 * a, 0.5 + 0.03 * b, color.clone().multiplyScalar(light), pivot, rank)
    }
    const first = buf.n
    point(0, 0, -1)
    for (let j = 1; j < rows; j++) {
      const t = (j * Math.PI) / rows
      const ring = buf.n
      for (let i = 0; i < sides; i++) {
        const a = (i * tau) / sides
        point(Math.sin(t) * Math.cos(a), Math.sin(t) * Math.sin(a), -Math.cos(t))
        const k = ring + i,
          next = ring + ((i + 1) % sides)
        if (j === 1) buf.face(first, next, k)
        else {
          buf.face(k - sides, next - sides, k)
          buf.face(next - sides, next, k)
        }
      }
    }
    const last = buf.n
    point(0, 0, 1)
    for (let i = 0; i < sides; i++) buf.face(last - sides + i, last - sides + ((i + 1) % sides), last)
  }
  const color = colorOf(p, head)
  const tau = 2 * Math.PI
  oval(center.clone().lerp(pivot, 0.5), 0.109, 0.109, 1.09, colorOf(p, head, '#839536'), 5, 3)
  if (p.season === 'Spring') {
    for (const a of [u, v]) {
      for (const sign of [-1, 1]) {
        const petal = pivot.clone().addScaledVector(a, sign * 0.53 * r)
        oval(
          petal,
          a === u ? 0.64 : 0.43,
          a === v ? 0.64 : 0.43,
          0.21,
          color,
          poly ? 5 : detailed ? 10 : 7,
          detailed ? 6 : 3,
        )
      }
    }
    oval(
      pivot.clone().addScaledVector(axis, 0.18 * r),
      0.32,
      0.32,
      0.28,
      colorOf(p, head, '#ffc339'),
      6,
      4,
    )
  } else {
    oval(pivot, 1, 1, 1.02, color, poly ? 6 : detailed ? 16 : 9, poly ? 4 : detailed ? 10 : 6)
    oval(pivot.clone().addScaledVector(axis, r), 0.18, 0.18, 0.096, colorOf(p, head, '#582625'), 6, 2)
  }
}

export function drawHollyCrop(p, head) {
  const { center, rank, radii } = head
  const pivot = pivotOf(head)
  const cx = x(pivot),
    cy = y(pivot),
    r = Math.max(1, Math.round(1000 * radii.x))
  const color = colorOf(p, head)
  const circle = (a, b, size, c) =>
    '<circle cx="' +
    Math.round(cx + a * r) +
    '" cy="' +
    Math.round(cy + b * r) +
    '" r="' +
    Math.max(1, Math.round(r * size)) +
    '" fill="#' +
    c.getHexString() +
    '"/>'
  let art =
    '<path d="M' +
    pair(center) +
    'L' +
    pair(pivot) +
    '" stroke="#' +
    colorOf(p, head, '#839536').getHexString() +
    '" stroke-width="' +
    Math.max(1, Math.round(r * 0.16)) +
    '"/>'
  if (p.season === 'Spring') {
    for (let i = 0; i < 4; i++) {
      const a = rank * 15 + (i * Math.PI) / 2
      art += circle(0.54 * Math.cos(a), 0.54 * Math.sin(a), 0.54, color)
    }
    art += circle(0, 0, 0.3, colorOf(p, head, '#ffc339'))
  } else {
    art += circle(0, 0, 1, color.clone().multiplyScalar(0.52))
    art += circle(-0.1, -0.15, 0.85, color)
    art += circle(0.48, 0.28, 0.14, colorOf(p, head, '#582625'))
    art += circle(-0.34, -0.51, 0.19, creamTint(color, 0.74))
  }
  return { pivot, art }
}
