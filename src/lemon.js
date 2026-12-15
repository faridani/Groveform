import { Color, Vector3 } from 'three'
import { leafTint } from './condition.js'

// A low, crooked trunk carries a fan of arching boughs. Build each shoot
// once and use its actual nodes for leaves, blossoms and hanging fruit.
export function growLemon({
  p,
  w,
  form,
  v,
  trunk,
  leafSize,
  roots,
  limb,
  blade,
  leaf,
  bud,
  cluster,
  ornaments,
  rand,
  decoration: d,
  fullness,
  kink,
  phi,
  tau,
  offset,
  radial,
  mix,
}) {
  roots()
  const trunkLine = limb(
    [
      v(),
      radial(offset, 0.014 * kink, 0.2),
      radial(offset + 2.1, 0.029 * kink, 0.36),
      radial(offset + 3.9, 0.047 * kink, 0.58),
      radial(offset + 5.8, 0.031 * kink, 0.77),
    ],
    trunk,
    trunk * 0.12,
    'trunk',
    40,
  )

  function foliage(line, a, light) {
    for (let i = 1; i < line.length; i++) {
      const t = i / (line.length - 1)
      const span = leafSize * rand(0.67, 1.17)
      const dir = a + (i % 2 ? 1 : -1) * rand(0.44, 1.89)
      leaf(
        line[i],
        dir,
        span,
        span * (0.54 * t + rand(-0.71, 0.17)),
        span * 0.307,
        0.18 * span,
        light * rand(0.68, 1.29),
      )
    }
  }

  // All seasonal choices come from the decoration stream. A bare winter
  // shoot keeps the same leaf placements and fork angles as a spring one.
  function crop(node, a, main) {
    const group = cluster()
    const radius = d(0.023, 0.031) * (main ? 1.09 : 0.89) * (p.season === 'Spring' ? 1.21 : 1)
    const tilt = d(0.038, 0.32)
    const shade = d(0.86, 1.15)
    const angle = a + d(-0.6, 0.6)
    const spring = p.season === 'Spring'
    // Allow more shoots to flower than set fruit, even with the lighter spring foliage.
    if (spring) group.density *= 0.8
    const keep = spring ? 1 : p.season === 'Winter' ? 0.41 : p.season === 'Autumn' ? 0.82 : 0.94
    if (group.density >= fullness * keep * (main ? 1 : 0.72)) return
    if (spring) {
      // A tilted five-petal cup and gold pollen share one shedding rank.
      const normal = radial(angle, 0.78, 0.625).normalize()
      const left = radial(angle + Math.PI / 2, 1)
      const up = left.clone().cross(normal)
      for (let k = 0; k < 5; k++) {
        const dir = left.clone().applyAxisAngle(normal, (k * tau) / 5)
        const transverse = up.clone().applyAxisAngle(normal, (k * tau) / 5)
        const tip = node
          .clone()
          .addScaledVector(dir, radius)
          .addScaledVector(normal, radius * 0.47)
        blade(node, tip, transverse.multiplyScalar(0.44 * radius), 0.002, shade, form.petal, group)
      }
      bud(
        node.clone().addScaledVector(normal, radius * 0.29),
        radius * 0.32,
        radius * 0.31,
        '#ffaf13',
        group,
      )
      return
    }
    // The attachment is at the stalk, so scaling the fruit cannot open
    // a gap between the top of the lemon and its branch.
    ornaments.push({
      lemon: true,
      center: node,
      axis: radial(angle, tilt, -1).normalize(),
      radii: v(radius, radius * 3.12, radius),
      shade,
      rank: group.rank,
      tint: form.rind[p.season],
    })
  }

  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const a = offset + phi * i + rand(-0.23, 0.23)
    const reach = w * 0.316 * Math.sqrt(1 - t * t) * rand(0.85, 1.04)
    const start = trunkLine[Math.round(11 + 28 * t)]
    const tip = radial(a, reach, 0.411 + 0.406 * t + rand(-0.036, 0.035))
    const radius = trunk * (0.56 - 0.39 * t)
    const elbow = mix(start, tip, 0.52).add(radial(a + 1.57, rand(-0.052, 0.052) * kink, 0.046))
    const branch = limb([start, elbow, tip], radius, radius * 0.23, 'branch', 14)
    for (let j = 0; j < 4; j++) {
      const origin = branch[5 + 3 * j]
      const dir = a + [1.52, -1.27, 0.91, 0][j] + rand(-0.28, 0.28)
      const end = origin.clone().add(radial(dir, w * rand(0.084, 0.159), rand(0.025, 0.116)))
      const bent = mix(origin, end, 0.51).add(radial(dir + 1.57, 0.017 * kink, rand(0.028, 0.061)))
      const shoot = limb([origin, bent, end], radius * 0.31, 0.0012, 'branch', 11)
      foliage(shoot, dir, 0.84 + 0.26 * t)
      crop(shoot.at(-1), dir, true)
      for (const sign of [-1, 1]) {
        const joint = shoot[sign < 0 ? 4 : 8]
        const b = dir + sign * rand(0.84, 1.52)
        const last = joint.clone().add(radial(b, w * rand(0.061, 0.108), rand(-0.032, 0.09)))
        const knee = mix(joint, last, 0.47).add(v(0, 0.022, 0))
        const spur = limb([joint, knee, last], 0.0024 * Math.sqrt(p.girth / 100), 0.00072, 'branch', 9)
        foliage(spur, b, rand(0.81, 1.23))
        if (sign === -1 && j === 2) crop(spur.at(-1), b, false)
      }
    }
  }
}

// Distance down from the branch and radius at each ring. The first
// rings form the stalk and green calyx, the last two form the pointed tip.
const profile = [
  [0, 0.065],
  [0.098, 0.082],
  [0.131, 0.313],
  [0.156, 0.287],
  [0.18, 0.46],
  [0.234, 0.697],
  [0.345, 0.91],
  [0.465, 1],
  [0.596, 0.986],
  [0.729, 0.87],
  [0.828, 0.65],
  [0.91, 0.32],
  [0.946, 0.205],
  [0.981, 0.158],
]

export function lemonMesh(buf, p, fruit, poly, detailed) {
  return citrusMesh(buf, p, fruit, poly, detailed, profile, 1)
}

// Revolve the rind and five-lobed calyx together. The blossom end can
// either project beyond the final ring or fold inward to form a navel.
export function citrusMesh(buf, p, fruit, poly, detailed, rings, end) {
  const { center, axis, radii, rank, tint, shade } = fruit
  const sides = p.style === 'Cubism' ? 5 : poly ? 8 : detailed ? 32 : 15
  const pivot = center.clone().addScaledVector(axis, radii.y * 0.54)
  const rind = leafTint(new Color(tint).multiplyScalar(shade), p, rank)
  const stem = leafTint(new Color('#577336'), p, rank)
  const side = new Vector3(-axis.y, axis.x, 0).normalize()
  const start = buf.n
  const at = (t) => center.clone().addScaledVector(axis, t * radii.y)
  buf.point(center, 0.62, 0.45, stem, pivot, rank)
  for (const [i, [t, r]] of rings.entries()) {
    const base = at(t)
    for (let j = 0; j < sides; j++) {
      const angle = (j * 2 * Math.PI) / sides
      const direction = side.clone().applyAxisAngle(axis, angle)
      const calyx = i < 4
      const grain = Math.sin(107 * i + 31.73 * j + rank * 57)
      const relief =
        i === 2 ? 1 + 0.21 * Math.cos(angle * 5) : detailed && !calyx ? 1 + 0.016 * grain : 1
      const point = base.clone().addScaledVector(direction, radii.x * r * relief)
      const color = (calyx ? stem : rind).clone().multiplyScalar(1.13 - 0.32 * t + 0.071 * grain)
      // Keep the skin inside the opaque part of the foliage atlas.
      buf.point(point, 0.61 + 0.033 * direction.x, 0.39 + t * 0.17, color, pivot, rank)
      const a = start + 1 + i * sides + j
      const b = start + 1 + i * sides + ((j + 1) % sides)
      if (!i) buf.face(start, b, a)
      else {
        buf.face(a - sides, b - sides, a)
        buf.face(a, b - sides, b)
      }
    }
  }
  const pole = buf.n
  buf.point(at(end), 0.61, 0.56, rind, pivot, rank)
  for (let j = 0; j < sides; j++) buf.face(pole - sides + j, pole - sides + ((j + 1) % sides), pole)
}

export function drawLemon({ center, axis, radii }, pigment) {
  const x = Math.round(1000 * center.x),
    y = Math.round(-1000 * center.y)
  const rotation = (Math.atan2(-axis.y, axis.x) * 180) / Math.PI - 90
  const r = 1000 * radii.x
  const dark = '#' + new Color(pigment).multiplyScalar(0.61).getHexString()
  // Keep path coordinates in drawing units so ink strokes, stitch
  // spacing and halftone dots have the same scale as the leaves.
  const pt = (u, v) => Math.round(u * r * 10) / 10 + ',' + Math.round(v * r * 10) / 10
  const cap = `M${pt(-0.08, 0)}L${pt(0.08, 0)} ${pt(0.08, 0.29)} ${pt(0.44, 0.51)} ${pt(-0.44, 0.51)} ${pt(-0.08, 0.29)}Z`
  const top = pt(0, 0.44)
  const side = `${pt(0.41, 2.77)}C${pt(1.39, 2.05)} ${pt(1.18, 0.55)} ${top}Z`
  const skin =
    `M${top}C${pt(-1.18, 0.55)} ${pt(-1.39, 2.05)} ${pt(-0.41, 2.77)}` +
    `Q${pt(-0.18, 2.91)} ${pt(-0.14, 3.07)}Q${pt(0, 3.18)} ${pt(0.14, 3.07)}Q${pt(0.18, 2.91)} ${side}`
  const shadow = `M${top}Q${pt(1.29, 1.5)} ${pt(-0.2, 2.88)}L${pt(0, 3.12)} ${side}`
  const gleam = pt(-0.68, 1.53)
  const light = `M${gleam}Q${pt(-0.74, 0.94)} ${pt(-0.24, 0.85)}Q${pt(-0.53, 1.05)} ${gleam}Z`
  return `<g transform="translate(${x} ${y}) rotate(${rotation})">
    <path d="${cap}" fill="#577336"/>
    <path d="${skin}" fill="${pigment}"/>
    <path d="${shadow}" fill="${dark}"/>
    <path d="${light}" fill="#fff7bf"/>
  </g>`
}
