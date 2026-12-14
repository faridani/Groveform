import { CatmullRomCurve3 } from 'three'
import { rng } from './catalog.js'

// Extend the exposed part of the root system after shaping the canopy.
// A separate stream keeps branch placement and shedding ranks unchanged.
export function extendRoots(plant, p) {
  const original = plant.limbs.filter((limb) => limb.role === 'root')
  if (!original.length) return
  const amount = p.rootreach / 100
  const random = rng(p.seed + 137293)
  const stilts = p.id === 'mangrove'
  const forks = []
  let radius = 0
  function measure(points) {
    for (const point of points) radius = Math.max(radius, Math.hypot(point.x, point.z))
  }

  // Lateral roots share the actual junction, then arch and turn before
  // returning to the soil. The radius also tends to zero at short lengths.
  function lateral(start, angle, distance, width) {
    const points = [start]
    const dx = Math.cos(angle),
      dz = Math.sin(angle)
    const arc = random(-0.16, 0.16)
    const height = Math.min(width * 0.55, distance * 0.06)
    for (let i = 1; i <= 8; i++) {
      const t = i / 8
      const side = distance * arc * Math.sin(t * Math.PI * 1.7) * Math.sin(Math.PI * t)
      const point = start.clone()
      point.x += dx * t * distance - dz * side
      point.z += dz * t * distance + dx * side
      point.y =
        i === 8
          ? 0
          : start.y * (1 - t) ** 2 + height * Math.sin(t * Math.PI) * (0.75 + 0.25 * Math.sin(10 * t))
      points.push(point)
    }
    const r = Math.min(width, distance * 0.11)
    forks.push({ points, radius: r, end: Math.min(0.00055, r * 0.09), role: 'root' })
    measure(points)
  }

  for (const root of original) {
    const { points } = root
    const foot = points.at(-1)
    const heading = Math.atan2(foot.z, foot.x)
    const side = random() < 0.5 ? -1 : 1
    if (stilts) {
      // Leave all elevated arches and branching props intact. Each foot
      // carries its own smaller runner starting exactly at ground level.
      lateral(foot, heading + side * random(0.08, 0.52), amount * random(0.09, 0.21), root.end)
    } else {
      const dx = Math.cos(heading),
        dz = Math.sin(heading)
      const distance = amount * random(0.21, 0.36)
      const phase = random(0, Math.PI * 2)
      const height = Math.min(0.032, root.radius * 0.44) * amount
      // Preserve the trunk collar. Sinusoidal bends die out at both
      // ends, so extending a root never changes its compass bearing.
      for (let i = 3; i < points.length; i++) {
        const t = (i - 2) / (points.length - 3)
        const point = points[i]
        const arch = Math.sin(Math.PI * t)
        const bend = distance * 0.11 * arch * Math.sin(t * 7 + phase)
        point.x += dx * t * distance - dz * bend
        point.z += dz * t * distance + dx * bend
        point.y =
          t === 1 ? 0 : Math.max(0, point.y) + height * arch * (0.63 + 0.37 * Math.cos(t * 10 + phase))
      }
      root.end += Math.min(0.004, 0.12 * root.radius) * amount
      // Fill in the stretched curve and keep the exact collar and fork
      // joints. Ring 18 survives the strides in Low poly and Cubism.
      const curve = new CatmullRomCurve3(points)
      root.points = curve.getPoints(3 * (points.length - 1)).map((v, i) => {
        if (i % 3 === 0) return points[i / 3]
        v.y = Math.max(0, v.y)
        return v
      })
      lateral(
        points[6],
        heading + side * random(0.58, 1.18),
        distance * random(0.48, 0.76),
        root.radius * 0.36,
      )
    }
    measure(root.points)
  }
  plant.limbs.push(...forks)
  plant.roots = { paths: original.length + forks.length, radius }
}
