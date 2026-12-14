import { BufferAttribute, BufferGeometry, Color, SRGBColorSpace, Vector2, Vector3 } from 'three'
import { voxelSurface } from './voxel.js'
import { snowSurface } from './snow.js'
import { layeredWood } from './laminate.js'

const terra = new Color('#d79c72'),
  iron = new Color('#a05a3b')
const porcelain = new Color('#f3f0df'),
  cobalt = new Color('#23599a')
const base = new Color(),
  tint = new Color(),
  hsl = {}
const clamp = (x) => Math.min(1, Math.max(0, x))

const lead = new Color('#14212b')
const copper = new Color('#a96738')

// Each triangle becomes an inset pane and three narrow strips of lead.
// Duplicate the inner corners to keep the metal/glass boundary sharp.
// Coincident vertices share UVs and fall anchors so the seams stay closed
// in wind, during shedding, and when the motion is baked into a game clip.
function stainedGlass(source, p, leaves) {
  const { position, color, uv, fall } = source.attributes
  if (!leaves) {
    for (let i = 0; i < color.count; i++) {
      base.fromBufferAttribute(color, i)
      tint.copy(lead).lerp(copper, 0.12 + 0.38 * Math.abs(Math.sin(uv.getX(i) * 16)))
      tint.lerp(base, 0.18)
      color.setXYZ(i, tint.r, tint.g, tint.b)
    }
    return source
  }

  const corners = source.index.array
  const vertices = corners.length * 3
  const mesh = new BufferGeometry()
  const output = {}
  for (const key of ['position', 'uv', 'color', 'fall']) {
    const width = source.attributes[key].itemSize
    output[key] = new BufferAttribute(new Float32Array(vertices * width), width)
    mesh.setAttribute(key, output[key])
  }
  const indices = new (vertices >= 65535 ? Uint32Array : Uint16Array)(corners.length * 7)
  const center = new Vector3(),
    point = new Vector3()
  const middle = new Vector2(),
    texel = new Vector2()
  let cursor = 0
  for (let face = 0; face < corners.length; face += 3) {
    center.set(0, 0, 0)
    middle.set(0, 0)
    base.setRGB(0, 0, 0)
    for (let j = 0; j < 3; j++) {
      const index = corners[face + j]
      center.add(point.fromBufferAttribute(position, index))
      middle.add(texel.fromBufferAttribute(uv, index))
      base.add(tint.fromBufferAttribute(color, index))
    }
    center.multiplyScalar(1 / 3)
    middle.multiplyScalar(1 / 3)
    base.multiplyScalar(1 / 3).getHSL(hsl, SRGBColorSpace)
    // Keep the plant's seasonal hue, including pale and white flowers.
    const variation = Math.sin(face * 13.73 + p.seed * 0.31 + fall.getW(corners[face]) * 83)
    tint.setHSL(
      hsl.h + 0.092 * variation,
      Math.min(1, 0.1 + hsl.s * 1.48),
      clamp(0.19 + 0.65 * hsl.l + 0.1 * variation),
      SRGBColorSpace,
    )
    const first = face * 3
    for (let j = 0; j < 3; j++) {
      const index = corners[face + j]
      const outer = first + j
      const inner = outer + 3
      const pane = inner + 3
      point.fromBufferAttribute(position, index).lerp(center, 0.071)
      texel.fromBufferAttribute(uv, index).lerp(middle, 0.071)
      output.position.copyAt(outer, position, index)
      output.uv.copyAt(outer, uv, index)
      output.position.setXYZ(inner, point.x, point.y, point.z)
      output.position.copyAt(pane, output.position, inner)
      output.uv.setXY(inner, texel.x, texel.y)
      output.uv.copyAt(pane, output.uv, inner)
      for (const k of [outer, inner, pane]) output.fall.copyAt(k, fall, index)
      output.color.setXYZ(outer, lead.r, lead.g, lead.b)
      output.color.setXYZ(inner, lead.r, lead.g, lead.b)
      const light = 0.86 + 0.13 * j
      output.color.setXYZ(pane, clamp(tint.r * light), clamp(tint.g * light), clamp(tint.b * light))

      const next = first + ((j + 1) % 3)
      indices.set([outer, next, inner, next, next + 3, inner], cursor)
      cursor += 6
    }
    indices.set([first + 6, first + 7, first + 8], cursor)
    cursor += 3
  }
  mesh.setIndex(new BufferAttribute(indices, 1))
  mesh.computeVertexNormals()
  mesh.computeBoundingBox()
  source.dispose()
  return mesh
}

// Stylization is baked into geometry and vertex color so mesh exports keep
// their shape and palette even when the receiving engine changes shaders.
export function finishSurface(geometry, p, leaves) {
  const style = p.style
  if (style === 'Stained glass') return stainedGlass(geometry, p, leaves)
  if (style === 'Voxel') return voxelSurface(geometry, p)
  if (style === 'Snowcap') return snowSurface(geometry, p.snow)
  if (style === 'Layered wood') return layeredWood(geometry, p.seed, p.layerthickness)
  if (!['Cartoon', 'Clay', 'Cubism', 'Porcelain', 'Origami'].includes(style)) return geometry
  const cubist = style === 'Cubism'
  const folded = style === 'Origami'
  if (cubist || folded) {
    // Separate the planes to give each facet its own color and normal.
    const expanded = geometry.toNonIndexed()
    geometry.dispose()
    geometry = expanded
    geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i))
    geometry.computeVertexNormals()
  }
  const { color, position, normal, fall, uv } = geometry.attributes
  for (let i = 0; i < color.count; i++) {
    // Rounded crown clusters have unwelded triangle corners. Recover the
    // smooth outward normal without merging vertices from separate clusters.
    if (fall && !cubist && !folded && uv.getX(i) === 0 && uv.getY(i) === 0.5) {
      const x = position.getX(i) - fall.getX(i),
        y = position.getY(i) - fall.getY(i),
        z = position.getZ(i) - fall.getZ(i)
      const norm = Math.hypot(x, y, z)
      if (norm > 1e-6) normal.setXYZ(i, x / norm, y / norm, z / norm)
    }
    base.fromBufferAttribute(color, i)
    const height = position.getY(i)
    const rank = fall?.getW(i) ?? 0
    const lum = clamp(Math.sqrt(base.r * 0.28 + base.g * 0.57 + base.b * 0.15))
    if (style === 'Cartoon') {
      base.getHSL(hsl, SRGBColorSpace)
      const light = Math.round(hsl.l * 7) / 7
      tint.setHSL(hsl.h, Math.min(1, hsl.s * 1.24 + 0.13), 0.128 + 0.84 * light, SRGBColorSpace)
    } else if (folded) {
      // Warm paper highlights and a cooler reverse face, baked into
      // vertex colors so the folds stay legible under flat lighting.
      const facing = 0.6 * normal.getY(i) - 0.32 * normal.getX(i) + 0.08 * normal.getZ(i)
      base.getHSL(hsl, SRGBColorSpace)
      const light = clamp(0.125 + hsl.l * 0.84 + 0.14 * facing)
      tint.setHSL(
        hsl.h + (leaves ? -0.031 : 0.017) * facing,
        Math.min(1, 0.04 + hsl.s * 1.04),
        light,
        SRGBColorSpace,
      )
    } else if (cubist) {
      const face = Math.floor(i / 3)
      const patch = Math.sin(face * 32.92 + rank * 683 + p.seed * 0.317)
      base.getHSL(hsl, SRGBColorSpace)
      const hue = hsl.h + (leaves ? 0.075 : 0.026) * patch
      const light = clamp(0.12 + hsl.l * 0.79 + patch * 0.09 + normal.getY(i) * 0.066)
      tint.setHSL(hue, Math.min(1, hsl.s * 1.16 + 0.065), light, SRGBColorSpace)
    } else if (style === 'Clay') {
      const volume = clamp(0.34 + lum * 0.34 + height * 0.26 + rank * 0.08)
      tint.copy(leaves ? terra : iron).multiplyScalar(volume)
    } else {
      const band = Math.sin(23 * height + 13 * position.getX(i) - 8 * position.getZ(i))
      const blue = leaves ? (rank > 0.74 ? 0.84 : rank > 0.66 ? 0.32 : 0.015) : 0.3 + 0.15 * band
      tint
        .copy(porcelain)
        .lerp(cobalt, blue)
        .multiplyScalar(0.63 + 0.41 * lum)
    }
    color.setXYZ(i, clamp(tint.r), clamp(tint.g), clamp(tint.b))
  }
  return geometry
}

export function surfaceLamps(style, leaf) {
  if (style === 'Crystal')
    return `
    float edge=pow(1.-abs(normal.z),3.);
    float glint=pow(max(0.,dot(normal, normalize(vec3(-.48,.52,.71)))),48.);
    float bounce=pow(max(0.,dot(normal, normalize(vec3(.74,-.28,.61)))),20.);
    outgoingLight=outgoingLight*.74+diffuseColor.rgb*(.29+.25*abs(normal.z));
    outgoingLight+=vec3(.11,.23,.29)*edge+vec3(1.,1.,.94)*glint+vec3(.21,.35,.42)*bounce;
    `
  if (style === 'Beadwork')
    return `
    float gleam=pow(max(0.,dot(normal,normalize(vec3(-.36,.55,.75)))),54.);
    float rim=pow(1.-abs(normal.z),3.);
    outgoingLight=outgoingLight*.85+diffuseColor.rgb*(.16+.13*max(0.,normal.z));
    outgoingLight+=vec3(1.,.97,.88)*gleam+vec3(.12,.17,.19)*rim;
  `
  if (style === 'Wirework')
    return `
    float shine = pow(max(0.,dot(normal, normalize(vec3(.36,.54,.77)))),24.);
    vec3 brushed = diffuseColor.rgb*(.3+.33*max(0.,normal.z));
    outgoingLight=outgoingLight*.82+brushed+vec3(.43,.35,.21)*shine;
  `
  if (style === 'Snowcap' && leaf)
    return `
    float snow = smoothstep(.16,.55,diffuseColor.b);
    outgoingLight = mix(outgoingLight + diffuseColor.rgb * .19, outgoingLight * .74 + diffuseColor.rgb * .25, snow);
  `
  if (style === 'Stained glass' && leaf)
    return `
    float glass = smoothstep(.025,.10,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));
    vec3 lightAxis = normalize(vec3(-.46,.69,.58));
    float gleam = pow(max(0.,dot(normal,lightAxis)),32.);
    float edge = pow(1.-abs(normal.z),3.);
    vec3 pane = diffuseColor.rgb*(.92+.41*abs(normal.z)) + outgoingLight*.32;
    pane += vec3(.53,.71,.85)*gleam+vec3(.11,.14,.15)*edge;
    outgoingLight = mix(diffuseColor.rgb*.84,pane,glass);
  `
  if (style === 'Cartoon')
    return `
    float lit = dot(normal,normalize(vec3(-.56,.77,.42)));
    float cel = lit>.55 ? 1.15 : lit>-.04 ? .87 : .53;
    vec3 paint = diffuseColor.rgb*cel;
    float silhouette=smoothstep(.115,.22,abs(normal.z));
    outgoingLight=mix(paint*.10,paint,silhouette);
    if(lit>.88)outgoingLight+=vec3(.043,.031,.013);
  `
  if (style === 'Porcelain')
    return `
    vec3 keyLight = normalize(vec3(-.42,.61,.71));
    outgoingLight += vec3(.31,.35,.39)*pow(max(0.,dot(normal,keyLight)),56.);
  `
  if (style === 'Clay')
    return `
    outgoingLight=mix(outgoingLight,diffuseColor.rgb,.18);
    outgoingLight+=vec3(.09,.025,.005)*pow(1.-abs(normal.z),2.);
  `
  return leaf ? 'outgoingLight+=diffuseColor.rgb*(0.20+0.11*max(0.,normal.z));' : ''
}
