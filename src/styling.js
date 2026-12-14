import { Color, SRGBColorSpace } from 'three'

const terra = new Color('#d79c72'),
  iron = new Color('#a05a3b')
const porcelain = new Color('#f3f0df'),
  cobalt = new Color('#23599a')
const base = new Color(),
  tint = new Color(),
  hsl = {}
const clamp = (x) => Math.min(1, Math.max(0, x))

// Stylization is baked into geometry and vertex color so mesh exports keep
// their shape and palette even when the receiving engine changes shaders.
export function finishSurface(geometry, p, leaves) {
  const style = p.style
  if (!['Cartoon', 'Clay', 'Cubism', 'Porcelain'].includes(style)) return geometry
  const cubist = style === 'Cubism'
  if (cubist) {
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
    if (fall && !cubist && uv.getX(i) === 0 && uv.getY(i) === 0.5) {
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
