import { Color, Vector3 } from 'three'
import { leafTint } from './condition.js'

// Each flower panicle and its eventual fruit share a terminal twig.
// Keep the twig in the same place when the fruit is picked or thinned.
export function mangoSite({
  c,
  anchor,
  angle,
  rx,
  ry,
  limb,
  stage,
  group,
  scale,
  ornaments,
  fullness,
  radial,
  v,
}) {
  const center = c.clone().add(radial(angle, rx * 0.96, -ry * 0.31))
  limb([anchor, center], 0.00167, 0.00058)
  if (!stage || group.density >= stage.density * fullness) return
  const fruit = stage.kind === 'mango'
  const r = stage.size * scale
  ornaments.push({
    street: stage.kind,
    center,
    axis: radial(angle, fruit ? 0.085 : 0.74, fruit ? -1 : 0.68).normalize(),
    radii: v(r, r, r),
    tint: stage.color,
    shade: 0.87 + group.rank * 0.37,
    rank: 0.013 + 0.25 * group.rank,
  })
}

// A broad shoulder narrows into a sideways beak. Use the same profile
// in the mesh and in the projected outline of the illustration.
function profile(t) {
  return {
    shift: 0.42 * t * t - 0.14 * Math.sin(t * Math.PI),
    height: 1.3 + 2.13 * t,
    width: 0.79 * (1.12 - 0.3 * t) * Math.pow(Math.sin(Math.PI * t), 0.465),
  }
}

function skin(p, head, t, side) {
  const color = new Color(head.tint)
  if (!p.accent) {
    const blush = Math.max(0, Math.min(1, 1.24 - 2.15 * t + 0.46 * side))
    color.lerp(new Color('#dc381c'), blush)
  }
  return leafTint(color.multiplyScalar(head.shade * (0.91 + 0.13 * side)), p, head.rank)
}
export function mangoMesh(buf, p, head, poly, detailed) {
  const { center, axis, radii, rank } = head
  const u = new Vector3(0, 1, 0).cross(axis).normalize()
  const v = axis.clone().cross(u)
  const n = poly ? 6 : detailed ? 16 : 10
  const r = radii.x
  const stalk = new Color('#827234')
  function ring(x, y, w, color) {
    const start = buf.n
    for (let j = 0; j < n; j++) {
      const a = (j * 2 * Math.PI) / n,
        ca = Math.cos(a),
        sa = Math.sin(a)
      const pt = center
        .clone()
        .addScaledVector(axis, y * r)
        .addScaledVector(u, r * (x + w * ca))
        .addScaledVector(v, r * w * sa * 0.83)
      buf.point(pt, 0.5 + ca * 0.035, 0.5 + sa * 0.035, color(ca), center, rank)
    }
    return start
  }
  function join(start) {
    for (let j = 0; j < n; j++) {
      const left = start + j,
        right = start + ((j + 1) % n)
      buf.face(left - n, right - n, left)
      buf.face(right - n, right, left)
    }
  }
  ring(0, 0, 0.046, () => stalk)
  join(ring(0, 1.3, 0.037, () => stalk))
  const top = buf.n
  buf.point(center.clone().addScaledVector(axis, r * 1.3), 0.5, 0.5, skin(p, head, 0, 0), center, rank)
  for (let i = 1; i < n; i++) {
    const t = i / n
    const { shift, height, width } = profile(t)
    const row = ring(shift, height, width, (s) => skin(p, head, t, s))
    if (i === 1) {
      for (let j = 0; j < n; j++) buf.face(top, row + ((j + 1) % n), row + j)
    } else join(row)
  }
  const bottom = buf.n
  const tip = profile(1)
  buf.point(
    center
      .clone()
      .addScaledVector(axis, tip.height * r)
      .addScaledVector(u, tip.shift * r),
    0.5,
    0.5,
    skin(p, head, 1, 0),
    center,
    rank,
  )
  for (let j = 0; j < n; j++) buf.face(bottom - n + j, bottom - n + ((j + 1) % n), bottom)
}

export function drawMango(p, head) {
  const { center, radii, axis } = head
  const r = radii.x
  const pt = (x, y) =>
    Math.round(1000 * (center.x + r * (x + axis.x * y))) +
    ',' +
    Math.round(-1000 * (center.y + r * axis.y * y))
  const outline = (side) =>
    Array.from({ length: 15 }, (_, i) => {
      const { shift, height, width } = profile(i / 14)
      return pt(shift + side * width, height)
    })
  const fill = (points, c) => '<path d="M' + points.join('L') + 'Z" fill="#' + c.getHexString() + '"/>'
  const stem = fill(
    [pt(-0.046, 0), pt(0.046, 0), pt(0.037, 1.35), pt(-0.037, 1.35)],
    new Color('#827234'),
  )
  const left = outline(-1),
    right = outline(1)
  return (
    stem +
    fill([...left, ...right.slice().reverse()], skin(p, head, 0.76, -1)) +
    fill([...right, ...outline(-0.31).reverse()], skin(p, head, 0.64, 1)) +
    fill([...left.slice(0, 6), ...right.slice(0, 9).reverse()], skin(p, head, 0.18, 0.6))
  )
}
