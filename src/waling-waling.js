import { Color, Vector3 } from 'three'
import { leafTint } from './condition.js'

const tau = Math.PI * 2

// A mounted epiphyte: monopodial stems rise from a short trunk section,
// each carrying two ranks of strap leaves. Silvery aerial roots grip the
// mount and hang past it. Flower spikes leave the upper leaf axils and
// arch out of the leaf fan so the flat blooms face away from the stem.
export function growWalingWaling({
  p,
  form,
  w,
  kink,
  trunk,
  rand,
  offset,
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
  // The mount is a cut length of host trunk, slightly leaning, with one
  // sawn stub. The orchid stems sit on and beside its top.
  const mountTop = radial(offset + 0.6, 0.02 * kink, 0.26)
  const mount = limb(
    [v(), radial(offset, 0.012 * kink, 0.13), mountTop],
    trunk * 1.02,
    trunk * 0.92,
    'trunk',
    10,
  )
  const stubBase = radial(offset + 0.3, 0.01 * kink, 0.16)
  limb(
    [stubBase, stubBase.clone().add(radial(offset + 2.4, 0.07, 0.04))],
    trunk * 0.55,
    trunk * 0.36,
    'trunk',
    6,
  )

  function spike(origin, a, main) {
    const reach = (main ? 0.27 : 0.21) * w
    const rise = main ? 0.24 : 0.2
    const line = limb(
      [
        origin,
        origin.clone().add(radial(a, reach * 0.45, rise * 0.3)),
        origin.clone().add(radial(a, reach * 0.82, rise * 0.72)),
        origin.clone().add(radial(a, reach, rise)),
      ],
      0.0075,
      0.0032,
      'spike',
      16,
    )
    const count = main ? 6 : 4
    for (let k = 0; k < count; k++) {
      const group = cluster()
      const radius = decoration(0.075, 0.085) * (main ? 1 : 0.9)
      const shade = decoration(0.85, 1.14)
      const turn = decoration(-0.16, 0.16)
      // Spring carries buds, summer opens the lower flowers first, autumn
      // is the peak and a few long-lasting blooms linger into winter.
      const stage = p.season === 'Spring' || (p.season === 'Summer' && k >= count - 3) ? 'bud' : 'flower'
      const gate = p.season === 'Winter' ? 0.45 : 1
      if (group.density >= fullness * gate) continue
      const at = line[Math.round(4 + (12 * k) / (count - 1))]
      const side = k % 2 ? 1 : -1
      ornaments.push({
        center: at,
        stage,
        shade,
        rank: group.rank,
        tint: form.petal,
        axis: radial(a + side * 0.53 + turn, 1, 0.32).normalize(),
        radii: v(radius, radius * (stage === 'bud' ? 1.41 : 1.12), radius),
      })
    }
  }

  for (let i = 0; i < p.branches; i++) {
    const main = i === 0
    const a = offset + i * 2.25
    const fan = a + 2.06 + (main ? 0 : i % 2 ? 0.85 : -0.85)
    // Spread extra stems over the mount without pushing later shoots below ground.
    const level = i / (p.branches - 1)
    const base = mount[Math.round(10 - 6 * level)]
    const top = radial(a + 0.3 * kink, main ? 0.05 : 0.23, main ? 0.88 : 0.76 - 0.11 * level)
    const knee = mix(base, top, 0.5).add(radial(a + 1.2, 0.018 * kink, 0))
    const stem = limb([base, knee, top], trunk * (main ? 0.4 : 0.32), trunk * 0.2, 'branch', 16)

    // Thick silvery roots leave the lower stem, wrap the mount and some
    // hang free below it, ending in a green growing tip.
    const roots = main ? 7 : 5
    for (let k = 0; k < roots; k++) {
      const start = stem[1 + (k % 4)]
      const angle = a + rand(-1.5, 1.5)
      const hang = k % 3 === 2
      const endY = hang ? rand(0.03, 0.09) : rand(0.08, 0.2)
      const drift = rand(0.5, 1.3) * (k % 2 ? 1 : -1)
      const path = [start]
      for (let j = 1; j <= 4; j++) {
        const t = j / 4
        const grip = hang && t > 0.6 ? 0.085 + 0.05 * t : trunk * 1.38
        path.push(radial(angle + drift * t, grip, start.y + (endY - start.y) * t ** 1.15))
      }
      const line = limb(path, 0.013, 0.008, 'stubble', 14)
      const end = line.at(-1)
      const tip = end.clone().add(radial(angle + drift, hang ? 0.012 : 0.004, -0.026))
      tip.y = Math.max(0.012, tip.y)
      limb([end, tip], 0.0076, 0.0024, 'stubble', 4)
    }

    // Two ranks of leathery strap leaves, recurved low on the stem and
    // more upright toward the growing tip. They stay through winter.
    const nodes = main ? 16 : 14
    for (let j = 0; j < nodes; j++) {
      const s = 0.06 + (0.9 * j) / (nodes - 1)
      const at = stem[Math.round(s * 16)]
      const span = leafSize * rand(0.85, 1.1) * (1.06 - 0.34 * s) * (main ? 1 : 0.86)
      const dir = fan + (j % 2) * Math.PI + rand(-0.09, 0.09)
      leaf(
        at,
        dir,
        span * (0.72 + 0.16 * (1 - s)) * w,
        span * (0.48 + 0.36 * s),
        span * 0.135,
        span * 0.15,
        rand(0.72, 1.16),
      )
    }

    // Spikes emerge from upper leaf axils, turned out of the leaf fan.
    if (i < 2) spike(stem[8], fan + Math.PI / 2, main)
    if (main) spike(stem[12], fan - Math.PI / 2 + 0.45, false)
  }
}

// The face center is the shedding pivot shared by the mesh and the SVG.
function frame({ center, axis, radii, tint, shade, rank }, p) {
  const pivot = center.clone().addScaledVector(axis, radii.y)
  const pigment = (color) => leafTint(new Color(color).multiplyScalar(shade), p, rank)
  const edge = pigment(tint)
  return {
    pivot,
    radius: radii.x,
    edge,
    pale: edge.clone().lerp(pigment('#fff5f7'), 0.78),
    tawny: edge.clone().lerp(pigment('#e8b13c'), 0.3),
    vein: pigment('#57103a'),
    lip: pigment('#8e0e4f'),
    column: pigment('#fff3c4'),
    stalk: pigment('#6f8f3f'),
  }
}

// Sweep closed rings along a spine. Each row gives the spine point, the
// half width and half depth of the ring and a pigment that may vary across
// the width, which is how the lateral sepals get their netted veins.
function sweep(buf, rows, across, depth, count, pivot, rank, fold = 0) {
  const start = buf.n
  for (const [j, row] of rows.entries()) {
    for (let i = 0; i < count; i++) {
      const a = (tau * i) / count
      const u = Math.cos(a),
        s = Math.sin(a)
      const pos = row.point
        .clone()
        .addScaledVector(across, u * row.width)
        .addScaledVector(depth, s * row.depth - fold * u * u)
      buf.point(pos, 0.5 + 0.08 * u, 0.42 + 0.1 * (j / (rows.length - 1)), row.color(u), pivot, rank)
      if (!j) continue
      const prev = start + (j - 1) * count
      const l = prev + i,
        r = prev + ((i + 1) % count)
      buf.face(l, r, l + count)
      buf.face(r, r + count, l + count)
    }
  }
  const end = buf.n - count
  for (let i = 1; i < count - 1; i++) {
    buf.face(start, start + i + 1, start + i)
    buf.face(end, end + i, end + i + 1)
  }
}

export function walingMesh(buf, p, head, poly, detailed) {
  const { center, axis, stage, rank } = head
  const { pivot, radius: R, edge, pale, tawny, vein, lip, column, stalk } = frame(head, p)
  const up = new Vector3(0, 1, 0).addScaledVector(axis, -axis.y).normalize()
  const right = new Vector3().crossVectors(up, axis).normalize()
  const count = detailed ? 18 : poly ? 8 : 12
  const scratch = new Color()

  // Pedicel and the ribbed ovary behind the flower.
  const along = (t) => center.clone().lerp(pivot, t)
  sweep(
    buf,
    [
      { point: center, width: R * 0.07, depth: R * 0.07, color: () => stalk },
      { point: along(0.45), width: R * 0.09, depth: R * 0.09, color: () => stalk },
      {
        point: along(0.8),
        width: R * 0.13,
        depth: R * 0.13,
        color: (u) => scratch.copy(stalk).lerp(edge, 0.3 + 0.3 * Math.abs(u)),
      },
      { point: pivot, width: R * 0.1, depth: R * 0.1, color: () => edge },
    ],
    right,
    up,
    count,
    pivot,
    rank,
  )

  if (stage === 'bud') {
    // A plump striped bud nodding up from the ovary.
    const rows = []
    for (let j = 0; j <= 5; j++) {
      const t = j / 5
      const point = pivot
        .clone()
        .addScaledVector(axis, R * 1.05 * t)
        .addScaledVector(up, R * 0.34 * t * t)
      const swell = Math.sin(Math.PI * (0.12 + 0.82 * t)) ** 0.75
      rows.push({
        point,
        width: R * 0.34 * swell + R * 0.012,
        depth: R * 0.3 * swell + R * 0.012,
        color: (u) =>
          scratch
            .copy(pale)
            .lerp(edge, 0.25 + 0.65 * t)
            .lerp(vein, 0.4 * Math.abs(Math.sin(u * 4.5)) ** 6),
      })
    }
    sweep(buf, rows, right, up, count, pivot, rank)
    return
  }

  // Five broad flat tepals make the round face: a pale dorsal sepal and
  // petals above, two larger tawny lateral sepals netted with dark veins
  // below. Angles are measured from straight up in the face plane.
  const tepals = [
    { angle: 0, length: 1.02, width: 0.4, back: -0.03, lower: false },
    { angle: 1.08, length: 0.97, width: 0.42, back: 0.01, lower: false },
    { angle: -1.08, length: 0.97, width: 0.42, back: 0.01, lower: false },
    { angle: 2.24, length: 1.08, width: 0.55, back: -0.05, lower: true },
    { angle: -2.24, length: 1.08, width: 0.55, back: -0.05, lower: true },
  ]
  for (const tepal of tepals) {
    const dir = up
      .clone()
      .multiplyScalar(Math.cos(tepal.angle))
      .addScaledVector(right, Math.sin(tepal.angle))
    const across = right
      .clone()
      .multiplyScalar(Math.cos(tepal.angle))
      .addScaledVector(up, -Math.sin(tepal.angle))
    const rows = []
    for (let j = 0; j <= 5; j++) {
      const t = j / 5
      const point = pivot
        .clone()
        .addScaledVector(dir, R * tepal.length * (0.06 + 0.94 * t))
        .addScaledVector(axis, R * (tepal.back + 0.05 * Math.sin(Math.PI * t) - 0.09 * t * t))
      const breadth = Math.sin(Math.PI * (0.1 + 0.86 * t)) ** 0.62
      rows.push({
        point,
        width: R * tepal.width * breadth + R * 0.01,
        depth: R * 0.035,
        color: (u) => {
          if (tepal.lower) {
            const net = Math.max(
              Math.abs(Math.sin(Math.PI * u * (2.7 - 1.3 * t))) ** 4,
              Math.abs(Math.sin(Math.PI * (t * 6.5 + u * 0.8))) ** 6,
            )
            return scratch
              .copy(tawny)
              .lerp(edge, 0.4 + 0.3 * t)
              .lerp(vein, 0.85 * net)
          }
          const blotch = (1 - t) ** 2 * (1 - Math.abs(u))
          const spots = Math.max(0, Math.sin(u * 8 + tepal.angle * 7 + t * 5)) ** 8 * (1 - t)
          return scratch.copy(pale).lerp(edge, Math.min(1, 0.85 * blotch + 0.55 * spots + 0.18 * t * t))
        },
      })
    }
    // Orient the ring so its normal follows the tepal's outward growth.
    sweep(buf, rows, across.negate(), axis, count, pivot, rank, R * 0.055)
  }

  // The small fleshy lip juts down and forward under a pale column.
  const lipRows = []
  for (let j = 0; j <= 4; j++) {
    const t = j / 4
    lipRows.push({
      point: pivot
        .clone()
        .addScaledVector(up, -R * (0.04 + 0.36 * t))
        .addScaledVector(axis, R * (0.05 + 0.17 * Math.sin(Math.PI * (0.15 + 0.7 * t)))),
      width: R * (0.15 * Math.sin(Math.PI * (0.18 + 0.74 * t)) + 0.015),
      depth: R * 0.09,
      color: (u) => scratch.copy(lip).lerp(column, Math.max(0, 1 - Math.abs(u) * 2.4) * (1 - t) * 0.75),
    })
  }
  sweep(buf, lipRows, right, axis, count, pivot, rank)
  sweep(
    buf,
    [
      {
        point: pivot.clone().addScaledVector(axis, R * 0.02),
        width: R * 0.1,
        depth: R * 0.1,
        color: () => column,
      },
      {
        point: pivot
          .clone()
          .addScaledVector(axis, R * 0.2)
          .addScaledVector(up, R * 0.05),
        width: R * 0.075,
        depth: R * 0.075,
        color: () => column,
      },
    ],
    right,
    up,
    count,
    pivot,
    rank,
  )
}

export function drawWaling(p, head) {
  const { center, axis, stage } = head
  const { pivot, radius, edge, pale, tawny, vein, lip, column, stalk } = frame(head, p)
  const hex = (color, scale = 1) => '#' + color.clone().multiplyScalar(scale).getHexString()
  const pair = (v) => Math.round(v.x * 1000) + ',' + Math.round(-v.y * 1000)
  let art = `<path d="M${pair(center)}L${pair(pivot)}" stroke="${hex(stalk)}" stroke-width="${Math.max(2, radius * 90)}" fill="none"/>`
  const face = Math.abs(axis.z)
  const width = radius * 1000 * (0.3 + 0.7 * face)
  const height = radius * 1000 * (0.72 + 0.28 * face)
  art += `<g transform="translate(${pair(pivot).replace(',', ' ')}) scale(${width / 100} ${height / 100})">`
  if (stage === 'bud') {
    art += `<path d="M0,0C-34,-26 -30,-84 0,-112C30,-84 34,-26 0,0Z" fill="${hex(edge)}"/>`
    art += `<path d="M0,-4C-14,-34 -12,-78 0,-108C12,-78 14,-34 0,-4Z" fill="${hex(pale, 0.96)}"/>`
    for (const x of [-18, 18])
      art += `<path d="M${x * 0.4},-8Q${x},-56 ${x * 0.55},-96" stroke="${hex(vein)}" stroke-width="4" fill="none"/>`
  } else {
    const tepals = [
      [128, 1.04, 1.4, true],
      [-128, 1.04, 1.4, true],
      [62, 0.9, 1.05, false],
      [-62, 0.9, 1.05, false],
      [0, 0.94, 1, false],
    ]
    for (const [angle, length, breadth, lower] of tepals) {
      art += `<g transform="rotate(${angle}) scale(${breadth} ${length})">`
      art += `<path d="M0,0C-40,-24 -38,-82 0,-100C38,-82 40,-24 0,0Z" fill="${hex(lower ? tawny : pale)}"/>`
      if (lower) {
        for (const x of [-24, -12, 0, 12, 24])
          art += `<path d="M0,-4Q${x * 1.25},-52 ${x},-92" stroke="${hex(vein)}" stroke-width="4.5" fill="none"/>`
        for (const y of [-34, -58, -80])
          art += `<path d="M-30,${y}Q0,${y - 12} 30,${y}" stroke="${hex(vein)}" stroke-width="3" fill="none" opacity="0.65"/>`
      } else {
        art += `<path d="M0,0C-20,-12 -16,-44 0,-58C16,-44 20,-12 0,0Z" fill="${hex(edge)}" opacity="0.75"/>`
        for (const [x, y] of [
          [-16, -30],
          [14, -42],
          [-8, -58],
          [18, -22],
        ])
          art += `<circle cx="${x}" cy="${y}" r="5" fill="${hex(edge)}"/>`
      }
      art += '</g>'
    }
    art += `<path d="M0,2C-17,10 -15,34 0,44C15,34 17,10 0,2Z" fill="${hex(lip)}"/>`
    art += `<circle cx="0" cy="2" r="10" fill="${hex(column)}"/>`
  }
  art += '</g>'
  return { pivot, art }
}
