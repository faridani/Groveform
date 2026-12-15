import { rng } from './catalog.js'
import { growHerb } from './herbs.js'
import { growBottlebrush } from './bottlebrush.js'
import { growFuchsia } from './fuchsia.js'
import { growFrangipani } from './frangipani.js'
import { growLantern } from './lantern.js'
import { growRose } from './rose.js'
import { growTraveler } from './traveler.js'
import { growDandelion } from './dandelion.js'
import { growHolly } from './holly.js'
import { growStreetTree } from './street-trees.js'
import { growScotsPine } from './scots-pine.js'
import { growPonderosaPine } from './ponderosa-pine.js'
import { growLodgepolePine } from './lodgepole-pine.js'
import { growMontereyPine } from './monterey-pine.js'
import { growDouglasFir } from './douglas-fir.js'
import { growNorwaySpruce } from './norway-spruce.js'
import { growBlackSpruce } from './black-spruce.js'
import { growDahurianLarch } from './dahurian-larch.js'
import { growAspen } from './aspen.js'
import { growQuakingAspen } from './quaking-aspen.js'
import { growRedMaple } from './red-maple.js'
import { growCacao } from './cacao.js'
import { growRubberTree } from './rubber-tree.js'
import { growRiverRedGum } from './river-red-gum.js'
import { growBlackLocust } from './black-locust.js'
import { growOilPalm } from './oil-palm.js'
import { mangoSite } from './mango.js'
import { growConvallaria } from './convallaria.js'
import { growLemon } from './lemon.js'
import { growArabicaCoffee } from './arabica-coffee.js'
import { growAlmond } from './almond.js'
import { growAvocado } from './avocado.js'
import { growWhiteMulberry } from './white-mulberry.js'
import { growNeem } from './neem.js'
import { growEuropeanPear } from './european-pear.js'
import { growWalingWaling } from './waling-waling.js'
import { growNarra } from './narra.js'
import { growOhiaLehua } from './ohia-lehua.js'
import { growKoa } from './koa.js'
import { growHapuu } from './hapuu.js'
import { growJadeVine } from './jade-vine.js'
import { growEuropeanBeech } from './european-beech.js'
import { growSweetOrange } from './sweet-orange.js'
import { growPricklyPear } from './prickly-pear.js'

// Attachments sharing a cluster fall together. Independent RNG streams mean
// a blossom color/season change cannot rearrange its supporting branches.
export function growForm(ctx) {
  const { p, sp, fullness, v, ornaments, blade, radial, tau } = ctx
  const decoration = rng(p.seed + 496813)
  function cluster() {
    return { density: decoration(), rank: decoration() }
  }
  function bud(center, x, y, tint, group = cluster(), shade = 1, z = x) {
    if (group.density < fullness)
      ornaments.push({ center, radii: v(x, y, z), tint, rank: group.rank, shade })
  }
  function leaf(base, a, reach, rise, width, bow = 0, shade = 1, color = 'leaf', group) {
    const tip = base.clone().add(radial(a, reach, rise))
    blade(base, tip, radial(a + Math.PI / 2, width), bow, shade, color, group)
    return tip
  }
  function rosette(base, radius, color, n, lift = 0, group = cluster()) {
    for (let j = 0; j < n; j++) {
      const angle = (tau * j) / n
      leaf(
        base,
        angle,
        radius,
        lift,
        radius * Math.min(0.61, 4 / n),
        radius * 0.15,
        decoration(0.79, 1.25),
        color,
        group,
      )
    }
  }
  const kit = { ...ctx, form: sp.form, decoration, cluster, bud, leaf, rosette }
  switch (sp.kind) {
    case 'opuntia':
      return growPricklyPear(kit)
    case 'coffee':
      return growArabicaCoffee(kit)
    case 'lemon':
      return growLemon(kit)
    case 'convallaria':
      return growConvallaria(kit)
    case 'holly':
      return growHolly(kit)
    case 'dandelion':
      return growDandelion(kit)
    case 'traveler':
      return growTraveler(kit)
    case 'rose':
      return growRose(kit)
    case 'lantern':
      return growLantern(kit)
    case 'frangipani':
      return growFrangipani(kit)
    case 'fuchsia':
      return growFuchsia(kit)
    case 'bottlebrush':
      return growBottlebrush(kit)
    case 'street':
      return growStreetTree(kit)
    case 'hapuu':
      return growHapuu(kit)
    case 'waling-waling':
      return growWalingWaling(kit)
    case 'jade-vine':
      return growJadeVine(kit)
    case 'crown':
      if (sp.id === 'ohia-lehua') return growOhiaLehua(kit)
      if (sp.id === 'koa') return growKoa(kit)
      if (sp.id === 'narra') return growNarra(kit)
      if (sp.id === 'european-beech') return growEuropeanBeech(kit)
      if (sp.id === 'almond') return growAlmond(kit)
      if (sp.id === 'avocado') return growAvocado(kit)
      if (sp.id === 'white-mulberry') return growWhiteMulberry(kit)
      if (sp.id === 'neem') return growNeem(kit)
      if (sp.id === 'european-pear') return growEuropeanPear(kit)
      if (sp.id === 'river-red-gum') return growRiverRedGum(kit)
      if (sp.id === 'rubber-tree') return growRubberTree(kit)
      if (sp.id === 'cacao') return growCacao(kit)
      if (sp.id === 'red-maple') return growRedMaple(kit)
      if (sp.id === 'quaking-aspen') return growQuakingAspen(kit)
      if (sp.id === 'sweet-orange') return growSweetOrange(kit)
      if (sp.id === 'black-locust') return growBlackLocust(kit)
      return sp.id === 'eurasian-aspen' ? growAspen(kit) : canopy(kit)
    case 'evergreen':
      if (sp.id === 'dahurian-larch') return growDahurianLarch(kit)
      if (sp.id === 'black-spruce') return growBlackSpruce(kit)
      if (sp.id === 'ponderosa-pine') return growPonderosaPine(kit)
      if (sp.id === 'lodgepole-pine') return growLodgepolePine(kit)
      if (sp.id === 'norway-spruce') return growNorwaySpruce(kit)
      if (sp.id === 'monterey-pine') return growMontereyPine(kit)
      if (sp.id === 'douglas-fir') return growDouglasFir(kit)
      return sp.id === 'scots-pine' ? growScotsPine(kit) : conifer(kit)
    case 'palmFan':
      if (sp.id === 'oil-palm') return growOilPalm(kit)
      return palm(kit)
    case 'mangrove':
      return mangrove(kit)
    case 'wisteria':
      return wisteria(kit)
    case 'branchFan':
      return dryTree(kit)
    default:
      return growHerb(kit)
  }
}

function canopy({
  sp,
  clusters,
  ornaments,
  fullness,
  p,
  w,
  v,
  form: f,
  roots,
  fork,
  limb,
  crown,
  offset,
  rand,
  decoration: d,
  radial,
  mix,
  trunk,
  kink,
  phi,
  tau,
  leaf,
  bud,
  cluster,
  rosette,
}) {
  const shrub = sp.group === 'Plants'
  if (!shrub) roots()
  const axis = []
  const column = f.profile === 'column',
    ball = f.profile === 'ball',
    table = f.profile === 'table'
  const endY = f.barrel ? 0.69 : column ? 0.955 : shrub ? 0.68 : 0.809
  for (let j = 0; j <= 12; j++) {
    const t = j / 12
    const bend = t * f.lean * kink
    axis.push(v(bend * (Math.sin(6 * t) + 0.5 * Math.sin(t * 13)), endY * t, bend * Math.cos(t * 9)))
  }
  const stem = limb(axis, trunk, trunk * (f.barrel ? 0.42 : 0.095), 'trunk', 48)
  // A second strand gives the old olive its twisted, divided bole.
  if (sp.id === 'olive') {
    for (let i = 0; i < 3; i++) {
      const path = stem
        .slice(0, 29)
        .map((pt, j) =>
          pt.clone().add(radial(offset + (i * tau) / 3 + j * 0.118 * kink, trunk * (0.69 - j * 0.015))),
        )
      limb(path, trunk * 0.5, trunk * 0.052, 'branch')
    }
  }
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1),
      a = offset + phi * i + rand(-0.15, 0.15)
    const at = stem[Math.floor(48 * (f.base / endY + (1 - f.base / endY) * t * 0.846))]
    const factor = column
      ? 0.27 + 0.78 * (1 - t * t) ** 0.51
      : ball
        ? Math.sqrt(1 - (t * 1.76 - 0.8) ** 2)
        : table
          ? (1 - t) ** 0.45
          : (1 - t) ** 0.493
    const h = f.edge + (f.top - f.edge) * (column || ball ? t : 1 - (1 - t) ** 1.41)
    const bend = f.gnarled ? 0.088 : 0.036
    const center = radial(a, w * f.spread * factor * rand(0.89, 1.06), h + rand(-0.047, 0.044) * (1 - t))
    const elbow = mix(at, center, f.barrel ? 0.43 : 0.61).add(
      radial(a + Math.PI / 2, rand(-bend, bend) * w * kink, f.arc * (1 - t * 0.52)),
    )
    const mainR = trunk * (f.barrel ? 0.294 : shrub ? 0.437 : 0.519) * (1 - t * 0.62)
    const branch = fork(at, elbow, mainR, mainR * 0.54, f.barrel ? 0.055 : f.arc * 0.35, 5, bend)
    if (f.aerial && t < 0.77) {
      const origin = branch[8]
      const foot = v(origin.x + rand(-0.023, 0.023), 0, origin.z + rand(-0.016, 0.016))
      const mid = mix(foot, origin, 0.42)
      limb([foot, mid, origin], mainR * 0.42, mainR * 0.29, 'branch', 8)
      const anchor = branch[6]
      limb(
        [anchor, v(anchor.x, anchor.y * 0.48, anchor.z), v(anchor.x, 0.003, anchor.z)],
        0.0027,
        0.0011,
      )
    }
    for (let j = 0; j < f.split; j++) {
      const angle = a + phi * j,
        shift = j === 0 ? 0 : rand(0.035, 0.091) * w
      const c = center.clone().add(radial(angle, shift, j === 0 ? 0 : rand(-0.057, 0.044)))
      const rx = w * f.span * rand(0.78, 1.09) * (column ? 1 - t * 0.34 : 1)
      const ry = f.flat * rand(0.79, 1.15)
      c.y = Math.min(0.998 - ry, Math.max(ry + 0.05, c.y))
      const anchor = c.clone().add(radial(angle, -rx * 0.31, -ry * 0.39))
      fork(
        branch[j ? rand(5, 10) | 0 : 10],
        anchor,
        mainR * (j ? 0.31 : 0.56),
        0.0014,
        rand(-0.019, 0.036),
        4,
        bend,
      )
      const spray = crown(c, rx, ry, rx * rand(0.8, 1.05), angle, rand(0.76, 1.19), anchor)
      if (f.fruit === 'mango') {
        mangoSite({
          c,
          anchor,
          angle,
          rx,
          ry,
          limb,
          stage: f.stages[p.season],
          group: cluster(),
          scale: Math.sqrt(p.size / 100) * d(0.81, 1.18),
          ornaments,
          fullness,
          radial,
          v,
        })
        continue
      }
      // Remember the parent of each flower or fruit when training this crown.
      const attachments = clusters && (f.fruit || f.flower) ? [] : null
      if (attachments) clusters.set(c, attachments)
      const mass = Math.sqrt(p.size / 100)
      for (let k = 0; k < 10; k++) {
        const dir = phi * k + angle
        const near = c.clone().add(radial(dir, spray.rx * d(0.56, 0.91), spray.ry * d(0.17, 0.72)))
        attachments?.push(near)
        const group = cluster()
        if (f.fruit === 'apple' || f.fruit === 'olive') {
          if (p.season === 'Spring') {
            rosette(near, 0.028, '#fce4eb', 5, 0.009, group)
          } else if (p.season !== 'Winter' && k < (f.fruit === 'olive' ? 4 : 3)) {
            near.y = c.y - spray.ry * 0.65
            if (f.fruit === 'olive')
              bud(near, 0.009 * mass, 0.014 * mass, p.season === 'Autumn' ? '#453042' : '#727533', group)
            else
              bud(near, 0.026 * mass, 0.025 * mass, k % 2 ? '#c81e19' : '#f13819', group, d(0.66, 1.3))
          }
        }
        if (f.flower === 'cherry' && p.season === 'Spring') {
          rosette(near, 0.042 * mass, '#ffc2d5', 7, 0.012, group)
          bud(near, 0.009, 0.01, '#f47194', group)
        }
        if (p.season === 'Summer' || p.season === 'Spring') {
          if (f.flower === 'feather') {
            for (let n = 0; n < 12; n++)
              leaf(
                near,
                n * phi,
                0.029 * mass,
                d(0.021, 0.044),
                0.006,
                0.009,
                d(0.71, 1.34),
                n % 3 ? '#ff7797' : '#ffd2c9',
                group,
              )
          } else if (f.flower === 'violet') {
            rosette(near, 0.025 * mass, k % 2 ? '#b098ec' : '#9152df', 6, 0.022, group)
          } else if (f.flower === 'azalea') {
            const pink = k % 3 ? '#f62c76' : '#ff77a7'
            rosette(near, 0.053 * mass, pink, 5, 0.022, group)
            bud(near, 0.009, 0.014, '#fff2a5', group)
          }
        }
      }
    }
  }
}

// A trained wisteria has several intertwined woody vines and a spreading
// head. Supporting wood uses its own random stream so pruning the flowers
// or changing season never moves a branch.
function wisteria({
  p,
  form,
  w,
  kink,
  v,
  radial,
  mix,
  offset,
  phi,
  tau,
  trunk,
  roots,
  limb,
  fork,
  crown,
  rand,
  decoration: d,
  cluster,
  leaf,
  bud,
}) {
  roots()
  const axis = []
  for (let i = 0; i <= 40; i++) {
    const t = i / 40
    axis.push(radial(offset + t * 7.5, Math.sin(t * Math.PI) * 0.046 * kink, 0.72 * t))
  }
  limb(axis, trunk * 0.78, trunk * 0.15, 'trunk')
  for (let i = 0; i < 3; i++) {
    const vine = axis.map((pt, j) => {
      const t = j / 40
      const angle = offset + (tau * i) / 3 + 10.6 * t * kink
      return pt.clone().add(radial(angle, trunk * (1 - 0.82 * t)))
    })
    limb(vine, trunk * 0.55, trunk * 0.14)
  }

  function raceme(origin, angle, secondary) {
    if (p.season !== 'Spring' && p.season !== 'Summer') return
    const spring = p.season === 'Spring'
    const group = cluster()
    group.density *= spring ? 0.74 : secondary ? 1.7 : 1.08
    const length = d(0.19, 0.345) * (spring ? 1 : 0.84) * (secondary ? 0.81 : 1)
    const radius = d(0.013, 0.019) * (spring ? 1 : 0.9)
    const drift = d(-0.037, 0.037)
    // A slender axis and a spiral of opening florets share an attachment.
    // Scaling, thinning or shedding acts on the entire pendant cluster.
    leaf(origin, angle, drift, -length, 0.004, 0, 0.72, form.petal, group)
    const count = Math.ceil(length * 83)
    for (let k = 0; k < count; k++) {
      const t = (k + 0.38) / count
      const r = radius * (1.12 - 0.7 * t ** 1.8)
      const center = origin
        .clone()
        .add(radial(angle, t * drift, -length * t))
        .add(radial(angle + phi * k, r * 0.74))
      const color = p.accent || (t > 0.8 ? '#d5bafa' : k % 4 ? form.petal : '#8252d2')
      bud(center, r, r * 1.29, color, group, d(0.69, 1.19) * (0.78 + t * 0.5), r * 0.96)
    }
  }

  for (let i = 0; i < p.branches; i++) {
    const level = i / (p.branches - 1)
    const a = offset + phi * i + rand(-0.18, 0.18)
    const start = axis[Math.floor(17 + 21 * level)]
    const reach = w * (0.055 + 0.347 * (1 - level) ** 0.63) * rand(0.91, 1.06)
    const height = 0.625 + 0.257 * level + rand(-0.04, 0.023)
    const end = radial(a, reach, height)
    const elbow = mix(start, end, 0.58).add(radial(a + Math.PI / 2, rand(-0.065, 0.065) * kink, 0.083))
    const r = trunk * (0.52 - level * 0.29)
    const arm = fork(start, elbow, r, r * 0.47, 0.028, 6, 0.048)
    for (let j = 0; j < 4; j++) {
      const side = a + phi * j
      const anchor = end.clone().add(radial(side, j ? w * rand(0.041, 0.113) : 0, rand(-0.036, 0.031)))
      const path = fork(arm[12 - j], anchor, r * 0.43, 0.0015, 0.043, 5, 0.044)
      const center = anchor.clone().add(v(0, 0.047, 0))
      const volume = w * rand(0.097, 0.14)
      crown(center, volume, rand(0.057, 0.081), volume * 0.88, side, rand(0.79, 1.24), anchor)
      raceme(anchor, side, false)
      raceme(path[6], side + phi, true)
    }
  }
}

// The trunk starts above the soil. Primary props radiate from it and
// the low boughs, with slimmer forks branching off on the way down.
function mangrove({
  p,
  form,
  w,
  kink,
  trunk,
  limb,
  fork,
  crown,
  mix,
  radial,
  v,
  offset,
  phi,
  rand,
  decoration: d,
  cluster,
  leaf,
  rosette,
  bud,
}) {
  const axis = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40
    return radial(offset + 7 * t, 0.043 * kink * Math.sin(Math.PI * t), 0.207 + 0.614 * t)
  })
  limb(axis, trunk, trunk * 0.11, 'trunk')

  function prop(start, angle, reach, radius, split) {
    const foot = start.clone().add(radial(angle, reach, -start.y))
    const knee = mix(start, foot, 0.79)
    knee.y = start.y * 0.64
    knee.add(radial(angle + Math.PI / 2, rand(-0.032, 0.032) * kink))
    const base = mix(knee, foot, 0.7).add(radial(angle, 0.023 * kink))
    const path = limb(
      [start, mix(start, knee, 0.48).add(v(0, start.y * 0.066)), knee, base, foot],
      radius,
      radius * 0.31,
      'root',
      18,
    )
    // Keep the joint shared and the foot exactly at soil level after resampling.
    path[0] = start
    path[path.length - 1] = foot
    if (split) prop(path[8], angle + rand(0.7, 1.29), reach * 0.63, radius * 0.51, false)
  }
  const count = 5 + Math.ceil(p.branches * 0.36)
  for (let i = 0; i < count; i++) {
    const origin = axis[i < 3 ? 0 : Math.floor(rand(2, 14))]
    prop(origin, offset + i * phi, w * rand(0.129, 0.289), trunk * rand(0.38, 0.67), i % 2 === 0)
  }

  function floweringShoot(at, a) {
    if (p.season === 'Winter') return
    const group = cluster()
    const size = Math.sqrt(p.size / 100)
    if (p.season === 'Spring') {
      rosette(at, 0.035 * size, form.petal, 4, 0.016, group)
      bud(at, 0.011 * size, 0.011 * size, '#f9bd34', group)
      return
    }
    // Crossed faces keep each slender hanging propagule visible from
    // every side. The cap and both faces share the same shedding rank.
    const ripe = p.season === 'Autumn'
    const length = d(0.091, 0.155) * size * (ripe ? 1.27 : 1)
    const tint = ripe ? form.ripe : form.young
    for (const turn of [0, Math.PI / 2])
      leaf(at, a + turn, 0, -length, 0.008 * size, 0, d(0.84, 1.11), tint, group)
    bud(at, 0.011 * size, 0.017 * size, '#995536', group)
  }

  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1)
    const a = offset + i * phi + rand(-0.16, 0.16)
    const start = axis[10 + Math.floor(26 * t)]
    const span = w * 0.354 * (1 - t) ** 0.55 * rand(0.89, 1.08)
    const top = radial(a, span, 0.598 + 0.293 * t + rand(-0.043, 0.041) * (1 - t))
    const elbow = mix(start, top, 0.62).add(radial(a + 1.57, rand(-0.046, 0.046) * kink, 0.022))
    const r = trunk * (0.52 - 0.29 * t)
    const branch = fork(start, elbow, r, 0.48 * r, 0.017, 6, 0.059)
    if (t < 0.48 && i % 2 === 0) prop(branch[8], a - 0.25, w * rand(0.134, 0.24), 0.65 * r, true)
    for (let j = 0; j < 4; j++) {
      const dir = a + phi * j
      const center = top.clone().add(radial(dir, j ? w * rand(0.048, 0.101) : 0, rand(-0.048, 0.044)))
      const ry = rand(0.074, 0.118)
      center.y = Math.min(0.995 - ry, center.y)
      const rx = w * rand(0.095, 0.129)
      const anchor = center.clone().add(radial(dir, 0.28 * rx, -0.71 * ry))
      const twig = fork(branch[12 - j], anchor, r * 0.51, 0.0017, 0.019, 4, 0.06)
      crown(center, rx, ry, rx * 0.93, dir, rand(0.8, 1.18), anchor)
      if (j < 3) {
        // Outer shoots carry flowers and developing propagules past the leaves.
        const tip = center.clone().add(radial(dir, 1.14 * rx, j ? 0.57 * ry : -0.72 * ry))
        const spur = limb([twig[8], mix(twig[8], tip, 0.53).add(v(0, 0.013, 0)), tip], 0.0021, 0.0009)
        floweringShoot(spur[2], dir)
      }
    }
  }
}

function conifer({
  sp,
  form: f,
  p,
  w,
  kink,
  v,
  rand,
  offset,
  phi,
  tau,
  radial,
  limb,
  fork,
  trunk,
  roots,
  crown,
}) {
  roots()
  const line = Array.from({ length: 16 }, (_, i) =>
    v(kink * (Math.sin(i * 0.39) * 0.009 - (f.sag ? 0.038 * (i / 15) ** 9 : 0)), i / 15, 0),
  )
  const stem = limb(line, trunk, 0.00085, 'trunk', 80)
  for (let i = 0; i < p.branches; i++) {
    const t = i / p.branches
    const h = f.base + (0.98 - f.base) * t
    const width =
      Math.pow(1 - t, f.taper) * (sp.id === 'cypress' ? 0.8 + 0.37 * Math.sin(t * Math.PI) : 1)
    for (let j = 0; j < f.layers; j++) {
      const a = offset + i * phi + (tau * j) / f.layers + rand(-0.21, 0.21)
      const length = w * f.reach * width * rand(0.78, 1.13)
      const at = stem[Math.round(80 * h)]
      const end = at.clone().add(radial(a, length, length * (f.rise + rand(-0.076, 0.076))))
      const line = fork(at, end, trunk * (0.24 - 0.145 * t), 0.00068, length * f.curve, 4, 0.021)
      const count = f.open ? 2 : 3
      for (let k = 0; k < count; k++) {
        const idx = Math.round(3 + (5 * k) / (count - 1)),
          pt = line[idx]
        const size = (0.092 + length * 0.12) * (1 - 0.66 * t)
        const rx = size * Math.min(w, 0.84) * (1 - 0.15 * k)
        const c = pt.clone()
        c.y += f.sag ? -0.17 * size : 0.154 * size
        // Draw compact needle clusters toward the bough without moving
        // the hanging shoots that grow from the original center.
        crown(
          p.clusterspread < 100 ? pt.clone().lerp(c, p.clusterspread / 100) : c,
          rx,
          size * (sp.id === 'cypress' ? 0.93 : 0.411),
          rx * 1.21,
          a,
          rand(0.73, 1.18),
          line[idx - 2],
        )
        if (f.sag && k > 0) {
          const tip = c.clone().add(radial(a, 0.024, -size * 0.87))
          limb([pt, tip], 0.0012, 0.0005)
          crown(tip, rx * 0.45, size * 0.43, rx * 0.42, a, 0.71, pt)
        }
      }
    }
  }
}

function palm({
  p,
  w,
  kink,
  v,
  form: f,
  rand,
  offset,
  phi,
  tau,
  radial,
  mix,
  limb,
  trunk,
  roots,
  leafSize,
  blade,
  cluster,
  bud,
}) {
  roots()
  const head = v(f.tilt * kink, f.head, 0.025)
  limb(
    [v(), v(-0.026 * kink, 0.26, 0), v(0.021 * kink, 0.5, 0.018), head],
    trunk,
    trunk * 0.73,
    'trunk',
    52,
  )
  for (let j = 0; j < p.branches; j++) {
    const t = (j + 0.5) / p.branches,
      a = j * phi + offset
    const reach = w * (f.fan ? 0.253 : 0.458) * (1 - 0.8 * t) * rand(0.9, 1.04)
    const y = (f.fan ? -0.113 : -0.165) + t * (f.fan ? 0.227 : 0.427)
    const tip = head.clone().add(radial(a, reach, y))
    const path = Array.from({ length: 25 }, (_, k) => {
      const r = k / 24
      return mix(head, tip, r).add(
        v(0, Math.sin(Math.PI * r) * (f.fan ? 0.037 : 0.177) * (1 - t * 0.59), 0),
      )
    })
    limb(path, trunk * (f.fan ? 0.17 : 0.235), 0.00082)
    const lateral = radial(a + Math.PI / 2, 1)
    if (f.fan) {
      const dir = tip.clone().sub(head).normalize()
      for (let i = -13; i <= 13; i++) {
        const theta = i * 0.088
        const span = dir
          .clone()
          .multiplyScalar(Math.cos(theta))
          .addScaledVector(lateral, Math.sin(theta))
        const side = lateral
          .clone()
          .multiplyScalar(Math.cos(theta))
          .addScaledVector(dir, -Math.sin(theta))
        const end = tip.clone().addScaledVector(span, leafSize * rand(0.83, 1))
        end.y -= 0.057
        blade(tip, end, side.multiplyScalar(leafSize * 0.079), 0.039, rand(0.7, 1.16))
      }
    } else {
      for (let k = 4; k < 25; k++)
        for (const sign of [-1, 1]) {
          const end = mix(path[k], tip, 0.19)
          end.addScaledVector(lateral, sign * leafSize * Math.sin((Math.PI * k) / 25) ** 0.55)
          end.y += rand(-0.079, 0.019)
          blade(path[k], end, radial(a, 0.01), 0.025, rand(0.73, 1.27))
        }
    }
  }
  if (!f.fan && p.season === 'Autumn')
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7
      const tip = head.clone().add(radial(a, 0.103, -0.126))
      limb([head, tip], 0.004, 0.001)
      for (let j = 0; j < 22; j++)
        bud(tip.clone().add(radial(j * phi, 0.025, -j * 0.0023)), 0.011, 0.016, '#b16a27', cluster())
    }
}

function dryTree({
  p,
  sp,
  w,
  kink,
  v,
  form: f,
  rand,
  offset,
  phi,
  radial,
  mix,
  limb,
  trunk,
  roots,
  leafSize,
  leaf,
}) {
  roots()
  const dragon = sp.id === 'dragon'
  const main = v(0.043 * kink, f.joint, -0.013)
  limb([v(), v(-0.012, 0.12, 0), main], trunk, 0.63 * trunk, 'trunk', 14)
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1),
      a = offset + i * phi
    const end = radial(
      a,
      w * (dragon ? 0.352 : 0.382) * Math.sqrt(1 - t),
      dragon ? 0.577 + 0.212 * t : rand(0.404, 0.753) + t * 0.105,
    )
    const joint = mix(main, end, dragon ? 0.51 : 0.72)
    joint.y = main.y + (end.y - main.y) * (dragon ? 0.58 : 0.24)
    joint.x += rand(-0.057, 0.057) * kink
    limb([main, joint, end], trunk * (dragon ? 0.43 : 0.606), 0.018, 'branch', dragon ? 10 : 0)
    for (let j = 0; j < f.tiers; j++) {
      const a2 = a + j * phi,
        head = end.clone().add(radial(a2, rand(0.031, 0.085) * w, rand(0.012, 0.098)))
      limb([end, head], 0.017, 0.011)
      for (let k = 0; k < f.rays; k++) {
        const q = k / f.rays
        leaf(
          head,
          k * phi + a2,
          leafSize * (1 - q * 0.91) * rand(0.71, 1),
          leafSize * (-0.39 + 1.39 * q),
          leafSize * (dragon ? 0.078 : 0.059),
          dragon ? 0.031 : 0.003,
          rand(0.7, 1.19),
        )
      }
    }
  }
}
