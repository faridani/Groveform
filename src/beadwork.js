import { Color, Vector3 } from 'three'
import { creamTint } from './condition.js'
import { Wirework } from './wirework.js'
import { fluteCrest, fluteDepth } from './fluting.js'

const tau = 2 * Math.PI
const gold = new Color('#f8b342')
const ivory = new Color('#fff3d1')
const axisX = new Vector3(1, 0, 0)
const axisY = new Vector3(0, 1, 0)
const axisZ = new Vector3(0, 0, 1)
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi))

// One indexed, closed surface per bead. A shared vertex at each pole
// keeps both the normals and the wind weights continuous around the seam.
function round(sides, rows) {
  const points = [[0, -1, 0]]
  const faces = []
  for (let i = 1; i <= rows; i++) {
    const start = points.length
    const theta = (Math.PI * i) / (rows + 1)
    const r = Math.sin(theta)
    for (let j = 0; j < sides; j++) {
      const a = (tau * j) / sides
      points.push([r * Math.cos(a), -Math.cos(theta), r * Math.sin(a)])
      const l = start + j,
        h = start + ((j + 1) % sides)
      if (i === 1) faces.push([0, l, h])
      else faces.push([l - sides, l, h - sides], [h - sides, l, h])
    }
  }
  const end = points.length
  points.push([0, 1, 0])
  for (let j = 0; j < sides; j++) faces.push([end - sides + j, end, end - sides + ((j + 1) % sides)])
  return { points, faces }
}

const ribbed = round(20, 5)
const fine = round(9, 5)
const medium = round(7, 3)
const small = round(6, 2)

function transverse(axis, preferred) {
  const across = preferred.clone().projectOnPlane(axis)
  if (across.lengthSq() < 1e-12) across.copy(Math.abs(axis.y) < 0.9 ? axisY : axisX).cross(axis)
  return across.normalize()
}

export class Beadwork {
  stems = 0
  foliage = 0
  constructor(p, model) {
    const scale = (p.beadsize ?? 100) / 100
    this.pitch = 0.045 * scale
    this.thread = new Wirework({ bark: p.bark })
    this.bark = new Color(p.bark).lerp(gold, 0.12)
    // Keep fine sprays and palms affordable. Small leaflets still get
    // at least one complete bead even on very densely branched plants.
    const leaves =
      p.id === 'lotus' ? model.blades.filter((b) => b.part !== 'leaf').length : model.blades.length
    this.leafLimit = clamp(Math.floor(3000 / (Math.max(0.85, scale) * Math.max(1, leaves))), 1, 110)
    this.crownLimit = clamp(Math.round(1100 / (scale * Math.max(1, model.sprays.length))), 2, 60)
  }

  // The three axes include the radii. Compress beads touching the ground
  // into a flatter oval instead of collapsing triangles below soil level.
  bead(buf, at, u, v, w, tint, { center, rank, weight = 0.5, spread = 0, relief = 0 } = {}) {
    const start = buf.n
    const maxWidth = 1 + 0.7 * relief
    const radius = Math.hypot(u.y * maxWidth, v.y, w.y * maxWidth)
    const compress = at.y < radius && radius > 0
    // Spend triangles on wide beads. Long grains on the thinnest
    // twigs and grass blades need only a few sides around their string.
    const area = Math.sqrt(u.lengthSq() * w.lengthSq())
    const shape = relief ? ribbed : area > 0.00057 ? fine : area > 0.00017 ? medium : small
    const pt = new Vector3(),
      color = new Color()
    for (const [x, y, z] of shape.points) {
      const scale = relief ? 1 + relief * (0.82 * fluteCrest(Math.atan2(z, x), 0) - 0.12) : 1
      pt.copy(u)
        .multiplyScalar(x * scale)
        .addScaledVector(v, y)
        .addScaledVector(w, z * scale)
      const light = radius ? pt.y / radius : 0
      if (compress) pt.y = (light + 1) * 0.5 * (Math.max(0, at.y) + radius) - at.y
      pt.add(at)
      // A pale reflection on top, deep color below and a warm glint
      // along the underside survive export as per-vertex pigments.
      color.copy(tint).multiplyScalar(0.98 + 0.35 * light)
      color.lerp(ivory, 0.18 * Math.max(0, light) ** 5 + 0.07 * Math.max(0, -light) ** 5)
      buf.point(pt, 0.5 + x * 0.5, clamp(weight + spread * y, 0, 1), color, center, rank)
    }
    for (const [a, b, c] of shape.faces) buf.face(start + a, start + b, start + c)
    if (center) this.foliage++
    else this.stems++
  }

  // Lift the thread itself at ground contact, keeping a round cross
  // section underneath basal leaves and low drooping boughs.
  lace(buf, path, radius, anchor = {}) {
    const line = path.map((pt) => (pt.y < radius ? pt.clone().setY(radius) : pt))
    this.thread.sweep(buf, line, radius, gold, { sides: 4, ...anchor })
  }

  // String wood and gold spacers by arc length rather than by spline
  // sample index. Adjacent pieces share a pole even at a sharp bend.
  branch(buf, rings, role) {
    const length = rings.at(-1).travel
    if (length < 1e-8) return
    const count = clamp(Math.ceil(length / Math.max(this.pitch * 0.72, rings[0].radius * 0.94)), 1, 56)
    if (role !== 'root' && count > 1)
      this.lace(
        buf,
        rings.map((r) => r.pos),
        Math.min(0.0028, this.pitch * 0.052),
      )
    let prev = rings[0].pos
    let k = 1
    for (let i = 1; i <= count; i++) {
      const d = (length * i) / count
      while (k < rings.length - 1 && rings[k].travel < d) k++
      const a = rings[k - 1],
        b = rings[k]
      const t = clamp((d - a.travel) / Math.max(1e-12, b.travel - a.travel), 0, 1)
      const next = a.pos.clone().lerp(b.pos, t)
      const along = next.clone().sub(prev)
      const at = prev.clone().lerp(next, 0.5)
      prev = next
      if (along.lengthSq() < 1e-14) continue
      const direction = along.clone().normalize()
      const across = transverse(direction, b.normal)
      const spacer = i % 5 === 3 && role !== 'root'
      const width = Math.max(0.006, a.radius * (1 - t) + b.radius * t)
      const r = width * 1.08 + Math.min(this.pitch * 0.12, width * 0.67)
      const pigment = spacer ? gold : this.bark.clone().multiplyScalar(i % 2 ? 0.82 : 1.2)
      // Sample the bead center. A short, thick trunk may have a single
      // bead whose far pole lies at the fully tapered tip.
      const relief = rings[0].relief ? fluteDepth(rings[0].relief, (i - 0.5) / count) : 0
      this.bead(
        buf,
        at,
        across.clone().multiplyScalar(r),
        along.multiplyScalar(0.5),
        across.cross(direction).multiplyScalar(r),
        pigment,
        { relief },
      )
    }
  }

  // Distribute pearls over a crown with a golden-angle spiral. Scale the
  // packing to the local ellipsoid so willow sprays keep their long form.
  crown(buf, center, radii, color, rank, spin, marking) {
    const size = Math.cbrt(radii.x * radii.y * radii.z)
    const rings = Math.max(0, (2 * size) / this.pitch - 1)
    const n = clamp(Math.round(3.7 * rings * rings), 1, this.crownLimit)
    const ratio = n === 1 ? 1 : 1 / (1 + Math.sqrt(n / 3.7))
    const u = axisX.clone().multiplyScalar(radii.x * ratio)
    const v = axisY.clone().multiplyScalar(radii.y * ratio)
    const w = axisZ.clone().multiplyScalar(radii.z * ratio)
    for (let i = 0; i < n; i++) {
      const a = spin + i * 2.39996322973
      const h = 1 - (2 * i + 1) / n,
        r = Math.sqrt(1 - h * h)
      const pt = new Vector3(Math.cos(a) * r, h, Math.sin(a) * r)
        .multiply(radii)
        .multiplyScalar(1 - ratio)
        .add(center)
      const paint = color.clone().multiplyScalar(1.12 + 0.27 * h + 0.25 * Math.cos(a * 3))
      creamTint(paint, marking * (0.55 + 0.45 * Math.sin(a * 2)))
      if (i % 17 === 10) paint.lerp(gold, 0.72)
      this.bead(buf, pt, u, v, w, paint, { center, rank })
    }
  }

  // Lay rows across the growth curve, with fewer beads near either tip.
  // Each row shares the leaf's shedding pivot and its own flutter weights.
  blade(buf, { base, tip, side, bow, rank, arcX = 0, part }, color, marking) {
    const at = (t) => {
      const pt = base.clone().lerp(tip, t)
      pt.x += 4 * t * (1 - t) * arcX
      pt.y += 4 * t * (1 - t) * bow
      return pt
    }
    const pivot = at(0.5)
    const width = side.length()
    const span = pivot.distanceTo(base) + pivot.distanceTo(tip)
    const rows = clamp(Math.round(span / this.pitch), 1, Math.min(26, this.leafLimit))
    const capacity = clamp(Math.floor(this.leafLimit / rows), 1, 9)
    // A fine thread down the midrib and through each wide row keeps
    // staggered columns joined where their bead counts change.
    const threaded = width >= 0.018 && rows > 1
    const radiusOfThread = Math.min(this.pitch * 0.056, width * 0.072)
    if (threaded)
      this.lace(
        buf,
        Array.from({ length: rows + 1 }, (_, i) => at(i / rows)),
        radiusOfThread,
        { center: pivot, rank, tip: (i) => i / rows },
      )
    for (let i = 0; i < rows; i++) {
      const t = (i + 0.5) / rows
      const a = at(i / rows),
        b = at((i + 1) / rows)
      const along = b.clone().sub(a)
      if (along.lengthSq() < 1e-14) continue
      const center = a.lerp(b, 0.5)
      const axis = along.clone().normalize()
      const across = transverse(axis, side)
      const normal = across.clone().cross(axis)
      const half = Math.max(0.004, width * Math.sin(Math.PI * t) ** (part === 'stem' ? 0.42 : 0.67))
      const count = clamp(Math.round((2 * half) / this.pitch), 1, capacity)
      const radius = half / count
      const depth = Math.min(radius, along.length() * 0.5)
      if (threaded && count > 1) {
        const ends = [-1, 1].map((sign) =>
          center.clone().addScaledVector(across, sign * (half - radius)),
        )
        this.lace(buf, ends, Math.min(radiusOfThread, depth * 0.3), {
          center: pivot,
          rank,
          tip: () => t,
        })
      }
      for (let j = 0; j < count; j++) {
        const outer = j === 0 || j === count - 1
        const offset = (2 * j + 1 - count) * radius
        const pt = center.clone().addScaledVector(across, offset)
        const pigment = color.clone().multiplyScalar((0.92 + 0.39 * t) * ((i + j) % 2 ? 0.85 : 1.14))
        if (outer) creamTint(pigment, marking)
        if (count >= 3 && j === (count - 1) / 2) pigment.lerp(gold, 0.68)
        this.bead(
          buf,
          pt,
          across.clone().multiplyScalar(radius * 1.04),
          along.clone().multiplyScalar(0.5),
          normal.clone().multiplyScalar(depth),
          pigment,
          { center: pivot, rank, weight: t, spread: 0.5 / rows },
        )
      }
    }
  }

  // The pad has one hub and concentric rows following its scalloped edge.
  pad(buf, pad, tint, marking) {
    const { base, rank } = pad[0]
    const radius = base.distanceTo(pad[0].tip)
    const rows = clamp(Math.round(radius / this.pitch), 1, 7)
    const r = radius / (2 * rows + 1)
    const bead = (point, color, t) =>
      this.bead(
        buf,
        point,
        axisX.clone().multiplyScalar(r),
        axisY.clone().multiplyScalar(r * 0.82),
        axisZ.clone().multiplyScalar(r),
        color,
        { center: base, rank, weight: t },
      )
    bead(base, gold, 0)
    for (let i = 1; i <= rows; i++) {
      const n = Math.round(i * tau)
      const t = i / (rows + 0.5)
      for (let j = 0; j < n; j++) {
        const u = ((j + 0.5 * (i % 2)) * pad.length) / n
        const k = Math.floor(u)
        const a = pad[k],
          b = pad[(k + 1) % pad.length]
        const point = base.clone().lerp(a.tip.clone().lerp(b.tip, u - k), t)
        point.y += 4 * t * (1 - t) * a.bow
        const pigment = tint.clone().multiplyScalar(i % 2 ? 0.94 : 1.27)
        if (i === rows) creamTint(pigment, marking)
        bead(point, pigment, t)
      }
    }
  }
}
