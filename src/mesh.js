import * as T from 'three'
import { grow, v } from './grow.js'
import { byID, rng, leafAmount } from './catalog.js'
import { plantMaterial, addMotion } from './materials.js'
import { leafTint, variegation, creamTint, foliagePalette } from './condition.js'
import { isSolid } from './parameters.js'
import { fluteDepth, fluteCrest } from './fluting.js'
import { finishSurface } from './styling.js'
import { voxelResolution } from './voxel.js'
import { layersPerUnit } from './laminate.js'
import { Wirework } from './wirework.js'
import { Origami } from './origami.js'
import { Beadwork } from './beadwork.js'
import { Crystal } from './crystal.js'
import { spatheRims, lotusPads } from './herbs.js'
import { floweringHeart, heartMesh } from './hearts.js'
import { brushMesh } from './bottlebrush.js'
import { fuchsiaMesh } from './fuchsia.js'
import { jadeVineMesh } from './jade-vine.js'
import { frangipaniMesh } from './frangipani.js'
import { walingMesh } from './waling-waling.js'
import { lanternMesh } from './lantern.js'
import { roseMesh } from './rose.js'
import { paddleMesh, travelerMesh } from './traveler.js'
import { dandelionMesh, toothMesh } from './dandelion.js'
import { hollyLeafMesh, hollyCropMesh } from './holly.js'
import { valleyBloomMesh, valleyLeafMesh } from './convallaria.js'
import { lemonMesh } from './lemon.js'
import { streetCropMesh } from './street-crops.js'
import { pineBark } from './scots-pine.js'
import { ponderosaBark } from './ponderosa-pine.js'
import { pearMesh } from './prickly-pear.js'

class Buffer {
  pos = []
  uv = []
  colors = []
  idx = []
  fall = []
  get n() {
    return this.pos.length / 3
  }
  point(vec, u, t, col, center, rank) {
    this.pos.push(vec.x, vec.y, vec.z)
    this.uv.push(u, t)
    this.colors.push(Math.min(1, col.r), Math.min(1, col.g), Math.min(1, col.b))
    if (center) this.fall.push(center.x, center.y, center.z, rank)
  }
  face(a, b, c) {
    this.idx.push(a, b, c)
  }
  build() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    if (this.fall.length) g.setAttribute('fall', new T.Float32BufferAttribute(this.fall, 4))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    g.computeBoundingBox()
    return g
  }
}

function ringSides(style, poly, detailed, role, radius, fluting) {
  if (role === 'trunk') {
    // Sample both crests and valleys even in the coarsest fluted trunk.
    if (style === 'Cubism') return fluting ? 10 : 5
    if (poly) return fluting ? 15 : 9
    if (detailed) return fluting ? 40 : 34
    return fluting ? 25 : 21
  }
  if (style === 'Cubism') return 4
  if (poly) return 5
  if (role === 'root') return 11
  if (role === 'twig') return 3
  return radius > 0.007 ? 10 : 6
}

function woodMesh(p, limbs, poly, detailed, craft) {
  const buf = new Buffer(),
    sp = byID(p.id)
  const col = new T.Color(p.bark)
  if (!poly && sp.surface === 'bark') {
    const value = col.clone().multiplyScalar(3.4)
    col.copy(value).lerp(new T.Color(0.8, 0.76, 0.7), 0.27)
  }
  for (const { points: line, radius, end, role } of limbs) {
    const stem = role === 'trunk',
      root = role === 'root'
    if (poly && role === 'twig') continue
    const stalk = sp.form?.stalk && (role === 'branch' || role === 'spike')
    const pigment =
      role === 'stubble' ? new T.Color(sp.form.dry) : stalk ? new T.Color(sp.form.stalk) : col
    const fluting = stem && sp.group === 'Trees' ? (p.fluting ?? 0) / 100 : 0
    const sides = ringSides(p.style, poly, detailed, role, radius, fluting)
    const step =
      p.style === 'Cubism' && line.length >= 10 ? 3 : poly && !craft && line.length > 8 ? 2 : 1
    const rings = craft ? [] : null
    let normal = v(0, 0, 1),
      travel = 0,
      prev
    // Keep the true branch endpoint even when a stylized mesh skips rings.
    for (let sample = 0; sample < line.length - 1 + step; sample += step) {
      const i = Math.min(sample, line.length - 1)
      const pos = line[i],
        t = i / (line.length - 1)
      const tangent = line[Math.min(line.length - 1, i + 1)]
        .clone()
        .sub(line[Math.max(0, i - 1)])
        .normalize()
      if (Math.abs(normal.dot(tangent)) > 0.99)
        normal = Math.abs(tangent.y) > 0.9 ? v(1, 0, 0) : v(0, 1, 0)
      const axis = tangent.clone().cross(normal).normalize()
      normal = axis.clone().cross(tangent).normalize()
      if (i > 0) travel += line[sample - step].distanceTo(pos)
      const ringTint =
        p.id === 'ponderosa-pine'
          ? ponderosaBark(pigment.clone(), p.maturity, stem)
          : p.id === 'scots-pine'
            ? pineBark(pigment.clone(), pos.y)
            : pigment
      const flare = stem ? 1 + 0.83 * Math.exp(-t * 22) : 1
      const palm = stem && (p.id === 'palm' || sp.kind === 'palmFan')
      const rad =
        flare *
        (end +
          (radius - end) * (palm ? 1 - 0.25 * t + 0.092 * (i % 2) : Math.pow(1 - t, stem ? 0.84 : 1.16)))
      const scar = sp.kind === 'traveler' && stem && i % 3 === 1
      const swell = scar ? 1.12 : sp.form?.barrel && stem ? 1 + 0.58 * Math.sin(Math.PI * t) : 1
      const relief = fluting ? fluteDepth(fluting, t) : 0
      if (craft) {
        rings.push({ pos, normal, axis, radius: rad * swell, travel, relief })
        continue
      }
      const start = buf.n
      for (let j = 0; j <= sides; j++) {
        const u = j / sides,
          a = u * 2 * Math.PI
        const furrow =
          0.065 * Math.sin(5 * a + t * 6) + 0.052 * Math.sin(8 * a - t * 3) + 0.027 * Math.cos(3 * a)
        const crest = relief ? fluteCrest(a, t) : 0
        const rr =
          rad *
          swell *
          (1 + (stem || root ? furrow * (1 + Math.exp(-t * 12)) : 0) + relief * (0.96 * crest - 0.12))
        const point = pos
          .clone()
          .addScaledVector(normal, rr * Math.cos(a))
          .addScaledVector(axis, rr * Math.sin(a))
        if (root || (stem && (i === 0 || fluting))) point.y = Math.max(0, point.y)
        let shade = (0.94 + furrow * 0.8) * Math.min(1, 0.49 + Math.max(0, pos.y) * 6)
        if (relief) shade *= 1 + relief * (0.87 * crest - 0.49)
        if (p.id === 'birch' && !stem) shade *= role === 'twig' ? 0.12 : 0.37
        if (p.id === 'quaking-aspen') {
          // Older trunks roughen from the base up. Keep younger shoots pale.
          const base = (p.maturity / 100) * Math.min(1, radius / sp.radius) * (0.136 + 0.31 * furrow)
          if (stem) shade *= 0.28 + 0.72 * Math.min(1, Math.max(0, (pos.y - base + 0.025) / 0.058))
          else shade *= root || role === 'twig' ? 0.17 : 0.52
        }
        buf.point(
          point,
          u * Math.max(0.28, Math.round(radius * 6.283 * p.height)),
          travel * Math.max(1.5, p.height),
          ringTint.clone().multiplyScalar(scar ? shade * 0.65 : shade),
        )
        if (i > 0 && j > 0) {
          buf.face(prev + j - 1, prev + j, start + j - 1)
          buf.face(start + j - 1, prev + j, start + j)
        }
      }
      prev = start
    }
    if (craft) craft.branch(buf, rings, role)
    else for (let j = 2; j < sides; j++) buf.face(prev, prev + j - 1, prev + j)
  }
  return buf.build()
}

const ico = new T.IcosahedronGeometry(1, 1).attributes.position
const bud = new T.IcosahedronGeometry(1, 0).attributes.position
const block = new T.BoxGeometry(1.59, 1.51, 1.45).toNonIndexed().attributes.position
const round = new T.IcosahedronGeometry(1, 2).attributes.position
// Use a single curved surface for the spathe. Its lower tube twists into
// a flared lip, with the high point of the rim behind the spadix.
function spatheMesh(buf, p, rim, center, rings) {
  const { base, part, rank } = rim[0]
  const color = leafTint(new T.Color(part), p, rank)
  const axis = v(0, 1, 0)
  const start = buf.n
  for (let k = 0; k <= rings; k++) {
    const t = k / rings
    const curve = 0.12 + 0.88 * (t + 0.079 * Math.sin(2 * Math.PI * t))
    for (let j = 0; j < rim.length; j++) {
      const { tip, shade } = rim[j]
      const radial = tip.clone().sub(base)
      radial.x *= curve
      radial.z *= curve
      radial.y *= t
      radial.applyAxisAngle(axis, 0.82 * (1 - t))
      const point = base.clone().add(radial)
      const tint = color.clone().multiplyScalar((0.64 + 0.63 * t) * shade)
      // Stay inside the opaque portion of the shared leaf texture.
      buf.point(
        point,
        0.65 + 0.08 * Math.sin((2 * Math.PI * j) / rim.length),
        0.31 + 0.38 * t,
        tint,
        center,
        rank,
      )
      if (!k) continue
      const a = start + (k - 1) * rim.length + j
      const b = start + (k - 1) * rim.length + ((j + 1) % rim.length)
      buf.face(a, a + rim.length, b)
      buf.face(b, a + rim.length, b + rim.length)
    }
  }
}

// A welded fan and concentric rings keep the leaf closed as it flexes.
// Alternating ridges pick up the radial veins and the outer ring takes
// the variegation color. Sample inside the opaque part of the leaf map.
function lotusMesh(buf, p, pad, rings, colorAt) {
  const { base, rank, shade } = pad[0]
  const pigment = leafTint(colorAt(base).multiplyScalar(shade), p, rank)
  const rim = variegation(p, rank)
  const start = buf.n
  buf.point(base, 0.5, 0.5, pigment.clone().multiplyScalar(1.48), base, rank)
  for (let i = 1; i <= rings; i++) {
    const t = i / rings
    for (let j = 0; j < pad.length; j++) {
      const { tip, bow } = pad[j]
      const pt = base.clone().lerp(tip, t)
      const vein = j % 3 === 0
      pt.y = Math.max(0.002, pt.y + 4 * t * (1 - t) * bow * (vein ? 0.78 : 1.15))
      const a = (2 * Math.PI * j) / pad.length
      const tint = pigment.clone().multiplyScalar((vein ? 1.28 : 0.78) + 0.18 * t)
      if (i === rings) creamTint(tint, rim)
      buf.point(pt, 0.5 + 0.24 * t * Math.cos(a), 0.5 + 0.25 * t * Math.sin(a), tint, base, rank)
      const first = start + 1 + (i - 1) * pad.length
      const u = first + j,
        v = first + ((j + 1) % pad.length)
      if (i === 1) buf.face(start, v, u)
      else {
        buf.face(u - pad.length, v, u)
        buf.face(u - pad.length, v - pad.length, v)
      }
    }
  }
}

function foliageMesh(p, model, poly, detailed, craft) {
  const buf = new Buffer(),
    colorAt = foliagePalette(p, model)
  const random = rng(p.seed + 364),
    amount = leafAmount(p)
  const shrub = p.id === 'shrub',
    scale = p.size / 100
  const rounded = ['Cartoon', 'Porcelain', 'Clay', 'Snowcap'].includes(p.style)
  const crown = p.style === 'Cubism' ? block : p.style === 'Stained glass' ? bud : rounded ? round : ico
  if (poly && model.sprays.length && amount) {
    for (const { c, rx, ry, rz, shade, anchor } of model.sprays) {
      const rank = random()
      const vol = 0.27 + 0.85 * Math.pow(amount, 0.52) * Math.pow(scale, 0.55)
      if (random() > 0.42 + amount) continue
      const rad = v(rx, ry, rz).multiplyScalar(vol)
      const clr = leafTint(colorAt(c).multiplyScalar(shade * random(0.68, 1.22)), p, rank)
      const swirl = random(0, 6.28)
      const marking = variegation(p, rank)
      if (craft) {
        craft.crown(buf, c, rad, clr, rank, swirl, marking, anchor)
        continue
      }
      for (let j = 0; j < crown.count; j += 3) {
        const base = buf.n
        for (let k = 0; k < 3; k++) {
          const pt = v()
            .fromBufferAttribute(crown, j + k)
            .applyAxisAngle(v(0, 1, 0), swirl)
          const light = 0.84 + 0.23 * pt.y
          // Project irregular patches onto each stylized crown in local space.
          const patch = marking ? Math.max(0, Math.sin(3 * pt.x + 4 * pt.y - 2 * pt.z + rank * 71)) : 0
          if (p.style === 'Cubism') {
            pt.x += pt.y * 0.22
            pt.y += pt.z * 0.17
            pt.applyAxisAngle(v(0, 0, 1), 0.66 * Math.sin(swirl))
          }
          const wobble = 1 + (rounded ? 0.04 : 0.11) * Math.sin((pt.x + pt.z) * 23 + swirl)
          buf.point(
            pt.multiplyScalar(wobble).multiply(rad).add(c),
            0,
            0.5,
            creamTint(clr.clone(), marking * patch).multiplyScalar(light),
            c,
            rank,
          )
        }
        buf.face(base, base + 1, base + 2)
      }
    }
  }
  const sp = byID(p.id)
  const plant =
    (sp.group === 'Plants' && sp.kind !== 'crown') ||
    p.id === 'palm' ||
    ['palmFan', 'branchFan', 'lemon', 'coffee', 'frangipani'].includes(sp.kind)
  if (sp.kind === 'opuntia') {
    if (craft) {
      for (const pad of model.blades) {
        const pigment = leafTint(colorAt(pad.base, pad.tip).multiplyScalar(pad.shade), p, pad.rank)
        craft.blade(buf, pad, pigment, variegation(p, pad.rank))
      }
    }
    pearMesh(buf, p, craft ? { ...model, blades: [] } : model, poly, detailed, colorAt)
    return buf.n ? buf.build() : null
  }
  const rims = sp.form?.spathe ? spatheRims(model.blades) : null
  const pads = sp.kind === 'lotus' ? lotusPads(model.blades) : null
  if (pads)
    for (const pad of pads.values()) {
      if (craft) {
        const { base, rank, shade } = pad[0]
        craft.pad(buf, pad, leafTint(colorAt(base).multiplyScalar(shade), p, rank), variegation(p, rank))
      } else lotusMesh(buf, p, pad, detailed ? 9 : poly ? 3 : 5, colorAt)
    }
  const hearts = floweringHeart(sp, p)
  for (const ornament of model.ornaments || []) {
    if (ornament.street) {
      streetCropMesh(buf, p, ornament, poly, detailed)
      continue
    }
    if (ornament.lemon) {
      lemonMesh(buf, p, ornament, poly, detailed)
      continue
    }
    if (sp.kind === 'convallaria') {
      valleyBloomMesh(buf, p, ornament, poly, detailed)
      continue
    }
    if (sp.kind === 'holly') {
      hollyCropMesh(buf, p, ornament, poly, detailed)
      continue
    }
    if (sp.kind === 'dandelion') {
      dandelionMesh(buf, p, ornament, poly, detailed)
      continue
    }
    if (sp.kind === 'traveler') {
      travelerMesh(buf, p, ornament, poly, detailed)
      continue
    }
    if (sp.kind === 'rose') {
      roseMesh(buf, p, ornament, poly, detailed)
      continue
    }
    if (sp.kind === 'lantern') {
      lanternMesh(buf, p, ornament, poly, detailed)
      continue
    }
    if (sp.kind === 'frangipani') {
      frangipaniMesh(buf, p, ornament, poly, detailed)
      continue
    }
    if (sp.kind === 'waling-waling') {
      walingMesh(buf, p, ornament, poly, detailed)
      continue
    }
    if (sp.kind === 'fuchsia') {
      fuchsiaMesh(buf, p, ornament, poly, detailed)
      continue
    }
    if (sp.kind === 'jade-vine') {
      jadeVineMesh(buf, p, ornament, poly, detailed)
      continue
    }
    if (sp.kind === 'bottlebrush') {
      brushMesh(buf, p, ornament, poly, detailed)
      continue
    }
    if (hearts) {
      heartMesh(buf, p, ornament, detailed ? 40 : poly ? 16 : 24)
      continue
    }
    const { center, radii, tint, rank, shade } = ornament
    if (rims) spatheMesh(buf, p, rims.get(rank), center, detailed ? 13 : poly ? 4 : 8)
    const shape =
      p.style === 'Cubism' ? block : rounded ? ico : poly || (!detailed && radii.x < 0.025) ? bud : ico
    const clr = leafTint(new T.Color(tint).multiplyScalar(shade), p, rank)
    for (let j = 0; j < shape.count; j += 3) {
      const base = buf.n
      for (let k = 0; k < 3; k++) {
        const pt = v().fromBufferAttribute(shape, j + k)
        const point = pt.clone().multiply(radii).add(center)
        buf.point(
          point,
          0.5 + pt.x * 0.04,
          0.42 + pt.y * 0.04,
          clr.clone().multiplyScalar(0.91 + pt.y * 0.2),
          center,
          rank,
        )
      }
      buf.face(base, base + 1, base + 2)
    }
  }
  if (!poly || !model.sprays.length || shrub || sp.botanical)
    for (const blade of model.blades) {
      const { base, tip, side, bow, shade, part, rank } = blade
      if (((poly && shrub) || pads) && part === 'leaf') continue
      if (rims && part !== 'leaf') continue
      let clr = part.startsWith('#')
        ? new T.Color(part)
        : part === 'pollen'
          ? new T.Color(shrub ? '#ebddff' : '#f2a030')
          : part === 'petal'
            ? new T.Color(shrub ? '#997ee5' : '#ed669a')
            : part === 'leaf'
              ? colorAt(base, tip)
              : new T.Color(p.color)
      clr.offsetHSL(random(-0.019, 0.019), random(-0.067, 0.051), random(-0.021, 0.048))
      leafTint(clr.multiplyScalar(shade), p, rank)
      let segments =
        p.style === 'Cubism'
          ? 2
          : plant
            ? detailed
              ? 8
              : poly
                ? 3
                : rounded
                  ? 7
                  : 5
            : detailed
              ? 3
              : poly
                ? 2
                : 1
      if (blade.arcX) segments = Math.max(segments, 8)
      const marking = part === 'leaf' ? variegation(p, rank) : 0
      const fold = plant || detailed
      const len = side.length()
      // Preserve solid enamel details on pollen, fruit and tiny florets.
      if (
        craft &&
        (part === 'leaf' ||
          (part !== 'pollen' && (p.style === 'Origami' || p.style === 'Crystal' || len >= 0.016)))
      ) {
        craft.blade(buf, blade, clr, marking)
        continue
      }
      if (sp.kind === 'convallaria') {
        valleyLeafMesh(buf, blade, clr, marking, poly, detailed)
        continue
      }
      if (sp.kind === 'holly') {
        hollyLeafMesh(buf, blade, clr, marking, poly, detailed)
        continue
      }
      if (sp.kind === 'dandelion') {
        toothMesh(buf, blade, clr, marking, detailed)
        continue
      }
      if (sp.kind === 'traveler') {
        paddleMesh(buf, p, blade, clr, marking, poly, detailed)
        continue
      }
      // Separate the cream margin from the green interior on wide blades.
      // Tiny foliage cards can use the existing corners for a soft gradient.
      const banded = marking > 0 && plant && len >= 0.018
      const across = banded ? 6 : fold ? 2 : 1
      const mid = base.clone().lerp(tip, 0.5)
      if (blade.arcX) mid.x += blade.arcX
      for (let k = 0; k <= segments; k++) {
        const t = k / segments
        const center = base.clone().lerp(tip, t)
        center.y += bow * 4 * t * (1 - t)
        if (blade.arcX) center.x += blade.arcX * 4 * t * (1 - t)
        const c = clr.clone().multiplyScalar(0.76 + 0.35 * t)
        const breadth =
          p.style === 'Cubism'
            ? 0.28 + 0.72 * Math.sin(Math.PI * t)
            : poly
              ? 0.06 + Math.sin(t * Math.PI) ** 0.61
              : 1
        let strip
        if (banded) {
          // Follow the curved edge of the alpha mask on textured leaves.
          const edge = poly ? 0 : 0.38 * (1 - Math.sin(t * Math.PI) ** 0.68)
          const width = 0.055 + 0.18 * marking
          const left = Math.min(0.42, edge + width * (0.78 + 0.22 * Math.sin(rank * 90 + 13 * t)))
          const right = Math.min(0.42, edge + width * (0.7 + 0.3 * Math.cos(rank * 72 - 9 * t)))
          strip = [0, left, left + 0.032, 0.5, 0.968 - right, 1 - right, 1]
        }
        for (let j = 0; j <= across; j++) {
          const u = banded ? strip[j] : j / across,
            point = center.clone().addScaledVector(side, (2 * u - 1) * breadth)
          if (fold) point.y -= len * 0.16 * breadth * (1 - Math.abs(2 * u - 1))
          const n = buf.n
          let pigment = c
          if (banded && (j <= 1 || j >= across - 1)) {
            const strongSide = u < 0.5 === rank < 0.5
            pigment = creamTint(c.clone(), Math.sqrt(marking) * (strongSide ? 1 : 0.73))
          } else if (marking && (j === 0 || j === across)) {
            // Broad leaves have a center vertex for the midrib. On simple
            // two-corner leaf cards, keep one side green for contrast.
            const primary = rank < 0.5 ? j === 0 : j === across
            const strength = primary ? 1 : fold ? 0.54 : 0
            const ripple = 0.77 + 0.23 * Math.sin(rank * 127 + t * 11 + u * 7)
            pigment = creamTint(c.clone(), marking * strength * ripple)
          }
          buf.point(point, u, t, pigment, mid, rank)
          if (j && k) {
            buf.face(n - across - 2, n - 1, n - across - 1)
            buf.face(n - across - 1, n - 1, n)
          }
        }
      }
    }
  return buf.n ? buf.build() : null
}

export function createPlant(p, uniforms, { detailed = false, model } = {}) {
  const poly = isSolid(p.style)
  model ??= grow(p, poly && p.id !== 'shrub' ? 0 : detailed ? 2 : 1)
  const craft =
    p.style === 'Wirework'
      ? new Wirework(p)
      : p.style === 'Origami'
        ? new Origami(p)
        : p.style === 'Beadwork'
          ? new Beadwork(p, model)
          : p.style === 'Crystal'
            ? new Crystal(p)
            : null
  const group = new T.Group()
  group.name = byID(p.id).name.replaceAll(' ', '_')
  for (const leaves of [false, true]) {
    const geometry = leaves
      ? foliageMesh(p, model, poly, detailed, craft)
      : woodMesh(p, model.limbs, poly, detailed, craft)
    if (!geometry) continue
    const mesh = new T.Mesh(finishSurface(geometry, p, leaves), plantMaterial(p, leaves, poly))
    mesh.name = leaves ? 'Foliage' : 'Wood'
    mesh.castShadow = mesh.receiveShadow = true
    if (uniforms) addMotion(mesh, uniforms, leaves, p.style)
    group.add(mesh)
  }
  // Measure the actual mesh including tips so the exported height is in metres.
  const box = new T.Box3().setFromObject(group)
  group.userData.heightUnit = box.max.y || 1
  if (model.roots) {
    group.userData.roots = {
      paths: model.roots.paths,
      radiusMeters: (model.roots.radius * p.height) / group.userData.heightUnit,
    }
  }
  if (p.espalier) {
    // Allow for the whole resting plant, including roots and fruit.
    const meters = p.height / group.userData.heightUnit
    group.userData.espalier = {
      guides: model.guides,
      widthMeters: (box.max.x - box.min.x) * meters,
      depthMeters: (box.max.z - box.min.z) * meters,
    }
  }
  if (craft instanceof Wirework)
    group.userData.wire = {
      strands: craft.strands,
      lengthMeters: (craft.length * p.height) / group.userData.heightUnit,
    }
  if (craft instanceof Origami) group.userData.origami = { pieces: craft.pieces, creases: craft.creases }
  if (craft instanceof Beadwork) group.userData.beadwork = { stems: craft.stems, foliage: craft.foliage }
  if (craft instanceof Crystal)
    group.userData.crystal = { prisms: craft.prisms, facets: craft.prisms * craft.sides * 3 }
  if (p.style === 'Snowcap') {
    // Measure the unshaken plant in the same fitted units as the game mesh.
    const lift = group.getObjectByName('Foliage')?.geometry.userData.peakLift ?? 0
    group.userData.snow = { peakMeters: (lift * p.height) / group.userData.heightUnit }
  }
  if (p.style === 'Layered wood') {
    // Count a partial sheet at the top. Keep its full pitch for the readout.
    const span = group.userData.heightUnit * layersPerUnit(p.layerthickness)
    group.userData.veneer = { layers: Math.ceil(span), thicknessMeters: p.height / span }
  }
  if (p.style === 'Voxel') {
    // The exporter fits the rest mesh to the requested height, including
    // the tiny per-cluster offset. Report the resulting physical edge length.
    const units = group.userData.heightUnit * voxelResolution(p)
    group.userData.voxel = { rows: Math.round(units), edgeMeters: p.height / units }
  }
  group.userData.triangles = group.children.reduce((n, m) => n + m.geometry.index.count / 3, 0)
  group.userData.blades = model.blades.length
  group.userData.crowns = model.sprays.length
  return group
}

export function disposePlant(group) {
  group?.children.forEach((m) => {
    m.geometry.dispose()
    m.material.dispose()
    m.customDepthMaterial?.dispose()
  })
}
