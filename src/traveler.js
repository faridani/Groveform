import { Color, Vector3 } from 'three'
import { creamTint, leafTint } from './condition.js'
import { decoration } from './parameters.js'

// Two ranks of stalks form one fan. Each successive sheath starts higher
// on the trunk as the leaves approach the upright central spear.
export function growTraveler({
  p,
  sp,
  w,
  kink,
  v,
  roots,
  limb,
  mix,
  trunk,
  rand,
  leafSize,
  blade,
  cluster,
  fullness,
  ornaments,
}) {
  roots()
  const shift = v(rand(-0.018, 0.018), 0, rand(-0.014, 0.014)).multiplyScalar(kink)
  const stem = limb(
    Array.from({ length: 25 }, (_, i) => {
      const t = i / 24
      return v(0, t * 0.296, 0).addScaledVector(shift, Math.sin(t * 2.4))
    }),
    trunk,
    trunk * 0.87,
    'trunk',
  )
  for (let i = 0; i < p.branches; i++) {
    const f = (i * 2) / (p.branches - 1) - 1
    const outer = Math.abs(f)
    const angle = f * 1.22 + kink * rand(-0.034, 0.034)
    const start = stem[24 - Math.round(outer * 8)]
    const depth = (i % 2 ? 1 : -1) * rand(0.023, 0.075)
    const base = start
      .clone()
      .add(v(Math.sin(angle) * w * rand(0.242, 0.273), 0.33 * Math.cos(angle) + 0.051 * outer, depth))
    const points = [start]
    for (let j = 1; j < 8; j++) {
      const t = j / 8
      const curve = 4 * t * (1 - t)
      points.push(
        mix(start, base, t).add(v(-0.021 * f * w, 0.027 * outer, depth * 0.28).multiplyScalar(curve)),
      )
    }
    limb([...points, base], trunk * 0.54, trunk * 0.123)

    const size = leafSize * rand(0.91, 1.1)
    const a = angle + f * 0.35
    const dir = v(
      (Math.sin(a) * w) / 1.2,
      Math.cos(a) - outer ** 2 * 0.21,
      depth * 2.1 + kink * rand(-0.13, 0.13),
    )
    const tip = base.clone().addScaledVector(dir, size)
    const side = v(dir.y, -dir.x, 0).normalize().applyAxisAngle(dir.normalize(), rand(-0.8, 0.8))
    side.multiplyScalar(size * rand(0.157, 0.195))
    const group = cluster()
    // Older, outer paddles thin first. Keep their empty stalks in place.
    group.density *= 0.32 + 0.68 * outer
    blade(base, tip, side, size * (0.03 + 0.16 * outer), rand(0.86, 1.2) - 0.23 * outer, 'leaf', group)
  }

  const tint = decoration(sp, p.season).color
  for (const sign of [-1, 1]) {
    const start = stem[sign < 0 ? 20 : 22]
    const spike = [start]
    for (let i = 1; i <= 8; i++) {
      const t = i / 8
      spike.push(start.clone().add(v(sign * w * (0.095 * t + 0.034 * t ** 2), t * 0.188, 0.089 * t)))
    }
    limb(spike, trunk * 0.31, trunk * 0.096, 'spike')
    for (let i = 0; i < 4; i++) {
      const { density, rank } = cluster()
      if (density >= fullness) continue
      const length = 0.112 - 0.011 * i
      ornaments.push({
        center: spike[5 + i],
        rank,
        tint,
        shade: 0.83 + i * 0.11,
        axis: v(sign, 0, i % 2 ? 0.44 : -0.23).normalize(),
        radii: v(length, length * 0.48, length * 0.146),
      })
    }
  }
}

// A longitudinal section on each side of the rib. Adjacent strips meet
// at the spine but their outer corners separate at a wind tear. Share
// this construction between the SVG silhouettes and all mesh resolutions.
function paddle(blade, steps, visit) {
  const { base, tip, side, bow, rank } = blade
  const normal = side.clone().cross(tip.clone().sub(base)).normalize()
  const width = side.length()
  const along = (t) => {
    const pt = base.clone().lerp(tip, t)
    pt.y += bow * 4 * t * (1 - t)
    return pt
  }
  for (const sign of [-1, 1]) {
    const n = 4 + Math.floor(rank * 4)
    for (let i = 0; i < n; i++) {
      const phase = 31 * rank + sign * i * 4.6
      const rows = []
      for (let j = 0; j <= steps; j++) {
        const t = (i + j / steps) / n
        const gap = j === 0 && i ? 1 : j === steps && i + 1 < n ? -1 : 0
        // Keep torn tips ordered even at high detail. The inner third
        // stays continuous across some of the splits, like a real lamina.
        const split = 0.22 + 0.155 * Math.cos(23 * rank + 26 * t + sign)
        const intact = t + 0.04 * Math.sin(t * Math.PI)
        const s = intact + gap * (0.008 + 0.007 * Math.sin(phase))
        const radius = 0.018 + Math.sin(Math.PI * s) ** 0.45
        const fold = 0.22 + 0.16 * Math.cos(phase + j / steps) + 0.17 * (j / steps - 0.5)
        const edge = along(s)
          .addScaledVector(side, sign * radius)
          .addScaledVector(normal, -width * radius * fold)
        edge.y = Math.max(0.0001, edge.y)
        const inner = along(intact).addScaledVector(
          side,
          sign * (0.018 + Math.sin(Math.PI * intact) ** 0.45),
        )
        const center = along(t)
        const hinge = center.clone().lerp(inner, split)
        hinge.y = Math.max(0.0001, hinge.y)
        const at = (u) =>
          u <= split
            ? center.clone().lerp(hinge, u / split)
            : hinge.clone().lerp(edge, (u - split) / (1 - split))
        rows.push({ at, split, t, s })
      }
      visit(rows, sign, 0.97 - 0.14 * sign + 0.082 * Math.cos(phase))
    }
  }
}

export function paddleMesh(buf, p, blade, color, marking, poly, detailed) {
  const { base, tip, bow, rank } = blade
  const pivot = base.clone().lerp(tip, 0.5)
  pivot.y += bow
  const steps = p.style === 'Cubism' ? 1 : poly ? 2 : detailed ? 8 : 4
  paddle(blade, steps, (rows, sign, light) => {
    for (const [i, { at, split, t, s }] of rows.entries()) {
      const across = [0, 0.026, 0.056, split, 0.96 - 0.21 * marking, 1]
      for (const [j, u] of across.entries()) {
        const pigment = color.clone().multiplyScalar((0.79 + 0.32 * t) * light)
        if (j < 2) creamTint(pigment, 0.34)
        if (j === across.length - 1) creamTint(pigment, Math.sqrt(marking))
        const index = buf.n
        buf.point(at(u), 0.5 + 0.5 * sign * u, t + u * (s - t), pigment, pivot, rank)
        if (!i || !j) continue
        const prev = index - across.length
        const l = sign > 0 ? prev : index - 1
        const r = sign > 0 ? index - 1 : prev
        buf.face(prev - 1, l, r)
        buf.face(l, index, r)
      }
    }
  })
}

const pair = (point) => Math.round(point.x * 1000) + ',' + Math.round(-point.y * 1000)
const path = (points, c) =>
  '<path d="M' + points.map(pair).join('L') + 'Z" fill="#' + c.getHexString() + '"/>'

export function drawPaddle(blade, pigment, marking, paper) {
  let art = ''
  paddle(blade, paper ? 1 : 4, (rows, sign, light) => {
    const color = new Color(pigment).multiplyScalar(light)
    const outline = (u) => rows.map(({ at }) => at(u))
    const edge = outline(1).reverse()
    const first = rows[0],
      last = rows.at(-1)
    art += path([...outline(0), last.at(last.split), ...edge, first.at(first.split)], color)
    if (marking)
      art += path(
        [...outline(0.96 - 0.21 * marking), ...edge],
        creamTint(color.clone(), Math.sqrt(marking)),
      )
    if (!paper && sign > 0)
      art += path([...outline(0), ...outline(0.052).reverse()], creamTint(color, 0.51))
  })
  return art
}

// Each bract and its contents rotate, scale and fall as one unit. Profiles
// describe a center, a vertical half-width and a depth in the stalk frame.
function bract(p, head, visit) {
  const { center, radii, axis, tint, shade, rank } = head
  const at = (x, y, z = 0) =>
    center
      .clone()
      .addScaledVector(axis, x * radii.x)
      .add(new Vector3(-axis.z * z * radii.z, y * radii.x, axis.x * z * radii.z))
  const color = (hex) => leafTint(new Color(hex).multiplyScalar(shade), p, rank)
  const dry = p.season === 'Winter'
  const ripe = p.season === 'Autumn'
  const boat = dry ? tint : ripe ? '#a55728' : '#779636'
  visit(
    [
      [at(0, 0), 0.032, 0.045],
      [at(0.18, 0.04), 0.105, 0.105],
      [at(0.52, 0.084), 0.132, 0.146],
      [at(0.79, 0.142), 0.079, 0.08],
      [at(1, 0.26), 0.006, 0.007],
    ],
    color(boat),
  )
  if (dry) return
  const open = p.season === 'Summer'
  for (let i = 0; i < 3; i++) {
    const x = 0.27 + 0.153 * i
    const z = (i - 1) * 0.32
    const height = (open ? 0.45 : 0.27) * (1 - 0.104 * i)
    const point = (t) => at(x + height * t * (0.17 + 0.18 * i), 0.09 + height * t, z)
    if (ripe) {
      visit(
        [
          [point(0), 0.035, 0.029],
          [point(0.49), 0.089, 0.085],
          [point(0.81), 0.072, 0.066],
          [point(1), 0.013, 0.018],
        ],
        color(tint),
        true,
      )
    } else {
      visit(
        [
          [point(0), 0.018, 0.021],
          [point(0.43), 0.06, 0.065],
          [point(0.75), 0.044, 0.049],
          [point(1), 0.004, 0.004],
        ],
        color(tint),
        true,
      )
      if (open)
        visit(
          [
            [point(0.14), 0.014, 0.013],
            [at(x + 0.14, 0.28, z + 0.34), 0.036, 0.027],
            [at(x + 0.29, 0.39, z + 0.49), 0.004, 0.004],
          ],
          color('#ffdf83'),
          true,
        )
    }
  }
}

const pivotOf = ({ center, axis, radii }) =>
  center
    .clone()
    .addScaledVector(axis, 0.46 * radii.x)
    .setY(center.y + 0.23 * radii.y)

export function travelerMesh(buf, p, head, poly, detailed) {
  const { radii, axis, rank } = head
  const pivot = pivotOf(head)
  const depth = new Vector3(-axis.z, 0, axis.x)
  const sides = poly ? 5 : detailed ? 14 : 8
  bract(p, head, (profile, color, vertical) => {
    const across = vertical ? axis : new Vector3(0, 1, 0)
    const first = buf.n
    for (const [j, [center, width, thick]] of profile.entries()) {
      for (let k = 0; k < sides; k++) {
        const a = (2 * Math.PI * k) / sides
        const x = Math.cos(a)
        const z = Math.sin(a) * (vertical ? -1 : 1)
        const point = center
          .clone()
          .addScaledVector(across, x * width * radii.x)
          .addScaledVector(depth, z * thick * radii.x)
        buf.point(
          point,
          0.31 + 0.045 * x,
          0.34 + 0.06 * j,
          color.clone().multiplyScalar(0.94 + x * 0.31),
          pivot,
          rank,
        )
        if (!j) continue
        const prev = first + (j - 1) * sides
        const l = prev + k
        const r = prev + ((k + 1) % sides)
        buf.face(l, r, l + sides)
        buf.face(r, r + sides, l + sides)
      }
    }
    const end = buf.n - sides
    for (let i = 1; i < sides - 1; i++) {
      buf.face(first, first + i + 1, first + i)
      buf.face(end, end + i, end + i + 1)
    }
  })
}

export function drawTraveler(p, head) {
  let art = ''
  bract(p, head, (profile, color, vertical) => {
    const across = vertical ? head.axis : new Vector3(0, 1, 0)
    const edge = (s) =>
      profile.map(([pt, w]) => pt.clone().addScaledVector(across, s * w * head.radii.x))
    art += path([...edge(-1), ...edge(1).reverse()], color)
    art += path([...edge(0), ...edge(1).reverse()], color.clone().multiplyScalar(1.36))
    if (!vertical) art += path([...edge(0.73), ...edge(1).reverse()], new Color('#e0ac55'))
  })
  return { pivot: pivotOf(head), art }
}
