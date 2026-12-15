import { showBloom } from './condition.js'

// Hāpuʻu habit. A single fibrous trunk, rough with old stipe bases,
// carries a crown of huge arching bipinnate fronds. New fronds rise
// from the crown as golden pulu-covered fiddleheads; there are no
// flowers, only spores beneath the leaflets, so the crown stays
// green all year and spring only flushes brighter growth.
export function growHapuu({
  p,
  form,
  w,
  trunk,
  limb,
  rand,
  kink,
  offset,
  phi,
  tau,
  v,
  radial,
  blade,
  cluster,
  ornaments,
}) {
  const crownY = 0.56
  const pinnaScale = Math.sqrt(p.size / 100)
  const lean = v(rand(-0.016, 0.016), 0, rand(-0.012, 0.012)).multiplyScalar(kink)
  const stem = limb(
    Array.from({ length: 21 }, (_, i) => {
      const t = i / 20
      return v(0, t * crownY, 0).addScaledVector(lean, Math.sin(t * 1.9))
    }),
    trunk,
    trunk * 0.82,
    'trunk',
  )
  // Old stipe bases stub out of the trunk in a slow spiral, thicker
  // and longer near the crown where the fronds recently fell.
  for (let i = 0; i < 46; i++) {
    const t = (i + 0.5) / 46
    const a = offset + i * phi
    const at = stem[Math.round(t * 20)].clone().add(radial(a, trunk * (0.72 - 0.1 * t)))
    const tip = at.clone().add(radial(a, 0.01 + 0.018 * t, 0.024 + 0.026 * t))
    limb([at, tip], trunk * (0.27 + 0.15 * t), trunk * 0.2)
  }
  const crown = stem[20].clone()
  // The woolly pulu mound at the heart of the crown.
  ornaments.push({
    center: crown.clone().add(v(0, 0.012, 0)),
    radii: v(trunk * 1.5, trunk * 0.95, trunk * 1.5),
    tint: '#dda843',
    rank: 0.97,
    shade: 0.95,
  })

  const stage = form.stages[p.season]
  const flush = p.season === 'Spring' ? 1.14 : p.season === 'Winter' ? 0.94 : 1
  for (let i = 0; i < p.branches; i++) {
    const t = p.branches > 1 ? i / (p.branches - 1) : 0.5
    const a = offset + phi * i + rand(-0.14, 0.14)
    // Older fronds spread low and droop; younger ones stand up.
    const length = w * rand(0.45, 0.53) * (1 - 0.3 * t)
    const rise = 0.2 + 0.78 * t
    const droop = 0.5 - 0.44 * t
    const start = crown.clone().add(radial(a, trunk * 0.55, -0.018 + 0.03 * t))
    const points = Array.from({ length: 25 }, (_, k) => {
      const s = k / 24
      const y = start.y + length * (rise * Math.sin(s * 1.95) * (1 - s * 0.42) - droop * s ** 2.2)
      return start.clone().add(radial(a, length * s, y - start.y))
    })
    limb(points, trunk * 0.3, 0.0011, 'spike')
    const group = cluster()
    // Keep the mature crown leafy at the preset fullness. Thinning drops
    // pinnae on a whole frond together, leaving its old stipe exposed.
    group.density *= 0.82
    const pairs = 15
    for (let k = 0; k < pairs; k++) {
      const s = 0.16 + (0.81 * k) / (pairs - 1)
      const at = points[Math.round(s * 24)]
      const span =
        pinnaScale * length * 0.3 * Math.sin(Math.PI * (0.12 + 0.78 * s)) ** 0.7 * rand(0.88, 1.08)
      for (const sign of [-1, 1]) {
        const dir = a + sign * rand(0.82, 1.02)
        const tip = at.clone().add(radial(dir, span, span * (0.16 - 0.34 * s) + rand(-0.008, 0.008)))
        const side = radial(dir + tau / 4, span * 0.21)
        blade(at, tip, side, -span * 0.07, rand(0.72, 1.18) * flush * (0.82 + 0.3 * t), 'leaf', group)
      }
    }
    // A short terminal pinna finishes the frond tip.
    const tipAt = points[23]
    blade(
      tipAt,
      points[24].clone().add(radial(a, length * 0.07, -length * 0.02)),
      radial(a + tau / 4, length * 0.035),
      -length * 0.012,
      rand(0.8, 1.15) * flush,
      'leaf',
      group,
    )
  }

  // Fiddleheads uncoil from the crown heart, each a stalk curling
  // into a spiral knob of golden pulu. Spring flushes the most.
  for (let i = 0; i < 6; i++) {
    const { density, rank } = cluster()
    const a = offset + phi * i + rand(-0.3, 0.3)
    const height = rand(0.13, 0.21) * (p.season === 'Spring' ? 1.12 : 0.92)
    const base = crown.clone().add(radial(a, trunk * 0.4, 0.01))
    const curl = base.clone().add(radial(a, height * 0.34, height))
    const points = []
    for (let k = 0; k <= 10; k++) {
      const s = k / 10
      points.push(
        base
          .clone()
          .add(radial(a, height * 0.34 * s * s, height * s))
          .add(radial(a + tau / 4, Math.sin(s * 3.1) * 0.008 * kink)),
      )
    }
    const radius = stage.size * rand(0.85, 1.2) * pinnaScale
    const shade = rand(0.9, 1.18)
    const release = 0.81 + rank * 0.14
    // Hide the coiled stalk together with its tip. Sample geometry first so
    // thinning one curl cannot redistribute the remaining fiddleheads.
    if (density >= stage.density || !showBloom(release, (p.bloom ?? 100) / 100)) continue
    const knob = radius * ((p.bloomsize ?? 100) / 100)
    for (let k = 1; k <= 12; k++) {
      const s = k / 12
      const turn = s * tau * 1.35
      const r = knob * 1.7 * (1 - 0.62 * s)
      points.push(
        curl.clone().add(radial(a, Math.sin(turn) * r, knob * 1.7 - Math.cos(turn) * r - knob * 0.4)),
      )
    }
    limb(points, trunk * 0.22, trunk * 0.13, 'spike')
    ornaments.push({
      center: curl.clone().add(v(0, knob * 1.25, 0)),
      radii: v(radius, radius * 1.08, radius),
      tint: stage.color,
      rank: release,
      shade,
    })
  }
}
