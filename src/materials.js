import * as T from 'three'
import { surfaceLamps } from './styling.js'
import { byID, rng } from './catalog.js'
import { windStations } from './physics.js'
import { defaultFriction } from './parameters.js'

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
    needle = ['pine', 'spruce', 'paired-needles', 'douglas', 'triple-needles', 'norway-spruce'].includes(
      id,
    )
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
    const broad = ['birch', 'shrub', 'flower', 'fern', 'rose', 'aspen', 'quaking', 'pear'].includes(id)
    const path = new Path2D()
    for (const sign of [-1, 1])
      for (let j = 0; j <= 120; j++) {
        const t = sign === 1 ? j / 120 : 1 - j / 120
        const edge =
          Math.sin(
            Math.PI *
              Math.pow(t, id === 'spoon' ? 1.64 : id === 'split' ? 0.72 : oak ? 1.39 : broad ? 0.75 : 1),
          ) ** (id === 'spoon' ? 0.46 : silver ? 1.14 : 0.68)
        const tooth =
          id === 'aspen'
            ? 0.955 + 0.042 * Math.sin(17 * t * Math.PI + 0.44 * sign)
            : oak
              ? 0.78 + 0.22 * Math.cos(t * 11 * Math.PI)
              : id === 'split' && t > 0.24 && t < 0.87 && (j + (sign === 1 ? 0 : 4)) % 14 < 2
                ? 0.16
                : silver ||
                    needle ||
                    id === 'smooth' ||
                    id === 'spoon' ||
                    id === 'locust' ||
                    id === 'hevea' ||
                    id === 'avocado' ||
                    id === 'ohia' ||
                    id === 'hapuu' ||
                    id === 'narra' ||
                    id === 'jade-vine' ||
                    id === 'cacao' ||
                    id === 'sweet-orange'
                  ? 1
                  : j % 4 === 0
                    ? 0.92
                    : 1
        // Offset the saw teeth on the two edges of a rose leaflet.
        const bite =
          id === 'arabica'
            ? 0.939 + 0.053 * Math.sin(17 * t * Math.PI + sign * 0.74)
            : id === 'rose'
              ? 0.88 + ((j + (sign > 0 ? 2 : 0)) % 8) * 0.017
              : tooth
        // American aspen has a finely toothed edge ending in a short point.
        const margin =
          id === 'beech'
            ? (0.94 + 0.052 * Math.cos(16 * Math.PI * t)) * (1 - 0.49 * Math.max(0, (t - 0.84) / 0.16))
            : id === 'quaking'
              ? (0.974 + 0.025 * Math.cos(33 * Math.PI * t)) *
                (1 - 0.55 * Math.max(0, (t - 0.77) / 0.23))
              : bite
        path.lineTo(length * t, sign * edge * width * margin)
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
        const veins = id === 'beech' ? 8 : 13
        for (let j = 1; j <= veins; j++) {
          const t = j / (veins + 2)
          const u = t * length,
            v = length * Math.min(1, t + (id === 'beech' ? 0.222 : 0.14 + r(0, 0.12)))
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
  if (id === 'convallaria') {
    // Long parallel ribs taper with the blade mesh. Leave the left strip
    // unmarked for the bells, their curled rims and the fruit.
    ctx.fillStyle = relief ? '#8080ff' : '#f7faec'
    ctx.fillRect(0, 0, 1, 1)
    for (let j = -18; j <= 18; j++) {
      const x = 0.52 + j * 0.022
      const w = j === 0 ? 0.017 : j % 4 === 0 ? 0.006 : 0.0025
      stroke(x - w * 0.5, 1, x - w * 0.5, 0, w, relief ? '#7381f9' : '#95aa6a83')
      stroke(x + w * 0.5, 1, x + w * 0.5, 0, w, relief ? '#907ff6' : '#fffed8bf')
    }
  } else if (id === 'holly') {
    // The mesh carries the spines. Keep the waxy skin opaque, with
    // a clear strip on the left for the glossy fruit and white petals.
    ctx.fillStyle = relief ? '#8080ff' : '#f6faed'
    ctx.fillRect(0, 0, 1, 1)
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        const t = 0.92 - j * 0.125
        const width = 0.4 * Math.sin(t * Math.PI) ** 0.5
        for (let k = 0; k < 5; k++) {
          const u = k / 5,
            v = (k + 1) / 5
          const y = (f) => t - 0.12 * f - 0.14 * f * f
          stroke(
            0.5 + sign * width * u,
            y(u),
            0.5 + sign * width * v,
            y(v),
            0.006,
            relief ? '#758ce9' : '#abbf7959',
          )
          stroke(
            0.5 + sign * width * u,
            y(u) - 0.006,
            0.5 + sign * width * v,
            y(v) - 0.006,
            0.004,
            relief ? '#8e70f6' : '#ffffff83',
          )
        }
      }
    }
    stroke(0.5, 1, 0.5, 0, 0.022, relief ? '#8797fa' : '#e8eebc')
    stroke(0.515, 1, 0.515, 0, 0.009, relief ? '#8169ee' : '#94a268')
  } else if (id === 'dandelion') {
    // The lobes are cut into the mesh. Preserve the thin seed hairs
    // on this same sheet by keeping the entire surface opaque.
    ctx.fillStyle = relief ? '#8080ff' : '#f5f9ea'
    ctx.fillRect(0, 0, 1, 1)
    for (let j = 0; j < 13; j++) {
      const y = 0.15 + j * 0.064
      for (const sign of [-1, 1]) {
        const x = 0.5 + sign * r(0.36, 0.52)
        stroke(0.5, y, x, y - 0.04, 0.005, relief ? '#858efa' : '#a0b07771')
      }
    }
    stroke(0.5, 1, 0.5, 0, 0.043, relief ? '#7892f5' : '#fffed3')
    stroke(0.527, 1, 0.527, 0, 0.011, relief ? '#926ff3' : '#a1b571')
  } else if (id === 'traveler') {
    // The leaf outline and torn edges are already in the mesh. Keep
    // the map opaque, with parallel veins running away from the midrib.
    ctx.fillStyle = relief ? '#8080ff' : '#eef6e4'
    ctx.fillRect(0, 0, 1, 1)
    for (const sign of [-1, 1]) {
      for (let y = 0; y < 1.12; y += r(0.009, 0.016)) {
        const tip = y - 0.086 + r(-0.007, 0.007)
        stroke(0.5, y, 0.5 + sign * 0.5, tip, 0.004, relief ? '#748fea' : '#48622928')
        stroke(0.5, y - 0.004, 0.5 + sign * 0.5, tip - 0.004, 0.002, relief ? '#8b6fef' : '#fff5b961')
      }
    }
    stroke(0.5, 1, 0.5, 0, 0.024, relief ? '#8b8afa' : '#fff6bbd0')
  } else if (id === 'opuntia') {
    // Solid waxy skin, with a fine mottled surface instead of a leaf cutout.
    ctx.fillStyle = relief ? '#8080ff' : '#f4f8ef'
    ctx.fillRect(0, 0, 1, 1)
    for (let i = 0; i < 3800; i++) {
      const x = r(),
        y = r(),
        radius = r(0.001, 0.012)
      ctx.fillStyle = relief ? '#7895f830' : '#6a824c13'
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = relief ? '#866bf844' : '#ffffdd38'
      ctx.fillRect(x, y, radius, radius * 0.6)
    }
  } else if (id === 'oil-palm') {
    // Each narrow pinna has a raised central fold and parallel veins.
    ctx.save()
    const blade = new Path2D()
    blade.moveTo(0.405, 1)
    blade.bezierCurveTo(-0.13, 0.81, 0.027, 0.38, 0.5, 0)
    blade.bezierCurveTo(0.973, 0.38, 1.13, 0.81, 0.595, 1)
    blade.closePath()
    ctx.clip(blade)
    ctx.fillStyle = relief ? '#8080ff' : '#e1edc4'
    ctx.fillRect(0, 0, 1, 1)
    for (let i = -16; i <= 16; i++) {
      const x = 0.5 + i * 0.028
      stroke(x, 1, x, 0, 0.007, relief ? '#7789f7' : i % 2 ? '#f9fcc289' : '#66834e64')
    }
    stroke(0.5, 1, 0.5, 0, 0.043, relief ? '#7d93ed' : '#eff79b')
    stroke(0.535, 1, 0.535, 0, 0.028, relief ? '#836be9' : '#8baf60')
    ctx.restore()
  } else if (id === 'arabica') {
    // Short petiole, glossy wavy margins and a narrow, drawn-out tip.
    stroke(0.5, 1, 0.5, 0.804, 0.048, relief ? '#8080ff' : '#baca79')
    finger(0.5, 0.925, 0.5, 0.074, 0.49)
    finger(0.5, 0.206, 0.49, 0.004, 0.067)
  } else if (id === 'sweet-orange') {
    // A narrow wing on the petiole meets the main oval blade at a joint.
    stroke(0.5, 1, 0.5, 0.74, 0.024, relief ? '#8080ff' : '#aec16e')
    finger(0.5, 0.983, 0.5, 0.846, 0.074)
    finger(0.5, 0.854, 0.5, 0.011, 0.49)
  } else if (id === 'river-gum') {
    // Narrow asymmetric lance with a curved midrib and an off-centre tip.
    const rib = relief ? '#7c93f4' : '#e1dcc2'
    stroke(0.5, 1, 0.5, 0.865, 0.041, rib)
    ctx.save()
    const mask = new Path2D()
    mask.moveTo(0.5, 0.916)
    mask.bezierCurveTo(0.99, 0.831, 1.22, 0.442, 0.143, 0.008)
    mask.bezierCurveTo(0.545, 0.375, -0.263, 0.739, 0.5, 0.916)
    const grad = ctx.createLinearGradient(0.145, 0, 0.92, 0)
    grad.addColorStop(0, relief ? '#847efa' : '#cedbc9')
    grad.addColorStop(0.53, relief ? '#8d89fa' : '#f9fbeb')
    grad.addColorStop(1, relief ? '#7685fe' : '#bec7b6')
    ctx.fillStyle = grad
    ctx.fill(mask)
    ctx.clip(mask)
    const mid = (t) => 0.5 + 0.108 * Math.sin(t * Math.PI) - 0.357 * t * t * t
    for (let i = 0; i < 64; i++) {
      const t = i / 64,
        y = 0.916 - 0.908 * t
      const x = mid(t)
      stroke(x, y, mid(t + 1 / 64), y - 0.908 / 64, 0.019 - 0.013 * t, rib)
      if (i % 3 === 0)
        for (const side of [-1, 1])
          stroke(x, y, x + side * 0.469, y - 0.148, 0.003, relief ? '#7187f7' : '#fff3c984')
    }
    ctx.restore()
  } else if (id === 'hevea') {
    // All three leaflets share one petiole, wind phase and abscission point.
    const rib = relief ? '#8080ff' : '#c8bd73'
    stroke(0.5, 1, 0.5, 0.595, 0.023, rib)
    for (const sign of [-1, 1]) {
      stroke(0.5, 0.621, 0.5 + 0.065 * sign, 0.564, 0.017, rib)
      finger(0.5 + 0.05 * sign, 0.581, 0.5 + 0.465 * sign, 0.234, 0.109)
    }
    finger(0.5, 0.602, 0.5, 0.012, 0.124)
  } else if (id === 'neem') {
    // A bent midrib gives each asymmetric leaflet its hooked tip. The
    // teeth on the wider edge are offset from those on the narrow edge.
    const rib = relief ? '#8186fa' : '#d3db91'
    stroke(0.5, 1, 0.5, 0.171, 0.019, rib)
    stroke(0.5, 0.55, 0.5, 0.45, 0.096, rib)
    for (let i = 0; i < 6; i++) {
      const reach = 0.31 + 0.157 * Math.sin((Math.PI * (i + 0.37)) / 6)
      for (const side of [-1, 1]) {
        const base = 0.916 - 0.122 * i + (side === 1 ? 0.026 : 0)
        const x = (t) => 0.5 + side * t * reach
        const y = (t) => base - (0.042 + (0.038 * i) / 5) * t - 0.101 * t * t
        const path = new Path2D()
        path.moveTo(0.5, base)
        for (const sign of [-1, 1]) {
          for (let j = 0; j <= 80; j++) {
            const t = sign === 1 ? j / 80 : 1 - j / 80
            const tooth = 0.85 + 0.15 * ((t * 8 + 0.25 * sign + 1) % 1)
            const width = (sign === 1 ? 0.059 : 0.041) * Math.pow(Math.sin(Math.PI * t ** 0.76), 0.86)
            path.lineTo(x(t), y(t) + sign * tooth * width)
          }
        }
        path.closePath()
        ctx.fillStyle = relief ? '#8080ff' : i % 2 ? '#e5f2da' : '#f0f7d6'
        ctx.fill(path)
        for (let j = 0; j < 10; j++)
          stroke(x(j / 10), y(j / 10), x((j + 1) / 10), y((j + 1) / 10), 0.005, rib)
      }
    }
    finger(0.5, 0.271, 0.488, 0.009, 0.079)
  } else if (id === 'ohia') {
    // A short stalk carries a small, rounded, leathery blade with an
    // entire margin, crowded in opposite pairs on the living shoots.
    stroke(0.5, 1, 0.5, 0.88, 0.026, relief ? '#8080ff' : '#a8a06a')
    finger(0.5, 0.92, 0.5, 0.03, 0.47)
  } else if (id === 'koa') {
    // A sickle-shaped phyllode: a flattened leaf stalk curving to a
    // pointed tip, with fine veins running along its length. The middle
    // stays opaque so flower and pod UVs sample solid texture.
    const center = (t) => 0.3 + 0.42 * t * t
    const half = (t) => 0.16 * Math.sin(Math.PI * t ** 0.82) ** 0.65
    const path = new Path2D()
    for (const sign of [1, -1])
      for (let j = 0; j <= 90; j++) {
        const t = sign === 1 ? j / 90 : 1 - j / 90
        path.lineTo(center(t) + sign * half(t), 0.99 - 0.97 * t)
      }
    path.closePath()
    const grd = ctx.createLinearGradient(0.16, 0, 0.72, 0)
    grd.addColorStop(0, relief ? '#8080fa' : '#e6eec9')
    grd.addColorStop(0.52, relief ? '#7f94f9' : '#c3d2ae')
    grd.addColorStop(1, relief ? '#8080fa' : '#dfe8c2')
    ctx.fillStyle = grd
    ctx.fill(path)
    ctx.clip(path)
    for (const f of [-0.68, -0.34, 0, 0.34, 0.68]) {
      ctx.lineWidth = f === 0 ? 0.007 : 0.0032
      ctx.strokeStyle = relief ? '#7593ed' : f === 0 ? '#fffbdab3' : '#fffbd879'
      ctx.beginPath()
      for (let j = 0; j <= 45; j++) {
        const t = j / 45
        const x = center(t) + f * half(t)
        const y = 0.99 - 0.97 * t
        if (j === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
  } else if (id === 'waling-waling') {
    // A leathery strap with parallel veins and an unequally bilobed tip.
    // The opaque middle also carries the flower UVs.
    const strap = new Path2D()
    strap.moveTo(0.08, 1)
    strap.lineTo(0.08, 0.07)
    strap.quadraticCurveTo(0.08, 0.005, 0.3, 0.012)
    strap.quadraticCurveTo(0.44, 0.018, 0.5, 0.075)
    strap.quadraticCurveTo(0.58, 0.01, 0.74, 0.004)
    strap.quadraticCurveTo(0.92, 0.002, 0.92, 0.07)
    strap.lineTo(0.92, 1)
    strap.closePath()
    ctx.fillStyle = relief ? '#8080ff' : '#eef6df'
    ctx.fill(strap)
    ctx.clip(strap)
    for (let j = -9; j <= 9; j++) {
      const x = 0.5 + j * 0.045
      const w = j === 0 ? 0.02 : j % 3 === 0 ? 0.007 : 0.003
      stroke(x - w * 0.5, 1, x - w * 0.5, 0, w, relief ? '#7381f9' : '#93a96b7d')
      stroke(x + w * 0.5, 1, x + w * 0.5, 0, w, relief ? '#907ff6' : '#fffed8bf')
    }
  } else if (id === 'hapuu') {
    // One pinna of the bipinnate frond: many small pinnules angled
    // toward the tip along a golden-brown midrib.
    const rib = relief ? '#8080ff' : '#c9a35e'
    stroke(0.5, 1, 0.5, 0.04, 0.03, rib)
    stroke(0.5, 0.551, 0.5, 0.448, 0.095, rib)
    for (let i = 0; i < 15; i++) {
      const y = 0.94 - 0.058 * i
      const span = 0.13 + 0.33 * Math.sin((Math.PI * (i + 1.5)) / 17)
      for (const side of [-1, 1]) {
        finger(0.5, y, 0.5 + side * span, y - 0.1 - 0.004 * i, 0.034)
      }
    }
    finger(0.5, 0.12, 0.5, 0.008, 0.07)
  } else if (id === 'jade-vine') {
    // Three glossy oblong leaflets share one petiole, the middle largest.
    stroke(0.5, 1, 0.5, 0.6, 0.026, relief ? '#8080ff' : '#a9bd76')
    finger(0.5, 0.64, 0.07, 0.3, 0.125)
    finger(0.5, 0.64, 0.93, 0.3, 0.125)
    finger(0.5, 0.68, 0.5, 0.012, 0.155)
  } else if (id === 'narra') {
    // Four pairs of large, glossy ovate leaflets alternate along the
    // rachis below a terminal leaflet, each drawn out to a point.
    const rib = relief ? '#8080ff' : '#cdd790'
    stroke(0.5, 1, 0.5, 0.14, 0.026, rib)
    stroke(0.5, 0.58, 0.5, 0.42, 0.085, rib)
    for (let i = 0; i < 4; i++) {
      const y = 0.88 - 0.165 * i
      const span = 0.34 + 0.1 * Math.sin((i * Math.PI) / 3)
      for (const side of [-1, 1]) {
        const at = y + (side === 1 ? 0.028 : -0.028)
        finger(0.5, at, 0.5 + side * span, at - 0.13 - 0.012 * i, 0.088)
      }
    }
    finger(0.5, 0.26, 0.5, 0.008, 0.13)
  } else if (id === 'locust') {
    // A terminal leaflet and six pairs along a shared rachis. Broaden
    // the middle node to keep the seed and flower UVs on the stalk.
    const rib = relief ? '#8080ff' : '#cdd790'
    stroke(0.5, 1, 0.5, 0.12, 0.028, rib)
    stroke(0.5, 0.55, 0.5, 0.45, 0.093, rib)
    for (let i = 0; i < 6; i++) {
      const y = 0.901 - 0.127 * i
      const span = 0.35 + 0.12 * Math.sin((i * Math.PI) / 5)
      for (const side of [-1, 1]) {
        finger(0.5, y, 0.5 + side * span, y - 0.089 - 0.007 * i, 0.052)
      }
    }
    finger(0.5, 0.217, 0.5, 0.009, 0.106)
  } else if (id === 'mulberry' || id === 'mulberry-lobed') {
    // Fast-growing young shoots carry more deeply lobed leaves.
    stroke(0.5, 1, 0.5, 0.68, 0.029, relief ? '#8080ff' : '#b3bd68')
    if (id === 'mulberry-lobed') {
      for (const sign of [-1, 1]) {
        finger(0.5, 0.741, 0.5 + sign * 0.416, 0.61, 0.159)
        finger(0.5, 0.691, 0.5 + sign * 0.478, sign < 0 ? 0.269 : 0.356, 0.141)
      }
      finger(0.5, 0.766, 0.508, 0.008, 0.191)
    } else {
      for (const sign of [-1, 1]) finger(0.5, 0.68, 0.5 + sign * 0.39, 0.642, 0.152)
      finger(0.5, 0.782, 0.5, 0.069, 0.467)
      finger(0.5, 0.341, 0.521, 0.012, 0.095)
    }
  } else if (id === 'pear') {
    stroke(0.5, 1, 0.5, 0.693, 0.024, relief ? '#8080ff' : '#b9ac6d')
    finger(0.5, 0.795, 0.5, 0.025, 0.474)
  } else if (id === 'quaking') {
    stroke(0.5, 1, 0.5, 0.57, 0.019, relief ? '#8080ff' : '#c1c785')
    finger(0.5, 0.69, 0.5, 0.005, 0.487)
  } else if (id === 'aspen') {
    // A long flat petiole suspends a rounded, scalloped leaf blade.
    stroke(0.5, 1, 0.5, 0.63, 0.021, relief ? '#8080ff' : '#bec889')
    finger(0.5, 0.73, 0.5, 0.01, 0.49)
  } else if (id === 'plane') {
    // Five broad, overlapping lobes share a short petiole.
    stroke(0.5, 1, 0.5, 0.73, 0.018, relief ? '#8080ff' : '#d7b56a')
    for (const side of [-1, 1]) {
      finger(0.5, 0.75, 0.5 + side * 0.435, 0.676, 0.142)
      finger(0.5, 0.75, 0.5 + side * 0.461, 0.248, 0.173)
    }
    finger(0.5, 0.75, 0.5, 0.015, 0.189)
  } else if (id === 'cacao') {
    // A long smooth blade with an extended drip tip and narrow stalk.
    stroke(0.5, 1, 0.5, 0.79, 0.038, relief ? '#8080ff' : '#b07c43')
    finger(0.5, 0.905, 0.5, 0.107, 0.48)
    finger(0.5, 0.234, 0.479, 0.006, 0.083)
  } else if (id === 'red-maple') {
    // The three principal lobes share a broad, shallowly cut base.
    stroke(0.5, 1, 0.5, 0.64, 0.025, relief ? '#8080ff' : '#cc7042')
    for (const side of [-1, 1]) {
      finger(0.5, 0.733, 0.5 + 0.392 * side, 0.615, 0.118)
      finger(0.5, 0.723, 0.5 + 0.477 * side, 0.255, 0.195)
    }
    finger(0.5, 0.744, 0.5, 0.012, 0.226)
  } else if (id === 'maple' || id === 'ginkgo') {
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
  } else if (id === 'lodgepole') {
    // Each blade of a two-needle fascicle carries its own pale stomatal lines.
    ctx.fillStyle = relief ? '#8080ff' : '#e0edc7'
    ctx.fillRect(0.086, 0, 0.828, 1)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const x = 0.5 + side * (0.09 + 0.084 * i)
        stroke(x, 0.94, x + side * 0.051, 0.017, 0.028, relief ? '#7a91fa' : '#fbffe6')
      }
      stroke(0.5 + 0.39 * side, 1, 0.5 + 0.39 * side, 0, 0.046, relief ? '#6885fa' : '#abc086')
    }
    stroke(0.5, 0.99, 0.5, 0.89, 0.77, relief ? '#8695fa' : '#bd9a62')
  } else if (id === 'larch-tuft') {
    // Seven soft needles to a fan. Several fans meet at a short shoot.
    ctx.save()
    ctx.lineCap = 'round'
    stroke(0.5, 0.99, 0.5, 0.096, 0.086, relief ? '#8080ff' : '#ced486')
    for (let j = -3; j <= 3; j++) {
      const spread = j / 3
      const x = 0.5 + spread * 0.458
      const y = 0.029 + Math.abs(spread) * 0.21
      const pigment = j % 2 ? '#edf4c8' : '#d3e4b8'
      stroke(0.5, 0.964, x, y, 0.049, relief ? '#7483f5' : pigment)
      stroke(0.5, 0.947, x - 0.012, y, 0.013, relief ? '#86a0f3' : '#fcffda')
    }
    ctx.restore()
  } else if (id === 'black-spruce') {
    // Blunt needles radiate around the short, cinnamon-colored twig.
    ctx.save()
    ctx.lineCap = 'round'
    stroke(0.5, 1, 0.5, 0.064, 0.091, relief ? '#8080ff' : '#cf9061')
    for (let i = 0; i < 52; i++) {
      const y = 0.981 - i * 0.018
      const turn = i * 2.39996
      const spread = r(0.32, 0.466) * Math.min(1, 0.3 + 3 * y)
      const x = 0.5 + spread * Math.cos(turn)
      const tip = Math.max(0.024, y - r(0.084, 0.196))
      const lit = Math.sin(turn) > 0
      stroke(0.5, y, x, tip, 0.054, relief ? '#7183f9' : lit ? '#d2e0db' : '#a0b4aa')
      stroke(0.5, y - 0.011, x, tip - 0.009, 0.013, relief ? '#81a2e4' : lit ? '#fafffb' : '#cadae3')
    }
    ctx.restore()
  } else if (id === 'norway-spruce') {
    // Single needles spiral around a russet twig. Foreshortening leaves
    // both short, front-facing needles and a pointed outer silhouette.
    stroke(0.5, 1, 0.5, 0.059, 0.09, relief ? '#8080ff' : '#c48b51')
    for (let i = 0; i < 42; i++) {
      const y = 0.98 - 0.021 * i
      const reach = r(0.389, 0.476) * Math.min(1, 2.93 * y)
      const roll = Math.cos(i * 2.4)
      finger(0.5, y, 0.5 + reach * roll, Math.max(0.01, y - reach * r(0.31, 0.71)), 0.022)
    }
  } else if (id === 'douglas') {
    // Short, single needles flatten into sprays on either side of the twig.
    stroke(0.5, 1, 0.5, 0.056, 0.093, relief ? '#8080ff' : '#bab18b')
    for (let j = 0; j < 31; j++) {
      const y = 0.986 - 0.029 * j
      const side = j % 2 ? -1 : 1
      const len = r(0.33, 0.46) * Math.min(1, 0.12 + y * 2.3)
      finger(0.5, y, 0.5 + side * len, Math.max(0.018, y - len * r(0.31, 0.65)), 0.023)
    }
  } else if (id === 'triple-needles') {
    // The mainland form bears long needles in threes from each sheath.
    stroke(0.5, 1, 0.5, 0.36, 0.074, relief ? '#8080ff' : '#b9aa83')
    for (let j = 0; j < 11; j++) {
      const y = 0.97 - j * 0.057
      const side = j % 2 ? 1 : -1
      const span = side * r(0.33, 0.47) * Math.sqrt(y)
      const rise = r(0.39, 0.52) * Math.sqrt(y)
      for (let k = 0; k < 3; k++) {
        finger(
          0.5,
          y,
          0.5 + span * (1 - k * 0.32),
          Math.max(0.016, y - rise * (0.84 + k * 0.19)),
          0.0145,
        )
      }
    }
  } else if (id === 'paired-needles') {
    // Two blue-green needles emerge from each sheath along the shoot.
    stroke(0.5, 1, 0.5, 0.14, 0.09, relief ? '#8080ff' : '#bcc49d')
    for (let i = 0; i < 14; i++) {
      const y = 0.97 - i * 0.049
      const side = i % 2 ? -1 : 1
      const span = side * r(0.29, 0.46) * Math.sqrt(y)
      const tip = y - r(0.27, 0.41) * Math.sqrt(y)
      finger(0.5, y, 0.5 + span, tip, 0.014)
      finger(0.5, y, 0.5 + 0.78 * span, tip - 0.054, 0.013)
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

function paleBarkMap(texture) {
  const aspen = texture === 'aspen' || texture === 'quaking'
  const beech = texture === 'beech'
  const key = beech ? 'beech' : aspen ? 'aspen' : 'birch'
  if (textures.has(key)) return textures.get(key)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d'),
    r = rng(4692)
  ctx.fillStyle = beech ? '#efefef' : aspen ? '#eceddb' : '#f5efe3'
  ctx.fillRect(0, 0, 1024, 1024)
  for (let k = 0; k < 3600; k++) {
    const x = r(0, 1024),
      y = r(0, 1024),
      length = r(0.006, 0.12) * 1024
    if (aspen && k % 17 === 0) {
      // Raised, diamond-shaped lenticels with a pale lower lip.
      const w = length * 0.24,
        h = w * r(0.29, 0.68)
      for (const dy of [1.9, 0]) {
        ctx.fillStyle = dy ? '#fffde8' : '#4d4f42'
        ctx.beginPath()
        ctx.moveTo(x - w, y + dy)
        ctx.lineTo(x, y - h + dy)
        ctx.lineTo(x + w, y + dy)
        ctx.lineTo(x, y + h + dy)
        ctx.fill()
      }
      continue
    }
    if (beech && k % 113 === 0) {
      // Shallow, curved wrinkles in the smooth gray bark.
      ctx.strokeStyle = '#726a6655'
      ctx.lineWidth = r(1.5, 4)
      ctx.beginPath()
      ctx.moveTo(x - length * 0.65, y - 6)
      ctx.quadraticCurveTo(x, y + length * 0.22, x + length * 0.65, y - 4)
      ctx.stroke()
      continue
    }
    ctx.fillStyle = beech ? '#69696210' : k % 17 ? '#a8977c19' : '#5b5248d9'
    ctx.beginPath()
    ctx.ellipse(x, y, length * 0.5, r(0.3, k % 17 ? 2 : 4), r(-0.03, 0.03), 0, Math.PI * 2)
    ctx.fill()
  }
  const t = new T.CanvasTexture(canvas)
  t.name = beech ? 'European_beech_bark' : aspen ? 'Aspen_bark' : 'Birch_bark'
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.colorSpace = T.SRGBColorSpace
  textures.set(key, t)
  return t
}

// Overlapping plates of exposed bark wrap around both texture seams.
function mottledBarkMap(surface) {
  if (textures.has(surface)) return textures.get(surface)
  const gum = surface === 'river-gum'
  const canvas = document.createElement('canvas')
  const size = 512
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const r = rng(gum ? 7915 : 5978)
  ctx.fillStyle = gum ? '#f5f3eb' : '#e5d8bd'
  ctx.fillRect(0, 0, size, size)
  const patches = gum
    ? ['#a09080', '#d0d3cf', '#b36c4e', '#fffcf5', '#c0b7aa', '#f2d4ba']
    : ['#998b76', '#afa889', '#817b61', '#c5bd95', '#fcf6dd']
  for (let i = 0; i < 134; i++) {
    const x = r(0, size),
      y = r(0, size),
      radius = r(8, 42)
    const edge = new Path2D()
    for (let j = 0; j < 30; j++) {
      const a = (j * Math.PI) / 15
      const d = radius * (1 + 0.19 * Math.sin(4 * a + i) + r(-0.14, 0.14))
      // Freshly exposed strips run along the river gum's pale trunk.
      const xScale = gum ? 0.767 : 1
      edge.lineTo(Math.cos(a) * d * xScale, Math.sin(a) * d * (gum ? 2.67 : 1.28))
    }
    ctx.fillStyle = patches[i % patches.length]
    for (const dx of [0, x < size / 2 ? size : -size])
      for (const dy of [0, y < size / 2 ? size : -size]) {
        ctx.setTransform(1, 0, 0, 1, x + dx, y + dy)
        ctx.fill(edge)
      }
  }
  const map = new T.CanvasTexture(canvas)
  map.name = gum ? 'River_red_gum_bark' : 'London_plane_bark'
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  textures.set(surface, map)
  return map
}

// Warp a tile of irregular, vertically elongated plates. The gap between
// the nearest two seeds narrows at the dark fissures in ponderosa bark.
function ponderosaMap() {
  if (textures.has('ponderosa')) return textures.get('ponderosa')
  const canvas = document.createElement('canvas')
  const n = 512
  canvas.width = canvas.height = n
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(n, n)
  const r = rng(4082)
  const nx = 6,
    ny = 3
  const cells = Array.from({ length: nx * ny }, () => [r(0.18, 0.82), r(0.18, 0.82), r(0.8, 1.05)])
  const tau = 2 * Math.PI
  for (let y = 0; y < n; y++) {
    const v = y / n
    const wave = 0.086 * Math.sin(tau * v * 3) + 0.039 * Math.cos(tau * v * 9)
    for (let x = 0; x < n; x++) {
      const u = x / n
      const ax = u * nx + wave + 0.021 * Math.sin(tau * (v * 27 + u * 4)) + r(-0.011, 0.011)
      const ay =
        v * ny +
        0.06 * Math.sin(tau * u * 5) +
        0.037 * Math.cos(tau * (u * 14 + v * 3)) +
        r(-0.012, 0.012)
      const ix = Math.floor(ax),
        iy = Math.floor(ay)
      let near = Infinity,
        next = Infinity,
        light = 1
      for (let j = iy - 1; j <= iy + 1; j++)
        for (let i = ix - 1; i <= ix + 1; i++) {
          const cell = cells[((j + ny) % ny) * nx + ((i + nx) % nx)]
          const d = (ax - i - cell[0]) ** 2 + (ay - j - cell[1]) ** 2
          if (d < near) {
            next = near
            near = d
            light = cell[2]
          } else if (d < next) next = d
        }
      const edge = Math.min(1, (next - near) * 6.5)
      const shade = (0.27 + 0.73 * edge) * light * r(0.89, 1.11)
      const k = 4 * (y * n + x)
      img.data[k] = 255 * shade
      img.data[k + 1] = 244 * shade
      img.data[k + 2] = 223 * shade
      img.data[k + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const map = new T.CanvasTexture(canvas)
  map.name = 'Ponderosa_plates'
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  textures.set('ponderosa', map)
  return map
}

export function plantMaterial(p, leaves, poly = false) {
  const { surface, texture: adultTexture, form } = byID(p.id)
  const texture = p.maturity < 50 && form?.juvenileTexture ? form.juvenileTexture : adultTexture
  const bark = !poly && !leaves && surface !== 'green'
  const material = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    flatShading: poly && (p.style === 'Low poly' || p.style === 'Cubism'),
    roughness:
      p.style === 'Stained glass'
        ? leaves
          ? 0.27
          : 0.47
        : p.style === 'Porcelain'
          ? 0.19
          : p.style === 'Clay'
            ? 0.98
            : leaves
              ? 0.72
              : 1,
    metalness: p.style === 'Wirework' ? 0.56 : p.style === 'Beadwork' ? 0.18 : 0,
    map: poly
      ? null
      : leaves
        ? leafMap(texture)
        : surface === 'ponderosa'
          ? ponderosaMap()
          : surface === 'plane' || surface === 'river-gum'
            ? mottledBarkMap(surface)
            : surface === 'pale'
              ? paleBarkMap(texture)
              : bark
                ? textures.get('diff')
                : null,
    normalMap: poly ? null : leaves ? leafMap(texture, true) : bark ? textures.get('nor_gl') : null,
    roughnessMap: bark ? textures.get('rough') : null,
    normalScale: new T.Vector2().setScalar(
      leaves ? 0.5 : surface === 'pale' || surface === 'plane' || surface === 'river-gum' ? 0.19 : 0.83,
    ),
    alphaTest: leaves && !poly ? 0.36 : 0,
  })
  if (
    (texture === 'holly' ||
      texture === 'hevea' ||
      texture === 'avocado' ||
      texture === 'narra' ||
      texture === 'waling-waling' ||
      texture === 'pear' ||
      adultTexture === 'mulberry' ||
      texture === 'arabica' ||
      p.id === 'magnolia' ||
      p.id === 'mango' ||
      p.id === 'cacao') &&
    leaves &&
    !poly
  )
    material.roughness = 0.38
  if (p.style === 'Wirework') material.roughness = 0.28
  if (p.style === 'Origami') material.roughness = 0.96
  if (p.style === 'Beadwork') material.roughness = 0.21
  if (p.style === 'Crystal') {
    material.roughness = 0.16
    material.metalness = 0.28
  }
  material.name = leaves ? 'Foliage' : 'Bark'
  return material
}

export function motionUniforms() {
  return {
    clock: { value: 0 },
    breeze: { value: 0 },
    windAxis: { value: new T.Vector4(1, 0, 1, 0.36) },
    windProfile: { value: new T.Vector4(0, 1, 0, 0) },
    windVeer: { value: 0 },
    waveNumber: { value: 0 },
    crownTilt: { value: new T.Vector2() },
    rootSway: { value: new T.Vector4() },
    rootModes: { value: new T.Vector4() },
    windForces: { value: new Float32Array(3 * windStations) },
    shakeWave: { value: new T.Vector4() },
    windResponse: { value: new T.Vector4(1, 0, 1, 0) },
    flightParams: { value: new T.Vector4(9.81, 0.5, 5, 1) },
    updraft: { value: 0 },
    leafGlide: { value: 0 },
    windCarry: { value: 0 },
    keepLitter: { value: 0 },
    groundSlide: { value: 0 },
    groundFriction: { value: defaultFriction },
    groundBounce: { value: 0 },
    rebounds: { value: 1 },
    lifetime: { value: 9 },
    previousLoss: { value: 0 },
    loss: { value: 0 },
    decay: { value: 0 },
    impact: { value: 0 },
  }
}

// Match physics.js in the shadow and color passes. For very short falls,
// expand the distance near zero to avoid cancellation in single precision.
const risingAir = `
  uniform float updraft, leafGlide, windCarry, groundFriction;
  uniform int rebounds;
  float distanceInAir(float u, float r) {
    if (u < .04) return .5*(1.-r*r)*u*u*(1.-2.*r*u/3.+(3.*r*r-1.)*u*u/6.);
    return (1.-r)*u + log(.5*(1.+r+(1.-r)*exp(-2.*u)));
  }
  float speedInAir(float u, float r) {
    float change=1.-exp(-2.*u);
    return (1.-r*r)*change/(2.-(1.-r)*change);
  }
  float contactInAir(float d, float r) {
    float u=sqrt(2.*d/(1.-r*r))+d/(1.-r);
    for (int i=0;i<4;i++) u-=(distanceInAir(u,r)-d)/speedInAir(u,r);
    return u;
  }
`

// The first station is above ground whenever a steady load is active.
const steadyWind = `
  uniform vec3 windForces[${windStations}];
  uniform vec4 rootSway, rootModes;
  vec3 rootShift(vec3 pt, float phase) {
    if(rootSway.z==0. || pt.y<=0.) return vec3(0.);
    vec4 waves=vec4(sin(phase),cos(phase),sin(2.*phase),cos(2.*phase));
    vec2 slope=rootSway.xy*dot(rootModes,waves);
    float lever=pt.y/sqrt(pt.y*pt.y+rootSway.z*rootSway.z*dot(pt.xz,pt.xz));
    return vec3(pt.y*slope.x,-lever*dot(pt.xz,slope),pt.y*slope.y);
  }
  // xy is displacement, zw its derivative with respect to growth height.
  vec4 windBend(float h) {
    vec4 bend=vec4(0.);
    if(windForces[0].x==0.) return bend;
    for(int i=0;i<${windStations};i++) {
      vec3 station=windForces[i];
      float low=min(h,station.x);
      bend.xy+=station.yz*low*low*(3.*max(h,station.x)-low);
      bend.zw+=station.yz*3.*low*(2.*station.x-low)*windProfile.y;
    }
    return bend;
  }
`

const travellingShake = `
  uniform vec4 shakeWave;
  float kickAt(float time, float level) {
    float dt=max(0.,time-shakeWave.x*level);
    return shakeWave.y*sin(shakeWave.w*dt)*exp(-shakeWave.z*dt);
  }
`

export function addMotion(mesh, uniforms, leaf, style) {
  const displacement = `
    float stemHeight = max(position.y, 0.);
    float phaseA=position.z*2.-.62*stemHeight;
    float phaseB=-4.*position.x-.85*stemHeight;
    float level=clamp(stemHeight*windProfile.y,0.,1.);
    float localSpeed=windProfile.x>0.?pow(level,windProfile.x):1.;
    float heading=windProfile.w+windVeer*level*localSpeed;
    vec2 flow=windVeer==0.?windAxis.xy:vec2(cos(heading),sin(heading));
    float tt=clock-waveNumber*dot(position.xz,flow);
    float flex=stemHeight*stemHeight*breeze*windAxis.z*localSpeed*localSpeed;
    float sway=tt-windResponse.y;
    float gust=2.*tt-windResponse.w;
    float along=flex*(.055*windResponse.x*sin(sway+phaseA)+.04*windAxis.w*windResponse.z*sin(gust+phaseB));
    float crossSway=flex*.016*windResponse.x*sin(sway+phaseB);
    vec2 orthogonal=vec2(-flow.y,flow.x);
    float impulse=shakeWave.x>0.?kickAt(lifetime,level):impact;
    vec2 pressure=windBend(level).xy;
    transformed.xz+=pressure+flow*along+orthogonal*crossSway+windAxis.xy*impulse*stemHeight*stemHeight;
    if(crownTilt.x>0. && stemHeight>0.){
      float limit=crownTilt.y*localSpeed*localSpeed;
      float slope=crownTilt.x/(stemHeight*sqrt(1.+dot(position.xz,position.xz)*limit*limit));
      transformed.y-=slope*dot(position.xz,flow*along+orthogonal*crossSway);
    }
    transformed+=rootShift(position,clock);
    if(windProfile.z>0.){
      float lag=1.1*level;
      float twist=windProfile.z*breeze*level*localSpeed*localSpeed*
        (windResponse.x*sin(sway-lag+heading)+.35*windAxis.w*windResponse.z*sin(gust-2.*lag+heading-.3));
      transformed.xz+=vec2(position.z,-position.x)*twist;
    }
    ${
      leaf
        ? `
      float flutter=breeze*localSpeed*uv.y*.011*flightParams.w*sin(6.*tt+fall.w*81.);
      transformed.y+=flutter;
      transformed.xz+=orthogonal*(flutter*.65);
      if(fall.w < loss){
        float startLevel=clamp(fall.y*windProfile.y,0.,1.);
        float releaseTime=.66*fall.w+shakeWave.x*startLevel;
        float elapsed=max(0.,lifetime-releaseTime);
        float k=flightParams.y*(.52+.48*fall.w);
        float g=flightParams.x;
        float rate=sqrt(g*k);
        float u=elapsed*rate;
        float ratio=updraft*sqrt(k/g);
        float drop=k==0.?.5*g*elapsed*elapsed:
          (ratio>0.?distanceInAir(u,ratio):u+log((1.+exp(-2.*u))*.5))/k;
        float f=fall.w<previousLoss?1.:clamp(drop/max(.0001,fall.y*flightParams.z),0.,1.);
        if(f>=1.&&keepLitter<.5){
          transformed=vec3(0.);
        }else if(f>0.){
          vec3 rel=position-fall.xyz;
          float air=.4+1.2*flightParams.y;
          float power=1.+windProfile.x;
          float startSpeed=windProfile.x>0.?pow(startLevel,windProfile.x):1.;
          float travel=windProfile.x>0.?startSpeed*(1.-pow(1.-f,power))/power:f;
          float drift=breeze*air*travel*(.1+.15*fall.w);
          vec2 driftAxis=windAxis.xy;
          if(windVeer!=0.&&drift!=0.){
            float halfTurn=.5*windVeer*startLevel*power*travel;
            float mid=windProfile.w+windVeer*startLevel*startSpeed-halfTurn;
            if(abs(halfTurn)>.0001) drift*=sin(halfTurn)/halfTurn;
            driftAxis=vec2(cos(mid),sin(mid));
          }
          float swirl=.028*air*sin(15.*f)*sin(3.14159265*f);
          vec2 shift=f*air*vec2(.13*sin(29.*fall.w),.12*cos(88.*fall.w))
            +drift*driftAxis+vec2(swirl,-.72*swirl);
          vec2 arc=vec2(0.), exitDir=vec2(0.);
          if(leafGlide>0.){
            float turn=.5*3.14159265*sin(37.*fall.w)*f;
            float mid=83.*fall.w+turn;
            float chord=leafGlide*max(0.,fall.y)*f;
            if(abs(turn)>.0001) chord*=sin(turn)/turn;
            arc=chord*vec2(cos(mid),sin(mid));
            if(f>=1.&&groundSlide>0.) exitDir=vec2(cos(mid+turn),sin(mid+turn));
          }
          float hop=0.,contact=0.,hitSpeed=0.;
          if(f>=1.&&(groundSlide>0.||groundBounce>0.||windCarry>0.)){
            float height=max(.0001,fall.y*flightParams.z);
            if(ratio>0.){
              float hit=contactInAir(k*height,ratio);
              contact=hit/rate;
              hitSpeed=sqrt(g/k)*speedInAir(hit,ratio);
            }else{
              bool freeFall=k*height<.0001;
              contact=freeFall?sqrt(2.*height/g):acosh(exp(k*height))/rate;
              float travelHeight=freeFall?2.*height:(1.-exp(-2.*k*height))/k;
              hitSpeed=sqrt(travelHeight*g);
            }
          }
          vec2 carryMomentum=vec2(0.);
          if(windCarry>0.){
            float seconds=f>=1.?contact:elapsed;
            float speed=windCarry*startSpeed;
            float ratioX=k*speed*seconds;
            // Same integral as windCarry() in physics.js, expanded near
            // zero to avoid subtracting nearly equal single-precision terms.
            float fraction=ratioX<.04
              ?ratioX*(.5-ratioX*(1./3.-ratioX*(.25-ratioX*.2)))
              :1.-log(1.+ratioX)/ratioX;
            float angle=windProfile.w+windVeer*startLevel*startSpeed;
            vec2 freeRun=vec2(cos(angle),sin(angle))*speed*seconds/flightParams.z;
            arc+=freeRun*fraction;
            carryMomentum=freeRun*(ratioX/(1.+ratioX));
          }
          if(f>=1.&&(groundSlide>0.||groundBounce>0.)){
            float duration=2.*groundBounce*hitSpeed/g;
            float remaining=fall.w<previousLoss?100.:max(0.,elapsed-contact);
            float airTime=0., retention=1.;
            for(int n=1;n<=4;n++){
              float arcTime=min(duration,remaining);
              hop=.5*g*arcTime*(duration-arcTime)/flightParams.z;
              airTime+=arcTime*retention;
              remaining-=arcTime;
              if(remaining<=0.||n>=rebounds) break;
              duration*=groundBounce;
              retention*=groundSlide;
            }
            vec2 momentum=shift+carryMomentum+exitDir*(leafGlide*hitSpeed*contact/flightParams.z);
            float speed=groundSlide*retention*length(momentum)*flightParams.z/contact;
            float stopTime=min(groundSlide,min(contact,speed/(groundFriction*g)));
            float dt=min(stopTime,remaining);
            float skid=stopTime>0.?dt*(1.-.5*dt/stopTime):0.;
            shift+=momentum*(groundSlide*(airTime+retention*skid)/contact);
          }
          shift+=arc+mix(pressure,windBend(startLevel).xy,f);
          if(shakeWave.x>0.) shift+=windAxis.xy*kickAt(releaseTime,level)*stemHeight*stemHeight*(1.-f);
          float spin=f*(4.+9.*flightParams.y+fall.w*11.);
          float a=cos(spin), b=sin(spin);
          rel.xy=mat2(a,b,-b,a)*rel.xy;
          float tilt=.76*sin(spin*1.3);
          float ct=cos(tilt),st=sin(tilt);
          float settle=smoothstep(.83,1.,f)*(1.-clamp(hop*flightParams.z/max(.0001,fall.y*flightParams.z),0.,1.));
          float extent=1.-mix(1.,.34,keepLitter)*settle;
          float ground=(.0007+fall.w*.0017)*settle;
          transformed.x=fall.x+shift.x+rel.x*extent;
          transformed.y=max(ground,fall.y*(1.-f)+hop+(rel.y*ct-rel.z*st)*(1.-settle));
          transformed.z=fall.z+shift.y+mix(rel.y*st+rel.z*ct,rel.z+.42*rel.y,settle)*extent;
          if(rootSway.z>0. && f<1.){
            vec3 released=rootShift(position,clock-elapsed*rootSway.w);
            transformed.xz+=released.xz*(1.-smoothstep(0.,1.,f));
            transformed.y=max(ground,transformed.y+released.y*(1.-f));
          }
        }
      }`
        : ''
    }
  `
  function hook(shader, depth = false) {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader =
      'uniform float clock,breeze,windVeer,waveNumber,lifetime,previousLoss,loss,impact,keepLitter,groundSlide,groundBounce; uniform vec2 crownTilt; uniform vec4 windProfile,windResponse,windAxis,flightParams;\n' +
      steadyWind +
      travellingShake +
      (leaf ? 'attribute vec4 fall;\n' + risingAir : '') +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + displacement)
    if (!depth) {
      // Transform normals by the inverse transpose, as in bendRestPose.
      shader.vertexShader = shader.vertexShader.replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        if(windForces[0].x>0.${leaf ? ' && fall.w>=loss' : ''}){
          vec2 slope=windBend(clamp(position.y*windProfile.y,0.,1.)).zw;
          objectNormal.y-=dot(objectNormal.xz,slope);
          #ifdef USE_TANGENT
            objectTangent.xz+=slope*objectTangent.y;
          #endif
        }`,
      )
      shader.fragmentShader =
        'uniform float decay;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.32,0.155,0.052)*dot(diffuseColor.rgb,vec3(0.95)),decay*${leaf ? '1.0' : '0.62'});`,
        )
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        surfaceLamps(style, leaf) + '\n#include <opaque_fragment>',
      )
    }
  }
  mesh.material.onBeforeCompile = (s) => hook(s)
  mesh.material.customProgramCacheKey = () => (leaf ? 'leafMotion' : 'woodMotion') + style
  mesh.customDepthMaterial = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
    map: mesh.material.map,
    alphaTest: mesh.material.alphaTest,
    side: T.DoubleSide,
  })
  mesh.customDepthMaterial.onBeforeCompile = (s) => hook(s, true)
  mesh.customDepthMaterial.customProgramCacheKey = mesh.material.customProgramCacheKey
}
