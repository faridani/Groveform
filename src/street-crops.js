import { Color, SphereGeometry, Vector3 } from 'three'
import { leafTint } from './condition.js'
import { drawMango, mangoMesh } from './mango.js'
import { drawHangingFruit, hangingFruitMesh } from './hanging-fruit.js'
import { drawOrange, orangeMesh } from './sweet-orange.js'
import { drawCacaoPod, cacaoPodMesh } from './cacao.js'
import { beechNutFaces } from './european-beech.js'

const tau = 2 * Math.PI
// SphereGeometry duplicates the UV seam and leaves two unused pole
// vertices. Weld the template once so every exported vertex has a normal.
function sphereTemplate(sides, rows) {
  const sphere = new SphereGeometry(1, sides, rows)
  const indices = new Map()
  const points = []
  const faces = sphere.index.array.map((i) => {
    const pt = new Vector3().fromBufferAttribute(sphere.attributes.position, i)
    const key = pt.clone().multiplyScalar(1e5).round().toArray().join(',')
    if (!indices.has(key)) {
      indices.set(key, points.length)
      points.push(pt)
    }
    return indices.get(key)
  })
  return { points, faces }
}
const low = sphereTemplate(4, 2)
const medium = sphereTemplate(7, 4)
const high = sphereTemplate(10, 6)

// Both renderers use the same ellipsoids. The three semi-axes describe
// the petal, filament or seed in the local frame of the supporting shoot.
function cropParts(p, head, detail, emit) {
  const { street, center, axis, rank, shade, radii, tint } = head
  const r = radii.x
  const u = new Vector3(0, 1, 0).cross(axis).normalize()
  const v = axis.clone().cross(u)
  const radial = (a) => u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a))
  const point = (length, a = 0, spread = 0) =>
    center
      .clone()
      .addScaledVector(axis, r * length)
      .addScaledVector(radial(a), r * spread)
  function oval(at, cross, along, hex, light = 1) {
    const color = leafTint(new Color(hex).multiplyScalar(shade * light), p, rank)
    emit(
      at,
      u.clone().multiplyScalar(r * cross),
      v.clone().multiplyScalar(r * cross),
      axis.clone().multiplyScalar(r * along),
      color,
    )
  }
  function ray(a, length, spread, width, depth, hex, light) {
    const tip = point(length, a, spread)
    const z = tip.clone().sub(center).multiplyScalar(0.5)
    const x = radial(a + Math.PI / 2).multiplyScalar(width * r)
    const y = z
      .clone()
      .cross(x)
      .setLength(depth * r)
    const color = leafTint(new Color(hex).multiplyScalar(shade * light), p, rank)
    emit(center.clone().add(z), x, y, z, color)
    return tip
  }

  if (street === 'pair') {
    // The paired heads share a pendulous stalk and fall together.
    oval(point(1.98), 0.068, 2.08, '#86673b')
    for (const h of [1.89, 3.98]) {
      oval(point(h), 0.91, 0.95, tint)
      for (let i = 0; i < detail * 8; i++) {
        const y = (2 * (i + 0.5)) / (detail * 8) - 1
        oval(
          point(h + y * 0.84, i * 2.4, 0.84 * Math.sqrt(1 - y * y)),
          0.145,
          0.15,
          tint,
          i % 2 ? 1.52 : 0.62,
        )
      }
    }
  } else if (street === 'brush') {
    // Fan the red stamens out of one throat, with fine pollen tips.
    oval(point(0.24), 0.36, 0.35, tint, 0.7)
    const count = [12, 24, 40][detail]
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      const tip = ray(
        i * 2.4 + rank * tau,
        1.35 - t * 0.98,
        Math.sqrt(t),
        detail ? 0.065 : 0.14,
        detail ? 0.06 : 0.1,
        tint,
        0.74 + 0.52 * t,
      )
      if (detail && i % 2 === 0) oval(tip, 0.057, 0.055, '#ffc35c')
    }
  } else if (street === 'cup' || street === 'star') {
    const cup = street === 'cup'
    const count = cup ? 9 : 5
    for (let i = 0; i < count; i++) {
      const ring = cup ? Math.floor(i / 3) : 0
      const a = rank * tau + (i * tau) / (cup ? 3 : 5) + ring * 1.06
      ray(
        a,
        0.36 + ring * 0.36,
        1.12 - ring * 0.31,
        0.39 - ring * 0.048,
        0.109,
        tint,
        0.78 + ring * 0.083 + (i % 2) * 0.18,
      )
      if (!cup && detail)
        for (let j = -1; j <= 1; j++) ray(a + 0.628 + j * 0.14, 0.53, 0.78, 0.056, 0.05, tint, 1.08)
    }
    oval(point(cup ? 0.52 : 0.29), 0.22, cup ? 0.46 : 0.21, '#edb338')
  } else if (street === 'palmBloom' || street === 'palmBunch') {
    const flower = street === 'palmBloom'
    const n = flower ? [12, 24, 32][detail] : [25, 53, 89][detail]
    // Spiral spikelets radiate from a short fleshy axis. The green
    // interior stays covered when the fruit changes size at harvest.
    oval(point(0.77), flower ? 0.22 : 0.62, 0.88, flower ? '#a0a44e' : tint, 0.51)
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      const a = i * 2.4 + rank * tau
      const span = Math.sqrt(4 * t * (1 - t)) * (1.09 - 0.29 * t)
      const h = 1.73 * t
      const z = radial(a)
        .multiplyScalar(span)
        .addScaledVector(axis, flower ? 1.28 : t - 0.33)
        .normalize()
      const x = radial(a + Math.PI / 2)
      const y = z.clone().cross(x)
      const size = flower ? 0.074 : [0.231, 0.164, 0.129][detail]
      const pt = point(h, a, span * (flower ? 0.36 : 0.714))
      const color = leafTint(new Color(tint).multiplyScalar(shade * (0.61 + 0.21 * (i % 5))), p, rank)
      emit(
        pt,
        x.multiplyScalar(size * r),
        y.multiplyScalar(size * r),
        z.multiplyScalar(r * (flower ? 0.515 : 0.295)),
        color,
      )
    }
  } else if (street === 'neemFlower' || street === 'neemFruit') {
    const flower = street === 'neemFlower'
    const n = flower ? [5, 8, 12][detail] : 5
    oval(point(0.84), 0.041, 0.89, '#899946')
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      const angle = rank * tau + 2.4 * i
      const h = 0.68 + 1.36 * t
      const d = 0.829 - 0.511 * t
      const tip = ray(angle, h, d, 0.034, 0.031, '#708638', 1.03)
      if (!flower) {
        const young = !p.accent && p.season === 'Summer' && (i + Math.round(rank * 31)) % 4 === 0
        oval(point(h + 0.27, angle, d), 0.239, 0.36, young ? '#90aa39' : tint, 0.94 + 0.11 * (i % 3))
      } else if (!detail) {
        oval(tip, 0.213, 0.12, tint)
      } else {
        const shadeColor = leafTint(new Color(tint).multiplyScalar(shade), p, rank)
        for (let j = 0; j < 5; j++) {
          const a = angle + (j * tau) / 5
          emit(
            tip.clone().addScaledVector(radial(a), 0.129 * r),
            radial(a).multiplyScalar(0.152 * r),
            radial(a + Math.PI / 2).multiplyScalar(0.074 * r),
            axis.clone().multiplyScalar(0.049 * r),
            shadeColor,
          )
        }
        oval(point(h + 0.042, angle, d), 0.078, 0.091, '#e8af32')
      }
    }
  } else if (street === 'beechFlower') {
    // Pollen heads hang below the shorter reddish female flowers.
    const a = tau * rank
    const head = ray(a, 1.98, 0.69, 0.054, 0.054, '#967944', 0.91)
    oval(head, 0.553, 0.581, tint)
    for (let i = 0; i < 9; i++) {
      const dir = radial(i * 2.4)
      const floret = head
        .clone()
        .addScaledVector(dir, 0.435 * r)
        .addScaledVector(axis, r * 0.295 * Math.sin(i * 1.48))
      oval(floret, 0.178, 0.218, tint, 0.85 + 0.146 * (i % 3))
    }
    for (const sign of [-1, 1]) {
      const flower = ray(a + Math.PI + sign * 0.46, 0.422, 0.573, 0.09, 0.098, '#94734d', 1)
      oval(flower, 0.189, 0.215, '#ae4b3a')
    }
  } else if (street === 'beechBurr' || street === 'beechNuts') {
    const open = street === 'beechNuts'
    oval(point(0.351), 0.078, 0.413, '#8f7441')
    oval(point(0.733), 0.501, 0.363, tint, 0.78)
    // Four bristled valves spread away from the paired ripe seeds.
    for (let i = 0; i < 4; i++) {
      const a = tau * (rank + i / 4 + 0.125)
      const out = radial(a)
      const half = axis
        .clone()
        .multiplyScalar(r * (open ? 0.315 : 0.683))
        .addScaledVector(out, r * (open ? 0.604 : 0.116))
      const across = radial(a + Math.PI / 2).multiplyScalar(0.439 * r)
      const face = half
        .clone()
        .cross(across)
        .setLength((open ? 0.156 : 0.327) * r)
      const at = point(0.679, a, 0.291).add(half)
      emit(
        at,
        across,
        face,
        half,
        leafTint(new Color(tint).multiplyScalar(shade * (0.84 + 0.109 * i)), p, rank),
      )
      const n = [2, 6, 11][detail]
      for (let j = 0; j < n; j++) {
        const t = (2 * (j + 0.5)) / n - 1
        const spike = out
          .clone()
          .addScaledVector(axis, open ? -0.906 : 0.29)
          .setLength(0.177 * r)
        const base = at
          .clone()
          .addScaledVector(half, t)
          .addScaledVector(across, 0.47 * Math.sin(j * 2.4))
        base.addScaledVector(spike, (open ? 0.89 : 1.698) * Math.sqrt(1 - t * t) + 0.39)
        emit(
          base,
          across.clone().setLength(0.039 * r),
          spike
            .clone()
            .cross(across)
            .setLength(0.039 * r),
          spike,
          leafTint(new Color(tint).multiplyScalar(shade * 1.21), p, rank),
        )
      }
    }
  } else if (street === 'lehua') {
    // A terminal corymb of many flowers reads as one pompom: long
    // stamens radiate in every direction from a small woody core,
    // ending in pale anthers. Unlike the pōhutukawa brush, the head
    // is a ball rather than a fan.
    oval(point(0), 0.34, 0.34, tint, 0.62)
    const count = [14, 28, 44][detail]
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      const along = 1 - 1.72 * t
      const spread = Math.sqrt(Math.max(0, 1 - along * along))
      const tip = ray(
        i * 2.4 + rank * tau,
        along * 1.04,
        spread * 1.04,
        detail ? 0.058 : 0.12,
        detail ? 0.054 : 0.09,
        tint,
        0.78 + 0.44 * t,
      )
      if (detail && i % 2 === 0) oval(tip, 0.052, 0.05, '#ffd166')
    }
  } else if (street === 'ohiaCapsule') {
    // A small bell-shaped woody capsule with a lobed rim where the
    // calyx remains, opening to release minute seeds.
    oval(point(0.62), 0.52, 0.78, tint, 0.82)
    oval(point(1.24), 0.4, 0.3, tint, 0.58)
    const count = [3, 6, 9][detail]
    for (let i = 0; i < count; i++) {
      const a = rank * tau + (i * tau) / count
      oval(point(1.42, a, 0.34), 0.17, 0.2, tint, 1.08)
    }
    if (detail) oval(point(1.5), 0.16, 0.14, '#5d3d22')
  } else if (street === 'koaBloom') {
    // A short raceme of pale puffballs: a main head and a smaller side
    // head, each a sphere of stamen tips around a deeper core.
    oval(point(0.62), 0.045, 0.68, '#7c7a45')
    ray(rank * tau, 1.04, 0.94, 0.032, 0.032, '#7c7a45', 1)
    const count = [10, 18, 28][detail]
    for (const [along, angle, spread, scale] of [
      [1.58, 0, 0, 1],
      [1.04, rank * tau, 0.94, 0.58],
    ]) {
      const head = point(along, angle, spread)
      const local = (length, a, out) =>
        head
          .clone()
          .addScaledVector(axis, r * length * scale)
          .addScaledVector(radial(a), r * out * scale)
      oval(head, 0.6 * scale, 0.6 * scale, tint, 0.82)
      for (let i = 0; i < count; i++) {
        const y = (2 * (i + 0.5)) / count - 1
        const out = 0.82 * Math.sqrt(1 - y * y)
        const tip = local(0.82 * y, i * 2.4 + rank * tau, out)
        oval(tip, 0.17 * scale, 0.17 * scale, tint, i % 2 ? 1.14 : 0.96)
        if (detail && i % 3 === 0)
          oval(local(0.97 * y, i * 2.4 + rank * tau, out * 1.16), 0.07 * scale, 0.07 * scale, '#e8c766')
      }
    }
  } else if (street === 'koaPod') {
    // A broad, flat pod hanging from its stalk, with the seed outlines
    // showing along its face and a short point at the tip.
    oval(point(0.2), 0.034, 0.22, '#6f6136')
    const angle = rank * tau
    const across = radial(angle)
    const face = radial(angle + Math.PI / 2)
    const color = leafTint(new Color(tint).multiplyScalar(shade), p, rank)
    emit(
      point(1.42),
      across.clone().multiplyScalar(0.38 * r),
      face.multiplyScalar(0.085 * r),
      axis.clone().multiplyScalar(r * 1.18),
      color,
    )
    for (let j = 0; j < 6; j++) {
      oval(point(0.62 + j * 0.32), 0.15, 0.14, tint, 1.08)
    }
    oval(point(2.68), 0.07, 0.16, tint, 0.9)
  } else if (street === 'narraBloom') {
    // A branched panicle of bright yellow pea-flowers. Each flower
    // shows a broad standard petal over a smaller keel, with an
    // orange throat where the stamens emerge.
    oval(point(0.95), 0.042, 1, '#7d8f3a')
    const count = [9, 15, 21][detail]
    for (let i = 0; i < count; i++) {
      const t = i / count
      const a = rank * tau + 2.4 * i
      const h = 0.34 + 1.9 * t
      const spread = 0.58 * (1 - 0.62 * t)
      const scale = 1 - 0.34 * t
      ray(a, h, spread * 0.92, 0.03, 0.03, '#8a9a42', 0.92)
      oval(point(h, a, spread), 0.25 * scale, 0.29 * scale, tint, 1.02 + 0.13 * (i % 2))
      oval(point(h + 0.2 * scale, a, spread + 0.13 * scale), 0.16 * scale, 0.17 * scale, tint, 0.84)
      if (detail) oval(point(h + 0.06, a, spread + 0.24 * scale), 0.07 * scale, 0.08 * scale, '#f08c00')
    }
  } else if (street === 'narraPod') {
    // A flat circular wing around a raised central seed case. The
    // disc hangs in the plane of its stalk and never splits open.
    oval(point(0.24), 0.032, 0.28, '#7a5c33')
    const angle = rank * tau
    const across = radial(angle)
    const face = radial(angle + Math.PI / 2)
    const wing = leafTint(new Color(tint).multiplyScalar(shade * 1.12), p, rank)
    const seed = leafTint(new Color(tint).multiplyScalar(shade * 0.68), p, rank)
    emit(
      point(1.12),
      across.clone().multiplyScalar(0.98 * r),
      face.clone().multiplyScalar(0.075 * r),
      axis.clone().multiplyScalar(0.98 * r),
      wing,
    )
    emit(
      point(1.12),
      across.clone().multiplyScalar(0.46 * r),
      face.multiplyScalar(0.21 * r),
      axis.clone().multiplyScalar(0.46 * r),
      seed,
    )
    if (detail) {
      for (let j = 0; j < 8; j++) {
        const a = (j * tau) / 8 + angle
        oval(point(1.12 + 0.74 * Math.sin(a), angle, 0.74 * Math.cos(a)), 0.055, 0.055, tint, 0.88)
      }
    }
  } else if (street === 'pearBloom') {
    // A central flower opens above four surrounding blossoms on short stems.
    for (let k = 0; k < 5; k++) {
      const angle = rank * tau + (k * Math.PI) / 2
      const d = k === 4 ? 0 : 0.879
      const h = k === 4 ? 1.48 : 1.11 + 0.122 * Math.sin(angle)
      const at = ray(angle, h, d, 0.033, 0.033, '#8f904b', 0.91)
      if (!detail) oval(at, 0.556, 0.178, tint)
      else {
        for (let j = 0; j < 5; j++) {
          const a = angle + (j * tau) / 5
          emit(
            at.clone().addScaledVector(radial(a), r * 0.319),
            radial(a).multiplyScalar(r * 0.341),
            radial(a + Math.PI / 2).multiplyScalar(r * 0.243),
            axis.clone().multiplyScalar(r * 0.094),
            leafTint(new Color(tint).multiplyScalar(shade * (0.94 + 0.09 * (j % 2))), p, rank),
          )
          if (detail === 2)
            oval(
              at
                .clone()
                .addScaledVector(radial(a), r * 0.151)
                .addScaledVector(axis, r * 0.136),
              0.036,
              0.051,
              '#893753',
            )
        }
      }
      oval(point(h + 0.086, angle, d), 0.141, 0.099, '#e4af42')
    }
  } else if (street === 'almondBloom') {
    // Overlapping petals with a pink eye and a ring of golden anthers.
    for (let i = 0; i < 5; i++) {
      const a = rank * tau + (i * tau) / 5
      ray(a, 0.288 + 0.06 * Math.sin(a * 3), 1.07, 0.406, 0.124, tint, 0.91 + 0.087 * (i % 3))
    }
    oval(point(0.158), 0.314, 0.123, '#cb667d')
    const count = [3, 6, 12][detail]
    for (let i = 0; i < count; i++) {
      const a = tau * (rank + i / count)
      const tip = ray(a, 0.365, 0.278, 0.029, 0.027, '#fff4ce', 1)
      oval(tip, 0.068, 0.054, '#e79e23')
    }
  } else if (street === 'almondDrupe' || street === 'almondSplit') {
    const split = street === 'almondSplit'
    const turn = rank * tau
    oval(point(0.25), 0.068, 0.29, '#7b6535')
    if (split) {
      // The dry hull pulls apart along the seam, showing a tan shell.
      oval(point(1.375), 0.576, 0.986, '#d3a165')
      oval(point(2.215), 0.214, 0.241, '#c48d4e')
    }
    for (let i = 0; i < 2; i++) {
      const a = turn + i * Math.PI
      const radialAxis = radial(a)
      const at = point(1.29, a, split ? 0.666 : 0.25)
      const along = axis
        .clone()
        .multiplyScalar(1.029 * r)
        .addScaledVector(radialAxis, (split ? 0.394 : 0.069) * r)
      const side = radial(a + Math.PI / 2).multiplyScalar(0.653 * r)
      const face = along
        .clone()
        .cross(side)
        .setLength((split ? 0.194 : 0.483) * r)
      emit(
        at,
        side,
        face,
        along,
        leafTint(new Color(tint).multiplyScalar(shade * (1.07 - 0.21 * i)), p, rank),
      )
    }
  } else if (street === 'coffeeBloom') {
    // A white five-lobed star at the mouth of a short flower tube.
    oval(point(0.584), 0.159, 0.639, tint, 0.81)
    const throat = point(1.08)
    for (let i = 0; i < 5; i++) {
      const a = rank * tau + (i * tau) / 5
      const along = radial(a)
        .multiplyScalar(r * 0.541)
        .addScaledVector(axis, 0.116 * r)
      const side = radial(a + Math.PI / 2).multiplyScalar(r * 0.221)
      const face = along
        .clone()
        .cross(side)
        .setLength(r * 0.087)
      emit(
        throat.clone().add(along),
        side,
        face,
        along,
        leafTint(new Color(tint).multiplyScalar(shade * (0.96 + 0.12 * (i % 2))), p, rank),
      )
      if (detail) oval(point(1.32, a, 0.176), 0.052, 0.16, '#f9c045')
    }
    oval(point(1.202), 0.168, 0.235, '#ffdc74')
  } else if (street === 'coffeeCherry') {
    // The small dark disc is the dried flower scar on the fruit apex.
    oval(point(0.296), 0.116, 0.352, '#8a8642')
    oval(point(1.402), 0.865, 1.069, tint)
    oval(point(2.451), 0.149, 0.055, '#5a3328')
  } else if (street === 'orangeBloom') {
    // Five waxy petals cup an inner ring of stamens.
    for (let j = 0; j < 5; j++) {
      const a = rank * tau + (j * tau) / 5
      ray(a, 0.36, 1, 0.326, 0.12, tint, 0.96 + 0.11 * (j % 2))
      if (detail) {
        for (const side of [-1, 1]) {
          const tip = ray(a + side * 0.29, 0.46, 0.289, 0.034, 0.034, '#ffe6a1', 1)
          oval(tip, 0.065, 0.071, '#f4b122')
        }
      }
    }
    oval(point(0.23), 0.186, 0.27, '#f3ac1b')
  } else if (street === 'avocadoBloom') {
    const n = [6, 10, 16][detail]
    oval(point(1.16), 0.047, 1.19, '#9ab84d')
    for (let i = 0; i < n; i++) {
      const a = rank * tau + 2.4 * i
      const t = i / n
      const h = 0.87 + 1.48 * t
      const d = 0.8 - 0.66 * t
      const tip = ray(a, h, d, 0.034, 0.031, '#aac75c', 0.91)
      oval(tip, 0.166, 0.143, tint, 0.94 + t * 0.24)
      if (detail) {
        oval(point(h * 0.87, a, d * 0.79), 0.125, 0.127, tint, 0.88)
        oval(point(h + 0.105, a, d), 0.084, 0.064, '#ffe783')
      }
    }
  } else if (street === 'mangoBud' || street === 'mangoBloom') {
    const bloom = street === 'mangoBloom'
    const n = [6, 11, 17][detail]
    oval(point(1), 0.055, 1.06, '#ae6436')
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      const a = rank * tau + i * 2.4
      const spread = 0.77 * (1 - t) + 0.068
      const height = 0.64 + 1.44 * t
      const end = ray(a, height, spread, 0.042, 0.041, '#ad5834', 1)
      oval(end, 0.13, 0.16, tint, 0.87 + 0.24 * t)
      if (bloom && detail) {
        for (const sign of [-1, 1])
          oval(point(height - 0.15, a + sign * 0.24, spread), 0.103, 0.105, tint, sign > 0 ? 1.13 : 0.78)
      }
    }
  } else if (street === 'cacaoFlower') {
    for (let k = 0; k < 5; k++) {
      const a = (k * tau) / 5 + rank * tau
      ray(a, 0.029, 0.99, 0.139, 0.069, tint, 0.98)
      const hood = ray(a + 0.628, 0.42, 0.48, 0.153, 0.132, '#ae3452', 0.96)
      oval(hood, 0.171, 0.119, tint)
      if (detail) ray(a, 0.68, 0.287, 0.044, 0.038, '#811532', 1)
    }
    oval(point(0.23), 0.135, 0.283, '#f4d054')
  } else if (street === 'redMapleBloom') {
    const n = [5, 9, 14][detail]
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + rank * tau
      const t = (i + 0.5) / n
      const end = ray(a, 1.24 - 0.85 * t, Math.sqrt(t) * 0.73, 0.044, 0.044, '#b33429', 0.78)
      oval(end, 0.238, 0.266, tint, 0.83 + 0.17 * (i % 4))
      if (detail) oval(end.clone().addScaledVector(axis, 0.242 * r), 0.11, 0.09, '#ffb62d')
    }
  } else if (street === 'redMaplePair') {
    // Two seeds and their flattened wings share a stalk and release rank.
    oval(point(0.34), 0.049, 0.378, '#ad4f35')
    const turn = rank * tau
    for (const side of [-1, 1]) {
      const a = turn + (side < 0 ? Math.PI : 0)
      const seed = point(0.76, a, 0.158)
      oval(seed, 0.195, 0.237, tint, 0.69)
      const long = axis.clone().addScaledVector(radial(a), 0.61).normalize()
      const normal = radial(a + Math.PI / 2)
      const cross = normal.clone().cross(long)
      const color = leafTint(new Color(tint).multiplyScalar(shade * (1.06 + 0.14 * side)), p, rank)
      emit(
        seed.clone().addScaledVector(long, 0.735 * r),
        cross.multiplyScalar(r * 0.239),
        normal.multiplyScalar(r * 0.039),
        long.multiplyScalar(r * 0.8),
        color,
      )
    }
  } else if (street === 'mulberry') {
    // The fleshy units spiral around one short receptacle and detach together.
    oval(point(0.29), 0.045, 0.31, '#938c44')
    oval(point(1.22), 0.33, 0.781, tint, 0.69)
    const n = [11, 22, 34][detail]
    for (let i = 0; i < n; i++) {
      const a = rank * tau + 2.4 * i
      const t = (i + 0.5) / n
      const w = Math.sqrt(1 - (2 * t - 1) ** 4)
      const h = 0.49 + 1.477 * t
      const radius = 0.189 + 0.031 * Math.cos(3 * i)
      const spread = (0.359 - 0.064 * t) * w
      oval(point(h, a, spread), radius, radius * 1.07, tint, 0.77 + 0.137 * (i % 5))
      if (detail === 2) oval(point(h - 0.039, a, spread + radius * 0.94), 0.036, 0.047, tint, 1.81)
    }
  } else if (street === 'maleCatkin') {
    // Tiers of red stamens alternate with pale hairs along the catkin.
    oval(point(0.91), 0.071, 0.94, '#bda277')
    const n = [6, 11, 17][detail]
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      const a = rank * tau + 2.4 * i
      const width = 0.65 + 0.35 * Math.sin(t * Math.PI)
      const h = 0.14 + 1.8 * t
      oval(point(h, a, 0.084 * width), 0.158 * width, 0.15, tint, 0.79 + 0.42 * t)
      if (detail) oval(point(h + 0.085, a + 0.48, 0.2 * width), 0.047, 0.151, '#ebdcc3')
    }
  } else if (street === 'catkin' || street === 'down') {
    // A flexible, hanging stalk carries overlapping flowers and later
    // the opening capsules. Each whole catkin has a single release rank.
    const tuft = street === 'down'
    oval(point(0.93), 0.047, 0.94, '#9b9a4d')
    const count = [8, 15, 23][detail]
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      const a = rank * tau + i * 2.4
      const width = 0.65 + 0.35 * Math.sin(Math.PI * t)
      oval(
        point(0.19 + t * 1.76, a, width * 0.11),
        0.144 * width,
        0.16,
        tuft ? '#899651' : tint,
        0.82 + 0.39 * t,
      )
      if (tuft && i % 2 === 0)
        oval(point(0.2 + t * 1.76, a, width * 0.245), 0.15 * width, 0.185, tint, 1.15)
    }
  } else if (street === 'larchBud' || street === 'larchCone' || street === 'larchOpen') {
    const bud = street === 'larchBud'
    const open = street === 'larchOpen'
    const length = bud ? 1.16 : 1.84
    oval(point(0.491 * length), bud ? 0.401 : 0.486, 0.514 * length, tint, 0.61)
    // Scales spread away from the upright axis as the cone dries.
    const count = [12, 22, 32][detail]
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      const a = rank * tau + 2.4 * i
      const radialAxis = radial(a)
      const width = (bud ? 0.366 : 0.481) * Math.sin(Math.PI * t) ** 0.516
      const base = point(length * t, a, width * 0.86)
      const along = axis
        .clone()
        .multiplyScalar(r * (open ? 0.127 : 0.193))
        .addScaledVector(radialAxis, r * (open ? 0.273 : 0.09))
      const across = radial(a + Math.PI / 2).multiplyScalar(r * (detail === 2 ? 0.166 : 0.206))
      const face = along
        .clone()
        .cross(across)
        .setLength(0.075 * r)
      emit(
        base.add(along),
        across,
        face,
        along,
        leafTint(new Color(tint).multiplyScalar(shade * (0.89 + 0.128 * (i % 4))), p, rank),
      )
    }
  } else if (street === 'blackSpruceCone' || street === 'blackSpruceBud') {
    // Rounded scales make a short, egg-shaped cone with a broad base.
    const bud = street === 'blackSpruceBud'
    const length = bud ? 1.18 : 1.79
    const width = bud ? 0.41 : 0.56
    oval(point(length * 0.49), width * 0.94, length * 0.53, tint, 0.58)
    const n = [9, 19, 29][detail]
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      const a = tau * rank + 2.4 * i
      const envelope = width * Math.sqrt(4 * t * (1 - t)) * (1.16 - 0.39 * t)
      const at = point(length * t, a, envelope)
      const scale = width * (detail === 2 ? 0.337 : 0.418)
      const edge = radial(a + Math.PI / 2).multiplyScalar(r * scale)
      const face = radial(a).multiplyScalar(-0.48 * r * scale)
      const tip = axis
        .clone()
        .multiplyScalar(r * scale * 1.19)
        .addScaledVector(radial(a), 0.48 * r * scale)
      emit(
        at,
        edge,
        face,
        tip,
        leafTint(new Color(tint).multiplyScalar(shade * (0.87 + 0.13 * (i % 4))), p, rank),
      )
    }
  } else if (street === 'spruceCone' || street === 'spruceBud') {
    const length = street === 'spruceBud' ? 1.48 : 2.94
    const width = street === 'spruceBud' ? 0.49 : 0.394
    oval(point(length * 0.5), width, length * 0.51, tint, 0.67)
    const n = [12, 27, 48][detail]
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      const a = rank * tau + i * 2.4
      const envelope = Math.sin(t * Math.PI) ** 0.39
      const pos = point(length * t, a, width * envelope)
      const r0 = r * (detail === 2 ? 0.128 : 0.18)
      const x = radial(a + Math.PI / 2).multiplyScalar(r0)
      const y = radial(a).multiplyScalar(-0.57 * r0)
      const z = axis
        .clone()
        .multiplyScalar(r0 * 1.48)
        .addScaledVector(radial(a), r0 * 0.33)
      const color = leafTint(new Color(tint).multiplyScalar(shade * (0.85 + 0.16 * (i % 4))), p, rank)
      emit(pos, x, y, z, color)
    }
  } else if (street === 'firCone' || street === 'firBud') {
    // Douglas-fir has a long central tongue and two short lateral tips
    // on each bract. Project the same three-pronged shape into SVG.
    const bud = street === 'firBud'
    oval(point(0.97), 0.38, 0.98, tint, 0.61)
    const count = [7, 13, 21][detail]
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      const angle = rank * tau + i * 2.4
      const spread = 0.36 * Math.sqrt(4 * t * (1 - t))
      const h = 0.14 + 1.65 * t
      oval(point(h, angle, spread * 0.81), 0.22, 0.19, tint, 0.88 + 0.19 * (i % 3))
      if (!detail && i % 2) continue
      const paper = bud ? '#f49b82' : '#eac38a'
      for (const sign of [-1, 0, 1]) {
        const length = sign === 0 ? 0.205 : 0.127
        oval(
          point(h + length, angle + sign * 0.19, spread + 0.145),
          0.042,
          length,
          paper,
          0.91 + 0.09 * sign,
        )
      }
    }
  } else if (street === 'locustBloom') {
    // A hanging raceme with alternating white flags and yellow throats.
    oval(point(1.19), 0.044, 1.22, '#859841')
    const count = [7, 11, 15][detail]
    for (let i = 0; i < count; i++) {
      const t = i / count
      const a = rank * tau + 2.4 * i
      const h = 0.44 + 2.06 * t
      const scale = 1 - 0.42 * t
      oval(point(h, a, 0.19 * scale), 0.234 * scale, 0.27 * scale, tint, 0.99 + 0.14 * (i % 2))
      oval(point(h + 0.18 * scale, a, 0.322 * scale), 0.158 * scale, 0.17 * scale, tint, 0.83)
      if (detail) oval(point(h + 0.054, a, 0.401 * scale), 0.062 * scale, 0.077 * scale, '#efc53c')
    }
  } else if (street === 'locustPod') {
    // A flattened pod with the outline of the seeds along its face.
    oval(point(0.186), 0.031, 0.196, '#796534')
    const angle = rank * tau
    const across = radial(angle)
    const face = radial(angle + Math.PI / 2)
    const color = leafTint(new Color(tint).multiplyScalar(shade), p, rank)
    emit(
      point(1.32),
      across.clone().multiplyScalar(0.251 * r),
      face.multiplyScalar(0.092 * r),
      axis.clone().multiplyScalar(r * 1.07),
      color,
    )
    for (let j = 0; j < 5; j++) {
      oval(point(0.66 + j * 0.323), 0.114, 0.131, tint, 1.2)
    }
  } else if (street === 'gumBud' || street === 'gumBlossom' || street === 'gumnut') {
    // Six pedicels surround one central flower. The seven cups share an
    // attachment and a release time from bud break to dry woody fruit.
    const bud = street === 'gumBud',
      bloom = street === 'gumBlossom'
    for (let i = 0; i < 7; i++) {
      const a = rank * tau + (i * tau) / 6
      const h = i === 6 ? 1.085 : 0.61 + 0.094 * Math.sin(13 * a)
      const d = i === 6 ? 0 : 0.664
      const at = ray(a, h, d, 0.052, 0.052, '#958257', 0.89)
      oval(at, 0.231, 0.197, bloom ? '#c9ae62' : tint, 0.89)
      if (bud) {
        oval(point(h + 0.187, a, d), 0.216, 0.149, tint, 1.12)
        oval(point(h + 0.381, a, d), 0.076, 0.225, tint, 1.31)
      } else if (bloom) {
        oval(point(h + 0.141, a, d), 0.214, 0.142, tint, 1.05)
        const n = [5, 10, 17][detail]
        for (let j = 0; j < n; j++) {
          const theta = a + 2.4 * j
          const t = (j + 0.5) / n
          const start = point(h + 0.066, a, d)
          const half = radial(theta)
            .multiplyScalar(0.182 * r * Math.sqrt(t))
            .addScaledVector(axis, r * (0.306 - 0.14 * t))
          const side = radial(theta + Math.PI / 2).multiplyScalar((detail ? 0.038 : 0.071) * r)
          const face = half.clone().cross(side).setLength(side.length())
          emit(
            start.clone().add(half),
            side,
            face,
            half,
            leafTint(new Color(tint).multiplyScalar(shade * (0.94 + 0.085 * (j % 3))), p, rank),
          )
          if (detail === 2) oval(start.addScaledVector(half, 2), 0.045, 0.038, '#ffdc86')
        }
      } else {
        oval(point(h + 0.12, a, d), 0.249, 0.078, tint, 1.18)
        oval(point(h + 0.188, a, d), 0.176, 0.028, tint, 0.32)
        for (let j = 0; j < 4; j++) {
          const valve = point(h + 0.21, a, d).addScaledVector(radial(a + (j * tau) / 4), r * 0.122)
          oval(valve, 0.056, 0.109, tint, 1.05)
        }
      }
    }
  } else if (street === 'heveaBloom') {
    // Branched panicle with little yellow, bell-shaped flowers.
    oval(point(0.99), 0.052, 1.04, '#908643')
    for (let i = 0; i < 9; i++) {
      const a = rank * tau + 2.4 * i
      const h = 0.62 + i * 0.158
      const spread = 0.697 - 0.052 * i
      const tip = ray(a, h, spread, 0.032, 0.032, '#a19252', 0.94)
      oval(tip, 0.124, 0.171, tint, 1.13)
      oval(point(h + 0.093, a, spread), 0.153, 0.085, tint, 0.91)
    }
    oval(point(2.09), 0.159, 0.19, tint)
  } else if (street === 'heveaFruit') {
    // Three seed chambers form one lobed capsule below a slender stalk.
    oval(point(0.5), 0.057, 0.56, '#827640')
    for (let i = 0; i < 3; i++) {
      const a = (rank + i / 3) * tau
      oval(point(1.63, a, 0.416), 0.579, 0.76, tint, 1.09 - 0.088 * i)
      if (detail) oval(point(1.69, a, 0.953), 0.035, 0.271, tint, 0.58)
    }
    oval(point(2.333), 0.078, 0.123, '#685436')
  } else if (street === 'pinePollen') {
    oval(point(0.51), 0.117, 0.55, '#8a5c2b')
    for (let i = 0; i < 10; i++) {
      const a = rank * tau + 2.4 * i
      const h = 0.12 + 0.087 * i
      oval(point(h, a, 0.226), 0.148, 0.253, tint, 0.86 + 0.086 * (i % 4))
    }
  } else if (street === 'lodgepoleCone' || street === 'lodgepoleBud') {
    const young = street === 'lodgepoleBud'
    // Uneven growth thickens the outer shoulder of a retained seed cone.
    const turn = rank * tau
    oval(point(0.87, turn, young ? 0 : 0.09), 0.495, 0.91, tint, 0.64)
    const count = young ? [7, 11, 16][detail] : [10, 18, 28][detail]
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      const a = i * 2.4
      const shoulder = young ? 0 : (1 - t) ** 2 * Math.max(0, Math.cos(a))
      const w = (0.635 - 0.33 * t + 0.28 * shoulder) * Math.sqrt(4 * t * (1 - t))
      const size = 0.174 + 0.112 * shoulder
      const at = point(0.096 + 1.68 * t, a + turn, w)
      oval(at, size, 1.19 * size, tint, 0.86 + 0.12 * (i % 4))
      if (!young && detail) oval(point(0.164 + 1.68 * t, a + turn, w + size), 0.049, 0.094, tint, 1.27)
    }
  } else if (street === 'ponderosaCone') {
    oval(point(1.041), 0.535, 1.061, tint, 0.58)
    const n = [11, 23, 36][detail]
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      const a = rank * tau + 2.4 * i
      const width = (0.72 - 0.364 * t) * Math.sqrt(4 * t * (1 - t))
      const at = point(0.077 + 1.896 * t, a, width)
      oval(at, 0.199, 0.23, tint, 0.84 + 0.129 * (i % 4))
      // A short prickle projects from the outer face of each scale.
      if (detail) {
        const dir = radial(a)
        emit(
          at.clone().addScaledVector(dir, 0.231 * r),
          radial(a + Math.PI / 2).multiplyScalar(0.039 * r),
          axis.clone().multiplyScalar(0.039 * r),
          dir.multiplyScalar(0.109 * r),
          leafTint(new Color(tint).multiplyScalar(shade * 1.49), p, rank),
        )
      }
    }
  } else if (street === 'radiataCone') {
    // Oblique cones with a heavier shoulder on the outer side of the base.
    const direction = rank * tau
    oval(point(0.84, direction, 0.076), 0.55, 0.87, tint, 0.59)
    oval(point(1.38), 0.397, 0.58, tint, 0.75)
    const n = [13, 26, 39][detail]
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      const a = i * 2.4
      const bulge = Math.max(0, Math.cos(a)) * (1 - t) ** 2
      const size = 0.18 + 0.16 * bulge
      const spread = Math.sqrt(4 * t * (1 - t)) * (0.68 - 0.36 * t + 0.31 * bulge)
      oval(point(0.09 + 1.78 * t, direction + a, spread), size, size * 1.23, tint, 0.91 + (i % 4) * 0.14)
    }
  } else if (street === 'pinecone' || street === 'opencone') {
    const open = street === 'opencone'
    oval(point(0.96), 0.51, 1, tint, 0.59)
    // Scales follow two interleaved spirals. Open cones flare away from
    // the core in spring and expose darker gaps at the bases of the scales.
    const n = [10, 21, 34][detail]
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      const radius = Math.sqrt(4 * t * (1 - t)) * (0.59 - 0.24 * t)
      const at = point(0.09 + 1.8 * t, i * 2.4 + rank * tau, radius * (open ? 1.32 : 1))
      oval(at, open ? 0.214 : 0.19, open ? 0.18 : 0.235, tint, 0.87 + (0.48 * (i % 3)) / 2)
    }
  } else if (street === 'cone') {
    oval(point(0.99), 0.61, 1.05, '#975035')
    for (let i = 0; i < 12; i++) {
      const h = (i + 0.5) / 6
      oval(point(h, i * 2.4, 0.59 * Math.sqrt(h * (2 - h))), 0.2, 0.25, tint, i % 3 ? 1.16 : 0.64)
    }
  } else {
    const bud = street === 'bud'
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3 + rank * tau
      ray(a, 1.22, 0.63, 0.42, 0.41, tint, 1 - 0.13 * i)
      if (!bud) oval(point(1.12, a, 0.59), 0.24, 0.12, tint, 0.33)
    }
  }
}

// One attachment and release rank for the entire inflorescence. Sample
// the opaque middle of the leaf atlas, including on the lobed plane leaf.
export function streetCropMesh(buf, p, head, poly, detailed) {
  if (head.street === 'mango') return mangoMesh(buf, p, head, poly, detailed)
  if (head.street === 'avocado' || head.street === 'pear')
    return hangingFruitMesh(buf, p, head, poly, detailed)
  if (head.street === 'orange') return orangeMesh(buf, p, head, poly, detailed)
  if (head.street === 'cacaoPod') return cacaoPodMesh(buf, p, head, poly, detailed)
  if (head.street === 'beechNuts') {
    beechNutFaces(head, (a, b, c, light) => {
      const color = leafTint(new Color('#74351b').multiplyScalar(light * head.shade), p, head.rank)
      const first = buf.n
      for (const pt of [a, b, c]) buf.point(pt, 0.5, 0.5, color, head.center, head.rank)
      buf.face(first, first + 1, first + 2)
    })
  }
  const detail = poly ? 0 : detailed ? 2 : 1
  cropParts(p, head, detail, (center, x, y, z, color) => {
    const small = head.street !== 'palmBunch' && Math.max(x.length(), y.length()) < 0.21 * head.radii.x
    const sphere = poly || small ? low : detailed ? high : medium
    const start = buf.n
    for (const { x: a, y: b, z: c } of sphere.points) {
      const pt = center.clone().addScaledVector(x, a).addScaledVector(y, b).addScaledVector(z, c)
      buf.point(
        pt,
        0.5 + 0.04 * a,
        0.5 + 0.04 * b,
        color.clone().multiplyScalar(0.93 + 0.16 * b + 0.19 * c),
        head.center,
        head.rank,
      )
    }
    const faces = sphere.faces
    for (let i = 0; i < faces.length; i += 3)
      buf.face(start + faces[i], start + faces[i + 1], start + faces[i + 2])
  })
}

export function drawStreetCrop(p, head) {
  if (head.street === 'mango') return drawMango(p, head)
  if (head.street === 'avocado' || head.street === 'pear') return drawHangingFruit(p, head)
  if (head.street === 'orange') return drawOrange(p, head)
  if (head.street === 'cacaoPod') return drawCacaoPod(p, head)
  const art = []
  if (head.street === 'beechNuts') {
    beechNutFaces(head, (a, b, c, light) => {
      const col = leafTint(new Color('#74351b').multiplyScalar(light * head.shade), p, head.rank)
      const points = [a, b, c]
        .map((pt) => Math.round(pt.x * 1000) + ',' + Math.round(-pt.y * 1000))
        .join(' ')
      art.push({
        depth: (a.z + b.z + c.z) / 3,
        svg: '<polygon points="' + points + '" fill="#' + col.getHexString() + '"/>',
      })
    })
  }
  cropParts(p, head, 1, (center, x, y, z, color) => {
    // Project the ellipsoid onto the XY plane. The eigenvectors of
    // the projected shape give the angle and two radii of the ellipse.
    const xx = x.x * x.x + y.x * y.x + z.x * z.x
    const yy = x.y * x.y + y.y * y.y + z.y * z.y
    const xy = x.x * x.y + y.x * y.y + z.x * z.y
    const d = Math.hypot(xx - yy, 2 * xy)
    const angle = Math.round((-90 * Math.atan2(2 * xy, xx - yy)) / Math.PI)
    const rx = Math.max(0.6, Math.round(Math.sqrt((xx + yy + d) / 2) * 1000))
    const ry = Math.max(0.6, Math.round(Math.sqrt(Math.max(0, (xx + yy - d) / 2)) * 1000))
    const cx = Math.round(center.x * 1000),
      cy = Math.round(-center.y * 1000)
    art.push({
      depth: center.z,
      svg: `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${angle} ${cx} ${cy})" fill="#${color.getHexString()}"/>`,
    })
  })
  return art
    .sort((a, b) => a.depth - b.depth)
    .map((part) => part.svg)
    .join('')
}
