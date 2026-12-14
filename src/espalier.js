import { Vector3 } from 'three'

const up = new Vector3(0, 1, 0)
function smooth(t) {
  t = Math.max(0, Math.min(1, t))
  return t * t * (3 - 2 * t)
}

// Train the permanent scaffold in the local XY plane before growing
// individual twigs. A short fan has no tiers. Taller crowns get a set
// of horizontal guides spaced relative to the species' natural crown.
export function trainEspalier({ limbs, sprays, blades, ornaments }, p, clusters) {
  const strength = p.espalier / 100
  let low = Infinity,
    high = -Infinity
  for (const { c } of sprays) {
    low = Math.min(low, c.y)
    high = Math.max(high, c.y)
  }
  const span = high - low
  const gaps = span >= 0.18 ? Math.min(4, Math.round(span / 0.23)) : 0
  const spacing = gaps ? span / gaps : 0
  function guide(y) {
    if (!gaps || y <= low || y >= high) return y
    const level = (y - low) / spacing
    const i = Math.floor(level)
    // A continuous transition between shelves keeps stems crossing
    // a guide intact. Leave a little irregularity within each tier.
    const rail = low + spacing * (i + smooth((level - i - 0.4) / 0.2))
    return y + 0.94 * (rail - y)
  }

  // Store displacements until every limb, leaf and flower is accounted
  // for. Forks and segmented pads may share the same Vector3 object.
  const shifts = new Map()
  function place(point, shift) {
    if (shifts.has(point)) return shifts.get(point)
    if (!shift) {
      const { x, y, z } = point
      const t = strength * smooth(y / 0.1)
      // Fan the front and back boughs outwards without flipping a stem
      // to the opposite side as it crosses the center line.
      const lateral = 0.14 + (1.06 * z * z) / (x * x + z * z + 0.0025)
      shift = new Vector3(x * lateral, guide(y) - y, -0.91 * z).multiplyScalar(t)
    }
    shifts.set(point, shift)
    return shift
  }

  const sheaths = p.id === 'grass' || p.id === 'agave' ? new Map() : null
  for (const { points, role } of limbs) {
    if (role === 'root') {
      // A stilt root follows its joint, with a stationary foot.
      const delta = shifts.get(points[0])
      if (delta) {
        const last = points.length - 1
        for (let j = 1; j < last; j++) place(points[j], delta.clone().multiplyScalar(1 - j / last))
      }
      continue
    }
    for (const point of points) place(point)
    if (sheaths) sheaths.set(points[0], points[1])
  }
  for (const spray of sprays) {
    const { c, ry } = spray
    const shift = place(c)
    place(spray.anchor)
    const sx = 1 + strength * 0.12
    const sy = gaps ? 1 - strength * (1 - Math.min(0.8, (0.27 * spacing) / ry)) : 1
    const sz = 1 - strength * 0.82
    spray.rx *= sx
    spray.ry *= sy
    spray.rz *= sz
    // Move the flower or fruit attachment with its own trained cluster.
    // A neighboring cluster can be closer than the one it grew on.
    for (const pt of clusters.get(c) || []) {
      const delta = pt
        .clone()
        .sub(c)
        .multiply(new Vector3(sx - 1, sy - 1, sz - 1))
      place(pt, delta.add(shift))
    }
  }

  const heads = new Map()
  for (const { base, tip, side, part, rank } of blades) {
    const shift = place(base, heads.get(rank))
    heads.set(rank, shift)
    if (part === 'stem') {
      place(tip)
    } else if (part === 'leaf' && p.id !== 'lotus') {
      // Turn each blade around its attachment to preserve its span.
      // Rotate the transverse direction and sheath with it.
      const dir = tip.clone().sub(base)
      const angle = Math.atan2(dir.z, Math.abs(dir.x)) * (dir.x < 0 ? -1 : 1)
      const turn = angle * strength * 0.92
      const delta = dir.clone().applyAxisAngle(up, turn).sub(dir)
      place(tip, delta.clone().add(shift))
      side.applyAxisAngle(up, turn)
      const sheath = sheaths?.get(base)
      if (sheath) shifts.set(sheath, delta.multiplyScalar(0.12).add(shift))
    } else {
      // Lotus rims, petals and seed heads each move as one rigid unit.
      place(tip, shift)
    }
  }
  for (const { center, rank } of ornaments) heads.set(rank, place(center, heads.get(rank)))
  for (const [point, shift] of shifts) point.add(shift)
  return gaps ? gaps + 1 : 0
}

// A tier can pull a cluster away from the parent branch. Grow a
// tapered spur into that cluster so even the simplified meshes, which
// omit the fine twigs, have a physical connection to the scaffold.
export function supportClusters({ sprays, limbs }, girth, maxReach = 1) {
  for (const spray of sprays) {
    const { c, anchor, rx, ry, rz } = spray
    const offset = c.clone().sub(anchor)
    const distance = Math.hypot(offset.x / rx, offset.y / ry, offset.z / rz)
    if (distance <= 0.65) continue
    const tip = anchor.clone().addScaledVector(offset, Math.min(maxReach, 1 - 0.4 / distance))
    const radius = Math.min(0.0045, 0.06 * tip.distanceTo(anchor)) * Math.sqrt(girth / 100)
    limbs.push({ points: [anchor, tip], radius, end: radius * 0.32, role: 'branch' })
    spray.anchor = tip
  }
}
