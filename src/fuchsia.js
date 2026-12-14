import { Color, Vector3 } from 'three'
import { leafTint } from './condition.js'

// Opposite leaves turn a quarter turn at each node. The outer nodes carry
// the pendent flowers. All seasons reuse the same canes and attachment sites.
export function growFuchsia({
  p,
  form,
  w,
  kink,
  trunk,
  rand,
  offset,
  phi,
  radial,
  mix,
  limb,
  leaf,
  leafSize,
  cluster,
  decoration,
  fullness,
  ornaments,
  v,
}) {
  function pendant(center, a, outer) {
    const group = cluster()
    const size = decoration(0.86, 1.12) * (outer ? 1 : 0.85)
    const shade = decoration(0.83, 1.21)
    const turn = decoration(-0.4, 0.4)
    const open = decoration() >= 0.13
    const stage = p.season === 'Autumn' ? 'berry' : p.season === 'Spring' || !open ? 'bud' : 'flower'
    if (p.season === 'Winter' || group.density >= fullness * (stage === 'berry' ? 0.76 : 1)) return
    const radius = size * 0.051
    const length = size * (stage === 'flower' ? 0.179 : stage === 'bud' ? 0.123 : 0.091)
    ornaments.push({
      center,
      stage,
      shade,
      rank: group.rank,
      tint: stage === 'berry' ? form.berry : form.petal,
      axis: radial(a + turn, outer ? 0.28 : 0.41, -1).normalize(),
      radii: v(radius, length, radius),
    })
  }

  function dress(line, angle, main) {
    for (let j = main ? 4 : 2; j < line.length; j += 2) {
      const t = j / (line.length - 1)
      const direction = angle + (j * Math.PI) / 4 + rand(-0.21, 0.21)
      for (const side of [0, Math.PI]) {
        const span = leafSize * rand(0.84, 1.16) * (1.08 - 0.27 * t)
        leaf(
          line[j],
          direction + side,
          span,
          span * rand(-0.24, 0.48),
          span * 0.31,
          span * 0.16,
          (0.7 + 0.4 * t) * rand(0.75, 1.22),
        )
      }
    }
    pendant(line.at(-1), angle, true)
    if (main) pendant(line.at(-5), angle + 1.5, false)
  }

  for (let i = 0; i < p.branches; i++) {
    const a = offset + i * phi
    const t = i / (p.branches - 1)
    const reach = w * (0.075 + 0.3 * Math.sqrt(1 - t)) * rand(0.88, 1.06)
    const h = 0.46 + 0.49 * t + rand(-0.045, 0.04)
    const foot = radial(a, w * rand(0.01, 0.038))
    const knee = radial(a + 0.25 * kink, 0.18 * reach, h * 0.54)
    const arc = radial(a - 0.14 * kink, 0.66 * reach, h)
    const end = radial(a, reach, h - 0.073)
    const cane = limb([foot, knee, arc, end], trunk, trunk * 0.17, 'trunk', 18)
    dress(cane, a, true)
    for (let k = 0; k < 3; k++) {
      const start = cane[6 + k * 4]
      const dir = a + (k % 2 ? -1 : 1) * rand(0.68, 1.5)
      const tip = start.clone().add(radial(dir, w * rand(0.114, 0.177), rand(-0.014, 0.079)))
      const bend = mix(start, tip, 0.53).add(radial(dir + 1.57, 0.023 * kink, rand(0.04, 0.087)))
      dress(limb([start, bend, tip], trunk * 0.48, trunk * 0.15, 'branch', 8), dir, false)
    }
  }
}

// A large bloom on a low, bent cane can reach the soil. Fit the whole
// pendant to the clearance after canopy shaping, including its falling pivot.
function pendantFrame({ center, axis, radii }) {
  if (radii.y > center.y * 0.98)
    radii = radii.clone().multiplyScalar(Math.max(0.01, (0.98 * center.y) / radii.y))
  return { radii, pivot: center.clone().addScaledVector(axis, radii.y * 0.5) }
}

const tau = 2 * Math.PI
function colors(p, { tint, shade, rank }) {
  const pigment = (hex) => leafTint(new Color(hex).multiplyScalar(shade), p, rank)
  return {
    red: pigment(tint),
    violet: pigment('#9127e7'),
    stalk: pigment('#a34a4e'),
    pollen: pigment('#ffc657'),
    style: pigment('#ff7392'),
  }
}

// Sweep closed rings down the flower axis. Each row gives distance from
// the stem, outward offset, cross-section radius and color. The four sepals
// instead sweep outwards with a thin cross-section along the flower axis.
export function fuchsiaMesh(buf, p, head, poly, detailed) {
  const { center, axis, rank, stage } = head
  const { radii, pivot } = pendantFrame(head)
  const { red, violet, stalk, pollen, style } = colors(p, head)
  const sides = detailed ? 24 : poly ? 8 : 12
  const side = new Vector3(1, 0, 0).projectOnPlane(axis).normalize()
  function sweep(profile, angle = 0, count = sides, kind = 'tube') {
    const out = side.clone().applyAxisAngle(axis, angle)
    const across = axis.clone().cross(out)
    const sepal = kind === 'sepal'
    const start = buf.n
    for (const [j, [h, offset, r, color]] of profile.entries()) {
      const centerline = center
        .clone()
        .addScaledVector(axis, h * radii.y)
        .addScaledVector(out, offset * radii.x)
      for (let i = 0; i < count; i++) {
        const theta = (tau * i) / count
        const fold = kind === 'bell' ? Math.cos(theta * 4) : 0
        const radius = r * radii.x * (1 + 0.12 * fold)
        const pos = centerline
          .clone()
          .addScaledVector(sepal ? axis : out, Math.cos(theta) * radius * (sepal ? 0.18 : 1))
          .addScaledVector(across, Math.sin(theta) * radius)
        if (kind === 'bell' && h > 0.6) pos.addScaledVector(axis, fold * 0.018 * radii.y)
        const pigment = color.clone().multiplyScalar(0.94 + 0.17 * fold + 0.13 * Math.cos(theta))
        buf.point(pos, 0.56 + 0.056 * Math.cos(theta), 0.43 + 0.16 * h, pigment, pivot, rank)
        if (!j) continue
        const a = start + (j - 1) * count + i,
          b = start + (j - 1) * count + ((i + 1) % count)
        if (sepal) {
          buf.face(a, a + count, b)
          buf.face(b, a + count, b + count)
        } else {
          buf.face(a, b, a + count)
          buf.face(b, b + count, a + count)
        }
      }
    }
    const last = buf.n - count
    for (let i = 1; i < count - 1; i++) {
      const a = sepal ? i + 1 : i,
        b = sepal ? i : i + 1
      buf.face(start, start + b, start + a)
      buf.face(last, last + a, last + b)
    }
  }
  const neck = [
    [0, 0, 0.045, stalk],
    [0.19, 0, 0.034, stalk],
    [0.25, 0, 0.117, red],
  ]
  if (stage === 'berry') {
    sweep([
      ...neck,
      [0.36, 0, 0.29, red],
      [0.57, 0, 0.42, red],
      [0.77, 0, 0.38, red],
      [0.93, 0, 0.19, red],
      [1, 0, 0.06, stalk],
    ])
    return
  }
  if (stage === 'bud') {
    sweep([
      ...neck,
      [0.45, 0, 0.135, red],
      [0.69, 0, 0.31, red],
      [0.82, 0, 0.26, red],
      [1, 0, 0.019, style],
    ])
    return
  }
  sweep([...neck, [0.34, 0, 0.13, red], [0.44, 0, 0.27, red]])
  // The folded corolla turns back inside at its scalloped lip.
  const shadow = violet.clone().multiplyScalar(0.44)
  sweep(
    [
      [0.4, 0, 0.16, shadow],
      [0.54, 0, 0.44, violet],
      [0.69, 0, 0.57, violet],
      [0.69, 0, 0.5, shadow],
      [0.49, 0, 0.14, shadow],
    ],
    rank * tau,
    sides,
    'bell',
  )
  for (let j = 0; j < 4; j++) {
    sweep(
      [
        [0.416, 0.09, 0.11, red],
        [0.456, 0.36, 0.237, red],
        [0.438, 0.65, 0.189, red],
        [0.382, 0.88, 0.086, red],
        [0.31, 1, 0.009, style],
      ],
      rank * tau + (j * tau) / 4,
      detailed ? 10 : poly ? 4 : 6,
      'sepal',
    )
  }
  for (let j = 0; j <= 8; j++) {
    const centerStyle = j === 8
    const length = centerStyle ? 1 : 0.835 + 0.065 * Math.cos(j * 17)
    const radius = centerStyle ? 0 : 0.36
    const tip = centerStyle ? style : pollen
    sweep(
      [
        [0.43, 0, 0.021, style],
        [length - 0.036, radius, 0.017, style],
        [length - 0.019, radius, 0.052, tip],
        [length, radius, 0.032, tip],
      ],
      rank * tau + (j * tau) / 8,
      detailed ? 8 : poly ? 3 : 4,
    )
  }
}

export function drawFuchsia(p, head) {
  const { center, axis, stage } = head
  const { radii, pivot } = pendantFrame(head)
  const { red, stalk, violet, pollen, style } = colors(p, head)
  const hex = (c, m = 1) => '#' + c.clone().multiplyScalar(m).getHexString()
  const path = (d, c, m) => `<path d="${d}" fill="${hex(c, m)}"/>`
  const angle = (Math.atan2(-axis.x, -axis.y) * 180) / Math.PI
  const y = (radii.y * 1000 * Math.hypot(axis.x, axis.y)) / 176
  const transform = `translate(${Math.round(center.x * 1000)} ${Math.round(-center.y * 1000)}) rotate(${angle.toFixed(2)}) scale(${radii.x * 20} ${y})`
  let art = path('M-2,0H2L3,45H-3Z', stalk)
  if (stage === 'berry') {
    art += path('M0,37C-28,55 -29,140 0,176C29,140 28,55 0,37Z', red)
    art += path('M-14,93Q-9,46 0,57Q-6,91 -14,93', style, 0.74)
  } else if (stage === 'bud') {
    art += path('M-4,36Q-5,70 -13,103Q-23,129 0,176Q23,129 13,103Q5,70 4,36Z', red)
    art += path('M0,173Q-16,112 0,89Q-5,130 0,173', style)
  } else {
    for (let j = -2; j <= 2; j++) {
      const x = j * 9,
        end = j === 0 ? 172 : 140 + Math.abs(j) * 7
      art += path(`M-2,80L${x - 1.3},${end}h2.6L2,80Z`, style)
      art += `<ellipse cx="${x}" cy="${end}" rx="3" ry="4" fill="${hex(j === 0 ? style : pollen)}"/>`
    }
    art += path('M-7,64Q-15,69 -29,118Q-12,131 0,119Q12,131 29,118Q15,69 7,64Z', violet)
    art += path('M0,72Q-11,84 -13,120Q-4,125 7,119Q2,95 0,72Z', violet, 0.52)
    art += path('M-4,35Q-3,94 -50,55Q-32,101 0,78Q32,101 50,55Q3,94 4,35Z', red)
    art += path('M0,58Q-17,72 0,97Q17,72 0,58Z', red, 1.45)
  }
  return { pivot, art: `<g transform="${transform}">${art}</g>` }
}
