import { Color } from 'three'
import { grow } from './grow.js'
import { fluteDepth } from './fluting.js'
import { canopyWash, watercolorDefs } from './watercolor.js'
import { printedCanopy, screenPrint } from './screen-print.js'
import { embroidery, seam, sewnCanopy } from './embroidery.js'
import { cyanotype, cyanSpray, cyanVeins } from './cyanotype.js'
import { mosaic } from './mosaic.js'
import { quilling } from './quilling.js'
import { artDeco } from './art-deco.js'
import { neon } from './neon.js'
import { spatheRims, lotusPads } from './herbs.js'
import { floweringHeart, drawHeart } from './hearts.js'
import { drawBrush } from './bottlebrush.js'
import { drawFuchsia } from './fuchsia.js'
import { drawJadeVine } from './jade-vine.js'
import { drawFrangipani } from './frangipani.js'
import { drawWaling } from './waling-waling.js'
import { drawLantern } from './lantern.js'
import { drawRose } from './rose.js'
import { drawPaddle, drawTraveler } from './traveler.js'
import { drawDandelion, drawTooth } from './dandelion.js'
import { drawHollyLeaf, drawHollyCrop } from './holly.js'
import { drawValleyBloom, drawValleyLeaf, valleyLeafPivot } from './convallaria.js'
import { drawLemon } from './lemon.js'
import { drawStreetCrop } from './street-crops.js'
import { pineBark } from './scots-pine.js'
import { ponderosaBark } from './ponderosa-pine.js'
import { drawPearPad, drawPearCrop } from './prickly-pear.js'
import { leafTint, foliagePalette, showBloom, growthStage, variegation, creamTint } from './condition.js'
import {
  flight,
  kick,
  releaseTime,
  releaseSway,
  rootRotation,
  windBend,
  windExposure,
  windFrame,
  windHeading,
  windPhaseLag,
  windTwist,
} from './physics.js'
import { rng, leafAmount, byID } from './catalog.js'

const fittedStyles = new Map([
  ['Mosaic', mosaic],
  ['Quilling', quilling],
  ['Art Deco', artDeco],
  ['Neon', neon],
])
const q = (n) => Math.round(n * 1000)
const pair = (p) => q(p.x) + ',' + q(-p.y)
const tint = (hex, m) => '#' + new Color(hex).multiplyScalar(m).getHexString()
const path = (d, c) => '<path d="' + d + '" fill="' + c + '"/>'

// Reproject each stem from the original samples, so a branch and its
// parent still meet even when they are at different depths in the drawing.
function stemPaths({ points, radius, end, role }, turn, fluting) {
  if (turn)
    points = points.map((pt) => {
      const delta = turn(pt)
      return { x: pt.x + delta.x, y: pt.y + delta.y }
    })
  const left = [],
    right = []
  // Three lit ridges and two channels face the viewer. Sample them
  // across the same changing tangent as the outline, including in wind.
  const bands =
    role === 'trunk' && fluting
      ? [-0.81, -0.48, -0.09, 0.34, 0.7].map((offset) => ({ offset, a: [], b: [] }))
      : null
  for (let k = 0; k < points.length; k++) {
    const f = k / (points.length - 1)
    const depth = bands ? fluteDepth(fluting, f) : 0
    const rad = (radius * (1 - f) + end * f) * (1 + depth * (0.47 + 0.29 * Math.exp(-f * 15)))
    const next = points[Math.min(points.length - 1, k + 1)]
    const prev = points[Math.max(0, k - 1)]
    const a = Math.atan2(next.y - prev.y, next.x - prev.x) + Math.PI / 2
    const { x, y } = points[k]
    left.push(pair({ x: x + Math.cos(a) * rad, y: y + Math.sin(a) * rad }))
    right.unshift(pair({ x: x - Math.cos(a) * rad, y: y - Math.sin(a) * rad }))
    if (bands) {
      const edge = (s) => pair({ x: x + Math.cos(a) * rad * s, y: y + Math.sin(a) * rad * s })
      for (const band of bands) {
        const center = band.offset + 0.045 * Math.sin(7 * f + band.offset)
        const half = depth * (0.19 - Math.abs(band.offset) * 0.085)
        band.a.push(edge(center - half))
        band.b.unshift(edge(center + half))
      }
    }
  }
  const paths = ['M' + [...left, ...right].join('L') + 'Z']
  if (radius > 0.006 || bands)
    paths.push('M' + left.join('L') + 'L' + points.map(pair).reverse().join('L') + 'Z')
  if (bands) for (const { a, b } of bands) paths.push('M' + [...a, ...b].join('L') + 'Z')
  return paths
}

// The vector view uses cut paper shapes along the same boughs as the 3D mesh.
export function illustration(p, rig) {
  const { limbs, sprays, blades, ornaments, roots } = grow(p, 0)
  const colorAt = foliagePalette(p, { sprays, blades })
  const age = growthStage(p)
  const sp = byID(p.id)
  const r = rng(p.seed + 55),
    amount = leafAmount(p)
  const trunk = p.dead ? '#705944' : p.bark
  const fluting = sp.group === 'Trees' ? (p.fluting ?? 0) / 100 : 0
  const paper = p.style === 'Cut paper',
    ink = p.style === 'Ink',
    print = p.style === 'Screen print',
    cyan = p.style === 'Cyanotype',
    fitted = fittedStyles.get(p.style)?.(p),
    sewn = p.style === 'Embroidery' ? embroidery() : null,
    watercolor = p.style === 'Watercolor'
  const foliageColor = (hex, m, rank) =>
    '#' + leafTint(new Color(hex).multiplyScalar(m), p, rank).getHexString()
  let twigs = '',
    back = '',
    front = ''
  for (const limb of limbs) {
    const [bark, glint, ...bands] = stemPaths(limb, null, fluting)
    const stalk = !p.dead && sp.form?.stalk && (limb.role === 'branch' || limb.role === 'spike')
    let pigment = limb.role === 'stubble' ? sp.form.dry : stalk ? sp.form.stalk : trunk
    if (sp.id === 'scots-pine' && !p.dead) pigment = pineBark(new Color(pigment), limb.points[0].y)
    if (sp.id === 'ponderosa-pine' && !p.dead)
      pigment = ponderosaBark(new Color(pigment), p.maturity, limb.role === 'trunk')
    const wood = tint(pigment, 0.74 + limb.points[0].y * 0.6)
    twigs += path(bark, sewn ? sewn.fill(wood, 60) : wood)
    if (glint) {
      const highlight = tint(pigment, 1.22)
      twigs += sewn
        ? `<path d="${glint}" fill="${sewn.fill(highlight, 60)}" stroke="#ffebbb" stroke-width="2" stroke-dasharray="8 8"/>`
        : path(glint, highlight)
    }
    for (const [i, d] of bands.entries()) {
      const color = tint(pigment, [1.72, 0.46, 1.4, 0.35, 1.05][i])
      twigs += path(d, sewn ? sewn.fill(color, 60) : color)
    }
  }
  if (rig) {
    Object.assign(rig, { limbs, fluting, layers: [], paths: null, twisted: false })
    if (roots) rig.roots = { paths: roots.paths }
    twigs = '<g id="stems">' + twigs + '</g>'
  }
  function layer(rank, x, y, markup, base, tip) {
    const joint = rig ? ' data-j="' + (rig.layers.push({ base, tip }) - 1) + '"' : ''
    return `<g data-r="${rank.toFixed(5)}" data-x="${x}" data-y="${y}"${joint}>${markup}</g>`
  }
  const sorted = sprays.sort((a, b) => a.c.z - b.c.z)
  if (amount > 0)
    for (const { c, rx, ry, shade, anchor } of sorted) {
      const rank = r(),
        x = q(c.x),
        y = -q(c.y),
        s = (0.28 + Math.sqrt(amount) * 0.84) * Math.sqrt(p.size / 100)
      const w = q(rx * s),
        h = q(ry * s),
        lit = shade * (0.82 + c.z * 0.68 + r(-0.18, 0.22))
      const marking = variegation(p, rank)
      const pigment = colorAt(c)
      const topColor = foliageColor(pigment, lit * 1.32, rank)
      const light = marking ? '#' + creamTint(new Color(topColor), marking).getHexString() : topColor,
        dark = foliageColor(pigment, lit * 0.73, rank)
      let mark = ''
      if (fitted) {
        mark = fitted.canopy(
          x,
          y,
          w,
          h,
          rank,
          light,
          dark,
          p.id === 'willow',
          p.id === 'spruce' || sp.kind === 'evergreen',
        )
      } else if (cyan) {
        mark = cyanSpray(
          x,
          y,
          w,
          h,
          anchor,
          rank,
          light,
          dark,
          p.id === 'willow',
          p.id === 'spruce' || sp.kind === 'evergreen',
        )
      } else if (paper) {
        const a = x - w,
          b = x + w,
          top = y - h,
          base = y + h
        mark = path(
          `M${a},${y} L${x - w * 0.4},${top + h * 0.44} L${x},${top} L${b},${y} L${x},${base}Z`,
          dark,
        )
        mark += path(`M${x},${top} L${b},${y} L${x + w * 0.46},${base - h * 0.22} L${x},${base}Z`, light)
        mark += path(`M${x},${top} L${a},${y} L${x},${y}Z`, foliageColor(pigment, lit * 1.83, rank))
      } else if (ink) {
        mark = `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${dark}"/>`
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3
          mark += `<ellipse cx="${Math.round(x + Math.cos(a) * w * 0.63)}" cy="${Math.round(y + Math.sin(a) * h * 0.63)}" rx="${0.47 * w}" ry="${0.46 * h}" fill="${i > 2 ? light : dark}"/>`
        }
      } else if (sewn) {
        mark = sewnCanopy(
          x,
          y,
          w,
          h,
          sewn.fill(light),
          sewn.fill(dark, 30),
          rank,
          p.id === 'willow',
          p.id === 'spruce' || sp.kind === 'evergreen',
        )
      } else if (p.id === 'spruce' || sp.kind === 'evergreen') {
        mark = path(
          `M${x - w * 1.6},${y + h} L${x},${y - h * 1.63} L${x + w * 1.6},${y + h} Q${x},${y + 0.55 * h} ${x - w * 1.6},${y + h}`,
          dark,
        )
        mark += path(
          `M${x - w},${y + 0.1 * h} L${x},${y - h * 1.63} L${x + 0.5 * w},${y + 0.1 * h}Z`,
          light,
        )
      } else if (print) {
        mark = printedCanopy(x, y, w, h, light, dark, rank, p.id === 'willow')
      } else if (watercolor) {
        mark = canopyWash(x, y, w, h, light, dark, rank, p.id === 'willow')
      } else {
        mark = `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${dark}"/>`
        for (let i = 0; i < 10; i++) {
          const a = i * 0.62832,
            dx = Math.cos(a) * w * 0.72,
            dy = Math.sin(a) * h * 0.71
          const sag = p.id === 'willow' && i % 2 === 0 ? 145 : 0
          mark += `<ellipse cx="${Math.round(x + dx)}" cy="${Math.round(y + dy + sag)}" rx="${Math.round(w * (sag ? 0.19 : r(0.29, 0.48)))}" ry="${Math.round(h * r(0.29, 0.46) + sag)}" fill="${dy < 0 ? light : dark}"/>`
        }
        mark += `<ellipse cx="${x}" cy="${Math.round(y - h * 0.25)}" rx="${w * 0.76}" ry="${h * 0.65}" fill="${light}"/>`
        for (let k = 0; k < 5; k++) {
          const u = x + Math.round(r(-w * 0.7, w * 0.54)),
            v = y + Math.round(r(-h * 0.65, h * 0.08))
          mark += path(`M${u},${v}q-5,-18 17,-21q1,16 -17,21`, tint(pigment, lit * 1.72))
        }
      }
      if (
        !paper &&
        !ink &&
        p.id === 'shrub' &&
        p.season === 'Summer' &&
        showBloom(rank, age.bloom / 100)
      )
        mark += `<circle cx="${x}" cy="${y - h}" r="${(42 * age.bloomsize) / 100}" fill="${age.accent || '#baa1f4'}"/>`
      const group = layer(rank, x, y, mark, cyan ? anchor : c)
      if (c.z < -0.08) back += group
      else front += group
    }
  const pads = sp.kind === 'lotus' ? lotusPads(blades) : null
  if (pads) {
    for (const pad of [...pads.values()].sort((a, b) => a[0].base.z - b[0].base.z)) {
      const { base, rank, shade } = pad[0]
      const pigment = colorAt(base)
      const dark = foliageColor(pigment, shade * 0.78, rank)
      const pale = foliageColor(pigment, shade * 1.38, rank)
      const edge = '#' + creamTint(new Color(pale), variegation(p, rank)).getHexString()
      const outline = 'M' + pad.map((b) => pair(b.tip)).join('L') + 'Z'
      let art = path(outline, dark)
      for (let j = 0; j < pad.length; j += 3) {
        const tip = pad[j].tip
        const mid = base.clone().lerp(tip, 0.46)
        mid.y += pad[j].bow
        const next = pad[(j + 1) % pad.length].tip
        art += path('M' + pair(base) + 'Q' + pair(mid) + ' ' + pair(tip) + 'L' + pair(next) + 'Z', pale)
      }
      art +=
        '<path d="' +
        outline +
        '" fill="none" stroke="' +
        edge +
        '" stroke-width="' +
        (2 + 9 * variegation(p, rank)) +
        '"/>'
      if (sewn) art += seam(outline)
      front += layer(rank, q(base.x), -q(base.y), art, base)
    }
  }
  const rims = sp.form?.spathe ? spatheRims(blades) : null
  if (sp.kind === 'opuntia') {
    for (const pad of blades.sort((a, b) => a.tip.z - b.tip.z)) {
      const { rank, base, tip } = pad
      const mid = base.clone().lerp(tip, 0.5)
      const art = drawPearPad(pad, p, foliageColor(colorAt(base, tip), pad.shade, rank))
      front += layer(rank, q(mid.x), -q(mid.y), art, base, tip)
    }
  }
  // Paint the citrus blossoms above the dense leaves, just below their pollen.
  if (sp.kind === 'lemon' && p.season === 'Spring')
    blades.sort((a, b) => Number(b.part === 'leaf') - Number(a.part === 'leaf'))
  for (const blade of blades) {
    const { base, tip, side, bow, shade, rank, part, arcX = 0 } = blade
    if (rims && part !== 'leaf') continue
    if (sp.kind === 'opuntia' || (pads && part === 'leaf')) continue
    const mid = tip.clone().lerp(base, 0.5)
    mid.y += bow
    // A quadratic control point contributes half its offset at midspan.
    const pivotX = mid.x + arcX
    mid.x += arcX * (paper ? 1 : 2)
    const minWidth = part === 'leaf' ? 0.006 * ((p.leafwidth ?? 100) / 100) : 0.006
    const breadth = Math.max(side.length(), minWidth)
    const a = Math.atan2(tip.y - base.y, tip.x - base.x)
    const left = mid.clone(),
      right = mid.clone()
    left.x -= breadth * Math.sin(a)
    left.y += breadth * Math.cos(a)
    right.x += breadth * Math.sin(a)
    right.y -= breadth * Math.cos(a)
    const c = part.startsWith('#')
      ? part
      : part === 'pollen'
        ? '#d48527'
        : part === 'petal'
          ? '#f279ac'
          : part === 'leaf'
            ? colorAt(base, tip)
            : p.color
    const d =
      'M' + pair(base) + 'Q' + pair(left) + ' ' + pair(tip) + 'Q' + pair(right) + ' ' + pair(base)
    const marking = part === 'leaf' ? variegation(p, rank) : 0
    if (sp.kind === 'convallaria') {
      const pigment = foliageColor(c, shade, rank)
      const art = fitted
        ? fitted.blade(base, mid, tip, left, rank, pigment, marking)
        : drawValleyLeaf(blade, pigment, marking)
      const pivot = fitted ? mid : valleyLeafPivot(blade)
      back += layer(rank, q(pivot.x), -q(pivot.y), art, base, tip)
      continue
    }
    if (fitted) {
      const art = fitted.blade(base, mid, tip, left, rank, foliageColor(c, shade, rank), marking)
      front += layer(rank, q(pivotX), -q(mid.y), art, base, tip)
      continue
    }
    if (sp.kind === 'holly') {
      const art = drawHollyLeaf(blade, foliageColor(c, shade, rank), marking)
      front += layer(rank, q(pivotX), -q(mid.y), art, base, tip)
      continue
    }
    if (sp.kind === 'dandelion') {
      const art = drawTooth(blade, foliageColor(c, shade, rank), marking)
      front += layer(rank, q(pivotX), -q(mid.y), art, base, tip)
      continue
    }
    if (sp.kind === 'traveler') {
      const art = drawPaddle(blade, foliageColor(c, shade, rank), marking, paper)
      front += layer(rank, q(pivotX), -q(mid.y), art, base, tip)
      continue
    }
    const shape = sewn
      ? path(d, sewn.fill(foliageColor(c, shade, rank), (-a * 180) / Math.PI))
      : paper
        ? path(
            'M' + pair(base) + 'L' + pair(left) + 'L' + pair(tip) + 'Z',
            foliageColor(c, shade * 0.69, rank),
          ) +
          path(
            'M' + pair(base) + 'L' + pair(right) + 'L' + pair(tip) + 'Z',
            foliageColor(c, shade * 1.36, rank),
          )
        : path(d, foliageColor(c, shade, rank))
    let edge = ''
    if (marking) {
      const outer = rank < 0.5 ? left : right
      const inner = outer.clone().lerp(mid, 0.14 + 0.62 * marking)
      const join = paper ? 'L' : 'Q'
      const rim =
        'M' +
        pair(base) +
        join +
        pair(outer) +
        ' ' +
        pair(tip) +
        join +
        pair(inner) +
        ' ' +
        pair(base) +
        'Z'
      const pigment = creamTint(new Color(foliageColor(c, shade, rank)), Math.sqrt(marking))
      edge = path(rim, '#' + pigment.getHexString())
    }
    let vein = ''
    if (cyan && breadth > 0.013) vein = cyanVeins(base, mid, tip, left, breadth, part === 'leaf')
    if (sewn && breadth > 0.015) {
      const spine = 'M' + pair(base) + 'Q' + pair(mid) + ' ' + pair(tip)
      vein = seam(spine, Math.min(4, 100 * breadth))
      if (breadth > 0.045) vein += seam(d, 2.2)
    }
    if (print && breadth > 0.012) {
      // Set one side of each petal or blade in a darker halftone.
      const half =
        'M' + pair(base) + 'Q' + pair(left) + ' ' + pair(tip) + 'Q' + pair(mid) + ' ' + pair(base)
      vein = path(half, foliageColor(c, shade * 0.47, rank))
    }
    if (watercolor && part === 'leaf' && breadth > 0.018) {
      const inner = mid.clone().lerp(left, 0.19)
      vein = path(
        'M' + pair(base) + 'Q' + pair(mid) + ' ' + pair(tip) + 'Q' + pair(inner) + ' ' + pair(base),
        foliageColor(c, shade * 0.49, rank),
      )
    }
    front += layer(rank, q(pivotX), -q(mid.y), shape + edge + vein, base, tip)
  }
  const hearts = floweringHeart(sp, p)
  for (const ornament of ornaments) {
    const { center, radii, tint: hex, rank, shade } = ornament
    const x = q(center.x),
      y = -q(center.y)
    if (sp.kind === 'opuntia') {
      const art = drawPearCrop(ornament, foliageColor(hex, shade, rank))
      front += layer(rank, x, y, art, center)
      continue
    }
    if (ornament.street) {
      const group = layer(rank, x, y, drawStreetCrop(p, ornament), center)
      if (center.z < -0.04) back += group
      else front += group
      continue
    }
    if (ornament.lemon) {
      const art = drawLemon(ornament, foliageColor(hex, shade, rank))
      const group = layer(rank, x, y, art, center)
      if (center.z < -0.04) back += group
      else front += group
      continue
    }
    if (sp.kind === 'convallaria') {
      const { pivot, art } = drawValleyBloom(p, ornament)
      front += layer(rank, q(pivot.x), -q(pivot.y), art, center)
      continue
    }
    if (sp.kind === 'holly') {
      const { pivot, art } = drawHollyCrop(p, ornament)
      const group = layer(rank, q(pivot.x), -q(pivot.y), art, center)
      if (center.z < -0.045) back += group
      else front += group
      continue
    }
    if (sp.kind === 'dandelion') {
      front += drawDandelion(p, ornament, layer)
      continue
    }
    if (sp.kind === 'traveler') {
      const { pivot, art } = drawTraveler(p, ornament)
      front += layer(rank, q(pivot.x), -q(pivot.y), art, center)
      continue
    }
    if (sp.kind === 'rose') {
      const { pivot, art } = drawRose(p, ornament)
      const group = layer(rank, q(pivot.x), -q(pivot.y), art, center)
      if (center.z < -0.13) back += group
      else front += group
      continue
    }
    if (sp.kind === 'lantern') {
      const { pivot, art } = drawLantern(p, ornament)
      const group = layer(rank, q(pivot.x), -q(pivot.y), art, center)
      if (center.z < -0.13) back += group
      else front += group
      continue
    }
    if (sp.kind === 'frangipani') {
      const { pivot, art } = drawFrangipani(p, ornament)
      const group = layer(rank, q(pivot.x), -q(pivot.y), art, center)
      if (center.z < -0.12) back += group
      else front += group
      continue
    }
    if (sp.kind === 'waling-waling') {
      const { pivot, art } = drawWaling(p, ornament)
      const group = layer(rank, q(pivot.x), -q(pivot.y), art, center)
      if (center.z < -0.12) back += group
      else front += group
      continue
    }
    if (sp.kind === 'fuchsia') {
      const { pivot, art } = drawFuchsia(p, ornament)
      const group = layer(rank, q(pivot.x), -q(pivot.y), art, center)
      if (center.z < -0.1) back += group
      else front += group
      continue
    }
    if (sp.kind === 'jade-vine') {
      const { pivot, art } = drawJadeVine(p, ornament)
      const group = layer(rank, q(pivot.x), -q(pivot.y), art, center)
      if (center.z < -0.1) back += group
      else front += group
      continue
    }
    if (sp.kind === 'bottlebrush') {
      front += layer(rank, x, y, drawBrush(ornament, foliageColor(hex, shade, rank)), center)
      continue
    }
    if (hearts) {
      front += layer(rank, x, y, drawHeart(x, y, q(radii.x), foliageColor(hex, shade, rank)), center)
      continue
    }
    const pollen = `<ellipse cx="${x}" cy="${y}" rx="${q(radii.x)}" ry="${q(radii.y)}" fill="${foliageColor(hex, shade, rank)}"/>`
    if (!rims) {
      front += layer(rank, x, y, pollen, center)
      continue
    }
    const rim = rims.get(rank)
    const { base, part } = rim[0]
    const tip = rim.reduce((highest, edge) => (edge.tip.y > highest.y ? edge.tip : highest), base)
    const w = q(radii.x * 5.7)
    const left = x - w,
      right = x + w
    const foot = pair(base)
    const lip = y + 0.43 * w
    const fold = 'M' + foot + ' Q' + (x - 0.32 * w) + ',' + lip + ' ' + left + ',' + y
    const backPetal = path(
      fold +
        ' Q' +
        (x - 0.43 * w) +
        ',' +
        (y - w) +
        ' ' +
        pair(tip) +
        ' Q' +
        (x + 0.51 * w) +
        ',' +
        (y - w) +
        ' ' +
        right +
        ',' +
        (y - 0.26 * w) +
        ' L' +
        foot +
        'Z',
      foliageColor(part, 0.75, rank),
    )
    const curl = path(
      fold +
        ' Q' +
        x +
        ',' +
        (lip + 0.39 * w) +
        ' ' +
        right +
        ',' +
        (y - 0.26 * w) +
        ' Q' +
        (x + 0.48 * w) +
        ',' +
        lip +
        ' ' +
        foot +
        'Z',
      foliageColor(part, 1.14, rank),
    )
    front += layer(rank, x, y, backPetal + pollen + curl, center)
  }
  // A full-length paddle extends well beyond the end of its stalk.
  let top = 1180,
    span = 1050
  if (
    sp.kind === 'street' ||
    sp.kind === 'holly' ||
    sp.kind === 'waling-waling' ||
    sp.kind === 'jade-vine' ||
    sp.kind === 'dandelion' ||
    sp.kind === 'convallaria'
  ) {
    // Include the whole ornament, including its stalk or pendant lobes.
    const reach =
      sp.kind === 'waling-waling'
        ? 2.5
        : sp.kind === 'jade-vine'
          ? 4.5
          : sp.kind === 'street'
            ? 2
            : sp.kind === 'holly'
              ? 3.3
              : sp.kind === 'convallaria'
                ? 2.6
                : 1.5
    for (const { center, radii } of ornaments) {
      top = Math.max(top, q(center.y + reach * radii.x + 0.025))
      span = Math.max(span, q(2 * (Math.abs(center.x) + reach * radii.x + 0.025)))
    }
  }
  if (
    ['holly', 'coffee', 'waling-waling', 'hapuu', 'traveler', 'dandelion', 'convallaria'].includes(
      sp.kind,
    )
  ) {
    for (const { base, tip, side, bow } of blades) {
      const margin = 1.25 * side.length() + 0.035
      top = Math.max(top, q(Math.max(base.y, tip.y) + margin + bow))
      span = Math.max(span, q(2 * (Math.max(Math.abs(base.x), Math.abs(tip.x)) + margin)))
    }
  }
  const width =
    Math.max(span, q(p.width * 1.38), roots ? q(2.25 * roots.radius) : 0) +
    q(Math.abs(Math.tan(((p.lean || 0) * Math.PI) / 180)) * 1.8) +
    q((2 * Math.abs(p.stembow ?? 0)) / 100)
  let art = back + twigs + front
  let defs = ''
  if (sewn) {
    const stitches = sewn.finish(art)
    defs = stitches.defs
    art = '<g stroke="#472d30" stroke-width="2.8" stroke-linejoin="round">' + stitches.art + '</g>'
  }
  if (print) {
    const plates = screenPrint(art)
    defs = plates.defs
    art = '<g stroke="#142941" stroke-width="2.6" stroke-linejoin="round">' + plates.art + '</g>'
  }
  if (cyan) {
    const plate = cyanotype(art, width, p.seed)
    defs = plate.paper
    art = plate.art
  }
  if (fitted) {
    const finished = fitted.finish(art, width, top)
    defs = finished.defs
    art = finished.art
  }
  if (watercolor) {
    defs = watercolorDefs(p.seed)
    art = '<g filter="url(#watercolor)" fill-opacity=".72" stroke-linejoin="round">' + art + '</g>'
  }
  if (ink) {
    defs =
      '<defs>' +
      [8, 15, 25]
        .map(
          (spacing, i) =>
            `<pattern id="etch${i}" width="${spacing}" height="${spacing}" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)"><rect width="100%" height="100%" fill="#fcfaf2"/><path d="M0 0V${spacing}" stroke="#344337" stroke-width="4"/></pattern>`,
        )
        .join('') +
      '</defs>'
    art = art.replace(/fill="(#[0-9a-f]{6})"/gi, (_, hex) => {
      const c = new Color(hex)
      const value = 0.21 * c.r + 0.72 * c.g + 0.07 * c.b
      const fill =
        value < 0.046
          ? '#23392e'
          : value > 0.47
            ? '#fffef9'
            : 'url(#etch' + (value < 0.13 ? 0 : value < 0.27 ? 1 : 2) + ')'
      return 'fill="' + fill + '"'
    })
  }
  const line = ink
    ? 'stroke="#23392e" stroke-width="2.7" stroke-linejoin="round"'
    : paper
      ? 'stroke="#fffcf5" stroke-width="1.25"'
      : ''
  const crown = `<g id="crown" ${line}>${art}</g>`
  // A separate group measures the moving sign without including the stationary panel.
  const drawing = p.style === 'Neon' ? '<g id="neon-frame">' + crown + '</g>' : crown
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-width / 2} ${-top} ${width} ${top + 130}" width="${width}" height="${top + 130}">${defs}${drawing}</svg>`
}
export function animateSVG(element, m, s, rig) {
  const { clock, breeze, loss, previousLoss, lifetime, impact, decay } = m
  const a = clock.value
  const swayAt = (time) =>
    breeze.value *
    s.flex *
    (s.sway.gain * Math.sin(time - s.sway.lag) +
      0.72 * s.gusts * s.gust.gain * Math.sin(2 * time - s.gust.lag))
  const sway = swayAt(a)
  const travelling = breeze.value && s.waveNumber
  const clockAt = (pt, heading) =>
    travelling ? a - windPhaseLag(s, pt.x, pt.z ?? 0, Math.cos(heading), Math.sin(heading)) : a
  const crown = element.querySelector('#crown')
  if (!crown) return
  // Keep the original skew for uniform wind. Project the change in
  // heading at each joint before applying the shared skew to the tree.
  const angle = (dx, motion = sway) => (dx * (motion * 3.15)) / (1 + s.shear) + s.dx * impact.value * 57
  const push = angle(s.dx)
  const shift = (push * Math.PI) / 180
  const root = s.root && breeze.value ? rootRotation(s.root, a) : null
  const tilt = root || (s.tilt && s.flex && breeze.value) ? windFrame(s, a) : null
  const sample = {}
  function project(pt) {
    const h = Math.max(0, pt.y)
    const wave = s.travel ? h * h * s.dx * kick(s, lifetime.value, h) : 0
    const steady = breeze.value && s.pressure ? windBend(s, pt.y).x : 0
    const heading = windHeading(s, pt.y)
    const time = clockAt(pt, heading)
    let x = (pt.z ?? 0) * windTwist(s, pt.y, breeze.value, time) + wave + steady
    if (root) x += h * root.x
    if (s.veer || travelling) {
      const local = (angle(Math.cos(heading), travelling ? swayAt(time) : sway) * Math.PI) / 180
      x += pt.y * (Math.tan(local) - Math.tan(shift))
    }
    // Compensate for the new height in the shared horizontal skew.
    const y = tilt ? tilt(pt.x, h, pt.z ?? 0, 0, 0, sample).y : 0
    return { x: x - y * Math.tan(shift), y }
  }
  const turn =
    tilt || s.travel || travelling || (breeze.value && (s.torsion || s.veer || s.pressure))
      ? project
      : null
  if (rig && (turn || rig.twisted)) {
    rig.paths ??= element.querySelector('#stems').children
    let i = 0
    for (const limb of rig.limbs)
      for (const d of stemPaths(limb, turn, rig.fluting)) rig.paths[i++].setAttribute('d', d)
    rig.twisted = !!turn
  }
  crown.setAttribute('transform', 'skewX(' + -push + ')')
  crown.style.filter = decay.value
    ? 'sepia(' + decay.value + ') brightness(' + (1 - 0.32 * decay.value) + ')'
    : ''
  for (const node of element.querySelectorAll('[data-r]')) {
    const { r, x, y } = node.dataset
    const rank = +r
    const old = rank < previousLoss.value
    const cy = Math.max(0.001, -Number(y) / 1000)
    const release = releaseTime(s, rank, cy)
    if (rank < loss.value && (old || (!root && !s.travel) || lifetime.value >= release)) {
      const {
        fraction: f,
        hop,
        offsetX,
        settle,
        spin,
      } = flight(s, rank, cy, old ? Infinity : lifetime.value)
      const wave = s.travel ? cy * cy * s.dx * kick(s, release, cy) * (1 - f) : 0
      if (f >= 1 && !s.litter) {
        node.setAttribute('display', 'none')
        continue
      }
      node.removeAttribute('display')
      const size = 1 - settle * (s.litter ? 0.5 : 1)
      let height = Number(y) * (1 - f) - 1000 * hop
      let steady = breeze.value && s.pressure ? windBend(s, cy).x : 0
      if (root && f < 1) {
        const joint = rig?.layers[node.dataset.j]
        const offset = releaseSway(
          s,
          a,
          lifetime.value - release,
          f,
          Number(x) / 1000,
          cy,
          joint?.base?.z ?? 0,
        )
        height -= 1000 * offset.y
        steady += offset.x
      }
      node.setAttribute(
        'transform',
        `translate(${Number(x) + (offsetX + wave + steady) * 1000 + height * shift * f},${height}) scale(${size} ${size * (1 - 0.92 * settle)}) rotate(${spin * 57.2958}) translate(${-x},${-y})`,
      )
    } else {
      node.removeAttribute('display')
      const joint = turn && rig?.layers[node.dataset.j]
      const height = -Number(y) / 1000
      const heading = windHeading(s, height)
      const time = travelling ? clockAt(joint?.base ?? { x: Number(x) / 1000 }, heading) : a
      const ripple =
        breeze.value * windExposure(s, height) * s.flutter * 7 * Math.sin(time * 6 + rank * 81)
      let offset = ripple * (s.veer ? Math.cos(heading) : s.dx)
      let shear = 0,
        pitch = 0,
        stretch = 0
      let vertical = ripple * 0.65
      if (joint) {
        const { base, tip } = joint
        const delta = turn(base)
        if (tip && (tilt || Math.abs(tip.y - base.y) > 0.02)) {
          const edge = turn(tip)
          const dx = tip.x - base.x,
            dy = tip.y - base.y
          if (Math.abs(dy) > 0.02) shear = (delta.x - edge.x) / dy
          if (tilt) {
            // Project the rise along the drawn blade so even a horizontal
            // leaf tilts about its stalk. Ease out for end-on projections.
            const rate = (edge.y - delta.y) / Math.max(0.0004, dx * dx + dy * dy)
            pitch = -rate * dx
            stretch = rate * dy
          }
        }
        offset += 1000 * (delta.x + shear * base.y)
        vertical += 1000 * (stretch * base.y - pitch * base.x - delta.y)
      }
      node.setAttribute(
        'transform',
        shear || pitch || stretch
          ? `matrix(1 ${pitch} ${shear} ${1 + stretch} ${offset} ${vertical})`
          : `translate(${offset},${vertical})`,
      )
    }
  }
}
