// Bow the main scaffold before the fine twigs grow. The offset is zero
// with a vertical tangent at both ends and reaches its maximum halfway up.
// Each point moves once, including shared forks and linked cactus pads.
export function bowStems({ limbs, blades, sprays, ornaments }, { id, stembow }) {
  const basal = (blade) =>
    blade.part === 'leaf' && id !== 'lotus' && blade.base.y < 0.08 && blade.tip.y > blade.base.y
  let top = 0
  let bottom = Infinity
  for (const { role, points } of limbs) {
    if (role === 'root') continue
    for (const point of points) {
      top = Math.max(top, point.y)
      bottom = Math.min(bottom, point.y)
    }
  }
  for (const blade of blades) {
    if (blade.part !== 'stem' && !basal(blade)) continue
    top = Math.max(top, blade.tip.y)
    bottom = Math.min(bottom, blade.base.y)
  }
  bottom = Math.max(0, bottom)
  const span = top - bottom
  if (!(span > 0)) return
  const peak = (span * stembow) / 100
  const shift = (height) => {
    if (height <= bottom || height >= top) return 0
    const t = (height - bottom) / span
    return peak * (4 * t * (1 - t)) ** 2
  }
  const moved = new Map()
  function move(point, dx = shift(point.y)) {
    if (moved.has(point)) return moved.get(point)
    point.x += dx
    moved.set(point, dx)
    return dx
  }

  // Sample sparse stalks before moving any shared joints. A two-point
  // stem would otherwise remain a straight chord at every setting.
  const sheaths = id === 'agave' || id === 'grass' ? new Map() : null
  for (const limb of limbs) {
    const { role, points } = limb
    if (sheaths) sheaths.set(points[0], points[1])
    if (sheaths || points.length >= 6 || role === 'root') continue
    const path = [points[0]]
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      const n = Math.ceil((16 * Math.abs(b.y - a.y)) / span)
      for (let j = 1; j < n; j++) path.push(a.clone().lerp(b, j / n))
      path.push(b)
    }
    limb.points = path
  }
  for (const { role, points } of limbs) {
    // Prop roots start on their parent, while ordinary roots stay planted.
    if (role === 'root' && !moved.has(points[0])) continue
    for (const point of points) move(point)
  }
  for (const spray of sprays) move(spray.c, move(spray.anchor))

  // Keep an entire blossom or lotus pad together. Leaves attached to a
  // stem ride their joint. Basal blades form their own curved centerline.
  const heads = new Map()
  for (const blade of blades) {
    const { base, tip, part, rank } = blade
    const dx = move(base, heads.get(rank))
    heads.set(rank, dx)
    if (part === 'stem') move(tip)
    else if (basal(blade)) {
      const end = move(tip)
      blade.arcX = shift((base.y + tip.y) * 0.5 + blade.bow) - (dx + end) * 0.5
      // Grass and agave have a short sheath over the first 12% of each blade.
      const sheath = sheaths?.get(base)
      if (sheath) sheath.x = base.x + 0.12 * (tip.x - base.x) + blade.arcX * 4 * 0.12 * 0.88
    } else move(tip, dx)
  }
  for (const bud of ornaments) move(bud.center, heads.get(bud.rank))
}
