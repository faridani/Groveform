import { stress } from './parameters.js'

// A plane forks above its clear bole. A pōhutukawa divides close to
// the ground. Box and magnolia retain a central leader to the crown.
export function growStreetTree(kit) {
  const { p, roots, limb, fork, crown, trunk, w, kink, v, radial, offset, rand, tau, phi, mix } = kit
  const plane = p.id === 'london-plane'
  const coastal = p.id === 'pohutukawa'
  const box = p.id === 'brisbane-box'
  const divided = plane || coastal
  roots()
  const height = coastal ? 0.105 : plane ? 0.3 : 0.925
  const bend = kink * (box ? 0.008 : coastal ? 0.026 : 0.017)
  const trunkLine = Array.from({ length: 10 }, (_, i) => {
    const t = i / 9
    return radial(offset + t * 8, bend * t, t * height)
  })
  const stem = limb(trunkLine, trunk, trunk * (divided ? 0.69 : 0.05), 'trunk', 36)
  const leaders = []
  if (divided) {
    const count = Math.min(p.branches, coastal ? 5 : 4)
    for (let i = 0; i < count; i++) {
      const angle = offset + (tau * i) / count + rand(-0.18, 0.18)
      const start = stem[36 - i * 4]
      const reach = w * (coastal ? rand(0.15, 0.21) : rand(0.085, 0.14))
      const knee = radial(angle + 0.33 * kink, reach * 0.76, coastal ? rand(0.18, 0.26) : 0.44)
      const tip = radial(angle, reach, coastal ? rand(0.48, 0.55) : rand(0.59, 0.68))
      const path = limb(
        [start, mix(start, knee, 0.5).add(radial(angle + 1.48, 0.023 * kink, 0.035)), knee, tip],
        trunk * 0.59,
        trunk * 0.18,
        'branch',
        20,
      )
      leaders.push({ angle, path })
      if (coastal) {
        // A few trailing aerial roots hang from the exposed inner elbows.
        for (let j = 0; j < 4; j++) {
          const base = path[9 + j]
          const end = base.clone().add(radial(angle, rand(-0.011, 0.011), -base.y * rand(0.22, 0.78)))
          limb(
            [base, mix(base, end, 0.53).add(radial(angle + 1, 0.006)), end],
            trunk * 0.045,
            trunk * 0.008,
          )
        }
      }
    }
  }
  const lower = coastal ? 0.42 : plane ? 0.46 : box ? 0.405 : 0.247
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const leader = divided && leaders[i % leaders.length]
    const at = leader
      ? leader.path[Math.round(6 + 14 * t)]
      : stem[Math.round((box ? 10 : 8) + (box ? 26 : 28) * t)]
    const a = leader
      ? leader.angle + Math.sin(t * 8 + i * 0.37) * 0.64
      : offset + phi * i + rand(-0.19, 0.19)
    // Box is oval, magnolia is skirted and the two spreading trees
    // carry much of their foliage near the upper shoulders.
    const profile = box
      ? Math.sqrt(1 - (1.76 * t - 0.76) ** 2)
      : divided
        ? (1 - t ** 2.4) ** 0.52
        : (1 - t) ** 0.64
    const reach = w * (box ? 0.31 : 0.355) * profile * rand(0.87, 1.07)
    const h = lower + (0.919 - lower) * t + rand(-0.036, 0.036) * (1 - t)
    const end = radial(a, reach, h)
    const elbow = mix(at, end, 0.61).add(
      radial(a + Math.PI / 2, w * kink * rand(-0.041, 0.041), box ? 0.015 : -0.038),
    )
    const r = trunk * (divided ? 0.345 : 0.44) * (1 - 0.71 * t)
    const branch = fork(at, elbow, r, r * 0.42, coastal ? 0.044 : 0.016, 5, divided ? 0.064 : 0.026)
    const split = box ? 3 : 4
    for (let j = 0; j < split; j++) {
      const dir = a + j * phi
      const c = end.clone().add(radial(dir, j ? w * rand(0.061, 0.122) : 0, j ? rand(-0.066, 0.052) : 0))
      const rx = w * (box ? 0.167 : 0.151) * rand(0.8, 1.09) * (1 - (divided ? 0.11 : 0.34) * t)
      const ry = (coastal ? 0.095 : box ? 0.126 : 0.112) * rand(0.78, 1.11)
      c.y = Math.min(1 - ry, c.y)
      const anchor = c.clone().add(radial(dir, -0.24 * rx, -0.32 * ry))
      fork(branch[j ? 5 + j : 10], anchor, r * (j ? 0.42 : 0.61), 0.0015, rand(-0.022, 0.032), 4, 0.049)
      const rz = rx * rand(0.83, 1.06)
      crown(c, rx, ry, rz, dir, rand(0.82, 1.2), anchor)
      // Cluster spread scales the leaves around these permanent shoots.
      growSites(kit, { c, rx, ry, rz, angle: dir, anchor }, coastal ? 4 : box ? 3 : 1)
    }
  }
}

// Keep each site on a real shoot. Changing season, bloom density or
// health only changes what grows at its tip, never the woody structure.
function growSites(
  { p, form, fullness, limb, radial, v, ornaments, cluster, decoration, phi },
  spray,
  count,
) {
  const { c, rx, ry, rz, anchor, angle } = spray
  const stage = form.stages[p.season]
  const plane = p.id === 'london-plane'
  const retained =
    plane && p.season === 'Winter' ? (p.fullness / 100) * (1 - 0.48 * stress(p)) : fullness
  for (let k = 0; k < count; k++) {
    const dir = angle + k * phi + decoration(-0.37, 0.37)
    const lift = plane ? decoration(-0.84, -0.48) : decoration(0.24, 0.91)
    const span = Math.sqrt(1 - lift * lift)
    const center = c.clone().add(v(Math.cos(dir) * rx * span, ry * lift, Math.sin(dir) * rz * span))
    limb([anchor, center], 0.00135 * Math.sqrt(p.girth / 100), 0.00037)
    const { density, rank } = cluster()
    const size = decoration(0.78, 1.24) * Math.sqrt(p.size / 100)
    const shade = decoration(0.8, 1.22)
    if (!stage || density >= retained * stage.density) continue
    const r = size * stage.size
    ornaments.push({
      street: stage.kind,
      center,
      axis: radial(dir, plane ? 0.12 : span, plane ? -1 : lift + 0.4).normalize(),
      radii: v(r, r, r),
      tint: stage.color,
      rank: 0.01 + rank * 0.56,
      shade,
    })
  }
}
