import { Color, Vector3 } from 'three'
import { leafAmount } from './catalog.js'
import { leafTint } from './condition.js'

const tau = Math.PI * 2

// Each shoot has alternate leaves and four short, hooked fruit stalks.
// Retain the same stem and rank for the bud, flower, husk and dry cage.
export function growLantern({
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
  const crop = winter ? leafAmount({ ...p, season: 'Autumn' }) * 0.74 : fullness
  function hang(center, a, level) {
    const group = cluster()
    const size = decoration(0.88, 1.09) * (1 - 0.04 * level)
    const shade = decoration(0.83, 1.18)
    const axis = radial(a + decoration(-0.4, 0.4), decoration(0.05, 0.28), -1).normalize()
    const early = decoration()
    if (group.density >= crop) return
    let stage = 'husk',
      tint = form.husk,
      r = 0.054,
      h = 0.14
    if (winter) {
      stage = 'cage'
      tint = form.ribs
    } else if (p.season === 'Spring') {
      stage = 'bud'
      tint = form.bud
      r = 0.019
      h = 0.058
    } else if (p.season === 'Summer') {
      // Berries develop first at the bottom. Flowers remain near the tip.
      if (level === 3 || (level === 2 && early > 0.54)) {
        stage = 'flower'
        tint = form.petal
        r = 0.042
        h = 0.072
      } else {
        tint = level === 2 ? '#a6c544' : level === 1 ? '#ff9822' : form.husk
        r *= 0.92
        h *= 0.92
      }
    }
    ornaments.push({
      center,
      axis,
      rank: group.rank,
      shade,
      stage,
      tint,
      berry: form.berry,
      radii: v(r, h, r).multiplyScalar(size),
    })
  }

  for (let i = 0; i < p.branches; i++) {
    const a = offset + phi * i
    const t = i / (p.branches - 1)
    const reach = w * (0.075 + 0.266 * Math.sqrt(1 - t)) * rand(0.86, 1.04)
    const height = 0.625 + 0.316 * t + rand(-0.066, 0.036)
    const foot = radial(a, w * rand(0.042, 0.116))
    const end = radial(a, reach, height)
    const nodes = [foot]
    for (let j = 1; j <= 10; j++) {
      const f = j / 10
      const jog = (j % 2 ? -1 : 1) * rand(0.005, 0.016) * kink
      const node = mix(foot, end, f)
        .add(radial(a, 0.047 * Math.sin(f * Math.PI) * kink))
        .add(radial(a + tau / 4, jog))
      nodes.push(node)
    }
    // Low poly and Cubism sample every second and third point respectively.
    // Keeping six steps per node preserves the junctions in both meshes.
    const stem = limb(nodes, trunk, trunk * 0.19, 'trunk', 60)
    for (let j = 2; j <= 10; j++) {
      const base = stem[6 * j]
      const dir = a + j * (Math.PI - 0.39) + rand(-0.15, 0.15)
      const length = leafSize * rand(0.84, 1.22) * (1.28 - 0.058 * j)
      const lift = length * (rand(-0.37, 0.04) + 0.061 * j)
      const shade = rand(0.72, 1.09) + j * 0.021
      if (!winter) leaf(base, dir, length, lift, length * 0.4, length * 0.23, shade)
      if (j < 3 || j > 9 || !(j % 2)) continue
      const level = (j - 3) / 2
      const side = a + (level % 2 ? 1 : -1) * rand(0.67, 1.33)
      const tip = base.clone().add(radial(side, w * rand(0.086, 0.13), -0.015))
      const hook = mix(base, tip, 0.73).add(radial(side + tau / 4, 0.012 * kink, 0.037))
      const stalk = limb([base, hook, tip], trunk * 0.41, trunk * 0.22, 'branch', 8)
      hang(stalk.at(-1), side, level)
    }
  }
}

// Fit oversize lanterns to the clearance under the hook after droop and
// crown shaping. The berry, ribs and papery skin use one fall pivot.
function frame(p, { center, axis, radii, rank, shade, tint, stage, berry }) {
  const scale = Math.min(1, Math.max(0.01, (center.y * 0.92) / radii.y))
  const radius = scale * radii.x
  const length = scale * radii.y
  const pivot = center.clone().addScaledVector(axis, length * (stage === 'flower' ? 0.56 : 0.42))
  const pigment = (hex) => leafTint(new Color(hex).multiplyScalar(shade), p, rank)
  const skin = pigment(tint)
  return {
    radius,
    length,
    pivot,
    skin,
    glint: skin.clone().lerp(pigment('#ffdc78'), stage === 'husk' ? 0.39 : 0.26),
    fruit: pigment(berry),
    pollen: pigment('#ffb920'),
    green: pigment('#6c8d2a'),
  }
}

// Height and radius along a pinched, ten-ribbed calyx. The same profile
// becomes the exposed veins around the berry on the winter model.
const outline = [
  [0, 0.066],
  [0.035, 0.52],
  [0.14, 0.86],
  [0.27, 1],
  [0.4, 0.977],
  [0.55, 0.82],
  [0.73, 0.54],
  [0.88, 0.22],
  [1, 0.016],
]

export function lanternMesh(buf, p, head, poly, detailed) {
  const { center, axis, rank, stage } = head
  const { radius, length, pivot, skin, glint, fruit, green, pollen } = frame(p, head)
  const x = new Vector3(1, 0, 0)
    .projectOnPlane(axis)
    .normalize()
    .applyAxisAngle(axis, rank * tau)
  const z = axis.clone().cross(x)
  const sides = detailed ? 40 : poly ? 10 : 20
  function point(h, u, v, col) {
    const pt = center
      .clone()
      .addScaledVector(axis, length * h)
      .addScaledVector(x, radius * u)
      .addScaledVector(z, radius * v)
    buf.point(pt, 0.5 + u * 0.11, 0.35 + h * 0.32, col, pivot, rank)
  }
  // Stitch successive rings and cap each end. Each rib is a solid tube.
  function loft(profile, n, sample) {
    const start = buf.n
    for (const [j, row] of profile.entries()) {
      for (let i = 0; i < n; i++) {
        sample(row, (tau * i) / n)
        if (!j) continue
        const a = start + (j - 1) * n + i
        const b = start + (j - 1) * n + ((i + 1) % n)
        buf.face(a, b, a + n)
        buf.face(b, b + n, a + n)
      }
    }
    const last = buf.n - n
    for (let i = 1; i < n - 1; i++) {
      buf.face(start, start + i + 1, start + i)
      buf.face(last, last + i, last + i + 1)
    }
  }
  function round([h, r, color], angle) {
    const light = 1.14 - 0.32 * h + 0.09 * Math.cos(angle)
    point(h, r * Math.cos(angle), r * Math.sin(angle), color.clone().multiplyScalar(light))
  }

  if (stage === 'cage') {
    loft(
      [
        [0, 0.04, skin],
        [0.2, 0.04, skin],
        [0.23, 0.19, fruit],
        [0.3, 0.367, fruit],
        [0.39, 0.425, fruit],
        [0.48, 0.35, fruit],
        [0.54, 0.21, fruit],
        [0.56, 0.03, fruit],
      ],
      sides,
      round,
    )
    // Fork fine cross veins off each rib. The gaps are open geometry,
    // including on the reverse side of the lantern and in shadow passes.
    for (let j = 0; j < 10; j++) {
      const angle = (tau * j) / 10
      for (const fork of poly ? [0] : [0, 1, -1]) {
        const width = fork ? 0.019 : poly ? 0.06 : 0.046
        loft(outline, detailed ? 7 : poly ? 4 : 5, ([h, r], theta) => {
          const a = angle + fork * 0.32 * Math.sin(h * Math.PI * 3)
          // Tuck each strand into the fruit stalk and gather the loose
          // ends into one tip, even at the thinnest wire radius.
          const reach = h === 0 ? 0.024 : h === 1 ? 0.005 : r
          const s = width * Math.max(0.35, Math.min(1, 6 * r))
          point(
            h,
            reach * Math.cos(a) + s * Math.cos(theta),
            reach * Math.sin(a) + s * Math.sin(theta),
            fork ? skin : glint,
          )
        })
      }
    }
    return
  }
  if (stage === 'bud') {
    loft(
      [
        [0, 0.16, green],
        [0.18, 0.62, green],
        [0.47, 1, skin],
        [0.75, 0.77, skin],
        [0.97, 0.31, glint],
        [1, 0.04, glint],
      ],
      sides,
      round,
    )
    return
  }
  if (stage === 'flower') {
    const inner = skin.clone().multiplyScalar(0.63)
    loft(
      [
        [0, 0.09, green],
        [0.12, 0.38, green],
        [0.22, 0.5, skin],
        [0.54, 0.64, skin],
        [0.75, 0.88, skin],
        [0.84, 1, skin],
        [0.84, 0.925, inner],
        [0.63, 0.61, inner],
        [0.27, 0.32, inner],
      ],
      sides,
      ([h, r, c], a) => {
        const petal = Math.cos(5 * a) * Math.max(0, h - 0.45)
        round([h + 0.25 * petal, r * (1 + 0.23 * petal), c], a)
      },
    )
    loft(
      [
        [0.24, 0.071, pollen],
        [0.83, 0.06, pollen],
        [0.92, 0.155, pollen],
        [1, 0.046, pollen],
      ],
      detailed ? 12 : 6,
      round,
    )
    return
  }
  loft(outline, detailed ? 60 : poly ? 20 : 30, ([h, r], a) => {
    const rib = Math.cos(10 * a)
    const ripple = 1 + 0.061 * rib + 0.026 * Math.cos(5 * a)
    const color = skin
      .clone()
      .lerp(glint, Math.max(0, rib) ** 4)
      .multiplyScalar(1.16 - 0.54 * h)
    point(h, r * ripple * Math.cos(a), r * ripple * Math.sin(a), color)
  })
}

export function drawLantern(p, head) {
  const { center, axis, stage } = head
  const { radius, length, pivot, skin, glint, fruit, green, pollen } = frame(p, head)
  const hex = (c, m = 1) => '#' + c.clone().multiplyScalar(m).getHexString()
  const path = (d, c, m) => '<path d="' + d + '" fill="' + hex(c, m) + '"/>'
  const angle = (Math.atan2(-axis.x, -axis.y) * 180) / Math.PI
  const transform =
    'translate(' +
    Math.round(center.x * 1000) +
    ' ' +
    Math.round(-center.y * 1000) +
    ') rotate(' +
    angle.toFixed(2) +
    ') scale(' +
    radius * 20 +
    ' ' +
    length * 10 * Math.hypot(axis.x, axis.y) +
    ')'
  let art = ''
  if (stage === 'flower') {
    art =
      path('M-5,33H5V96H-5Z', pollen) +
      '<ellipse cx="0" cy="94" rx="8" ry="6" fill="' +
      hex(pollen) +
      '"/>'
    art += path('M0,6C-36,20 -21,49 -53,89Q-34,75 -21,89Q0,73 21,89Q34,75 53,89C21,49 36,20 0,6Z', skin)
    art += path('M0,9Q18,18 22,88Q9,74 -2,83Z', skin, 0.74)
    art += path('M-6,0H6L28,25L10,17L0,31L-10,17L-28,25Z', green)
  } else if (stage === 'bud') {
    art = path('M0,0C-65,25 -61,73 0,100C61,73 65,25 0,0Z', skin)
    art += path('M0,0Q-73,53 0,100Q-33,49 0,0Z', glint)
    art += path('M-5,0H5L39,31L8,14L0,39L-9,15L-39,31Z', green)
  } else {
    if (stage === 'cage') {
      art += path('M-2,0H2V31H-2Z', skin)
      art += '<ellipse cx="0" cy="39" rx="21" ry="17" fill="' + hex(fruit) + '"/>'
      art += path('M-15,36Q-10,23 2,27Q-8,30 -15,36Z', fruit, 2.25)
    } else {
      art += path('M0,0C-62,0 -69,45 -19,81L0,100L19,81C69,45 62,0 0,0Z', skin, 0.64)
      art += path('M0,0C-62,0 -68,40 -19,81L0,100C25,63 40,8 0,0Z', skin)
    }
    for (const k of [-1, -0.55, 0, 0.55, 1]) {
      const a = Math.round(72 * k)
      const w = stage === 'cage' ? 3.8 : 2.4
      art += path(
        'M0,0C' + (a - w) + ',1 ' + (a - w) + ',52 0,100C' + (a + w) + ',52 ' + (a + w) + ',1 0,0Z',
        k < 1 ? glint : skin,
      )
    }
    if (stage === 'cage') {
      for (const y of [18, 38, 58]) {
        const span = y === 58 ? 42 : 53
        art += path(
          'M-' +
            span +
            ',' +
            y +
            'q' +
            span +
            ',20 ' +
            2 * span +
            ',0q-' +
            span +
            ',26 -' +
            2 * span +
            ',0Z',
          skin,
        )
      }
    }
  }
  return { pivot, art: '<g transform="' + transform + '">' + art + '</g>' }
}
