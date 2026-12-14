import { Color, Vector3, SRGBColorSpace } from 'three'
import { creamTint } from './condition.js'
import { fluteCrest } from './fluting.js'

const tau = 2 * Math.PI
const ice = new Color('#dbffff')
const shadow = new Color('#151539')
const sky = new Vector3(0, 1, 0)
const east = new Vector3(1, 0, 0)
const clamp = (x) => Math.max(0, Math.min(1, x))

// Keep the seasonal hue, with a different internal reflection in each
// face. Bake the colors and hard cuts into the mesh for unlit previews
// and importers that only read standard PBR materials and vertex color.
function jewel(color) {
  const { h, s, l } = color.getHSL({}, SRGBColorSpace)
  const cool = h > 0.16 && h < 0.6 ? 0.076 : -0.033
  return new Color().setHSL(h + cool * s, clamp(0.11 + 1.22 * s), clamp(0.14 + 0.74 * l), SRGBColorSpace)
}

export class Crystal {
  constructor(p) {
    this.sides = p.crystalsides ?? 6
    this.tip = (p.crystaltip ?? 32) / 100
    this.prisms = 0
    this.bark = new Color(p.bark).lerp(shadow, 0.36)
  }

  // Separate vertices across each longitudinal edge. Adjacent facets
  // still share exact positions so the wood remains sealed during wind.
  branch(buf, rings, role) {
    const n = this.sides * (role === 'trunk' && rings[0].relief ? 2 : 1)
    let prev
    for (const [j, { pos, axis, normal, radius, travel, relief }] of rings.entries()) {
      const t = j / (rings.length - 1)
      const corners = Array.from({ length: n }, (_, i) => {
        const a = (tau * i) / n
        const r = radius * (1 + relief * (fluteCrest(a, t) - 0.1))
        const point = pos
          .clone()
          .addScaledVector(normal, r * Math.cos(a))
          .addScaledVector(axis, r * Math.sin(a))
        point.y = Math.max(0, point.y)
        return point
      })
      const row = buf.n
      for (let i = 0; i < n; i++) {
        const next = (i + 1) % n
        const bright = 0.5 + 0.5 * Math.cos(4.7 * i)
        const pigment = this.bark.clone().multiplyScalar(0.46 + 1.05 * bright)
        const rim = pigment.clone().lerp(ice, 0.025 + 0.037 * bright)
        const q = buf.n
        buf.point(corners[i], i / n, travel, pigment)
        buf.point(corners[next], (i + 1) / n, travel, rim)
        if (j) {
          const a = prev + i * 2
          buf.face(a, a + 1, q)
          buf.face(a + 1, q + 1, q)
        }
      }
      if (!j || j === rings.length - 1) {
        const cap = buf.n
        for (const pt of corners) buf.point(pt, 0.5, travel, this.bark)
        for (let i = 1; i < n - 1; i++) {
          if (j) buf.face(cap, cap + i, cap + i + 1)
          else buf.face(cap, cap + i + 1, cap + i)
        }
      }
      prev = row
    }
  }

  // Two parallel polygon rings between two poles. Each cut has its
  // own normal. The UV height and fall pivot match at every duplicate
  // corner, including the triangular facets around both points.
  prism(buf, base, tip, side, width, depth, color, pivot, rank, marking, spin = 0, curve = null) {
    const dir = tip.clone().sub(base)
    if (dir.lengthSq() < 1e-15 || width <= 0 || depth <= 0) return
    dir.normalize()
    const u = side.clone().projectOnPlane(dir)
    if (u.lengthSq() < 1e-12) u.copy(Math.abs(dir.y) < 0.95 ? sky : east).cross(dir)
    u.normalize()
    const v = dir.clone().cross(u)
    const n = this.sides
    const shoulders = 1 - this.tip
    const corners = Array.from({ length: n }, (_, i) => {
      const a = spin + (tau * i) / n
      return u
        .clone()
        .multiplyScalar(width * Math.cos(a))
        .addScaledVector(v, depth * Math.sin(a))
    })
    // Compress just the vertical radius near the soil. Clipping points
    // independently would collapse the lower facets into triangles.
    const below = Math.max(0, ...corners.map((pt) => -pt.y))
    const ring = (t, radius) => {
      const c = base.clone().lerp(tip, t)
      if (curve) c.addScaledVector(curve, 4 * t * (1 - t))
      c.y = Math.max(0.0001, c.y)
      const scale = below ? Math.min(radius, (c.y * 0.995) / below) : radius
      return corners.map((d) =>
        c
          .clone()
          .addScaledVector(d, radius)
          .setY(c.y + scale * d.y),
      )
    }
    const foot = ring(0.16, 0.67)
    const head = ring(shoulders, 1)
    const gem = jewel(color)
    const dark = gem.clone().lerp(shadow, 0.74).multiplyScalar(0.58)
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n
      const phase = rank * 52 + j * 2.4 + spin
      const shine = 0.5 + 0.5 * Math.cos(phase)
      const band = gem.clone().offsetHSL(0.063 * Math.sin(phase), 0, 0)
      creamTint(band, marking * (j % 3 === 0 ? 0.91 : 0.15))
      const low = band
        .clone()
        .multiplyScalar(0.28 + 0.45 * shine)
        .lerp(shadow, 0.33)
      const high = band.clone().multiplyScalar(0.73 + 0.72 * shine)
      const ridge = high.clone().lerp(ice, 0.055 + 0.15 * shine)
      const cap = band.clone().lerp(ice, 0.03 + 0.45 * (1 - shine))
      const apex = cap.clone().lerp(ice, 0.42)
      const q = buf.n
      const put = (pt, f, c) => buf.point(pt, j / n, f, c, pivot, rank)
      put(base, 0, dark)
      put(foot[k], 0.16, low)
      put(foot[j], 0.16, dark)
      buf.face(q, q + 1, q + 2)
      put(foot[j], 0.16, low)
      put(foot[k], 0.16, dark)
      put(head[k], shoulders, high)
      put(head[j], shoulders, ridge)
      buf.face(q + 3, q + 4, q + 5)
      buf.face(q + 3, q + 5, q + 6)
      put(head[j], shoulders, cap)
      put(head[k], shoulders, cap)
      put(tip, 1, apex)
      buf.face(q + 7, q + 8, q + 9)
    }
    this.prisms++
  }

  // Each spray forms a geode-like cluster. The leader and its five
  // daughter crystals grow from the same twig and shed as a unit.
  crown(buf, center, radii, color, rank, spin, marking, anchor) {
    const { x, y, z } = radii
    const start = anchor?.clone() ?? center.clone().addScaledVector(sky, -0.56 * y)
    start.y = Math.max(0, start.y)
    const radius = Math.sqrt(x * z)
    for (let j = 0; j < 6; j++) {
      const a = spin + (tau * j) / 5
      const side = new Vector3(-Math.sin(a), 0, Math.cos(a))
      const r = j ? 0.94 + 0.13 * Math.cos(7 * spin + j * 4.76) : 0.1
      const rise = j ? 0.38 + 0.46 * Math.sin(spin + 2.4 * j) : 1.36
      const tip = center.clone().add(new Vector3(x * r * Math.cos(a), y * rise, z * r * Math.sin(a)))
      tip.y = Math.max(0.001, tip.y)
      const width = radius * (j ? 0.32 : 0.45)
      const pigment = color.clone().multiplyScalar(j ? 0.85 + 0.24 * Math.cos(a) : 1.13)
      this.prism(buf, start, tip, side, width, width * 0.87, pigment, center, rank, marking, spin + j)
    }
  }

  blade(buf, { base, tip, side, bow, arcX = 0, rank }, color, marking) {
    const dir = tip.clone().sub(base)
    const length = dir.length()
    const half = Math.max(length * 0.034, side.length())
    const curve = new Vector3(arcX, bow, 0).projectOnPlane(dir.normalize()).clampLength(0, 0.31 * length)
    const middle = base.clone().lerp(tip, 0.5).add(curve)
    const bottom = base.clone().setY(Math.max(0, base.y))
    const end = tip.clone().setY(Math.max(0.0001, tip.y))
    this.prism(
      buf,
      bottom,
      end,
      side,
      half,
      Math.min(0.54 * half, 0.12 * length),
      color,
      middle,
      rank,
      marking,
      0,
      curve,
    )
  }

  // Use the actual perimeter so the gemstones trace the lotus notch.
  pad(buf, pad, color, marking) {
    const { base, rank } = pad[0]
    const count = pad.length / 2
    for (let i = 0; i < count; i++) {
      const { tip } = pad[2 * i]
      const side = tip.clone().sub(base).cross(sky)
      const width = tip.distanceTo(base) * Math.sin(Math.PI / count) * 1.45
      this.prism(buf, base, tip, side, width, width * 0.33, color, base, rank, marking)
    }
  }
}
