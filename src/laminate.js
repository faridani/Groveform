import { BufferGeometry, Color, Float32BufferAttribute } from 'three'
import { extraDefaults, extraLimits } from './parameters.js'

// Cut each triangle along the same stack of horizontal planes. Compress
// the broad face of a sheet and stretch the cut edge to form a step.
// The small positive slope keeps even thin, vertical leaves continuous.
// The original style cuts 30 sheets per model unit at 100% thickness.
// Use a continuous spacing so even small changes move the cut planes.
export function layersPerUnit(thickness = extraDefaults.layerthickness) {
  const [min, max] = extraLimits.layerthickness
  if (!Number.isInteger(thickness) || thickness < min || thickness > max)
    throw new RangeError('Invalid layer thickness')
  return 3000 / thickness
}

const planes = [0, 0.64, 0.94, 1]
const profile = [0, 0.18, 0.89, 1]
const section = (f) => (f < planes[1] ? 0 : f < planes[2] ? 1 : 2)

function relief(y, rows) {
  const row = Math.floor(y)
  const t = y - row
  const k = section(t)
  const amount = (t - planes[k]) / (planes[k + 1] - planes[k])
  return (row + profile[k] + amount * (profile[k + 1] - profile[k])) / rows
}

const maple = new Color('#ffdaa1')
const cedar = new Color('#bd7134')
const walnut = new Color('#52301e')
const glue = new Color('#462414')

export function layeredWood(source, seed, thickness) {
  const rows = layersPerUnit(thickness)
  const { position, color, uv, fall } = source.attributes
  const positions = [],
    colors = [],
    uvs = [],
    anchors = [],
    faces = []
  const indices = source.index.array
  const heights = Float64Array.from({ length: position.count }, (_, i) => position.getY(i) * rows)
  const pigment = new Color()
  const original = new Int32Array(position.count).fill(-1)
  // Cache the cuts on shared mesh edges. Each side of the seam needs
  // its own color and normal but identical position, UV and fall data.
  const cuts = new Map()
  const count = position.count
  const corner = []
  function vertex(layer, k, a, b, level) {
    const simple = a === b
    const bottom = level === layer + planes[k]
    const inside = simple && !bottom && level !== layer + planes[k + 1]
    const boundary = 2 * (3 * layer + k) + (bottom ? 0 : 1)
    const key = a + (b + boundary * count) * count
    if (inside && original[a] !== -1) return original[a]
    if (!inside && cuts.has(key)) return cuts.get(key)
    const i = positions.length / 3
    if (inside) original[a] = i
    else cuts.set(key, i)
    const t = simple ? 0 : (level - heights[a]) / (heights[b] - heights[a])
    const mix = (x, y) => x + (y - x) * t
    const x = mix(position.getX(a), position.getX(b))
    const z = mix(position.getZ(a), position.getZ(b))
    positions.push(x, relief(level, rows), z)
    uvs.push(mix(uv.getX(a), uv.getX(b)), mix(uv.getY(a), uv.getY(b)))
    if (fall) anchors.push(fall.getX(a), relief(fall.getY(a) * rows, rows), fall.getZ(a), fall.getW(a))

    pigment.setRGB(
      mix(color.getX(a), color.getX(b)),
      mix(color.getY(a), color.getY(b)),
      mix(color.getZ(a), color.getZ(b)),
    )
    const grain = Math.sin(97 * x + 61 * z + layer * 5.4 + seed * 0.17 + 1.7 * Math.sin(17 * z - 21 * x))
    const shade = 0.94 + 0.09 * grain + 0.04 * Math.cos(layer * 2.3)
    if (k === 2) pigment.lerp(glue, 0.87)
    else if (k === 1) {
      const timber = layer % 2 ? cedar : maple
      pigment.lerp(timber, fall ? 0.64 : 0.26)
    } else if (fall) pigment.lerp(maple, 0.13)
    else pigment.lerp(walnut, 0.63)
    colors.push(
      Math.min(1, pigment.r * shade),
      Math.min(1, pigment.g * shade),
      Math.min(1, pigment.b * shade),
    )
    return i
  }

  for (let face = 0; face < indices.length; face += 3) {
    const a = heights[indices[face]],
      b = heights[indices[face + 1]],
      c = heights[indices[face + 2]]
    const low = Math.min(a, b, c),
      high = Math.max(a, b, c)
    for (let layer = Math.floor(low); layer <= Math.floor(high); layer++) {
      for (let k = 0; k < 3; k++) {
        const bottom = layer + planes[k],
          top = layer + planes[k + 1]
        if (low >= top || (high <= bottom && low < bottom)) continue
        // Walk each edge in winding order. Emit both crossings if one
        // edge spans the entire strip, even if neither endpoint is inside.
        corner.length = 0
        for (let j = 0; j < 3; j++) {
          const from = indices[face + j],
            to = indices[face + ((j + 1) % 3)]
          const y = heights[from],
            next = heights[to]
          if (y >= bottom && y <= top) corner.push(vertex(layer, k, from, from, y))
          if (y < next) {
            if (y < bottom && next > bottom) corner.push(vertex(layer, k, from, to, bottom))
            if (y < top && next > top) corner.push(vertex(layer, k, from, to, top))
          } else {
            if (y > top && next < top) corner.push(vertex(layer, k, to, from, top))
            if (y > bottom && next < bottom) corner.push(vertex(layer, k, to, from, bottom))
          }
        }
        for (let j = 2; j < corner.length; j++) faces.push(corner[0], corner[j - 1], corner[j])
      }
    }
  }
  const mesh = new BufferGeometry()
  mesh.setAttribute('position', new Float32BufferAttribute(positions, 3))
  mesh.setAttribute('color', new Float32BufferAttribute(colors, 3))
  mesh.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  if (fall) mesh.setAttribute('fall', new Float32BufferAttribute(anchors, 4))
  mesh.setIndex(faces)
  mesh.computeVertexNormals()
  mesh.computeBoundingBox()
  source.dispose()
  return mesh
}
