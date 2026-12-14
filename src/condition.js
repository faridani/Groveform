import { Color } from 'three'
import { tintStops } from './catalog.js'
import { defaultGradientColor, stress } from './parameters.js'

// Young specimens keep the requested height, with more slender stems and
// a narrower, less branched crown. This never rewrites the user's sliders.
export function growthStage(p) {
  const stage = (p.maturity ?? 100) / 100
  if (stage === 1) return p
  return {
    ...p,
    branches: Math.max(3, Math.round(p.branches * (0.32 + 0.68 * stage))),
    girth: p.girth * (0.42 + 0.58 * stage),
    width: p.width * (0.54 + 0.46 * stage),
    twist: p.twist * (0.63 + 0.37 * stage),
    size: p.size * (0.69 + 0.31 * stage),
    bloom: (p.bloom ?? 100) * Math.min(1, stage * 1.85),
  }
}

// Assign a rotation to each joint before moving anything. Shared points
// on a fork turn once, and each flower or seed head turns as a rigid unit.
// Positive angles follow the growth generator's convention from +X to +Z.
function spiralGrowth(plant, degrees, id) {
  // Each agave or fountain grass blade has a short sheath growing
  // along its base. Other species attach their leaves to stem tips.
  const sheaths = id === 'agave' || id === 'grass' ? new Map() : null
  const turn = new Map()
  const heads = new Map()
  const basalTurns = new Map()
  function angle(y) {
    const t = Math.min(1, Math.max(0, y))
    return ((degrees * Math.PI) / 180) * t * t * (3 - 2 * t)
  }
  function mark(point, rotation = angle(point.y)) {
    if (!turn.has(point)) turn.set(point, rotation)
    return turn.get(point)
  }
  function rotate(point, rotation) {
    if (!rotation) return
    const { x, z } = point
    const c = Math.cos(rotation),
      s = Math.sin(rotation)
    point.x = x * c - z * s
    point.z = x * s + z * c
  }

  for (const { role, points } of plant.limbs) {
    // Ordinary roots stay fixed. Stilt roots share their upper joint
    // with an already marked bough, and turn less toward the ground.
    if (role === 'root' && !turn.has(points[0])) continue
    for (const point of points) mark(point)
    if (sheaths) sheaths.set(points[0], points[1])
  }
  for (const spray of plant.sprays) {
    spray.angle += mark(spray.c)
    mark(spray.anchor)
  }
  for (const { base, tip, side, part, rank } of plant.blades) {
    const a = mark(base, heads.get(rank))
    heads.set(rank, a)
    // Basal leaves have no stem to carry them around the axis. Fan their
    // tips by height about the attachment, preserving blade length.
    // A segmented leaf such as a lotus pad needs one turn for its whole rim.
    let fan = 0
    if (part === 'leaf' && base.y < 0.08) {
      fan = basalTurns.get(rank) ?? (tip.y > base.y ? (angle(tip.y) - a) * (1 - base.y / 0.08) : 0)
      basalTurns.set(rank, fan)
    }
    if (fan && !turn.has(tip)) {
      rotate(tip.sub(base), fan)
      tip.add(base)
      const sheath = sheaths?.get(base)
      if (sheath) {
        rotate(sheath.sub(base), fan)
        sheath.add(base)
        turn.set(sheath, a)
      }
    }
    // Each cactus pad is a stem segment. Its tip is the next pad's joint.
    mark(tip, id === 'prickly-pear' ? angle(tip.y) : a)
    rotate(side, a + fan)
  }
  for (const { center, axis, rank } of plant.ornaments) {
    const a = mark(center, heads.get(rank))
    heads.set(rank, a)
    if (axis) rotate(axis, a)
  }
  for (const [point, rotation] of turn) rotate(point, rotation)
}

// Shape the branch framework before detailed shoots grow. The high-detail
// and simplified models then share a silhouette, and individual leaves
// still grow at their usual size inside the reshaped crown.
export function shapeCrown(plant, { id, taper = 0, balance = 0, spiral = 0 }) {
  if (spiral) spiralGrowth(plant, spiral, id)
  if (!taper && !balance) return
  const amount = (0.72 * Math.abs(taper)) / 100
  function ramp(t) {
    const x = Math.max(0, Math.min(1, t))
    return x * x * (3 - 2 * x)
  }
  function compression(y) {
    const upper = ramp((y - 0.31) / 0.59)
    // Ease only at soil level so even the lowest conifer tier narrows.
    return amount * (taper > 0 ? upper : (1 - upper) * ramp(y / 0.045))
  }

  // Favor one side by shortening the opposite side along the local X
  // axis. Ease in above the soil so stem bases stay rooted.
  function shorten(x, y) {
    if (x * balance >= 0) return x
    return x * (1 - ((0.82 * Math.abs(balance)) / 100) * ramp(y / 0.12))
  }

  // A point may be the end of one stem, the start of the next and a
  // flower's attachment. Remember its displacement and apply it only once.
  const shifts = new Map()
  function place(point, delta) {
    if (shifts.has(point)) return shifts.get(point)
    if (!delta) {
      delta = point.clone().setY(0).multiplyScalar(-compression(point.y))
      if (balance) delta.x = shorten(point.x + delta.x, point.y) - point.x
    }
    shifts.set(point, delta)
    point.add(delta)
    return delta
  }
  for (const limb of plant.limbs) {
    if (limb.role === 'root') {
      // A stilt root follows its parent bough at the joint, fading the
      // displacement to zero at the soil. Ordinary roots stay fixed.
      const shift = shifts.get(limb.points[0])
      if (shift) {
        const end = limb.points.length - 1
        for (let j = 1; j < end; j++) place(limb.points[j], shift.clone().multiplyScalar(1 - j / end))
      }
      continue
    }
    for (const pt of limb.points) place(pt)
  }
  for (const spray of plant.sprays) {
    const scale = 1 - compression(spray.c.y)
    // Balance moves each spray with its branch but keeps the cluster
    // round. Only taper scales its radii, even at maximum imbalance.
    place(spray.c)
    place(spray.anchor)
    spray.rx *= scale
    spray.rz *= scale
  }
  // Keep each flower intact. Petals, pollen and hanging clusters move
  // with their shared base while the fan of leaves changes its reach.
  const heads = new Map()
  for (const blade of plant.blades) {
    if (blade.part === 'leaf' || blade.part === 'stem') {
      place(blade.base)
      place(blade.tip)
    } else {
      const delta = place(blade.base, heads.get(blade.rank))
      heads.set(blade.rank, delta)
      place(blade.tip, delta)
    }
  }
  for (const bud of plant.ornaments) place(bud.center, heads.get(bud.rank))
}

function dressFlowers(plant, p) {
  const scale = (p.bloomsize ?? 100) / 100
  const density = (p.bloom ?? 100) / 100
  if (scale === 1 && density === 1 && !p.accent) return
  const anchors = new Map()
  plant.blades = plant.blades.filter((blade) => {
    if (blade.part === 'leaf' || blade.part === 'stem') return true
    // A flower head shares a rank across its petals, pollen and seeds.
    if (!showBloom(blade.rank, density)) return false
    if (!anchors.has(blade.rank)) anchors.set(blade.rank, blade.base)
    if (p.accent && blade.part !== 'pollen') blade.part = p.accent
    if (scale !== 1) {
      blade.tip = blade.base.clone().lerp(blade.tip, scale)
      blade.side = blade.side.clone().multiplyScalar(scale)
      blade.bow *= scale
    }
    return true
  })
  plant.ornaments = plant.ornaments.filter((bud) => {
    if (!showBloom(bud.rank, density)) return false
    const anchor = anchors.get(bud.rank)
    if (scale !== 1) {
      if (anchor) bud.center = anchor.clone().lerp(bud.center, scale)
      bud.radii.multiplyScalar(scale)
    }
    if (p.accent && !anchor) bud.tint = p.accent
    return true
  })
}

export function showBloom(rank, density) {
  const random = Math.sin(rank * 716.781) * 1387.49
  return random - Math.floor(random) < density
}

// Deform in growth space. Segments often share endpoints, including points
// used as leaf origins. Moving a shared point twice tears a shoot apart.
export function shapeGrowth(plant, p) {
  dressFlowers(plant, p)
  const breadth = (p.leafwidth ?? 100) / 100
  if (breadth !== 1) {
    for (const blade of plant.blades) {
      if (blade.part === 'leaf') blade.side = blade.side.clone().multiplyScalar(breadth)
    }
    // Simplified crowns stand in for groups of leaves. Distribute the change
    // in area over both horizontal axes after generating the woody shoots.
    const radius = Math.sqrt(breadth)
    for (const spray of plant.sprays) {
      spray.rx *= radius
      spray.rz *= radius
    }
  }
  const lift = (p.lift || 0) / 100
  const strain = stress(p)
  const slope = Math.tan(((p.lean || 0) * Math.PI) / 180)
  const droop = (p.droop || 0) / 100
  if (!slope && !droop && !strain && !lift) return plant
  const moved = new Set()
  function move(point) {
    if ((!slope && !droop && !lift) || moved.has(point)) return
    moved.add(point)
    const h = Math.max(point.y, 0)
    const spread = Math.min(1, (Math.hypot(point.x, point.z) * 1.9) / Math.max(0.45, p.width))
    point.y += lift * h * Math.max(0, 1 - h) - droop * spread * spread * Math.min(0.32, h * 0.68)
    point.x += slope * h * (0.7 + 0.3 * h)
  }
  for (const limb of plant.limbs) for (const vertex of limb.points) move(vertex)
  for (const spray of plant.sprays) move(spray.c)
  for (const decoration of plant.ornaments) move(decoration.center)
  for (const blade of plant.blades) {
    move(blade.base)
    move(blade.tip)
    const wilt = Math.min(1, strain * (0.58 + 0.42 * blade.rank) + droop * 0.65)
    if (!wilt || blade.part === 'stem') continue
    const length = blade.tip.distanceTo(blade.base)
    const tip = blade.tip.clone()
    const delta = tip.clone().sub(blade.base)
    // Bend a lamina around its attachment and preserve the blade length.
    // A near-vertical blade needs a lateral direction to fold along.
    if (Math.hypot(delta.x, delta.z) < 0.001 * length) {
      delta.x += wilt * length * Math.cos(blade.rank * 31) * 0.3
      delta.z += wilt * length * Math.sin(blade.rank * 31) * 0.3
    }
    delta.y -= length * wilt * (blade.part === 'leaf' ? 1.04 : 0.48)
    tip.copy(blade.base).add(delta.setLength(length))
    tip.y = Math.max(0.001, tip.y)
    blade.tip = tip
    blade.bow = blade.bow * (1 - 0.56 * wilt) + 0.043 * wilt * length
  }
  return plant
}

// A spatial wave lets nearby leaves turn together. Start in the upper
// crown with a seeded phase for mottling across and through the plant.
// Running the transition backwards retraces the same colors in reverse.
function seasonSweep(p) {
  const stops = tintStops(p)
  const forward = p.seasontint > 0
  const from = new Color(stops[forward ? 1 : 0].color)
  const to = new Color(stops[forward ? 2 : 1].color)
  const progress = forward ? p.seasontint / 100 : 1 + p.seasontint / 100
  const phase = p.seed * 0.127
  return (base, tip, level) => {
    if (progress === 0) return from.clone()
    if (progress === 1) return to.clone()
    const x = tip ? 0.25 * base.x + 0.75 * tip.x : base.x
    const z = tip ? 0.25 * base.z + 0.75 * tip.z : base.z
    const center =
      0.5 +
      0.35 * (0.5 - level) +
      0.145 * Math.sin(12 * x + 6 * z + phase) +
      0.095 * Math.cos(17 * z - 9 * x + phase * 1.9) +
      0.05 * Math.sin(39 * x + 53 * level - 33 * z)
    const start = Math.min(0.66, Math.max(0, center - 0.17))
    const t = Math.min(1, Math.max(0, (progress - start) / 0.34))
    // A little overall tint keeps both ends of the slider responsive.
    return from.clone().lerp(to, 0.12 * progress + 0.88 * t * t * (3 - 2 * t))
  }
}

// Use the resting height of the foliage, excluding exposed trunks and flowers.
// All detail levels of a tree share the same crown centers. A fern or grass
// instead samples each blade toward its tip, since many share a low base.
export function foliagePalette(p, { sprays, blades }) {
  const leaf = new Color(p.color)
  const sweep = p.seasontint ? seasonSweep(p) : null
  if (!p.gradient && !sweep) return () => leaf.clone()
  const second = new Color(p.gradientcolor ?? defaultGradientColor)
  const strength = Math.abs(p.gradient ?? 0) / 100
  // A lotus pad is a ring of triangles with one shared attachment.
  const level = (base, tip) => (tip && p.id !== 'lotus' ? base.y + 0.75 * (tip.y - base.y) : base.y)
  let bottom = Infinity,
    top = -Infinity
  function include(y) {
    bottom = Math.min(bottom, y)
    top = Math.max(top, y)
  }
  if (sprays.length) {
    for (const spray of sprays) include(spray.c.y)
  } else {
    for (const { part, base, tip } of blades)
      if (part === 'leaf' || p.id === 'prickly-pear') include(level(base, tip))
  }
  // Blend in linear color space before applying shade, stress and markings.
  // A lone leaf or a perfectly flat canopy takes the midpoint of the ramp.
  return (base, tip) => {
    const t = top > bottom ? Math.max(0, Math.min(1, (level(base, tip) - bottom) / (top - bottom))) : 0.5
    const fade = t * t * (3 - 2 * t)
    const color = sweep ? sweep(base, p.id === 'lotus' ? null : tip, t) : leaf.clone()
    return strength ? color.lerp(second, strength * (p.gradient > 0 ? fade : 1 - fade)) : color
  }
}

// Color and coverage vary deterministically without consuming the growth
// random stream. A sick plant has more muted cream markings.
const cream = new Color('#fff1b7')
export function variegation(p, rank) {
  if (!p.variegation) return 0
  const hash = Math.sin(rank * 378.7 + p.seed * 0.023) * 17491.13
  const patch = hash - Math.floor(hash)
  return (p.variegation / 100) * (0.36 + 0.64 * patch) * (1 - 0.4 * stress(p))
}

export function creamTint(color, amount) {
  if (!amount) return color
  return color.lerp(cream, Math.min(1, amount))
}

const yellow = new Color('#d7b647')
const russet = new Color('#91502a')
const dry = new Color('#a88958')
// The same deterministic discoloration drives vector fills, surface colors
// and game exports. The editor's original color remains available on recovery.
export function leafTint(color, p, rank) {
  const strain = stress(p)
  if (!strain && !p.variation) return color
  const hash = Math.sin(541.7 * rank + p.seed * 0.103) * 43758.5453
  const patch = hash - Math.floor(hash)
  if (p.variation) {
    const spread = p.variation / 100
    color.offsetHSL((patch - 0.5) * 0.25 * spread, (rank - 0.4) * 0.32 * spread, 0)
    color.multiplyScalar(1 + spread * (0.52 * rank - 0.21))
  }
  if (strain) {
    const light = Math.max(0.26, Math.min(1.35, Math.sqrt(Math.max(color.r, color.g, color.b)) * 1.55))
    const stain = patch < 0.35 ? russet : patch < 0.77 ? yellow : dry
    const severity = strain * (patch < 0.12 ? 0.13 : 0.49 + 0.43 * rank)
    color.lerp(stain.clone().multiplyScalar(light), severity)
  }
  return color
}
