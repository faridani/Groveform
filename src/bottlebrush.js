import { Color, Vector3 } from 'three'
import { leafTint } from './condition.js'

// Woody canes carry alternate sprays of narrow leaves. The last segment of
// each shoot sets the axis of a whole flower spike or a row of seed capsules.
export function growBottlebrush({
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
  decoration: d,
  fullness,
  ornaments,
  v,
}) {
  function shoot(line, a, terminal) {
    const start = terminal ? 5 : 1
    for (let j = start; j < line.length; j++) {
      const t = j / (line.length - 1)
      for (let k = 0; k < 3; k++) {
        const angle = a + (j * 3 + k) * phi
        const span = leafSize * rand(0.76, 1.21)
        leaf(
          line[j],
          angle,
          span * rand(0.68, 1),
          span * (t * 0.73 - rand(0.16, 0.67)),
          span * 0.147,
          span * 0.14,
          rand(0.61, 1.25) * (0.74 + t * 0.39),
        )
      }
    }
    const group = cluster()
    const size = d(0.85, 1.15) * (terminal ? 1.12 : 0.91)
    const shade = d(0.87, 1.15)
    const capsule = p.season === 'Autumn'
    const density = p.season === 'Spring' ? 0.72 : capsule ? 1.25 : 0.94
    if (p.season === 'Winter' || group.density * density >= fullness) return
    const center = line.at(-1)
    const radius = size * (capsule ? 0.016 : 0.035)
    const length = size * (capsule ? 0.074 : 0.127)
    ornaments.push({
      center,
      radii: v(radius, length, radius),
      rank: group.rank,
      shade,
      tint: capsule ? form.pod : form.petal,
      capsule,
      axis: center.clone().sub(line.at(-3)).normalize(),
    })
  }

  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const a = offset + i * phi
    const reach = w * (0.035 + 0.29 * Math.sqrt(1 - t)) * rand(0.84, 1.06)
    const height = 0.38 + 0.45 * t + rand(-0.037, 0.022)
    const foot = radial(a, w * rand(0.015, 0.054))
    const tip = radial(a, reach, height)
    const knee = radial(a + 0.29 * kink, reach * 0.28, height * 0.44)
    const arc = radial(a - 0.12 * kink, reach * 0.81, height * 0.84)
    const cane = limb([foot, knee, arc, tip], trunk, trunk * 0.18, 'trunk', 18)
    shoot(cane, a, true)
    for (let j = 0; j < 3; j++) {
      const start = cane[5 + j * 4]
      const dir = a + (j % 2 ? 1 : -1) * rand(0.59, 1.36)
      const end = start.clone().add(radial(dir, w * rand(0.118, 0.201), rand(0.103, 0.19)))
      const bend = mix(start, end, 0.55).add(radial(dir + 1.57, 0.033 * kink, -0.032))
      shoot(limb([start, bend, end], trunk * 0.45, trunk * 0.13, 'branch', 10), dir, false)
    }
  }
}

// Project the same spiral of radial stamens in the drawing and on the mesh.
// The ends taper into the axis. Seed capsules are shorter and thicker.
function transverse(axis) {
  const side = new Vector3(axis.y, -axis.x, 0).normalize()
  if (!side.lengthSq()) side.set(1, 0, 0)
  return side
}

function spiral({ center, axis, radii, rank, capsule }, count, emit) {
  const side = transverse(axis)
  const across = axis.clone().cross(side)
  for (let j = 0; j < count; j++) {
    const t = (j + 0.45) / count
    const angle = rank * 41 + j * 2.399963
    const x = Math.cos(angle),
      z = Math.sin(angle)
    const outward = side.clone().multiplyScalar(x).addScaledVector(across, z)
    const tangent = across.clone().multiplyScalar(x).addScaledVector(side, -z)
    const root = center.clone().addScaledVector(axis, t * radii.y)
    const reach = radii.x * (0.91 + 0.12 * Math.sin(j * 79 + rank)) * (1 - 0.49 * (2 * t - 1) ** 6)
    const tip = root
      .clone()
      .addScaledVector(outward, reach)
      .addScaledVector(axis, reach * (capsule ? 0.23 : 0.48))
    emit(root, tip, tangent, 0.88 + 0.25 * outward.y + 0.21 * t)
  }
}

export function brushMesh(buf, p, head, poly, detailed) {
  const { center, axis, radii, rank, shade, tint, capsule } = head
  const pivot = center.clone().addScaledVector(axis, radii.y * 0.5)
  const petals = leafTint(new Color(tint).multiplyScalar(shade), p, rank)
  const anther = leafTint(new Color(capsule ? '#e6b97c' : '#ffce58'), p, rank)
  const count = capsule ? 28 : detailed ? 224 : poly ? 64 : 132
  const width = radii.x * (capsule ? 0.32 : detailed ? 0.078 : poly ? 0.21 : 0.124)
  // A narrow central stalk connects all the filament bases. It shares
  // their pivot and shedding rank, even when an entire spike drops.
  const core = petals.clone().multiplyScalar(0.48)
  const edge = transverse(axis).multiplyScalar(radii.x * (capsule ? 0.31 : 0.12))
  const start = buf.n
  for (let i = 0; i < 6; i++) {
    const point = center.clone().add(edge)
    buf.point(point, 0.57, 0.45, core, pivot, rank)
    buf.point(point.addScaledVector(axis, radii.y), 0.65, 0.53, core, pivot, rank)
    edge.applyAxisAngle(axis, Math.PI / 3)
  }
  for (let i = 0; i < 6; i++) {
    const a = start + 2 * i,
      b = start + 2 * ((i + 1) % 6)
    buf.face(a, b, a + 1)
    buf.face(b, b + 1, a + 1)
    if (i > 0 && i < 5) {
      buf.face(start, b, a)
      buf.face(start + 1, a + 1, b + 1)
    }
  }
  // Texture coordinates stay inside the solid center of the leaf atlas.
  spiral(head, count, (base, tip, tangent, light) => {
    const start = buf.n
    const shade = petals.clone().multiplyScalar(light)
    const rim = base.clone().lerp(tip, capsule ? 0.71 : 0.88)
    const side = tangent.multiplyScalar(width)
    const cross = axis.clone().multiplyScalar(width)
    buf.point(base, 0.57, 0.45, shade.clone().multiplyScalar(0.46), pivot, rank)
    for (const point of [
      rim.clone().add(side),
      rim.clone().add(cross),
      rim.clone().sub(side),
      rim.clone().sub(cross),
    ])
      buf.point(point, 0.64, 0.52, shade, pivot, rank)
    // At voxel scale the pollen would cover the entire flower.
    buf.point(tip, 0.67, 0.54, p.style === 'Voxel' ? shade : anther, pivot, rank)
    for (let k = 0; k < 4; k++) {
      const a = start + 1 + k,
        b = start + 1 + ((k + 1) % 4)
      buf.face(start, b, a)
      buf.face(start + 5, a, b)
    }
  })
}

export function drawBrush(head, pigment) {
  const { radii, capsule, center, axis } = head
  const point = (v) => Math.round(v.x * 1000) + ',' + Math.round(-v.y * 1000)
  const facets = ['', '']
  let dots = ''
  const width = radii.x * (capsule ? 0.41 : 0.21)
  spiral(head, capsule ? 28 : 90, (base, tip, tangent, light) => {
    const edge = tip.clone().addScaledVector(tangent, width)
    const other = tip.clone().addScaledVector(tangent, -width)
    facets[light > 1 ? 1 : 0] += 'M' + point(base) + 'L' + point(edge) + 'L' + point(other) + 'Z'
    if (tip.z > base.z) dots += 'M' + point(tip) + 'h3v3h-3Z'
  })
  const dark = '#' + new Color(pigment).multiplyScalar(0.53).getHexString()
  const end = center.clone().addScaledVector(axis, radii.y)
  const side = transverse(axis).multiplyScalar(0.51 * radii.x)
  const body = [
    center.clone().add(side),
    end.clone().add(side),
    end.clone().sub(side),
    center.clone().sub(side),
  ]
  const base = '<path d="M' + body.map(point).join('L') + 'Z" fill="' + dark + '"/>'
  return (
    base +
    '<g stroke="none"><path d="' +
    facets[0] +
    '" fill="' +
    dark +
    '"/><path d="' +
    facets[1] +
    '" fill="' +
    pigment +
    '"/><path d="' +
    dots +
    '" fill="' +
    (capsule ? '#e6b97c' : '#ffce58') +
    '"/></g>'
  )
}
