import { Color, MathUtils, Vector3 } from 'three'

const ice = new Color('#77a3c9')
const powder = new Color('#e1f2ff')
const shade = new Color('#133253')
const { smoothstep } = MathUtils

// A clump, blossom or leaf is emitted as one run with a common fall pivot.
// Work in local coordinates so unwelded triangle corners get the same drift
// and remain closed when their original pivot carries them through the air.
export function snowSurface(geometry, snow = 50) {
  // The midpoint preserves the original Snowcap profile. A thin dusting
  // fades out smoothly even on perfectly horizontal surfaces.
  const bias = (snow - 50) / 50
  const opacity = Math.min(1, snow / 32)
  const { position, normal, color, fall, uv } = geometry.attributes
  const pigment = new Color()
  const frost = new Color()
  if (!fall) {
    // Dust upper faces of exposed limbs while leaving bark visible underneath.
    for (let i = 0; i < position.count; i++) {
      const slope = smoothstep(normal.getY(i) + 0.23 * bias, 0.25, 0.86)
      const cover = opacity * slope * smoothstep(position.getY(i), 0, 0.045)
      pigment.fromBufferAttribute(color, i).lerp(shade, 0.42)
      frost.copy(ice).lerp(powder, slope)
      pigment.lerp(frost, cover)
      color.setXYZ(i, pigment.r, pigment.g, pigment.b)
    }
    return geometry
  }

  const center = new Vector3()
  const local = new Vector3()
  const crowns = []
  let peakLift = 0
  for (let first = 0, end; first < position.count; first = end) {
    center.fromBufferAttribute(fall, first)
    const rank = fall.getW(first)
    let radius = 0.00001,
      height = 0.00001
    for (
      end = first;
      end < position.count &&
      fall.getW(end) === rank &&
      fall.getX(end) === center.x &&
      fall.getY(end) === center.y &&
      fall.getZ(end) === center.z;
      end++
    ) {
      local.fromBufferAttribute(position, end).sub(center)
      radius = Math.max(radius, Math.abs(local.x), Math.abs(local.z))
      height = Math.max(height, Math.abs(local.y))
    }
    if (uv.getX(first) === 0 && uv.getY(first) === 0.5) crowns.push({ first, end, height, radius })
    const thickness = Math.min(0.022, 0.19 * height + 0.065 * radius) * (1 + 0.5 * bias)
    for (let i = first; i < end; i++) {
      local.fromBufferAttribute(position, i).sub(center)
      const x = local.x / radius,
        z = local.z / radius
      const top = local.y / height
      const drift = 0.15 * Math.sin(5 * x + 3 * z + rank * 48) + 0.11 * Math.cos(7 * z - 4 * x)
      const depth = top + drift + 0.77 * bias
      const cover = opacity * smoothstep(depth, 0.03, 0.39)
      const lift = thickness * cover * (0.76 + 0.24 * top + 0.28 * drift)
      const initialY = position.getY(i)
      position.setY(i, initialY + lift)
      peakLift = Math.max(peakLift, position.getY(i) - initialY)
      pigment.fromBufferAttribute(color, i).multiplyScalar(0.75).lerp(shade, 0.32)
      frost.copy(ice).lerp(powder, smoothstep(top + drift + 0.33 * bias, 0.07, 0.91))
      pigment.lerp(frost, cover)
      color.setXYZ(i, pigment.r, pigment.g, pigment.b)
    }
  }
  // Rebuild bent blade and petal normals. Crown triangles have unwelded
  // corners, so give each one a smooth normal from the same ellipsoid.
  if (crowns.at(-1)?.end !== position.count) geometry.computeVertexNormals()
  for (const { first, end, height, radius } of crowns) {
    center.fromBufferAttribute(fall, first)
    for (let i = first; i < end; i++) {
      local.fromBufferAttribute(position, i).sub(center)
      local.y *= radius / height
      local.normalize()
      normal.setXYZ(i, local.x, local.y, local.z)
    }
  }
  geometry.userData.peakLift = peakLift
  geometry.computeBoundingBox()
  return geometry
}
