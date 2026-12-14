// Sweep actual metal strands along the growth model. A loop is a single
// indexed surface, so its closing edge stays welded in every morph target.
import { Color, Quaternion, Vector3 } from 'three'
import { creamTint } from './condition.js'

const tau = Math.PI * 2
const brass = new Color('#f5b752')
const copper = new Color('#d47743')
const bronze = new Color('#8c4825')
const samples = (n, fn) => Array.from({ length: n }, (_, i) => fn(i / n, i))

// Parallel transport the cross section around bends, then distribute any
// residual roll along the entire loop to keep its seam smooth.
function frames(path, loop) {
  const n = path.length
  const tangent = path.map((point, i) => {
    const a = path[i - 1] ?? (loop ? path[n - 1] : point)
    const b = path[i + 1] ?? (loop ? path[0] : point)
    const t = b.clone().sub(a)
    if (t.lengthSq() < 1e-16) t.subVectors(b, point)
    return t.lengthSq() ? t.normalize() : new Vector3(0, 1, 0)
  })
  const first = Math.abs(tangent[0].y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)
  const normal = [first.addScaledVector(tangent[0], -first.dot(tangent[0])).normalize()]
  const turn = new Quaternion()
  for (let i = 1; i < n + Number(loop); i++) {
    turn.setFromUnitVectors(tangent[i - 1], tangent[i % n])
    normal.push(normal[i - 1].clone().applyQuaternion(turn))
  }
  if (loop) {
    const end = normal.pop()
    const roll = Math.atan2(end.clone().cross(normal[0]).dot(tangent[0]), end.dot(normal[0]))
    for (let i = 1; i < n; i++) normal[i].applyAxisAngle(tangent[i], (roll * i) / n)
  }
  return normal.map((u, i) => ({ u, v: tangent[i].cross(u) }))
}

export class Wirework {
  strands = 0
  length = 0
  constructor(p) {
    this.scale = (p.wirewidth ?? 100) / 100
    this.bark = new Color(p.bark)
  }

  // Use the same fall anchor and tip weights for each part of a leaf.
  // The centreline length is measured on the rest mesh before shedding.
  sweep(buf, path, radius, tint, { loop = false, center, rank, tip, sides = 5, ground = false } = {}) {
    const n = path.length
    const start = buf.n
    const axes = frames(path, loop)
    const point = new Vector3()
    const pigment = new Color()
    this.strands++
    for (let i = 0; i < n; i++) {
      const { u, v } = axes[i]
      const r = (typeof radius === 'number' ? radius : radius[i]) * this.scale
      const weight = tip ? tip(i) : center ? 0.5 : i / (n - 1)
      if (i || loop) this.length += path[i].distanceTo(path[(i + n - 1) % n])
      for (let j = 0; j < sides; j++) {
        const a = (tau * j) / sides
        point
          .copy(path[i])
          .addScaledVector(u, r * Math.cos(a))
          .addScaledVector(v, r * Math.sin(a))
        if (ground) point.y = Math.max(0, point.y)
        pigment.copy(tint).multiplyScalar(0.87 + 0.23 * Math.cos(a))
        buf.point(point, j / sides, weight, pigment, center, rank)
      }
    }
    for (let i = 0; i < n - 1 + Number(loop); i++) {
      const a = start + i * sides
      const b = start + ((i + 1) % n) * sides
      for (let j = 0; j < sides; j++) {
        const k = (j + 1) % sides
        buf.face(a + j, a + k, b + j)
        buf.face(b + j, a + k, b + k)
      }
    }
    if (!loop) {
      const end = start + (n - 1) * sides
      for (let j = 1; j < sides - 1; j++) {
        buf.face(start, start + j + 1, start + j)
        buf.face(end, end + j, end + j + 1)
      }
    }
  }

  // Wind several strands around one tapered stem. Twist follows distance
  // along the branch, independent of the number of growth samples.
  branch(buf, rings, role) {
    const size = rings[0].radius
    const count = size > 0.035 || rings[0].relief ? 5 : size > 0.008 ? 3 : 1
    const radius = rings.map(
      ({ radius, relief = 0 }) =>
        Math.max(0.00085, radius * (count === 5 ? 0.43 : count === 3 ? 0.54 : 1)) * (1 + relief * 0.48),
    )
    for (let i = 0; i < count; i++) {
      const path = rings.map(({ pos, normal, axis, radius, travel, relief = 0 }) => {
        const a = tau * (i / count + travel * (count === 5 ? 2.9 : 4.1))
        const offset = radius * (count === 5 ? 0.63 : count === 3 ? 0.52 : 0) * (1 + relief * 0.7)
        return pos
          .clone()
          .addScaledVector(normal, offset * Math.cos(a))
          .addScaledVector(axis, offset * Math.sin(a))
      })
      const color = (i === 1 ? brass : i === 3 ? bronze : copper).clone().lerp(this.bark, 0.32)
      this.sweep(buf, path, radius, color, {
        sides: count === 1 ? 5 : 7,
        ground: role === 'root' || role === 'trunk',
      })
    }
  }

  // Intersect meridians and a waist hoop on an ellipsoid. Each crown is
  // one detachable object even where the individual rings cross.
  crown(buf, center, radii, color, rank, swirl, marking) {
    const size = Math.cbrt(radii.x * radii.y * radii.z)
    const radius = Math.min(0.005, 0.049 * size)
    const dense = size > 0.068
    const ribs = dense ? 4 : 3
    const n = dense ? 16 : 12
    const ring = { loop: true, center, rank, sides: 5 }
    const point = (a, h, r) =>
      new Vector3(Math.cos(a) * r, h, Math.sin(a) * r).multiply(radii).add(center)
    const paint = color.clone().multiplyScalar(1.58)
    for (let i = 0; i < ribs; i++) {
      const angle = swirl + (i * Math.PI) / ribs
      const path = samples(n, (t) =>
        point(angle + 0.43 * Math.sin(tau * t), Math.sin(tau * t), Math.cos(tau * t)),
      )
      const shade = creamTint(paint.clone(), (marking * i) / ribs)
      if (i === 0 && rank < 0.3) shade.lerp(brass, 0.72)
      this.sweep(buf, path, radius, shade, ring)
    }
    const waist = samples(n, (t) => point(swirl + tau * t, 0, 1))
    this.sweep(buf, waist, radius * 0.83, paint.clone().lerp(brass, 0.42), ring)
  }

  blade(buf, { base, tip, side, bow, rank, arcX = 0 }, color, marking) {
    const width = side.length()
    const radius = Math.min(0.0058, 0.13 * width + 0.00055)
    const wide = width >= 0.033
    const n = wide ? 24 : 12
    const center = base.clone().lerp(tip, 0.5)
    center.x += arcX
    const anchor = { center, rank, sides: wide ? 6 : 4 }
    const at = (t, offset = 0) => {
      const pos = base.clone().lerp(tip, t).addScaledVector(side, offset)
      pos.y += 4 * t * (1 - t) * bow
      pos.x += 4 * t * (1 - t) * arcX
      return pos
    }
    const height = (i) => 0.5 - 0.5 * Math.cos((tau * i) / n)
    const rim = samples(n, (q, i) => at(height(i), Math.sin(tau * q) * (0.88 + 0.2 * height(i))))
    const paint = color.clone().multiplyScalar(1.6)
    this.sweep(buf, rim, radius, creamTint(paint.clone(), marking), {
      ...anchor,
      loop: true,
      tip: height,
    })
    if (width < 0.018) return
    const steps = wide ? 12 : 6
    const spine = samples(steps + 1, (_, i) => at(i / steps))
    const vein = paint.clone().lerp(brass, 0.64)
    this.sweep(buf, spine, radius * 0.72, vein, { ...anchor, tip: (i) => i / steps })
    if (!wide) return
    // Meet an actual ring on both the spine and the rim. Matching flutter
    // weights keep the junctions together on curved, windblown blades.
    for (const [i, root] of [
      [4, 1],
      [6, 4],
      [8, 7],
    ]) {
      for (const edge of [i, n - i]) {
        this.sweep(buf, [spine[root], rim[edge]], radius * 0.46, vein, {
          ...anchor,
          tip: (j) => (j ? height(edge) : root / steps),
        })
      }
    }
  }

  pad(buf, pad, tint, marking) {
    const { base, rank } = pad[0]
    const rim = pad.map(({ tip }) => tip)
    const radius = base.distanceTo(rim[0]) * 0.032
    const anchor = { center: base, rank }
    this.sweep(buf, rim, radius, creamTint(tint.clone(), marking), {
      ...anchor,
      loop: true,
      tip: () => 1,
    })
    for (let i = 0; i < pad.length; i += 4) {
      const { tip, bow } = pad[i]
      const mid = base.clone().lerp(tip, 0.5)
      mid.y += bow
      this.sweep(buf, [base, mid, tip], radius * 0.7, i % 12 ? tint : brass, {
        ...anchor,
        tip: (j) => j / 2,
      })
    }
  }
}
