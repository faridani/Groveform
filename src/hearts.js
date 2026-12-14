import { Color, Vector3 } from 'three'
import { leafTint } from './condition.js'

export const floweringHeart = (sp, p) =>
  sp.kind === 'hearts' && (p.season === 'Spring' || p.season === 'Summer')

// The pendant petals meet at a notch directly on the flower stalk.
// A smaller ivory petal projects beneath them. Both views use this rim.
function contour(count, inner) {
  return Array.from({ length: count }, (_, j) => {
    const a = (Math.PI * 2 * j) / count
    const c = Math.cos(a)
    if (inner) return [0.21 * Math.sin(a) * (1 + 0.36 * c), -1.51 + 0.53 * c]
    return [
      Math.sin(a) ** 3,
      (13 * c - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) - 5) / 16,
    ]
  })
}
export function drawHeart(x, y, size, pigment) {
  function shape(inner) {
    return (
      'M' +
      contour(36, inner)
        .map(([u, v]) => Math.round(x + u * size) + ',' + Math.round(y - v * size))
        .join('L') +
      'Z'
    )
  }
  return `<path d="${shape(true)}" fill="#fff8eb" stroke="#af5472" stroke-width="1.2"/><path d="${shape(false)}" fill="${pigment}"/><ellipse cx="${x - size * 0.51}" cy="${y - size * 0.12}" rx="${size * 0.2}" ry="${size * 0.11}" fill="#fff5eb" fill-opacity=".61" stroke="none"/>`
}

// Close the two fleshy petals with rings between front and back poles.
// A shared center and rank keep the ivory tip with its flower as it falls.
export function heartMesh(buf, p, { center, radii, tint, rank, shade }, segments) {
  const size = radii.x
  const pivot = center.clone()
  pivot.y -= 0.54 * size
  const axis = new Vector3(0, 1, 0)
  const yaw = 0.76 * Math.sin(rank * 130)
  for (const inner of [false, true]) {
    const count = inner ? segments / 2 : segments
    const steps = segments / 4
    const ring = contour(count, inner)
    const depth = inner ? 0.19 : 0.52
    const mid = inner ? -1.51 : -0.53
    const base = leafTint(new Color(inner ? '#fff8eb' : tint).multiplyScalar(shade), p, rank)
    let previous
    for (let k = 0; k <= steps; k++) {
      const angle = Math.PI * (k / steps - 0.5)
      const pole = k === 0 || k === steps
      const span = pole ? 0 : Math.cos(angle)
      const z = depth * Math.sin(angle)
      const start = buf.n
      for (let j = 0; j < (pole ? 1 : count); j++) {
        const x = ring[j][0] * span
        const y = mid + (ring[j][1] - mid) * span
        const point = new Vector3(x, y, z).applyAxisAngle(axis, yaw).multiplyScalar(size).add(center)
        const color = base
          .clone()
          .multiplyScalar(0.94 + 0.19 * (y - mid) + 0.16 * Math.abs(Math.sin(angle)))
        buf.point(point, 0.5 + 0.115 * x, 0.51 + 0.11 * (y - mid), color, pivot, rank)
      }
      if (k > 0)
        for (let j = 0; j < count; j++) {
          const next = (j + 1) % count
          if (k === 1) buf.face(previous, start + j, start + next)
          else if (pole) buf.face(previous + j, start, previous + next)
          else {
            buf.face(previous + j, start + j, start + next)
            buf.face(previous + j, start + next, previous + next)
          }
        }
      previous = start
    }
  }
}
