import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Color, Vector3 } from 'three'
import { byID, defaults, seasons } from '../src/catalog.js'
import { decoration, vectorStyles } from '../src/parameters.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { dandelionParts, dandelionMesh, toothMesh } from '../src/dandelion.js'
import { plan } from '../tools/job.mjs'

const sp = byID('dandelion')
const preset = (season) => ({ ...defaults(sp.id, season), fullness: 100 })
const near = (x, y) => assert(Math.abs(x - y) < 1e-6)

test('each unbranched stalk carries a bud, flower or seed head above one basal rosette', () => {
  const models = seasons.map((season) => grow(preset(season)))
  const [spring, summer, autumn, winter] = models
  assert.deepEqual(
    seasons.map((s) => decoration(sp, s)?.label),
    ['Buds & flowers', 'Flowers & seeds', 'Seed heads', undefined],
  )
  assert.deepEqual(
    spring.ornaments.map((o) => o.stage),
    ['flower', 'bud', 'flower', 'flower', 'bud'],
  )
  assert.deepEqual(
    summer.ornaments.map((o) => o.stage),
    ['flower', 'globe', 'flower', 'flower', 'globe'],
  )
  assert(autumn.ornaments.every((o) => o.stage === 'globe'))
  assert.equal(winter.ornaments.length, 0)
  assert(winter.blades.length > 0 && winter.limbs.every((l) => l.points.at(-1).y < 0.3))
  for (const model of [spring, summer, autumn]) {
    assert.deepEqual(model.limbs, summer.limbs)
    assert.equal(model.ornaments.length, sp.branches)
    assert(model.blades.every((b) => b.base.y < 0.02 && b.part === 'leaf'))
    for (const [i, head] of model.ornaments.entries())
      assert.equal(head.center, model.limbs[i].points.at(-1))
  }
  const p = {
    ...preset('Autumn'),
    lean: 8,
    taper: -30,
    stembow: 12,
    spiral: 74,
    espalier: 26,
    droop: 18,
  }
  const tree = grow(p, 0)
  assert.deepEqual(tree, grow(p, 2))
  assert.notDeepEqual(tree.limbs, grow({ ...p, seed: 2849 }).limbs)
  for (const [i, head] of tree.ornaments.entries())
    assert.equal(head.center, tree.limbs[i].points.at(-1))
})

test('size, color, density and health operate on whole heads and toothed leaves', () => {
  const p = preset('Summer')
  const plant = grow(p)
  const wide = grow({ ...p, leafwidth: 133, bloomsize: 157, accent: '#f98213' })
  assert.deepEqual(wide.limbs, plant.limbs)
  for (const [i, leaf] of wide.blades.entries())
    near(leaf.side.length(), plant.blades[i].side.length() * 1.33)
  for (const [i, head] of wide.ornaments.entries()) {
    near(head.radii.x, 1.57 * plant.ornaments[i].radii.x)
    assert.equal(head.tint, '#f98213')
    assert.equal(head.rank, plant.ornaments[i].rank)
  }
  assert.equal(grow({ ...p, bloom: 0 }).ornaments.length, 0)
  const bare = grow({ ...p, fullness: 0 })
  assert.equal(bare.blades.length + bare.ornaments.length, 0)
  const sick = grow({ ...p, health: 'Sick' })
  assert(sick.blades.length > 0 && sick.blades.length < plant.blades.length)
  assert(sick.ornaments.length > 0 && sick.ornaments.length < plant.ornaments.length)
  assert.deepEqual(sick.limbs, plant.limbs)
})

test('all 64 parachutes have independent release ranks and thin evenly on every side', () => {
  const p = preset('Autumn')
  const plant = grow(p)
  assert(plant.blades.every((b) => b.rank > 0.61))
  for (const head of plant.ornaments) {
    const [core, ...seeds] = [...dandelionParts(p, head, 0)]
    assert.equal(seeds.length, 64)
    assert.equal(new Set(seeds.map((s) => s.rank)).size, 64)
    assert(seeds.every((s) => s.rank < 0.61 && s.rank < core.rank && s.strips.length === 8))
    const early = seeds.filter((s) => s.rank < 0.3)
    assert(early.length >= 30 && early.length <= 32)
    const centroid = early.reduce((sum, s) => sum.add(s.pivot), new Vector3()).divideScalar(early.length)
    assert(centroid.distanceTo(core.pivot) < head.radii.x * 0.15)
    for (const level of [1, 2]) {
      const detailed = [...dandelionParts(p, head, level)].slice(1)
      for (const [i, tuft] of detailed.entries()) {
        assert.equal(tuft.rank, seeds[i].rank)
        assert.deepEqual(tuft.pivot, seeds[i].pivot)
        assert(tuft.strips.length > seeds[i].strips.length)
      }
    }
  }
})

function surface(draw) {
  const pts = [],
    pivots = new Map()
  let faces = 0
  draw({
    get n() {
      return pts.length
    },
    point(pt, u, v, c, pivot, rank) {
      assert(pt.y >= 0 && Number.isFinite(pt.lengthSq()))
      assert(u >= 0 && u <= 1 && v >= 0 && v <= 1)
      assert(Number.isFinite(c.r + c.g + c.b))
      assert(rank > 0 && rank < 1)
      if (pivots.has(rank)) assert.equal(pivots.get(rank), pivot)
      pivots.set(rank, pivot)
      pts.push(pt)
    },
    face(i, j, k) {
      const a = pts[j].clone().sub(pts[i]),
        b = pts[k].clone().sub(pts[i])
      assert(a.cross(b).lengthSq() > 0)
      faces++
    },
  })
  return { faces, pivots }
}

test('lobed blades, flowers and seed parachutes have nondegenerate triangles and matching vector pivots', () => {
  for (const season of ['Spring', 'Summer', 'Autumn']) {
    const p = { ...preset(season), branches: 3, bloomsize: 164, stembow: 11, variegation: 60 }
    const { blades, ornaments } = grow(p)
    const leaf = blades[0]
    const model = surface((buf) => toothMesh(buf, leaf, new Color(p.color), 0.6, true))
    assert(model.faces > 70)
    const pivots = new Map()
    for (const head of ornaments) {
      const levels = [
        [true, false],
        [false, false],
        [false, true],
      ].map(([poly, detailed]) => surface((buf) => dandelionMesh(buf, p, head, poly, detailed)))
      assert(levels[0].faces < levels[1].faces && levels[1].faces < levels[2].faces)
      assert.deepEqual(levels[0].pivots, levels[2].pivots)
      for (const [rank, point] of levels[0].pivots) pivots.set(rank, point)
    }
    for (const style of vectorStyles) {
      const rig = {}
      const svg = illustration({ ...p, style, mode: '2D' }, rig)
      assert.doesNotMatch(svg, /NaN|undefined|Infinity/)
      assert.equal(rig.layers.length, pivots.size + blades.length)
      if (style === 'Illustration')
        for (const [rank, point] of pivots) {
          assert(
            svg.includes(
              'data-r="' +
                rank.toFixed(5) +
                '" data-x="' +
                Math.round(1000 * point.x) +
                '" data-y="' +
                Math.round(-1000 * point.y) +
                '"',
            ),
          )
        }
    }
  }
})

test('large seed heads stay above ground when a trained stalk hangs low', () => {
  const p = {
    ...preset('Autumn'),
    branches: 8,
    lean: 24,
    spiral: 108,
    balance: 100,
    droop: 100,
    lift: -60,
    stembow: -30,
    bloomsize: 180,
  }
  let low = 0
  for (let seed = 135; seed < 155; seed++) {
    for (const head of grow({ ...p, seed }).ornaments) {
      if (head.center.y >= head.radii.x) continue
      low++
      surface((buf) => dandelionMesh(buf, p, head, true, false))
    }
  }
  assert(low > 0)
})

test('an autumn shake removes only released seeds from the exported pose and leaves the heads intact', () => {
  const job = plan(JSON.parse(readFileSync('Examples/dandelion.json', 'utf8')))
  const p = { ...job.plant, style: 'Low poly' }
  assert.equal(job.animation, 'shake')
  assert.deepEqual(plan({ version: 1, plant: p }).plant, p)
  const base = createPlant(p)
  const clip = exportScene(p, false, 'shake')
  const settled = exportScene({ ...p, loss: p.shed / 100 }, false, 'static')
  try {
    const g = base.getObjectByName('Foliage').geometry
    const fall = g.getAttribute('fall')
    const remaining = g.index.array.filter((i) => fall.getW(i) >= p.shed / 100)
    assert(remaining.length > 0 && remaining.length < g.index.count)
    assert.equal(settled.group.getObjectByName('Foliage').geometry.index.count, remaining.length)
    assert(clip.animations[0].validate())
    const morphs = clip.group.getObjectByName('Foliage').geometry.morphAttributes.position
    assert(morphs.length > 0 && morphs.every((m) => m.array.every(Number.isFinite)))
    assert(morphs.some((m) => m.array.some((x) => Math.abs(x) > 0.01)))
  } finally {
    for (const group of [base, clip.group, settled.group]) disposePlant(group)
  }
})
