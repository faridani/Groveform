import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { createPlant, disposePlant } from './mesh.js'

function trimShedLeaves(geo, loss) {
  if (!loss) return
  const old = geo.index.array,
    fall = geo.attributes.fall
  const keep = [],
    lookup = new Map()
  for (const idx of old) {
    if (fall.getW(idx) < loss) continue
    if (!lookup.has(idx)) lookup.set(idx, lookup.size)
    keep.push(lookup.get(idx))
  }
  geo.setIndex(keep)
  for (const [name, attr] of Object.entries(geo.attributes)) {
    const next = new Float32Array(lookup.size * attr.itemSize)
    for (const [from, to] of lookup) {
      for (let j = 0; j < attr.itemSize; j++)
        next[to * attr.itemSize + j] = attr.array[from * attr.itemSize + j]
    }
    geo.setAttribute(name, new T.BufferAttribute(next, attr.itemSize))
  }
  geo.computeBoundingBox()
}

// Encode cyclic motion as harmonics so a 4-second loop needs only four morphs.
// Non-looping clips use intermediate poses for the independently falling leaves.
export function motionTracks(mesh, p, clip) {
  const geo = mesh.geometry,
    pos = geo.attributes.position,
    fall = geo.attributes.fall
  const strength = (p.wind || 28) / 100
  const targets = [],
    functions = []
  const phase = (t) => Math.PI * 0.5 * t
  function add(name, pose, weight) {
    const array = new Float32Array(pos.count * 3)
    for (let i = 0; i < pos.count; i++) pose(array, i * 3, pos.getX(i), pos.getY(i), pos.getZ(i), i)
    const attribute = new T.BufferAttribute(array, 3)
    attribute.name = name
    targets.push(attribute)
    functions.push(weight)
  }
  if (clip === 'wind') {
    for (let k = 0; k < 4; k++) {
      const first = k < 2
      const offset = (k % 2) * Math.PI * 0.5
      add(
        'Breeze_' + k,
        (a, i, x, y, z, j) => {
          const bend = strength * Math.max(0, y) ** 2
          a[i] = first
            ? 0.045 * bend * Math.cos(2 * z + offset)
            : 0.018 * bend * Math.sin(-4 * x + offset)
          a[i + 2] = first ? 0.021 * bend * Math.cos(-3 * x + offset) : 0
          if (fall && !first)
            a[i + 1] =
              strength * 0.009 * geo.attributes.uv.getY(j) * Math.sin(fall.getW(j) * 71 + offset)
        },
        (t) => (k % 2 ? -Math.cos(phase(t) * (first ? 1 : 2)) : Math.sin(phase(t) * (first ? 1 : 2))),
      )
    }
  } else if (clip === 'shake' || clip === 'die') {
    if (clip === 'shake')
      add(
        'Shake',
        (a, i, x, y) => {
          a[i] = y * y * 0.07
        },
        (t) => Math.sin(35 * t) * Math.exp(-4.4 * t),
      )
    if (fall)
      for (let k = 1; k <= 5; k++) {
        add(
          'Shed_' + k,
          (a, i, x, y, z, j) => {
            const rank = fall.getW(j)
            if (clip === 'shake' && rank >= p.loss + p.shed / 100) return
            const f = T.MathUtils.clamp((k * 0.68 - 0.66 * rank) / (1.57 + 0.63 * rank), 0, 1)
            const cx = fall.getX(j),
              cy = fall.getY(j),
              cz = fall.getZ(j)
            const s = Math.sin(f * 9 + rank),
              c = Math.cos(f * 9 + rank)
            const rest = 1 - Math.pow(f, 4)
            a[i] = cx + f * 0.14 * Math.sin(29 * rank) + rest * ((x - cx) * c - (y - cy) * s) - x
            a[i + 1] = cy * (1 - f ** 1.31) + rest * ((y - cy) * c + (x - cx) * s) - y
            a[i + 2] = cz + f * 0.13 * Math.cos(88 * rank) + rest * (z - cz) - z
          },
          (t) => Math.max(0, 1 - Math.abs(t / 0.68 - k)),
        )
      }
  }
  if (!targets.length) return []
  geo.morphAttributes.position = targets
  geo.morphTargetsRelative = true
  mesh.updateMorphTargets()
  const duration = clip === 'wind' ? 4 : 3.4,
    times = [],
    weights = []
  for (let frame = 0; frame <= Math.round(duration * 30); frame++) {
    const t = frame / 30
    times.push(t)
    for (const fn of functions) weights.push(fn(t))
  }
  return [new T.NumberKeyframeTrack(mesh.name + '.morphTargetInfluences', times, weights)]
}

// Some interchange readers ignore vertex tint on textured materials. Group
// leaves by colour and bake a 4x4 palette atlas for the multi-format pack.
function leafAtlas(mesh, high) {
  if (!mesh.material.map) return
  const { color, uv, fall } = mesh.geometry.attributes
  const tiles = Array.from({ length: 16 }, () => new T.Color(0, 0, 0))
  const lookup = new Uint8Array(color.count)
  for (let i = 0; i < color.count;) {
    let end = i + 1
    while (end < color.count && fall.getW(end) === fall.getW(i)) end++
    const [r, g, b] = [color.getX(i), color.getY(i), color.getZ(i)]
    const category = b > g && b > r ? 3 : r > g ? (b > g ? 2 : 1) : 0
    const k = 4 * category + Math.min(3, Math.floor(Math.sqrt(Math.max(r, g, b)) * 5))
    for (; i < end; i++) {
      lookup[i] = k
      const tile = tiles[k]
      tile.r = Math.max(tile.r, color.getX(i))
      tile.g = Math.max(tile.g, color.getY(i))
      tile.b = Math.max(tile.b, color.getZ(i))
      uv.setXY(i, (uv.getX(i) + (k % 4)) / 4, (uv.getY(i) + Math.floor(k / 4)) / 4)
    }
  }
  for (let i = 0; i < color.count; i++) {
    const tile = tiles[lookup[i]]
    color.setXYZ(
      i,
      color.getX(i) / Math.max(0.001, tile.r),
      color.getY(i) / Math.max(0.001, tile.g),
      color.getZ(i) / Math.max(0.001, tile.b),
    )
  }
  const side = high ? 512 : 256
  for (const key of ['map', 'normalMap']) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = side * 4
    const ctx = canvas.getContext('2d')
    const image = mesh.material[key].image
    for (let k = 0; k < 16; k++) {
      const x = (k % 4) * side,
        y = (3 - Math.floor(k / 4)) * side
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, side, side)
      ctx.clip()
      ctx.drawImage(image, x, y, side, side)
      if (key === 'map') {
        ctx.globalCompositeOperation = 'multiply'
        ctx.fillStyle = '#' + tiles[k].getHexString()
        ctx.fillRect(x, y, side, side)
        ctx.globalCompositeOperation = 'destination-in'
        ctx.drawImage(image, x, y, side, side)
      }
      ctx.restore()
    }
    mesh.material[key] = new T.CanvasTexture(canvas)
    mesh.material[key].colorSpace = key === 'map' ? T.SRGBColorSpace : T.NoColorSpace
    mesh.material[key].name = 'Foliage_' + key
  }
}
function tangents(geo) {
  geo.computeTangents()
  const { normal, tangent } = geo.attributes
  const v = new T.Vector3(),
    n = new T.Vector3()
  for (let i = 0; i < tangent.count; i++) {
    v.fromBufferAttribute(tangent, i)
    if (v.lengthSq() < 0.5) {
      n.fromBufferAttribute(normal, i)
      v.set(Math.abs(n.x) < 0.9 ? 1 : 0, Math.abs(n.x) < 0.9 ? 0 : 1, 0)
        .cross(n)
        .normalize()
      tangent.setXYZW(i, v.x, v.y, v.z, 1)
    }
  }
}
export function exportScene(p, high, clip, studio = false) {
  const group = createPlant(p, null, { detailed: high })
  const factor = p.height / group.userData.heightUnit
  const tracks = []
  for (const mesh of [...group.children]) {
    const geo = mesh.geometry
    if (geo.attributes.fall) trimShedLeaves(geo, p.dead ? 1 : p.loss)
    if (!geo.index.count) {
      group.remove(mesh)
      mesh.geometry.dispose()
      mesh.material.dispose()
      continue
    }
    if (p.dead) {
      const col = geo.attributes.color
      for (let i = 0; i < col.count; i++) {
        const l = (col.getX(i) + col.getY(i) + col.getZ(i)) / 3
        col.setXYZ(i, l * 0.69, l * 0.56, l * 0.49)
      }
    }
    if (studio && geo.attributes.fall) leafAtlas(mesh, high)
    if (mesh.material.normalMap) tangents(geo)
    tracks.push(...motionTracks(mesh, p, clip))
    geo.deleteAttribute('fall')
    // Bake metres directly into coordinates, including animation deltas.
    for (const arr of [geo.attributes.position, ...(geo.morphAttributes.position || [])])
      for (let i = 0; i < arr.array.length; i++) arr.array[i] *= factor
    geo.computeBoundingBox()
    geo.computeBoundingSphere()
    if (mesh.material.map?.image?.tagName === 'IMG') mesh.material.map.userData.mimeType = 'image/jpeg'
  }
  const animations = tracks.length ? [new T.AnimationClip(clip, -1, tracks)] : []
  group.userData.groveform = { ...p, detail: high ? 'high' : 'viewport', clip }
  return { group, animations }
}
export async function encodeGLB(p, high, clip, atlas = false) {
  const { group, animations } = exportScene(p, high, clip, atlas)
  try {
    return await new GLTFExporter().parseAsync(group, {
      binary: true,
      animations,
      maxTextureSize: high ? 2048 : 1024,
    })
  } finally {
    disposePlant(group)
  }
}
export async function exportModel(p, high, clip, studio = false, portrait = null) {
  const binary = await encodeGLB(p, high, clip, studio || !!portrait)
  if (!studio && !portrait) return new Blob([binary], { type: 'model/gltf-binary' })
  const headers = { 'Content-Type': 'model/gltf-binary', 'X-Groveform': '1' }
  if (portrait) headers['X-Portrait'] = JSON.stringify(portrait)
  const response = await fetch(portrait ? '/portrait' : '/studio', {
    method: 'POST',
    headers,
    body: binary,
  })
  if (!response.ok) throw Error((await response.text()).slice(0, 400))
  return response.blob()
}
