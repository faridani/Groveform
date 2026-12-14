import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'

// Sample the generated surfaces in growth space. A shared grid keeps the
// branches and leaves aligned even when the exported height changes.
const strides = [1, 2048, 2048 * 2048]
const cellKey = (x, y, z) => x + y * strides[1] + z * strides[2]
const corners = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]

export function voxelResolution(p) {
  // Preserve the original grid at 100%, including its wider-crown adjustment.
  const baseline = Math.min(32, Math.round(52 / p.width))
  return baseline * (100 / (p.blocksize ?? 100))
}

export function voxelSurface(source, p) {
  const resolution = voxelResolution(p)
  const { position, color, fall } = source.attributes
  const cells = new Map()
  const pivots = new Map()
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  const indices = source.index.array
  for (let j = 0; j < indices.length; j += 3) {
    const i = indices[j]
    a.fromBufferAttribute(position, i).multiplyScalar(resolution)
    b.fromBufferAttribute(position, indices[j + 1]).multiplyScalar(resolution)
    c.fromBufferAttribute(position, indices[j + 2]).multiplyScalar(resolution)
    // Include all three edges and interior samples for broad petals and leaves.
    const steps = Math.max(
      1,
      Math.ceil(2.2 * Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a))),
    )
    b.sub(a).divideScalar(steps)
    c.sub(a).divideScalar(steps)
    for (let u = 0; u <= steps; u++)
      for (let v = 0; v <= steps - u; v++) {
        const x = Math.round(a.x + b.x * u + c.x * v)
        const y = Math.max(0, Math.floor(a.y + b.y * u + c.y * v))
        const z = Math.round(a.z + b.z * u + c.z * v)
        const key = cellKey(x, y, z)
        // Later surfaces include blossoms and fruit. Keep one color and one
        // fall pivot per occupied cell so it can move as a single piece.
        const prev = cells.get(key)
        if (prev) prev.index = i
        else cells.set(key, { x, y, z, index: i })
      }
  }
  const positions = [],
    colors = [],
    normals = [],
    uvs = [],
    anchors = [],
    faces = []
  const point = [0, 0, 0]
  for (const [key, { x, y, z, index }] of cells) {
    const rank = fall?.getW(index)
    // Petals and seeds that drop together may have different source pivots.
    // Give the whole cluster one pivot so shared edges also match in flight.
    if (fall && !pivots.has(rank)) pivots.set(rank, index)
    const pivot = pivots.get(rank)
    // Offset each cluster as a unit by less than one hundredth of a cell
    // to avoid coplanar faces where foliage overlaps the woody framework.
    const offset = fall ? 0.004 + 0.005 * rank : 0
    const variation = 0.96 + 0.11 * Math.sin(x * 19.1 + y * 5.23 + z * 91.7 + p.seed * 0.071)
    for (let axis = 0; axis < 3; axis++)
      for (const sign of [-1, 1]) {
        const neighbor = cells.get(key + sign * strides[axis])
        // Omit internal faces only when the neighbor is guaranteed to stay.
        // A different cluster can detach, exposing this side after a shake.
        if (neighbor && (!fall || fall.getW(neighbor.index) === rank)) continue
        const start = positions.length / 3
        const light = variation * (axis === 1 ? (sign > 0 ? 1.24 : 0.55) : axis === 0 ? 0.82 : 1)
        for (const [u, v] of corners) {
          point[0] = x + offset
          point[1] = y + 0.5 + offset
          point[2] = z + offset
          point[axis] += sign * 0.5
          point[(axis + 1) % 3] += 0.5 * u
          point[(axis + 2) % 3] += 0.5 * v * sign
          const py = point[1] / resolution
          positions.push(point[0] / resolution, py, point[2] / resolution)
          normals.push(axis === 0 ? sign : 0, axis === 1 ? sign : 0, axis === 2 ? sign : 0)
          colors.push(
            Math.min(1, light * color.getX(index)),
            Math.min(1, light * color.getY(index)),
            Math.min(1, light * color.getZ(index)),
          )
          // In the wind shader UV.y drives flutter. Shared corners need
          // matching weights on every face to keep the blocks closed.
          uvs.push((u + 1) / 2, Math.min(1, 0.23 + 0.73 * py))
          if (fall) anchors.push(fall.getX(pivot), fall.getY(pivot), fall.getZ(pivot), rank)
        }
        faces.push(start, start + 1, start + 2, start, start + 2, start + 3)
      }
  }
  const result = new BufferGeometry()
  result.setAttribute('position', new Float32BufferAttribute(positions, 3))
  result.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  result.setAttribute('color', new Float32BufferAttribute(colors, 3))
  result.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  if (fall) result.setAttribute('fall', new Float32BufferAttribute(anchors, 4))
  result.setIndex(faces)
  result.computeBoundingBox()
  source.dispose()
  return result
}
