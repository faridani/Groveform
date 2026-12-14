import * as T from 'three'
import { byID, rng } from './catalog.js'

const textures = new Map()
export async function loadBark() {
  const loader = new T.TextureLoader()
  await Promise.all(
    ['diff', 'nor_gl', 'rough'].map(async (key) => {
      const t = await loader.loadAsync('./assets/bark_brown_02_' + key + '_2k.jpg')
      t.name = 'Bark_' + key
      t.wrapS = t.wrapT = T.RepeatWrapping
      if (key === 'diff') t.colorSpace = T.SRGBColorSpace
      t.anisotropy = 4
      textures.set(key, t)
    }),
  )
}

// Generate leaf cutouts and relief from a midrib with diverging secondary
// veins. Textures are shared between trees and embedded into exported files.
function leafMap(id, relief = false) {
  const key = id + (relief ? '_relief' : '_leaf')
  if (textures.has(key)) return textures.get(key)
  const size = 512,
    canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const r = rng(903)
  ctx.scale(size, size)
  const silver = id === 'agave',
    needle = ['pine', 'spruce'].includes(id)
  if (relief) {
    ctx.fillStyle = '#8080ff'
    ctx.fillRect(0, 0, 1, 1)
  }
  function stroke(x, y, u, v, width, color) {
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(u, v)
    ctx.stroke()
  }
  function finger(x, y, tx, ty, width, oak = false) {
    const length = Math.hypot(tx - x, ty - y),
      a = Math.atan2(ty - y, tx - x)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(a)
    const broad = ['birch', 'shrub', 'flower', 'fern'].includes(id)
    const path = new Path2D()
    for (const sign of [-1, 1])
      for (let j = 0; j <= 120; j++) {
        const t = sign === 1 ? j / 120 : 1 - j / 120
        const edge =
          Math.sin(
            Math.PI *
              Math.pow(t, id === 'spoon' ? 1.64 : id === 'split' ? 0.72 : oak ? 1.39 : broad ? 0.75 : 1),
          ) ** (id === 'spoon' ? 0.46 : silver ? 1.14 : 0.68)
        const tooth = oak
          ? 0.78 + 0.22 * Math.cos(t * 11 * Math.PI)
          : id === 'split' && t > 0.24 && t < 0.87 && (j + (sign === 1 ? 0 : 4)) % 14 < 2
            ? 0.16
            : silver || needle || id === 'smooth' || id === 'spoon'
              ? 1
              : j % 4 === 0
                ? 0.92
                : 1
        path.lineTo(length * t, sign * edge * width * tooth)
      }
    path.closePath()
    const grd = ctx.createLinearGradient(0, -width, 0, width)
    grd.addColorStop(0, relief ? '#8080fa' : '#eef4cb')
    grd.addColorStop(0.49, relief ? '#7f94f9' : '#ccd6bd')
    grd.addColorStop(0.51, relief ? '#8067f9' : '#faffeb')
    grd.addColorStop(1, relief ? '#8080fa' : '#dde6c5')
    ctx.fillStyle = grd
    ctx.fill(path)
    ctx.clip(path)
    if (!needle)
      for (let side of [-1, 1]) {
        for (let j = 1; j < 14; j++) {
          const t = j / 15
          const u = t * length,
            v = length * Math.min(1, t + (0.14 + r(0, 0.12)))
          stroke(u, 0, v, side * width * 1.04, 0.0034, relief ? '#7593ed' : '#fffbd879')
          for (let b = 1; b < 12; b++) {
            const q = b / 12
            stroke(
              u + (v - u) * q,
              side * q * width,
              u + (v - u) * q + length * 0.06,
              side * (q + 0.026) * width,
              0.0016,
              relief ? '#9076ea' : '#ffffdf46',
            )
          }
        }
      }
    stroke(0, 0, length, 0, needle ? 0.008 : 0.005, relief ? '#7496e0' : '#fffbdab3')
    ctx.restore()
  }
  if (id === 'maple' || id === 'ginkgo') {
    stroke(0.5, 1, 0.5, 0.73, 0.013, relief ? '#8080ff' : '#e3c8a8')
    for (let i = -3; i <= 3; i++) {
      const a = i * (id === 'maple' ? 0.545 : 0.292),
        l = (id === 'maple' ? 0.74 : 0.7) - Math.abs(i) * (id === 'maple' ? 0.108 : 0.027)
      finger(
        0.5,
        0.76,
        0.5 + Math.sin(a) * l * 1.02,
        0.76 - Math.cos(a) * l,
        id === 'maple' ? 0.087 : 0.155,
      )
    }
  } else if (needle) {
    stroke(0.5, 1, 0.5, 0.15, 0.033, relief ? '#8080ff' : '#b3ad84')
    for (let i = 0; i < 34; i++) {
      const x = i % 2 ? -1 : 1,
        y = 1 - i / 45
      finger(0.5, y, 0.5 + x * r(0.22, 0.49) * y, Math.max(0.02, y - r(0.16, 0.38)), 0.018)
    }
  } else {
    stroke(0.5, 1, 0.5, 0.7, silver ? 0.18 : 0.024, relief ? '#8080ff' : '#cabd8d')
    finger(0.5, silver ? 0.999 : 0.947, 0.5, 0.004, 0.49, id === 'oak')
  }
  if (!relief) {
    ctx.globalCompositeOperation = 'source-atop'
    for (let i = 0; i < 17000; i++) {
      ctx.fillStyle = i % 2 ? '#a5a47722' : '#fffccc38'
      ctx.fillRect(r(), r(), r(0.001, 0.008), r(0.001, 0.008))
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.name = key
  map.colorSpace = relief ? T.NoColorSpace : T.SRGBColorSpace
  map.anisotropy = 4
  textures.set(key, map)
  return map
}

function birchMap() {
  if (textures.has('birch')) return textures.get('birch')
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d'),
    r = rng(4692)
  ctx.fillStyle = '#f5efe3'
  ctx.fillRect(0, 0, 1024, 1024)
  for (let k = 0; k < 3600; k++) {
    const x = r(0, 1024),
      y = r(0, 1024),
      length = r(0.006, 0.12) * 1024
    ctx.fillStyle = k % 17 ? '#a8977c19' : '#5b5248d9'
    ctx.beginPath()
    ctx.ellipse(x, y, length * 0.5, r(0.3, k % 17 ? 2 : 4), r(-0.03, 0.03), 0, Math.PI * 2)
    ctx.fill()
  }
  const t = new T.CanvasTexture(canvas)
  t.name = 'Birch_bark'
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.colorSpace = T.SRGBColorSpace
  textures.set('birch', t)
  return t
}

export function plantMaterial(p, leaves, poly = false) {
  const { surface, texture } = byID(p.id)
  const bark = !poly && !leaves && surface !== 'green'
  const material = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    flatShading: poly,
    roughness: leaves ? 0.72 : 1,
    metalness: 0,
    map: poly
      ? null
      : leaves
        ? leafMap(texture)
        : surface === 'pale'
          ? birchMap()
          : bark
            ? textures.get('diff')
            : null,
    normalMap: poly ? null : leaves ? leafMap(texture, true) : bark ? textures.get('nor_gl') : null,
    roughnessMap: bark ? textures.get('rough') : null,
    normalScale: new T.Vector2().setScalar(leaves ? 0.5 : surface === 'pale' ? 0.19 : 0.83),
    alphaTest: leaves && !poly ? 0.36 : 0,
  })
  material.name = leaves ? 'Foliage' : 'Bark'
  return material
}

export function motionUniforms() {
  return {
    clock: { value: 0 },
    breeze: { value: 0 },
    lifetime: { value: 9 },
    previousLoss: { value: 0 },
    loss: { value: 0 },
    decay: { value: 0 },
    impact: { value: 0 },
  }
}

export function addMotion(mesh, uniforms, leaf) {
  const displacement = `
    float y=max(position.y,0.);
    float tt=clock*1.57;
    float gust=sin(tt+position.z*2.)+.36*sin(tt*2.-position.x*4.);
    float flex=y*y*breeze;
    transformed.x+=flex*gust*.048+impact*y*y;
    transformed.z+=flex*.019*sin(tt-position.x*4.);
    ${
      leaf
        ? `
      float flutter=breeze*uv.y*.008*sin(6.*tt+fall.w*81.);
      transformed.y+=flutter;
      transformed.z+=flutter*.77;
      if(fall.w < loss) {
        float elapsed=lifetime-.66*fall.w;
        float f=clamp(elapsed/(1.57+.63*fall.w),0.,1.);
        if(fall.w<previousLoss||f>=1.) {
          transformed=vec3(0.);
        }else if(f>0.){
          vec3 rel=position-fall.xyz;
          float spin=f*16.+fall.w*33.;
          float s=sin(spin*f), c=cos(spin*f);
          rel.xy=mat2(c,-s,s,c)*rel.xy;
          vec3 center=fall.xyz+vec3(f*(.14*sin(29.*fall.w)+.15*breeze)+.033*sin(f*15.)*f,
            -fall.y*pow(f,1.31), f*.132*cos(88.*fall.w));
          transformed=center+rel*(1.-smoothstep(.88,1.,f));
        }
      }`
        : ''
    }
  `
  function hook(shader, depth = false) {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      'uniform float clock,breeze,lifetime,previousLoss,loss,impact;\n' +
      (leaf ? 'attribute vec4 fall;\n' : '') +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + displacement)
    if (!depth) {
      shader.fragmentShader =
        'uniform float decay;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.32,0.155,0.052)*dot(diffuseColor.rgb,vec3(0.95)),decay*${leaf ? '1.0' : '0.62'});`,
        )
      if (leaf)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        outgoingLight+=diffuseColor.rgb*(0.20+0.11*max(0.,normal.z));
        #include <opaque_fragment>`,
        )
    }
  }
  mesh.material.onBeforeCompile = (s) => hook(s)
  mesh.material.customProgramCacheKey = () => (leaf ? 'leafMotion' : 'woodMotion')
  mesh.customDepthMaterial = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    map: mesh.material.map,
    alphaTest: mesh.material.alphaTest,
    side: T.DoubleSide,
  })
  mesh.customDepthMaterial.onBeforeCompile = (s) => hook(s, true)
  mesh.customDepthMaterial.customProgramCacheKey = mesh.material.customProgramCacheKey
}
