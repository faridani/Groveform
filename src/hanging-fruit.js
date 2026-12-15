import { Color, Vector3 } from 'three'
import { leafTint } from './condition.js'

// A narrow neck and broad, round base. Both the solid and the vector
// silhouette sample the same longitudinal profile.
function width(head, t) {
  if (head.street === 'pear') {
    // European pears have a long, pinched neck and a round lower body.
    const flare = 1 / (1 + Math.exp(14 * (0.49 - t)))
    return (0.46 + 0.61 * flare) * Math.sin(Math.PI * t) ** 0.39
  }
  return (0.43 + 0.73 * t) * Math.pow(Math.sin(Math.PI * t), 0.51)
}
const stalk = new Color('#82753b')
function skin(p, head, light, blush = 0) {
  const color = new Color(head.tint)
  if (head.street === 'pear' && p.season === 'Autumn' && !p.accent)
    color.lerp(new Color('#c44525'), Math.max(0, blush) * (0.51 + head.rank * 0.72))
  return leafTint(color.multiplyScalar(head.shade * light), p, head.rank)
}

export function hangingFruitMesh(buf, p, head, poly, detailed) {
  const { axis, center, rank } = head
  const r = head.radii.x
  const u = new Vector3(0, 1, 0).cross(axis).normalize()
  const v = axis.clone().cross(u)
  const n = poly ? 6 : detailed ? 18 : 10
  const ring = (h, radius, stem = false) => {
    const start = buf.n
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n,
        x = Math.cos(a),
        y = Math.sin(a)
      const speckle = Math.sin(rank * 173 + i * 43.31 + h * 31.56)
      const w = radius * r * (1 + (detailed && !stem && head.street === 'avocado' ? 0.027 * speckle : 0))
      const pt = center
        .clone()
        .addScaledVector(axis, h * r)
        .addScaledVector(u, x * w)
        .addScaledVector(v, y * w)
      const color = stem
        ? stalk
        : skin(p, head, 0.89 + 0.14 * x + 0.092 * speckle, -x * Math.max(0, 1 - Math.abs(h - 2.66)))
      buf.point(pt, 0.5 + 0.035 * x, 0.5 + 0.035 * y, color, center, rank)
    }
    return start
  }
  function connect(row) {
    for (let j = 0; j < n; j++) {
      const a = row + j,
        b = row + ((j + 1) % n)
      buf.face(a - n, b - n, a)
      buf.face(b - n, b, a)
    }
  }
  ring(0, 0.049, true)
  connect(ring(1.23, 0.064, true))
  const pole = (height) =>
    buf.point(
      center.clone().addScaledVector(axis, r * height),
      0.5,
      0.5,
      skin(p, head, 0.89),
      center,
      rank,
    )
  const top = buf.n
  pole(1.17)
  for (let j = 1; j < n; j++) {
    const t = j / n
    const row = ring(1.17 + 2.36 * t, width(head, t))
    if (j === 1) {
      for (let i = 0; i < n; i++) buf.face(top, row + ((i + 1) % n), row + i)
    } else connect(row)
  }
  const bottom = buf.n
  pole(3.53)
  for (let i = 0; i < n; i++) buf.face(bottom - n + i, bottom - n + ((i + 1) % n), bottom)
}

export function drawHangingFruit(p, head) {
  const { center, axis, radii } = head
  const point = (x, h) =>
    Math.round((center.x + radii.x * (axis.x * h + x)) * 1000) +
    ',' +
    Math.round(-(center.y + axis.y * radii.x * h) * 1000)
  const edge = (s) =>
    Array.from({ length: 17 }, (_, i) => point(s * width(head, i / 16), 1.17 + (2.36 * i) / 16))
  const path = (pts, color) => '<path fill="#' + color.getHexString() + '" d="M' + pts.join('L') + 'Z"/>'
  return (
    path([point(-0.05, 0), point(0.05, 0), point(0.064, 1.23), point(-0.064, 1.23)], stalk) +
    path([...edge(-1), ...edge(1).reverse()], skin(p, head, 0.61, 0.78)) +
    path([...edge(-1), ...edge(0.49).reverse()], skin(p, head, 1, 0.13)) +
    path([...edge(-0.76).slice(4, 11), ...edge(-0.46).slice(4, 11).reverse()], skin(p, head, 1.57))
  )
}
