import { Color, Vector3 } from 'three'
import { leafAmount } from './catalog.js'
import { leafTint } from './condition.js'

const tau = Math.PI * 2
const golden = Math.PI * (3 - Math.sqrt(5))

// Each cane ends in a flower and has two flowering laterals. Generate the
// wood independently of the crop. Buds, double roses and hips use the same
// attachment and release order, even as the leaves drop away in winter.
export function growRose({
  p,
  form,
  w,
  trunk,
  kink,
  leafSize,
  limb,
  leaf,
  radial,
  mix,
  offset,
  phi,
  v,
  rand,
  decoration,
  cluster,
  ornaments,
  fullness,
}) {
  const winter = p.season === 'Winter'
  const fruit = winter || p.season === 'Autumn'
  const crop = winter ? leafAmount({ ...p, season: 'Autumn' }) * 0.52 : fullness

  function flower(center, angle, terminal) {
    const { density, rank } = cluster()
    const scale = decoration(0.89, 1.13) * (terminal ? 1 : 0.84)
    const shade = decoration(0.85, 1.18)
    const axis = radial(angle + decoration(-0.42, 0.42), 1, decoration(0.45, 1.26)).normalize()
    // Main tips flower more reliably than the side shoots.
    if (density * (terminal ? 0.78 : 1) >= crop) return
    const stage = winter ? 'dry' : fruit ? 'hip' : p.season === 'Spring' ? 'bud' : 'flower'
    const radius = winter ? 0.026 : fruit ? 0.033 : stage === 'bud' ? 0.029 : 0.085
    const length = winter ? 0.043 : fruit ? 0.054 : stage === 'bud' ? 0.084 : 0.081
    ornaments.push({
      center,
      axis,
      stage,
      rank,
      shade,
      tint: winter ? form.dry : fruit ? form.hip : form.petal,
      radii: v(radius, length, radius).multiplyScalar(scale),
    })
  }

  // A short spur bears two opposed pairs of leaflets and a fifth at
  // the tip. Keep the five together when thinning or shedding foliage.
  function compound(base, angle, small) {
    const reach = rand(0.067, 0.118) * (small ? 0.79 : 1)
    const rise = reach * rand(-0.3, 0.58)
    const stem = [base]
    for (const t of [0.23, 0.62, 1]) {
      stem.push(base.clone().add(radial(angle, t * reach, t * rise + 0.013 * Math.sin(Math.PI * t))))
    }
    limb(stem, trunk * 0.22, trunk * 0.075)
    const group = cluster()
    const size = leafSize * rand(0.83, 1.16) * (small ? 0.85 : 1)
    for (const sign of [-1, 1]) {
      for (let j = 1; j <= 2; j++) {
        const dir = angle + sign * (1.42 - 0.22 * j)
        const len = size * (0.67 + 0.1 * j)
        leaf(
          stem[j],
          dir,
          len,
          len * rand(-0.31, 0.42),
          0.38 * len,
          len * 0.19,
          rand(0.78, 1.17),
          'leaf',
          group,
        )
      }
    }
    leaf(stem[3], angle, size, rise * 0.53, 0.4 * size, 0.23 * size, rand(0.92, 1.24), 'leaf', group)
  }
  for (let i = 0; i < p.branches; i++) {
    const a = offset + i * phi + rand(-0.13, 0.13)
    const t = i / (p.branches - 1)
    const foot = radial(a, rand(0.025, 0.11) * w)
    const tip = radial(a, w * (0.055 + 0.27 * Math.sqrt(1 - t)), 0.59 + 0.315 * t + rand(-0.043, 0.019))
    const knots = [foot]
    for (let j = 1; j < 8; j++) {
      const f = j / 8
      const bend = radial(
        a + 0.68,
        Math.sin(Math.PI * f) * kink * rand(0.043, 0.089),
        -0.036 * Math.sin(Math.PI * f),
      )
      knots.push(mix(foot, tip, f).add(bend))
    }
    // Six samples per node keep the same junctions in the simplified meshes.
    const cane = limb([...knots, tip], trunk, trunk * 0.25, 'trunk', 48)
    flower(cane[48], a, true)
    for (let j = 1; j <= 7; j++) {
      const base = cane[j * 6]
      const dir = a + phi * j
      const hook = base.clone().add(radial(dir + Math.PI, rand(0.012, 0.022), -0.004))
      const point = hook.clone().add(radial(dir + Math.PI, 0.005, -0.013))
      limb([base, hook, point], trunk * 0.39, trunk * 0.022)
      compound(base, dir, false)
      if (j !== 3 && j !== 5) continue
      const side = a + (j === 3 ? 1 : -1) * rand(0.95, 1.37)
      const end = base.clone().add(radial(side, w * rand(0.103, 0.187), rand(0.16, 0.235)))
      const knee = mix(base, end, 0.59).add(radial(side + 0.32, 0.031 * kink, -0.019))
      const branch = limb([base, knee, end], trunk * 0.54, trunk * 0.18, 'branch', 18)
      branch[0] = base
      for (const j of [6, 12]) compound(branch[j], side + (j === 6 ? 1 : -1) * 1.11, true)
      flower(branch[18], side, false)
    }
  }
}

// The same local frame sets the size, color and pivot of the drawn
// and modeled head. Keep oversized blossoms above the ground.
function frame(p, { center, axis, radii, rank, shade, tint, stage }) {
  const scale = Math.min(1, Math.max(0.01, (center.y * 0.88) / radii.x))
  const radius = radii.x * scale,
    length = radii.y * scale
  const pivot = center.clone().addScaledVector(axis, length * 0.52)
  const pigment = (hex) => leafTint(new Color(hex).multiplyScalar(shade), p, rank)
  const skin = pigment(tint)
  const rim = skin.clone().lerp(pigment(stage === 'flower' ? '#ffe4fa' : '#fff1da'), 0.18)
  const base = pigment(stage === 'dry' ? '#74432b' : '#638135')
  return { radius, length, pivot, skin, rim, base, eye: pigment('#602b28') }
}

// Unfurl the outer petals first. The inner whorls stand upright and
// curl back over the center. Both renderers follow the same spiral.
const petals = Array.from({ length: 22 }, (_, i) => {
  const depth = i / 21
  return {
    angle: i * golden,
    spread: 1 - 0.92 * depth,
    height: 0.47 + 0.54 * depth,
    light: 1.16 - 0.74 * depth,
  }
})

export function roseMesh(buf, p, head, poly, detailed) {
  const { center, axis, rank, stage } = head
  const { radius, length, pivot, skin, rim, base, eye } = frame(p, head)
  const x = new Vector3(1, 0, 0)
    .projectOnPlane(axis)
    .normalize()
    .applyAxisAngle(axis, tau * rank)
  const z = axis.clone().cross(x)
  function point(r, angle, h, color) {
    const u = r * Math.cos(angle),
      v = r * Math.sin(angle)
    const pt = center
      .clone()
      .addScaledVector(axis, h * length)
      .addScaledVector(x, u * radius)
      .addScaledVector(z, v * radius)
    // Use the solid central region of the leaflet atlas for the flower.
    buf.point(pt, 0.5 + u * 0.145, 0.32 + h * 0.32, color, pivot, rank)
  }
  // A closed receptacle, bud or ripening hip. Keep a narrow, nonzero
  // end ring so the cap triangles have well-defined normals.
  const sides = detailed ? 30 : poly ? 10 : 20
  function body(profile) {
    const start = buf.n
    for (const [k, [h, r, color]] of profile.entries()) {
      for (let j = 0; j < sides; j++) {
        const a = (tau * j) / sides
        const fleck = stage === 'dry' ? 1 + 0.074 * Math.cos(10 * a + 2 * h) : 1
        point(
          r * fleck,
          a,
          h,
          color.clone().multiplyScalar((0.72 + 0.34 * h + 0.15 * Math.cos(a)) * fleck),
        )
        if (!k) continue
        const i = start + (k - 1) * sides + j,
          n = start + (k - 1) * sides + ((j + 1) % sides)
        buf.face(i, n, i + sides)
        buf.face(n, n + sides, i + sides)
      }
    }
    const last = buf.n - sides
    for (let j = 1; j < sides - 1; j++) {
      buf.face(start, start + j + 1, start + j)
      buf.face(last, last + j, last + j + 1)
    }
  }
  function sheet(rows, columns, vertex) {
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= columns; j++) {
        vertex(i / rows, (2 * j) / columns - 1)
        if (!i || !j) continue
        const b = buf.n - 1,
          a = b - columns - 1
        buf.face(a - 1, b - 1, a)
        buf.face(a, b - 1, b)
      }
    }
  }
  const hip = stage === 'hip' || stage === 'dry'
  const bud = stage === 'bud'
  if (hip) {
    body([
      [0, 0.12, base],
      [0.1, 0.43, skin],
      [0.25, 0.87, skin],
      [0.45, 1, skin],
      [0.65, 0.91, skin],
      [0.78, 0.62, rim],
      [0.83, 0.26, skin],
      [0.88, 0.19, eye],
    ])
  } else if (bud) {
    body([
      [0, 0.12, base],
      [0.18, 0.59, base],
      [0.41, 0.98, skin],
      [0.61, 0.89, skin],
      [0.79, 0.65, skin],
      [0.93, 0.34, rim],
      [1, 0.05, skin],
    ])
  } else {
    body([
      [0, 0.056, base],
      [0.11, 0.18, base],
      [0.23, 0.26, skin],
      [0.53, 0.125, skin],
      [0.66, 0.06, skin.clone().multiplyScalar(0.29)],
    ])
  }
  for (let i = 0; i < 5; i++) {
    // Five long sepals cradle each bud and persist on the fruit.
    sheet(poly ? 3 : 6, 2, (t, u) => {
      const a = (i * tau) / 5 + u * (0.044 + 0.46 * (1 - t)) + 0.22 * t
      const h = hip ? 0.8 + 0.29 * t : bud ? 0.04 + 0.72 * t : 0.06 + 0.12 * Math.sin(t * Math.PI)
      const r = hip ? 0.17 + 0.56 * t : bud ? 0.23 + 0.85 * Math.sin(2.63 * t) : 0.11 + 0.51 * t
      point(r, a, h, (hip ? eye : base).clone().multiplyScalar(0.7 + 0.49 * t + 0.2 * u))
    })
  }
  if (hip || bud) return

  for (const { angle, spread, height, light } of petals) {
    // The rim ripples and rolls out at the lip. A slight asymmetry in
    // the height of the two edges lets adjacent petals overlap.
    sheet(detailed ? 9 : poly ? 3 : 5, detailed ? 12 : poly ? 4 : 7, (t, u) => {
      const edge = u * u
      const curl = t * t * t
      const roll = (1 - spread) ** 2
      const a =
        angle +
        u * (0.82 + 0.46 * (1 - spread)) * (0.62 + 0.38 * Math.sin(Math.PI * t * 0.8)) +
        (0.34 + 0.68 * roll) * t
      const r =
        0.035 +
        spread * (t - 0.21 * t * edge) +
        0.127 * Math.sin(t * Math.PI) * (1 - spread) -
        0.066 * curl * roll
      const wave = 0.034 * Math.sin(7 * u + angle) + 0.063 * u - 0.135 * edge
      const h = 0.15 + (height - 0.15) * t + (0.1 + 0.082 * spread) * Math.sin(t * Math.PI) + curl * wave
      const color = skin
        .clone()
        .multiplyScalar(light * (0.43 + 0.67 * t + 0.08 * u))
        .lerp(rim, curl * 0.77)
      point(r, a, h, color)
    })
  }
}

export function drawRose(p, head) {
  const { center, axis, rank, stage } = head
  const { radius, length, pivot, skin, rim, base, eye } = frame(p, head)
  const hex = (c, m = 1) => '#' + c.clone().multiplyScalar(m).getHexString()
  const path = (d, c, m) => '<path d="' + d + '" fill="' + hex(c, m) + '"/>'
  const translate = (pt) => 'translate(' + Math.round(pt.x * 1000) + ' ' + Math.round(-pt.y * 1000) + ')'
  const angle = ((Math.atan2(axis.x, axis.y) * 180) / Math.PI).toFixed(2)
  const x = radius * 10,
    y = length * 10 * Math.hypot(axis.x, axis.y)
  let art = '<g transform="' + translate(center) + ' rotate(' + angle + ') scale(' + x + ' ' + y + ')">'
  if (stage === 'flower') {
    art += path('M-5,0L-22,-38L0,-30L22,-38L5,0Z', base) + '</g>'
    const tilt = x * (0.65 + 0.35 * Math.abs(axis.z))
    art +=
      '<g transform="' +
      translate(pivot) +
      ' rotate(' +
      angle +
      ') scale(' +
      x +
      ' ' +
      tilt +
      ') rotate(' +
      Math.round(rank * 360) +
      ')">'
    for (const { angle, spread, light } of petals) {
      art +=
        '<g transform="rotate(' +
        ((angle * 180) / Math.PI).toFixed(2) +
        ') scale(' +
        spread.toFixed(3) +
        ')">'
      art += path(
        'M0,0C-31,-22 -94,-49 -50,-84Q-35,-99 -13,-94C12,-103 51,-106 62,-71Q75,-37 0,0Z',
        skin,
        light,
      )
      art += path('M-58,-72Q-46,-99 -13,-94Q37,-111 57,-80Q42,-92 12,-84Q-29,-76 -58,-72Z', rim, light)
      art += '</g>'
    }
    art += path('M-12,0Q-2,-17 12,-6Q-12,-11 8,10Q-3,12 -12,0Z', skin, 0.29)
  } else if (stage === 'bud') {
    art += path('M0,0C-115,-21 -129,-68 0,-100C135,-64 119,-24 0,0Z', skin)
    art += path('M-75,-65Q-34,-95 16,-94Q-48,-72 -49,-38Z', rim)
    art += path('M0,0Q-105,-18 -112,-72L-21,-28L0,-72L24,-31L105,-60Q100,-17 0,0Z', base)
  } else {
    art += path('M0,0C-109,-8 -138,-58 -49,-79Q0,-89 49,-79C138,-58 109,-8 0,0Z', skin)
    art += path('M0,0Q-109,-19 -94,-53Q-65,-18 33,-6Z', skin, 0.51)
    art += path('M-68,-54Q-62,-69 -14,-71Q-20,-56 -68,-54Z', rim, 1.25)
    art += path('M-22,-78L-72,-104L-16,-88L-4,-108L13,-89L61,-105L27,-78Z', eye)
  }
  return { pivot, art: art + '</g>' }
}
