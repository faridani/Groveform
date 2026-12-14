import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { createPlant, disposePlant } from './mesh.js'
import {
  motionSettings,
  windWeight,
  windBend,
  windMode,
  kick,
  arrival,
  writeFallPose,
  clipDuration,
} from './physics.js'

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

// Preserve previous shakes in the rest pose. Every vertex keeps its own
// rank so later clips can release just the next share of the canopy.
function settleLitter(geo, p, meters) {
  const s = motionSettings(p, meters)
  const { position, fall, normal } = geo.attributes
  const threshold = p.dead ? 1 : p.loss
  for (let j = 0; j < position.count; j++) {
    if (fall.getW(j) >= threshold) continue
    writeFallPose(
      position.array,
      3 * j,
      s,
      fall,
      j,
      position.getX(j),
      position.getY(j),
      position.getZ(j),
      100,
      false,
    )
    normal.setXYZ(j, 0, 1, 0)
  }
  geo.computeBoundingBox()
}

// Before the front reaches the canopy, record one pose per 30 fps frame.
// Once it passes, the whole stem follows the same damped sine with a
// different phase at each vertex. Two weighted shapes cover the entire tail.
function travellingShake(add, s, fall, limit, duration, count) {
  const front = Math.ceil(s.travel * 30)
  const end = Math.round(duration * 30)
  const detached = (j) => fall && fall.getW(j) < limit
  function bend(a, i, distance) {
    a[i] = distance * s.dx
    a[i + 2] = distance * s.dz
  }
  if (!fall || limit < 1) {
    for (const cosine of [false, true]) {
      add(
        cosine ? 'Shake_cos' : 'Shake_sin',
        (a, i, x, y, z, j) => {
          if (detached(j)) return
          const h = Math.max(0, y)
          const lag = front / 30 - arrival(s, h)
          const wave = cosine ? Math.sin : Math.cos
          bend(a, i, h * h * s.force * Math.exp(-s.decay * lag) * wave(s.omega * lag))
        },
        (t, frame) => {
          if (frame < front || frame === end) return 0
          const dt = (frame - front) / 30
          const wave = cosine ? Math.cos : Math.sin
          return Math.exp(-s.decay * dt) * wave(s.omega * dt)
        },
      )
    }
  }

  const samples = Array.from({ length: front }, (_, i) => i)
  if (fall) {
    // Released foliage stops oscillating. Sample its transition out of
    // the parent motion more densely than the subsequent fall and slide.
    const release = Math.ceil((s.travel + 0.66 * limit) * 30)
    for (let f = front; f < release; f += 2) samples.push(f)
    for (let i = 0; i <= count; i++) samples.push(release + Math.round(((end - release) * i) / count))
  }
  for (let k = 1; k < samples.length; k++) {
    const frame = samples[k],
      before = samples[k - 1],
      after = samples[k + 1] ?? frame + 1
    add(
      frame < front ? 'Wave_' + frame : 'Shed_' + frame,
      (a, i, x, y, z, j) => {
        if (detached(j)) writeFallPose(a, i, s, fall, j, x, y, z, frame / 30)
        else if (frame < front) {
          const h = Math.max(0, y)
          bend(a, i, h * h * kick(s, frame / 30, h))
        }
      },
      (t, f) => Math.max(0, f < frame ? (f - before) / (frame - before) : (after - f) / (after - frame)),
    )
  }
}

export function motionTracks(mesh, p, clip, meters = p.height) {
  if (!['wind', 'shake', 'die'].includes(clip)) return []
  const geo = mesh.geometry
  const { position: pos, fall, uv } = geo.attributes
  const s = motionSettings(p, meters, clip)
  const duration = clipDuration(p, clip)
  const targets = [],
    functions = []
  const originalLoss = p.dead ? 1 : p.loss
  function add(name, pose, weight) {
    const array = new Float32Array(pos.count * 3)
    for (let j = 0; j < pos.count; j++) {
      if (fall && fall.getW(j) < originalLoss) continue
      pose(array, 3 * j, pos.getX(j), pos.getY(j), pos.getZ(j), j)
    }
    const attr = new T.BufferAttribute(array, 3)
    attr.name = name
    targets.push(attr)
    functions.push(weight)
  }
  if (clip === 'wind') {
    for (let mode = 0; mode < 6; mode++) {
      if (mode >= 4 && (!fall || !s.flutter || originalLoss >= 1)) continue
      if (mode < 4 && ((!s.flex && !s.root) || (mode >= 2 && !s.gusts))) continue
      add(
        'Breeze_' + mode,
        (a, i, x, y, z, j) => windMode(a, i, s, mode, x, y, z, uv.getY(j), fall?.getW(j) ?? 0),
        (t) => windWeight(s, mode, t),
      )
    }
  } else {
    const limit = clip === 'die' ? 1 : Math.min(1, p.loss + p.shed / 100)
    // Keep the usual morph budget for a single hop. Extra contacts are
    // short, so sample twice as densely when multiple rebounds are active.
    const count =
      s.rebounds > 1
        ? 30
        : s.glide || s.carry || s.slide || s.bounce || (s.updraft && s.drag)
          ? 15
          : Math.min(15, Math.max(9, Math.ceil(duration * 2.7)))
    if (s.travel) travellingShake(add, s, fall, limit, duration, count)
    else if (clip === 'shake' && s.force) {
      add(
        'Shake',
        (a, i, x, y, z) => {
          const h = Math.max(0, y)
          a[i] = h * h * s.dx
          a[i + 2] = h * h * s.dz
        },
        (t) => (t >= duration ? 0 : kick(s, t)),
      )
    }
    if (fall && !s.travel) {
      // Capture the airborne motion, rebound and skid after landing.
      const step = duration / count
      for (let k = 1; k <= count; k++) {
        add(
          'Shed_' + k,
          (a, i, x, y, z, j) => {
            if (fall.getW(j) < limit) writeFallPose(a, i, s, fall, j, x, y, z, k * step)
          },
          (t) => Math.max(0, 1 - Math.abs(t / step - k)),
        )
      }
    }
  }
  if (!targets.length) return []
  geo.morphAttributes.position = targets
  geo.morphTargetsRelative = true
  mesh.updateMorphTargets()
  const frames = Math.round(duration * 30)
  const times = [],
    weights = []
  for (let frame = 0; frame <= frames; frame++) {
    const t = (duration * frame) / frames
    times.push(t)
    for (const fn of functions) weights.push(fn(t, frame))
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
// The steady load belongs in the base pose, leaving the oscillating
// modes and their loop weights unchanged. Litter already inherited its
// release position in settleLitter.
function bendRestPose(geo, settings, loss) {
  const { position, normal, fall } = geo.attributes
  const bend = {}
  const n = new T.Vector3()
  for (let j = 0; j < position.count; j++) {
    if (fall && fall.getW(j) < loss) continue
    windBend(settings, position.getY(j), bend)
    position.setX(j, position.getX(j) + bend.x)
    position.setZ(j, position.getZ(j) + bend.z)
    n.fromBufferAttribute(normal, j)
    n.y -= n.x * bend.slopeX + n.z * bend.slopeZ
    n.normalize()
    normal.setXYZ(j, n.x, n.y, n.z)
  }
}

export function exportScene(p, high, clip, studio = false) {
  const group = createPlant(p, null, { detailed: high })
  const factor = p.height / group.userData.heightUnit
  const settings = motionSettings(p, factor, clip)
  const tracks = []
  for (const mesh of [...group.children]) {
    const geo = mesh.geometry
    if (geo.attributes.fall) {
      if (p.litter && (p.loss || p.dead)) settleLitter(geo, p, factor)
      else trimShedLeaves(geo, p.dead ? 1 : p.loss)
    }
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
    tracks.push(...motionTracks(mesh, p, clip, factor))
    if (settings.pressure) bendRestPose(geo, settings, p.dead ? 1 : p.loss)
    if (studio && geo.attributes.fall) leafAtlas(mesh, high)
    if (mesh.material.normalMap) tangents(geo)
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
