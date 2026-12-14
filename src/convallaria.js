import { Color, Vector3 } from 'three'
import { creamTint, leafTint } from './condition.js'

// Each shoot carries a pair of leaves and one arching raceme. Keep the
// flower sites and seed stream fixed while the crop changes with the season.
export function growConvallaria({
  p,
  w,
  form,
  trunk,
  kink,
  leafSize,
  v,
  radial,
  mix,
  rand,
  blade,
  limb,
  cluster,
  ornaments,
  fullness,
}) {
  const winter = p.season === 'Winter'
  for (let i = 0; i < p.branches; i++) {
    const f = (2 * i) / (p.branches - 1) - 1
    const sign = f < 0 ? -1 : 1
    const spread = Math.abs(f)
    const root = v((f * 0.139 + 0.019 * Math.sin(9 * i)) * w, 0, rand(-0.09, 0.085) * w)
    const high = (1.02 - 0.295 * spread) * rand(0.87, 1.055)
    const turn = rand(-0.64, 0.64) * kink
    const count = Math.floor(rand(7, 11))
    const angle = (sign < 0 ? Math.PI : 0) + turn
    const outward = radial(angle, w * (0.285 + rand(-0.02, 0.03)))
    const neck = root.clone().add(v((f * 0.031 + 0.078 * turn) * w, 0.49 * high, 0.14 * w))
    const scape = [root]
    for (let j = 1; j <= 12; j++) {
      const t = j / 12
      const pt = mix(root, neck, t)
      pt.x -= sign * 0.032 * Math.sin(Math.PI * t) * kink
      scape.push(pt)
    }
    for (let j = 1; j <= (count - 1) * 3; j++) {
      const t = j / (3 * (count - 1))
      const theta = 1.75 * t
      const pt = neck.clone().addScaledVector(outward, 1 - Math.cos(theta))
      pt.y += 0.51 * high * Math.sin(theta)
      scape.push(pt)
    }
    // Dry basal sheaths curl outward from the same crowns each winter.
    // Preserve both random streams so neighboring shoots never move.
    if (winter) {
      const remnant = scape.slice(0, 11 + (i % 4) * 2)
      for (const pt of remnant.slice(1)) {
        pt.x += 0.52 * f * pt.y ** 2
        pt.y *= 0.8
      }
      limb(remnant, trunk, trunk * 0.36, 'stubble')
      for (let k = 0; k < 5; k++) {
        const a = angle + 2.4 * k
        const length = 0.12 + 0.11 * (0.5 + 0.5 * Math.sin(a * 3))
        const sheath = [root]
        for (let j = 1; j <= 9; j++) {
          const t = j / 9
          const rise = length * (Math.sin(t * 2.3) - 0.54 * t * t)
          sheath.push(root.clone().add(radial(a + 0.32 * t, w * length * t * t, rise)))
        }
        limb(sheath, trunk * 1.91, 0.0006, 'stubble')
      }
    } else limb(scape, trunk, trunk * 0.37, 'scape')
    for (const side of [-1, 1]) {
      const outer = side === sign
      const a = (side > 0 ? 0 : Math.PI) + rand(-0.75, 0.75)
      const base = root.clone().add(radial(a, w * 0.021, rand(0.1, 0.16)))
      base.z -= 0.045 * w
      if (!winter) limb([root, mix(root, base, 0.55), base], trunk * 1.56, trunk * 0.87)
      const reach = (outer ? rand(0.17, 0.31) : rand(0.08, 0.2)) * w
      const height = (outer ? rand(0.61, 0.87) : rand(0.91, 1.035)) - 0.158 * spread
      const tip = base.clone().add(radial(a, reach, height - base.y))
      tip.z -= w * rand(0.045, 0.13)
      tip.lerpVectors(base, tip, Math.sqrt(p.size / 100))
      const dir = tip.clone().sub(base).normalize()
      const across = v(dir.y, -dir.x, 0).normalize().applyAxisAngle(dir, rand(-0.66, 0.66))
      const group = cluster()
      group.density *= 0.78
      group.rank = 0.54 + 0.45 * group.rank
      blade(
        base,
        tip,
        across.multiplyScalar(leafSize * rand(0.77, 1.11)),
        rand(0.04, 0.102),
        rand(0.72, 1.19),
        'leaf',
        group,
      )
    }

    for (let j = 0; j < count; j++) {
      const t = j / (count - 1)
      const start = scape[12 + 3 * j]
      const reach = radial(angle, (0.082 - 0.056 * t) * w)
      reach.z += w * (j % 2 ? 0.022 : 0.061)
      const center = start.clone().add(reach)
      center.y -= 0.014 + 0.058 * t
      const hook = [start]
      for (let k = 1; k < 5; k++) {
        const f = k / 5
        const pt = mix(start, center, 1 - (1 - f) ** 2)
        pt.y = start.y + 0.024 * Math.sin(f * Math.PI) + (center.y - start.y) * f * f
        hook.push(pt)
      }
      hook.push(center)
      if (!winter) limb(hook, trunk * 0.44, trunk * 0.26, 'pedicel')
      const axis = center.clone().sub(hook.at(-2)).normalize()
      const { density, rank } = cluster()
      const radius = rand(0.029, 0.034) * (1 - 0.17 * t)
      const shade = rand(0.88, 1.12)
      if (winter) continue
      // Open upward along the arch. The first two flowers have begun to
      // set fruit in summer. Only a subset of the sites bear ripe fruit.
      const stage =
        p.season === 'Spring'
          ? j >= count - 2
            ? 'bud'
            : 'bell'
          : p.season === 'Autumn'
            ? 'ripe'
            : j < 2
              ? 'green'
              : 'bell'
      if (density >= fullness * (stage === 'ripe' ? 0.72 : 1.06)) continue
      const r = radius * (stage === 'bud' ? 0.7 : stage === 'green' ? 0.76 : 1)
      ornaments.push({
        center,
        axis,
        stage,
        shade,
        tint: stage === 'bell' ? form.petal : form[stage],
        radii: v(r, r, r),
        // Lower flowers release first. Every part of a bell travels together.
        rank: 0.012 + 0.415 * t + 0.046 * rank,
      })
    }
  }
}

const midrib = ({ base, tip, bow }, t) => {
  const center = base.clone().lerp(tip, t)
  // The blade starts upright and fans out toward its pointed tip.
  center.x -= (tip.x - base.x) * 0.72 * t * (1 - t)
  center.z -= (tip.z - base.z) * 0.72 * t * (1 - t)
  center.y += 4 * t * (1 - t) * bow
  return center
}
const breadth = (t) => 0.014 + 0.986 * Math.sin(Math.PI * t ** 1.04) ** (0.76 + 0.61 * t)
export const valleyLeafPivot = (blade) => midrib(blade, 0.5)

export function valleyLeafMesh(buf, blade, color, marking, poly, detailed) {
  const { base, tip, side, rank } = blade
  const dir = tip.clone().sub(base).normalize()
  const across = side.clone().projectOnPlane(dir)
  if (across.lengthSq() < 1e-12)
    across.set(0, Math.abs(dir.y) < 0.9 ? 1 : 0, Math.abs(dir.y) < 0.9 ? 0 : 1).cross(dir)
  const normal = across.clone().cross(dir).normalize()
  const width = side.length()
  across.setLength(width)
  const pivot = valleyLeafPivot(blade)
  const steps = detailed ? 25 : poly ? 7 : 14
  const cols = detailed ? 20 : poly ? 4 : 10
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const center = midrib(blade, t)
    const scale = breadth(t)
    for (let j = 0; j <= cols; j++) {
      const u = (2 * j) / cols - 1
      const fold =
        0.29 * Math.abs(u) + 0.19 * u * Math.sin(5 * t + rank * 29) - 0.06 * Math.cos(Math.PI * 5 * u)
      const pt = center
        .clone()
        .addScaledVector(across, u * scale)
        .addScaledVector(normal, width * fold * scale)
      pt.y = Math.max(0.0001, pt.y)
      const c = color.clone().multiplyScalar(0.7 + 0.43 * t + 0.19 * u)
      if (j === cols / 2) creamTint(c, 0.15)
      if (Math.abs(u) > 0.79) creamTint(c, (Math.sqrt(marking) * (Math.abs(u) - 0.79)) / 0.21)
      const k = buf.n
      buf.point(pt, 0.52 + u * 0.41, t, c, pivot, rank)
      if (i && j) {
        const a = k - cols - 1
        buf.face(a - 1, a, k - 1)
        buf.face(a, k, k - 1)
      }
    }
  }
}

const pair = (pt) => Math.round(1000 * pt.x) + ',' + Math.round(-1000 * pt.y)
export function drawValleyLeaf(blade, pigment, marking) {
  const { base, tip, side } = blade
  const across = new Vector3(tip.y - base.y, base.x - tip.x, 0).setLength(side.length())
  const edge = (u) =>
    Array.from({ length: 17 }, (_, j) => {
      const t = j / 16
      return midrib(blade, t).addScaledVector(across, breadth(t) * u)
    })
  const strip = (a, b, color) =>
    '<path d="M' +
    [...edge(a), ...edge(b).reverse()].map(pair).join('L') +
    'Z" fill="#' +
    color.getHexString() +
    '"/>'
  const color = new Color(pigment)
  let art = ''
  for (const sign of [-1, 1]) {
    const c = color.clone().multiplyScalar(1 + sign * 0.23)
    art += strip(0, sign, c)
    if (marking)
      art += strip(sign * (0.93 - 0.21 * marking), sign, creamTint(c.clone(), Math.sqrt(marking)))
    for (const u of [0.26, 0.49, 0.71])
      art += strip(sign * u, sign * (u + 0.022), creamTint(c.clone(), 0.11))
  }
  return art + strip(-0.029, 0.029, creamTint(color, 0.42))
}

// Distances are measured in local flower radii down from the pedicel.
// Follow the surface out over the six curled lobes, then back up inside.
const bellProfile = [
  [0, 0],
  [0.09, 0.42],
  [0.36, 0.83],
  [0.81, 1],
  [1.19, 0.94],
  [1.53, 0.73],
  [1.65, 0.69, 0.15],
  [1.78, 0.73, 0.55],
  [1.8, 0.77, 1],
  [1.76, 0.68, 0.93],
  [1.61, 0.6, 0.28],
  [1.47, 0.62],
  [1.19, 0.83],
  [0.83, 0.89],
  [0.67, 0],
]
function pivotOf({ center, axis, radii }) {
  return center.clone().addScaledVector(axis, radii.x)
}
const tau = 2 * Math.PI

export function valleyBloomMesh(buf, p, head, poly, detailed) {
  const { stage, center, axis, radii, rank, tint, shade } = head
  const u = new Vector3(1, 0, 0)
  if (Math.abs(axis.x) > 0.95) u.set(0, 0, 1)
  u.projectOnPlane(axis).normalize()
  const v = axis.clone().cross(u)
  const pivot = pivotOf(head)
  const color = (hex) => leafTint(new Color(hex).multiplyScalar(shade), p, rank)
  const r = radii.x
  const sides = detailed ? 48 : poly ? 12 : 24
  function lathe(profile, n, pigment, ox = 0, oy = 0) {
    let prev
    for (const [row, [h, radius, curl = 0]] of profile.entries()) {
      const start = buf.n
      const pole = radius === 0
      for (let j = 0; j < (pole ? 1 : n); j++) {
        const a = (tau * j) / n
        const lobe = 0.5 + 0.5 * Math.cos(6 * a)
        const span = radius + 0.34 * lobe * curl
        const depth = h + (0.49 * lobe - 0.08) * curl
        const x = span * Math.cos(a) + ox,
          z = span * Math.sin(a) + oy
        const pt = center
          .clone()
          .addScaledVector(axis, depth * r)
          .addScaledVector(u, x * r)
          .addScaledVector(v, z * r)
        const inside = profile === bellProfile && row > 8
        const paint = pigment
          .clone()
          .multiplyScalar((inside ? 0.52 : 1) * (1.15 - 0.17 * depth - 0.12 * x + 0.13 * z))
        buf.point(pt, 0.052 + 0.027 * x, 0.48 + 0.13 * depth, paint, pivot, rank)
      }
      if (row > 0) {
        for (let j = 0; j < n; j++) {
          const k = (j + 1) % n
          if (pole) buf.face(prev + j, prev + k, start)
          else if (profile[row - 1][1] === 0) buf.face(prev, start + k, start + j)
          else {
            buf.face(prev + j, prev + k, start + j)
            buf.face(prev + k, start + k, start + j)
          }
        }
      }
      prev = start
    }
  }
  const pigment = color(tint)
  if (stage === 'bell') {
    lathe(bellProfile, sides, pigment)
    lathe(
      [
        [0.75, 0],
        [0.85, 0.11],
        [1.68, 0.12],
        [1.77, 0],
      ],
      6,
      color('#edbd44'),
    )
    if (!poly)
      for (let j = 0; j < 6; j++) {
        const angle = (j * tau) / 6
        lathe(
          [
            [0.75, 0],
            [1.01, 0.052],
            [1.34, 0.09],
            [1.48, 0],
          ],
          detailed ? 8 : 4,
          color('#feb331'),
          0.33 * Math.cos(angle),
          0.33 * Math.sin(angle),
        )
      }
  } else {
    const steps = poly ? 5 : detailed ? 15 : 9
    const bud = stage === 'bud'
    const profile = Array.from({ length: steps + 1 }, (_, i) => {
      const a = (i * Math.PI) / steps
      return [1 - Math.cos(a), i === 0 || i === steps ? 0 : Math.sin(a) * (bud ? 0.78 : 1)]
    })
    lathe(profile, sides / 2, pigment)
    if (!bud)
      lathe(
        [
          [1.92, 0],
          [1.98, 0.18],
          [2.09, 0.084],
          [2.1, 0],
        ],
        6,
        color('#772e1d'),
      )
  }
}

export function drawValleyBloom(p, head) {
  const { center, axis, radii, rank, tint, shade, stage } = head
  const pivot = pivotOf(head)
  const degree = Math.round((Math.atan2(axis.x, -axis.y) * 180) / Math.PI)
  const pigment = leafTint(new Color(tint).multiplyScalar(shade), p, rank)
  const fill = (k) => '#' + pigment.clone().multiplyScalar(k).getHexString()
  const bright = '#' + creamTint(pigment.clone(), 0.78).getHexString()
  const scale = Number((100 * radii.x).toFixed(3))
  let art =
    '<g data-stage="' +
    stage +
    '" transform="translate(' +
    pair(center) +
    ') rotate(' +
    degree +
    ') scale(' +
    scale +
    ')">'
  if (stage === 'bell') {
    art +=
      '<path fill="' +
      fill(0.37) +
      '" d="M0,0C-8,0 -13,8 -8,15Q-7,17 -11,19Q-8,20 -6,19Q-3,24 0,20Q4,23 6,19L11,19Q7,17 8,15C13,8 8,0 0,0Z"/>'
    art +=
      '<path fill="' +
      fill(1) +
      '" d="M0,0C-7,0 -11,8 -7,14Q-6,16 -9,18Q-5,16 -4,20Q-1,16 1,20Q4,16 8,18C4,14 13,3 0,0Z"/>'
    art += '<path fill="' + bright + '" d="M-1,2Q-9,4 -6,12Q-5,6 -1,2Z"/>'
    art += '<path fill="#e9ab2f" d="M-1,19L1,19Q2,23 0,23Q-2,23 -1,19Z"/>'
  } else {
    const bud = stage === 'bud'
    const w = bud ? 8 : 10
    art += '<ellipse cx="0" cy="10" rx="' + w + '" ry="10" fill="' + fill(0.55) + '"/>'
    art += '<ellipse cx="-1" cy="9" rx="' + (w - 1) + '" ry="9" fill="' + fill(1) + '"/>'
    art += '<ellipse cx="-3" cy="6" rx="2" ry="2.4" fill="' + bright + '"/>'
    if (!bud) art += '<circle cx="1" cy="19" r="1.35" fill="#783222"/>'
  }
  return { pivot, art: art + '</g>' }
}
