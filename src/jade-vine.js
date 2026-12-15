import { Color, Vector3 } from 'three'
import { leafTint } from './condition.js'

const tau = Math.PI * 2

// A trained jade vine twists several woody stems into one bole, then throws
// arching liana shoots through a trifoliate canopy. The hero trait hangs
// below the shoots: pseudoracemes far longer than wisteria's, carrying
// spaced claw-shaped turquoise flowers rather than dense violet florets.
// Supporting wood uses the branch stream, so changing season, thinning the
// chains or recoloring them never moves a stem.
export function growJadeVine({
  p,
  form,
  w,
  kink,
  v,
  radial,
  mix,
  offset,
  phi,
  trunk,
  roots,
  limb,
  fork,
  crown,
  rand,
  decoration: d,
  cluster,
  leaf,
  fullness,
  ornaments,
}) {
  roots()
  const axis = []
  for (let i = 0; i <= 40; i++) {
    const t = i / 40
    axis.push(radial(offset + t * 6.2, Math.sin(t * Math.PI) * 0.052 * kink, 0.76 * t))
  }
  limb(axis, trunk * 0.72, trunk * 0.13, 'trunk')
  for (let i = 0; i < 3; i++) {
    const vine = axis.map((pt, j) => {
      const t = j / 40
      const angle = offset + (tau * i) / 3 + 13.5 * t * kink
      return pt.clone().add(radial(angle, trunk * (1.08 - 0.86 * t)))
    })
    limb(vine, trunk * 0.5, trunk * 0.12)
  }

  // One hanging chain. Spring carries the full turquoise display, summer a
  // shorter late flush, and autumn and winter only mint bud chains waiting
  // under the evergreen leaves. The stalk blade and every flower share one
  // rank, so density, scale and shedding treat the chain as a unit.
  function chain(origin, angle, secondary) {
    const group = cluster()
    const spring = p.season === 'Spring',
      summer = p.season === 'Summer'
    group.density *=
      (spring ? 0.82 : summer ? 1.22 : p.season === 'Autumn' ? 1.05 : 1.38) * (secondary ? 1.42 : 1)
    const reach = spring
      ? d(0.36, 0.52)
      : summer
        ? d(0.27, 0.41)
        : p.season === 'Autumn'
          ? d(0.15, 0.23)
          : d(0.11, 0.18)
    const length = Math.min(reach * (secondary ? 0.82 : 1), origin.y - 0.07)
    const drift = d(-0.045, 0.045)
    const twist = d(0, tau)
    if (length < 0.09) return
    leaf(origin, angle, drift, -length, 0.005, 0, 0.8, form.stalk, group)
    const count = Math.max(6, Math.round(length * (spring || summer ? 46 : 52)))
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count
      const dir = angle + twist + phi * k
      const center = origin.clone().add(radial(angle, t * drift, -length * t))
      const bud = !(spring || summer) || t > (spring ? 0.84 : 0.72)
      const size = d(0.85, 1.14) * (1.06 - 0.34 * t)
      const tint =
        p.accent || (bud ? '#9fe8c9' : t < 0.3 ? '#17b3a2' : t < 0.65 ? form.petal : '#63dcc0')
      const shade = d(0.82, 1.16)
      if (group.density >= fullness) continue
      ornaments.push({
        center,
        stage: bud ? 'bud' : 'claw',
        rank: group.rank,
        shade,
        tint,
        axis: radial(dir, 0.58, -1).normalize(),
        radii: bud
          ? v(0.0105 * size, 0.019 * size, 0.0105 * size)
          : v(0.016 * size, 0.027 * size, 0.013 * size),
      })
    }
  }

  // Pollinated flowers set a fleshy oblong pod with a curled beak. Pods are
  // rare in cultivation, so only a few sites carry one, from summer on.
  function pod(origin, angle) {
    const group = cluster()
    group.density *= 1.9
    const size = d(0.85, 1.15)
    const turn = d(-0.35, 0.35)
    const shade = d(0.82, 1.1)
    if (p.season !== 'Summer' && p.season !== 'Autumn') return
    if (group.density >= fullness) return
    ornaments.push({
      center: origin,
      stage: 'pod',
      rank: group.rank,
      shade,
      tint: p.accent || form.pod,
      axis: radial(angle + turn, 0.3, -1).normalize(),
      radii: v(0.027 * size, 0.062 * size, 0.027 * size),
    })
  }

  for (let i = 0; i < p.branches; i++) {
    const level = i / (p.branches - 1)
    const a = offset + phi * i + rand(-0.18, 0.18)
    const start = axis[Math.floor(16 + 22 * level)]
    const reach = w * (0.06 + 0.36 * (1 - level) ** 0.6) * rand(0.91, 1.06)
    const height = 0.6 + 0.33 * level + rand(-0.035, 0.02)
    const end = radial(a, reach, height)
    // The shoot arches up, then droops at the tip like a searching liana.
    const elbow = mix(start, end, 0.55).add(radial(a + Math.PI / 2, rand(-0.06, 0.06) * kink, 0.11))
    const r = trunk * (0.5 - level * 0.28)
    const arm = fork(start, elbow, r, r * 0.45, 0.03, 6, 0.05)
    const extension = fork(arm[12], end.clone().add(v(0, -0.055, 0)), r * 0.45, 0.0014, -0.02, 4, 0.05)
    // A curling tendril tip keeps searching past the canopy edge.
    const curl = Array.from({ length: 9 }, (_, j) => {
      const t = j / 8
      return end
        .clone()
        .add(
          radial(
            a + t * 4.4 * kink,
            0.035 * (1 - t * 0.55),
            -0.055 - 0.05 * t + 0.018 * Math.sin(t * 5),
          ),
        )
    })
    limb([extension.at(-1), ...curl], 0.0022, 0.0007)
    for (let j = 0; j < 3; j++) {
      const side = a + phi * j
      const anchor = end.clone().add(radial(side, j ? w * rand(0.04, 0.105) : 0, rand(-0.03, 0.035)))
      const path = fork(arm[12 - j * 2], anchor, r * 0.42, 0.0014, 0.045, 5, 0.045)
      const center = anchor.clone().add(v(0, 0.055, 0))
      const volume = w * rand(0.1, 0.145)
      crown(center, volume, rand(0.06, 0.085), volume * 0.88, side, rand(0.79, 1.24), anchor)
      chain(anchor, side, false)
      if (j < 2) chain(path[6], side + phi, true)
      if (j < 2) pod(anchor, side)
    }
  }
}

function colors(p, { tint, shade, rank }) {
  const pigment = (hex) => leafTint(new Color(hex).multiplyScalar(shade), p, rank)
  const main = pigment(tint)
  return {
    main,
    pale: main.clone().lerp(new Color('#eafff2'), 0.45),
    deep: main.clone().multiplyScalar(0.66),
    stalk: pigment('#5d9c63'),
  }
}

// Sweep flattened rings along a centerline that hooks sideways, so each
// flower reads as a beak or claw rather than a bell or a bead. Rows give
// distance along the axis, sideways bend, ring radius and color.
export function jadeVineMesh(buf, p, head, poly, detailed) {
  const { center, axis, rank, stage } = head
  const { main, pale, deep, stalk } = colors(p, head)
  const sides = detailed ? 14 : poly ? 7 : 10
  const out = new Vector3(1, 0, 0).projectOnPlane(axis).normalize()
  const across = axis.clone().cross(out)
  const length = head.radii.y * (stage === 'pod' ? 1.7 : 1.95)
  const profile =
    stage === 'pod'
      ? [
          [0, 0, 0.24, stalk],
          [0.1, 0.02, 0.62, main],
          [0.38, 0.08, 1, main],
          [0.72, 0.2, 0.88, pale],
          [0.93, 0.42, 0.42, main],
          [1, 0.72, 0.08, deep],
        ]
      : stage === 'bud'
        ? [
            [0, 0, 0.3, stalk],
            [0.16, 0.03, 0.78, main],
            [0.48, 0.16, 1, pale],
            [0.8, 0.42, 0.66, main],
            [1, 0.78, 0.1, deep],
          ]
        : [
            [0, 0, 0.32, stalk],
            [0.14, 0.04, 0.85, deep],
            [0.38, 0.2, 1, main],
            [0.64, 0.52, 0.82, pale],
            [0.86, 0.95, 0.5, main],
            [1, 1.38, 0.09, deep],
          ]
  const start = buf.n
  for (const [j, [h, bend, r, color]] of profile.entries()) {
    const centerline = center
      .clone()
      .addScaledVector(axis, h * length)
      .addScaledVector(out, bend * head.radii.x)
    for (let i = 0; i < sides; i++) {
      const theta = (tau * i) / sides
      const pos = centerline
        .clone()
        .addScaledVector(out, Math.cos(theta) * r * head.radii.x)
        .addScaledVector(across, Math.sin(theta) * r * head.radii.z)
      const pigment = color.clone().multiplyScalar(0.92 + 0.14 * Math.cos(theta))
      buf.point(pos, 0.56 + 0.05 * Math.cos(theta), 0.43 + 0.15 * h, pigment, center, rank)
      if (!j) continue
      const a = start + (j - 1) * sides + i,
        b = start + (j - 1) * sides + ((i + 1) % sides)
      buf.face(a, b, a + sides)
      buf.face(b, b + sides, a + sides)
    }
  }
  const last = buf.n - sides
  for (let i = 1; i < sides - 1; i++) {
    buf.face(start, start + i + 1, start + i)
    buf.face(last, last + i, last + i + 1)
  }
}

export function drawJadeVine(p, head) {
  const { center, axis, stage } = head
  const { main, pale, deep, stalk } = colors(p, head)
  const hex = (c, m = 1) => '#' + c.clone().multiplyScalar(m).getHexString()
  const path = (d, c, m) => `<path d="${d}" fill="${hex(c, m)}"/>`
  const angle = (Math.atan2(-axis.x, -axis.y) * 180) / Math.PI
  const y = (head.radii.y * 1000 * Math.hypot(axis.x, axis.y)) / 176
  const transform = `translate(${Math.round(center.x * 1000)} ${Math.round(-center.y * 1000)}) rotate(${angle.toFixed(2)}) scale(${head.radii.x * 20} ${y})`
  let art = path('M-3,0H3L4,34H-4Z', stalk)
  if (stage === 'pod') {
    art += path(
      'M0,26C-34,44 -36,118 -8,156C4,172 26,178 38,168C20,164 12,150 16,128C22,88 20,44 0,26Z',
      main,
    )
    art += path('M-14,52Q-24,104 -6,146Q-16,100 -4,58Z', pale)
  } else if (stage === 'bud') {
    art += path(
      'M0,24C-26,44 -28,104 2,140C16,156 34,162 46,154C28,146 20,128 22,96C24,58 16,34 0,24Z',
      main,
    )
    art += path('M-10,50Q-16,96 2,128Q-8,88 0,54Z', pale)
  } else {
    // A hooked beak: the belly swells, then the tip curls back upward.
    art += path(
      'M-2,22C-30,40 -34,96 -12,132C2,154 30,164 52,150C34,146 24,132 26,108C28,72 18,36 -2,22Z',
      main,
    )
    art += path('M-16,52Q-22,102 -2,134Q-12,92 -4,56Z', pale)
    art += path('M26,108C28,72 18,36 -2,22C10,44 14,78 12,112Z', deep)
  }
  return { pivot: center, art: `<g transform="${transform}">${art}</g>` }
}
