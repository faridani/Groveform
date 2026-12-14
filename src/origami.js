// Fold the same shoots and leaf attachments as the other model styles.
// A face is hard edged in the exported mesh, with matching coordinates,
// UVs and release pivots on both sides of each crease.
import { Color, Vector3 } from 'three'
import { creamTint } from './condition.js'

const tau = 2 * Math.PI
const up = new Vector3(0, 1, 0)
const paper = new Color('#fff2cf')

// Join two rings of equal size with alternate diagonals. The caller
// supplies a fan for each pole so there are no collapsed triangles.
function band(buf, first, next, n) {
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n
    if (j % 2) {
      buf.face(first + j, first + k, next + k)
      buf.face(first + j, next + k, next + j)
    } else {
      buf.face(first + j, first + k, next + j)
      buf.face(first + k, next + k, next + j)
    }
  }
}

export class Origami {
  constructor(p) {
    const angle = ((p.foldangle ?? 35) * Math.PI) / 180
    this.rise = Math.sin(angle)
    this.run = Math.cos(angle)
    this.bark = new Color(p.bark).lerp(paper, 0.06)
    this.pieces = 0
    this.creases = 0
  }

  branch(buf, rings, role) {
    const n = role === 'trunk' ? 10 : 6
    const first = buf.n
    // The section alternates outward ridges and recessed valleys. Follow
    // the transported stem axes so the pleats wrap continuously around bends.
    for (const [i, { pos, normal, axis, radius, travel, relief = 0 }] of rings.entries()) {
      const start = buf.n
      for (let j = 0; j < n; j++) {
        const a = (tau * j) / n
        const r =
          radius * (1 + this.rise * (j % 2 ? -0.38 : 0.14)) * (1 + relief * (j % 2 ? -0.12 : 0.72))
        const pt = pos
          .clone()
          .addScaledVector(normal, r * Math.cos(a))
          .addScaledVector(axis, r * Math.sin(a))
        if (role === 'root' || (role === 'trunk' && !i)) pt.y = Math.max(0, pt.y)
        const shade = (j % 2 ? 0.61 : 1.16) * Math.min(1, 0.64 + 3 * pos.y)
        buf.point(pt, j / n, travel, this.bark.clone().multiplyScalar(shade))
      }
      if (i) band(buf, start - n, start, n)
    }
    // A fan from the center also caps concave cross sections.
    for (const end of [false, true]) {
      const ring = end ? rings.at(-1) : rings[0]
      const start = end ? first + (rings.length - 1) * n : first
      const cap = buf.n
      buf.point(ring.pos, 0.5, ring.travel, this.bark)
      for (let j = 0; j < n; j++) {
        const a = start + j,
          b = start + ((j + 1) % n)
        if (end) buf.face(cap, a, b)
        else buf.face(cap, b, a)
      }
    }
    this.pieces++
    this.creases += n
  }

  // A folded rosette at each crown center. The shoulder and lower ring
  // turn in opposite directions at the valleys, revealing triangular faces.
  crown(buf, center, radii, color, rank, spin, marking) {
    const n = 12
    const tilt = new Vector3(Math.sin(spin), 0, Math.cos(spin))
    function vertex(x, y, z, tint) {
      const pt = new Vector3(x, y, z)
        .applyAxisAngle(tilt, (rank - 0.5) * 0.82)
        .multiply(radii)
        .add(center)
      buf.point(pt, 0.5 + x * 0.36, 0.5, tint, center, rank)
    }
    const top = buf.n
    vertex(0, 1.08, 0, color.clone().lerp(paper, 0.2))
    const shoulder = buf.n
    for (const upper of [true, false]) {
      for (let j = 0; j < n; j++) {
        const valley = j % 2
        const a = spin + (j * tau) / n + (upper ? 1 : -1) * this.rise * 0.14
        const r = (upper ? 1 : 0.83) * (1 + this.rise * (valley ? -0.46 : 0.12))
        const y = upper
          ? 0.25 + this.rise * (valley ? -0.34 : 0.16)
          : -0.45 + this.rise * (valley ? 0.14 : -0.1)
        const tint = creamTint(color.clone(), marking * (valley ? 0.12 : 0.87))
        tint.multiplyScalar((upper ? 1.16 : 0.74) * (valley ? 0.59 : 1.17))
        vertex(Math.cos(a) * r, y, Math.sin(a) * r, tint)
      }
    }
    const lower = shoulder + n
    const bottom = buf.n
    vertex(0, -1, 0, color.clone().multiplyScalar(0.47))
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n
      buf.face(top, shoulder + k, shoulder + j)
      buf.face(bottom, lower + j, lower + k)
    }
    band(buf, shoulder, lower, n)
    this.pieces++
    this.creases += n
  }

  // Each transverse strip has a fixed paper width. As the fold deepens
  // its projected width shrinks by cos(angle) and its relief grows by
  // sin(angle). Both ends stay pinned to the original growth curve.
  blade(buf, { base, tip, side, bow, rank, part, arcX = 0 }, color, marking) {
    const half = side.length()
    const along = tip.clone().sub(base).normalize()
    const across = side.clone().projectOnPlane(along)
    if (across.lengthSq() < 1e-14) {
      across.copy(Math.abs(along.y) < 0.9 ? up : new Vector3(1, 0, 0)).cross(along)
    }
    across.normalize()
    const normal = across.clone().cross(along)
    if (normal.y < 0) normal.negate()
    const panels = half >= 0.035 ? 8 : 4
    const steps = arcX ? 8 : 4
    const pad = part === 'stem'
    const pivot = base.clone().lerp(tip, 0.5)
    pivot.x += arcX
    const root = buf.n
    buf.point(base, 0.5, 0, color.clone().multiplyScalar(0.56), pivot, rank)
    for (let i = 1; i < steps; i++) {
      const t = i / steps
      const center = base.clone().lerp(tip, t)
      center.y += 4 * t * (1 - t) * bow
      center.x += 4 * t * (1 - t) * arcX
      const span = half * Math.sin(Math.PI * t) ** (pad ? 0.42 : 0.76)
      const strip = (2 * span) / panels
      const row = buf.n
      for (let j = 0; j <= panels; j++) {
        const valley = j % 2
        const pt = center
          .clone()
          .addScaledVector(across, (j - panels / 2) * strip * this.run)
          .addScaledVector(normal, -valley * strip * this.rise)
        const edge = j === 0 || j === panels
        const pigment = creamTint(color.clone(), edge ? marking : 0)
        pigment.multiplyScalar((0.81 + 0.41 * t) * (valley ? 0.62 : 1.14))
        buf.point(pt, j / panels, pad ? 0.26 * Math.sin(t * Math.PI) : t, pigment, pivot, rank)
        if (!j) continue
        const b = row + j
        if (i === 1) buf.face(root, b, b - 1)
        else {
          const a = b - panels - 1
          buf.face(a - 1, a, b - 1)
          buf.face(a, b, b - 1)
        }
      }
    }
    const end = buf.n
    buf.point(tip, 0.5, pad ? 0 : 1, color.clone().lerp(paper, 0.14), pivot, rank)
    for (let j = end - panels - 1; j < end - 1; j++) buf.face(j, j + 1, end)
    this.pieces++
    this.creases += panels - 1
  }

  // Lotus veins fan out from the petiole. Pleat alternate radial panels
  // while keeping every segment on the same pivot when the pad falls.
  pad(buf, pad, color, marking) {
    const { base, rank } = pad[0]
    const n = pad.length / 2
    const root = buf.n
    buf.point(base, 0.5, 0.5, color.clone().lerp(paper, 0.16), base, rank)
    for (let j = 0; j < n; j++) {
      const { tip } = pad[2 * j]
      const pt = tip.clone().sub(base)
      const rise = Math.hypot(pt.x, pt.z) * Math.sin(Math.PI / n) * this.rise
      pt.x *= 0.78 + 0.22 * this.run
      pt.z *= 0.78 + 0.22 * this.run
      pt.add(base)
      pt.y = Math.max(0.002, pt.y + (j % 2 ? -rise : rise))
      const pigment = creamTint(color.clone(), marking).multiplyScalar(j % 2 ? 0.63 : 1.26)
      buf.point(
        pt,
        0.5 + 0.24 * Math.cos((tau * j) / n),
        0.5 + 0.25 * Math.sin((tau * j) / n),
        pigment,
        base,
        rank,
      )
      buf.face(root, root + 1 + ((j + 1) % n), root + 1 + j)
    }
    this.pieces++
    this.creases += n
  }
}
