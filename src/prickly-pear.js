import { Color, Vector3 } from 'three'
import { stress } from './parameters.js'
import { creamTint, leafTint, variegation } from './condition.js'

const tau = 2 * Math.PI

// Grow linked flat stems (cladodes) from a short woody base. Density increases
// and shedding rank decreases along an arm, so no tip outlives its support.
export function growPricklyPear({
  p,
  form,
  v,
  w,
  trunk,
  leafSize,
  kink,
  offset,
  phi,
  limb,
  blade,
  radial,
  ornaments,
  rand,
  fullness,
  decoration: crop,
}) {
  const root = limb(
    [v(), v(0, 0.055), radial(offset, 0.014 * kink, 0.135)],
    trunk,
    trunk * 0.69,
    'trunk',
    8,
  )
  const strain = stress(p)
  const spring = p.season === 'Spring'

  function crown(tip, a, density) {
    const rank = crop(0.01, 0.245)
    const radius = crop(0.029, 0.038)
    const tilt = crop(0.08, 0.48)
    const keep = p.season === 'Autumn' ? 0.73 : 1
    if (p.season === 'Winter' || density >= fullness * keep) return
    ornaments.push({
      center: tip,
      axis: radial(a, tilt, 1).normalize(),
      radii: spring ? v(radius * 1.87, radius * 1.62, radius * 1.87) : v(radius, radius * 2.53, radius),
      flower: spring,
      shade: 1,
      tint: spring ? form.petal : form.rind[p.season],
      rank,
    })
  }

  function pad(base, a, reach, rise, width, depth, density) {
    const tip = base.clone().add(radial(a, reach * w, rise * (1 - strain * depth * 0.085)))
    const plane = a + rand(-0.75, 0.75) * kink * (reach < 0.04 ? 0.55 : 1)
    const side = radial(plane, width * leafSize * (1 - 0.19 * strain))
    const rank = rand(0.78, 0.99) - 0.25 * depth
    blade(base, tip, side, 0, rand(0.75, 1.02) + depth * 0.19, 'stem', { density, rank })
    return tip
  }

  // Spread the first forks into separate sectors, then fill the gaps
  // around the plant in golden-angle steps as the arm count increases.
  const sectors = [3.08 + 0.16 * Math.sin(offset), 0, Math.PI, -1.48, 1.82]
  for (let i = 0; i < p.branches; i++) {
    const leader = i === 0
    const level = i / p.branches
    const dir = sectors[i] ?? offset + phi * i
    const a = dir + rand(-0.24, 0.24) * kink
    const origin = root[leader ? 8 : Math.round(7 - level * 5)]
    const base = leader ? origin : radial(a, w * rand(0.068, 0.111), origin.y + 0.037)
    if (!leader) limb([origin, base], trunk * 0.48, trunk * 0.33)
    const spread = leader ? 0.17 : rand(0.83, 1.14)
    const vigor = leader ? 1 : (1 - 0.63 * level) * rand(0.92, 1.04)
    const angle = a + rand(-0.39, 0.39) * kink
    const first = pad(base, a, 0.12 * spread, 0.29 * vigor, 1.05 - 0.28 * level, 0, level * 0.25)
    const second = pad(
      first,
      angle,
      0.105 * spread,
      0.255 * vigor,
      0.98 - 0.29 * level,
      1,
      0.2 + level * 0.24,
    )
    const head = 0.34 + level * 0.48
    const up = pad(second, angle - 0.51, 0.076 * spread, 0.225 * vigor, 0.76 - 0.24 * level, 2, head)
    crown(up, angle, head)
    // A shorter pad grows laterally from the same joint as the upright one.
    const ear = rand(0.43, 0.87)
    const b = angle + (i % 2 ? 1 : -1) * rand(1.28, 2.26)
    const side = pad(second, b, 0.123, 0.138 * vigor, 0.61 - 0.16 * level, 2, Math.max(ear, head))
    crown(side, b, Math.max(ear, head))
  }
}

// Rows of areoles alternate, with fewer near the ends of each pad.
const spots = []
for (let j = 0; j < 6; j++) {
  const n = [2, 3, 4, 3, 4, 2][j]
  for (let i = 0; i < n; i++) spots.push([(j + 1) / 7, ((i + 0.5) / n - 0.5) * 1.82])
}
const profile = (t) => 2 * Math.sqrt(t * (1 - t)) * (0.81 + 0.35 * t)

// An indexed skin with single pole vertices and a common fall pivot. The
// same frame is used to place every raised areole on its host's surface.
function skin(buf, body, base, axis, wide, length, width, depth, rings, sides, color, rim = 0) {
  const normal = axis.clone().cross(wide).normalize()
  const point = (pt, u, t, c) => buf.point(pt, 0.5 + u * 0.44, body.uv(t), c, body.pivot, body.rank)
  const start = buf.n
  point(base, 0, 0, color)
  for (let i = 1; i < rings; i++) {
    const t = (1 - Math.cos((Math.PI * i) / rings)) / 2
    const r = profile(t)
    const center = base.clone().addScaledVector(axis, length * t)
    for (let j = 0; j < sides; j++) {
      const a = (tau * j) / sides
      const u = Math.cos(a)
      const pt = center
        .clone()
        .addScaledVector(wide, u * width * r)
        .addScaledVector(normal, Math.sin(a) * depth * r)
      const c = creamTint(color.clone(), rim * Math.abs(u) ** 6)
      const left = start + 1 + (i - 1) * sides + j
      const right = start + 1 + (i - 1) * sides + ((j + 1) % sides)
      point(pt, u * r, t, c.multiplyScalar(0.69 + 0.52 * t + 0.055 * Math.cos(j * 11 + i * 37)))
      if (i === 1) buf.face(start, right, left)
      else {
        buf.face(left - sides, right - sides, left)
        buf.face(left, right - sides, right)
      }
    }
  }
  const end = buf.n
  point(base.clone().addScaledVector(axis, length), 0, 1, color)
  for (let i = 0; i < sides; i++) buf.face(end - sides + i, end - sides + ((i + 1) % sides), end)
}

const pale = new Color('#ffe2a0'),
  rust = new Color('#883629')
const vertical = new Vector3(0, 1, 0)
function padMesh(buf, p, pad, poly, detailed, colorAt) {
  const { base, tip, side, rank, shade } = pad
  const axis = tip.clone().sub(base)
  const length = axis.length()
  axis.normalize()
  const wide = side.clone().projectOnPlane(axis)
  if (wide.lengthSq() < 1e-10) wide.set(0, 0, 1).projectOnPlane(axis)
  wide.normalize()
  const normal = axis.clone().cross(wide)
  const w = side.length()
  const d = w * (0.26 - 0.08 * stress(p))
  const tint = leafTint(colorAt(base, tip).multiplyScalar(shade), p, rank)
  // Overlap the joints slightly and lock both ends against leaf flutter.
  const body = {
    pivot: base.clone().lerp(tip, 0.5),
    rank,
    uv: (t) => 0.01 + 0.26 * Math.sin(Math.PI * t),
  }
  const foot = base.clone().addScaledVector(axis, -length * 0.035)
  const span = length * 1.07
  const sides = p.style === 'Cubism' ? 6 : poly ? 10 : detailed ? 36 : 20
  skin(
    buf,
    body,
    foot,
    axis,
    wide,
    span,
    w,
    d,
    poly ? 6 : detailed ? 22 : 12,
    sides,
    tint,
    variegation(p, rank),
  )
  for (const [t, u] of spots) {
    const r = profile(t)
    const x = w * r * u
    const z = d * r * Math.sqrt(1 - u * u)
    const size = Math.min(w * 0.067, length * 0.032)
    for (const sign of [-1, 1]) {
      const point = foot
        .clone()
        .addScaledVector(axis, span * t)
        .addScaledVector(wide, x)
        .addScaledVector(normal, sign * z)
      const out = normal.clone().multiplyScalar(sign)
      const tuft = { ...body, uv: (v) => body.uv(t) + 0.01 * (v - 0.5) }
      const root = point.clone().addScaledVector(out, -size)
      skin(buf, tuft, root, out, wide, 1.68 * size, size, size * 1.23, poly ? 2 : 3, poly ? 4 : 6, pale)
      if (detailed) {
        const needle = out.clone().addScaledVector(axis, 0.79).normalize()
        skin(buf, tuft, point, needle, wide, size * 3.6, size * 0.21, size * 0.21, 3, 4, pale)
      }
    }
  }
}

function cropMesh(buf, p, head, poly, detailed) {
  const { center, radii, axis, flower, rank, shade, tint } = head
  const w = radii.x,
    h = radii.y
  const wide = axis.clone().cross(vertical).normalize()
  const body = { pivot: center.clone().addScaledVector(axis, 0.5 * h), rank, uv: (t) => 0.01 + 0.46 * t }
  const color = leafTint(new Color(tint).multiplyScalar(shade), p, rank)
  const tip = center.clone().addScaledVector(axis, h * 0.91)
  if (flower) {
    // Two offset whorls around a raised pollen cup. All parts travel together.
    for (let j = 0; j < 12; j++) {
      const inner = j % 2 === 1
      const direction = wide.clone().applyAxisAngle(axis, (tau * j) / 12)
      const side = direction.clone().cross(axis)
      const petal = direction
        .multiplyScalar((inner ? 0.58 : 0.97) * w)
        .addScaledVector(axis, (inner ? 1 : 0.67) * h)
      const span = petal.length()
      skin(
        buf,
        body,
        center,
        petal.normalize(),
        side,
        span,
        w * (inner ? 0.26 : 0.37),
        w * 0.078,
        poly ? 4 : 7,
        poly ? 4 : 8,
        color.clone().multiplyScalar(inner ? 1.26 : 0.9),
      )
    }
    skin(buf, body, center, axis, wide, h * 0.88, 0.31 * w, 0.31 * w, 5, 10, new Color('#ed7315'))
    for (let j = 0; j < 9; j++) {
      const base = center
        .clone()
        .lerp(tip, 0.54)
        .addScaledVector(wide.clone().applyAxisAngle(axis, (tau * j) / 9), 0.17 * w)
      skin(buf, body, base, axis, wide, h * 0.43, w * 0.05, w * 0.05, 3, 4, pale)
    }
  } else {
    // Fleshy fruit with a dried flower scar at the crown.
    skin(
      buf,
      body,
      center,
      axis,
      wide,
      h,
      w,
      w,
      poly ? 6 : detailed ? 18 : 10,
      poly ? 8 : detailed ? 24 : 12,
      color,
    )
    skin(buf, body, tip, axis, wide, h * 0.13, w * 0.51, w * 0.51, 4, 10, rust)
    for (let j = 0; j < 15; j++) {
      const t = 0.26 + (0.54 * j) / 14
      const out = wide.clone().applyAxisAngle(axis, 2.4 * j)
      const base = center
        .clone()
        .addScaledVector(axis, h * t)
        .addScaledVector(out, w * (profile(t) - 0.11))
      skin(
        buf,
        { ...body, uv: (f) => body.uv(t) + 0.014 * f },
        base,
        out,
        axis,
        0.14 * w,
        0.065 * w,
        0.064 * w,
        2,
        4,
        pale,
      )
    }
  }
}

export function pearMesh(buf, p, model, poly, detailed, colorAt) {
  for (const pad of model.blades) padMesh(buf, p, pad, poly, detailed, colorAt)
  for (const head of model.ornaments) cropMesh(buf, p, head, poly, detailed)
}

// Draw in local coordinates so decoration, grain and edge highlights rotate
// with the outer silhouette, including in exported vector artwork.
const q = (n) => Math.round(1000 * n)
const shade = (color, f) => '#' + new Color(color).multiplyScalar(f).getHexString()
function frame(base, axis, art) {
  const turn = (Math.atan2(axis.x, axis.y) * 180) / Math.PI
  return `<g transform="translate(${q(base.x)} ${-q(base.y)}) rotate(${turn})">${art}</g>`
}

export function drawPearPad({ base, tip, side, rank }, p, tint) {
  const axis = tip.clone().sub(base)
  const w = q(side.length()) * (0.68 + (0.32 * Math.abs(side.x)) / side.length())
  const h = Math.max(4, q(Math.hypot(axis.x, axis.y)))
  const rim = '#' + creamTint(new Color(shade(tint, 1.51)), variegation(p, rank)).getHexString()
  const dark = shade(tint, 0.6)
  const half = `C${1.13 * w} ${-0.05 * h} ${1.46 * w} ${-1.03 * h} 0 ${-1.03 * h}`
  const back = `C${-1.46 * w} ${-1.03 * h} ${-1.13 * w} ${-0.05 * h} 0 ${0.03 * h}Z`
  let art = `<path d="M0 ${0.03 * h}${half}${back}" fill="${dark}"/>`
  art += `<path d="M0 ${0.03 * h}Q${1.46 * w} ${-0.59 * h} 0 ${-1.03 * h}${back}" fill="${tint}"/>`
  art += `<path d="M0 ${-1.03 * h}Q${-1.43 * w} ${-0.96 * h} ${-0.78 * w} ${-0.32 * h}Q${-1.07 * w} ${-0.88 * h} 0 ${-1.03 * h}" fill="${rim}"/>`
  for (const [t, u] of spots) {
    const x = Math.round(w * u * profile(t) * 0.95),
      y = -Math.round(h * t)
    const r = Math.max(1.5, 0.061 * w)
    art += `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffe2a0"/>`
    art += `<path d="M${x - r} ${y}l${r} ${-r * 2.7} ${r} ${r * 2.7}Z" fill="#ffe2a0"/>`
  }
  return frame(base, axis, art)
}

export function drawPearCrop({ center, axis, radii, flower }, color) {
  const w = q(radii.x),
    h = q(radii.y)
  let art = ''
  if (flower) {
    for (let i = -3; i <= 3; i++) {
      const tilt = i * 22
      art += `<ellipse cx="0" cy="${-0.52 * h}" rx="${0.26 * w}" ry="${0.58 * h}" transform="rotate(${tilt})" fill="${shade(color, 1.12 - 0.1 * Math.abs(i))}"/>`
    }
    art += `<ellipse cx="0" cy="${-0.42 * h}" rx="${0.39 * w}" ry="${0.26 * h}" fill="#ed7315"/>`
    for (let i = -2; i <= 2; i++)
      art += `<circle cx="${i * w * 0.13}" cy="${-0.63 * h + i * i * h * 0.025}" r="${0.061 * w}" fill="#fff6b7"/>`
  } else {
    art = `<path d="M0 0C${-1.33 * w} ${-0.12 * h} ${-1.38 * w} ${-h} 0 ${-h}C${1.38 * w} ${-h} ${1.33 * w} ${-0.12 * h} 0 0Z" fill="${color}"/>`
    art += `<ellipse cx="0" cy="${-0.97 * h}" rx="${0.49 * w}" ry="${0.083 * h}" fill="#883629"/>`
    art += `<ellipse cx="${-0.51 * w}" cy="${-0.64 * h}" rx="${0.19 * w}" ry="${0.18 * h}" fill="${shade(color, 1.65)}"/>`
    for (let j = 0; j < 7; j++)
      art += `<circle cx="${w * 0.55 * Math.cos(j * 2.4)}" cy="${-h * (0.24 + j * 0.09)}" r="${w * 0.066}" fill="#ffe2a0"/>`
  }
  return frame(center, axis, art)
}
