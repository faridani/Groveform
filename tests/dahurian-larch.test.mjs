import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { defaults, byID, seasons } from '../src/catalog.js'
import { grow, hasShedParts } from '../src/grow.js'
import { decoration } from '../src/parameters.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'dahurian-larch'
const p = defaults(id)
const arms = (tree) => tree.limbs.filter((l) => l.role === 'branch' && l.points.length === 19)

test('Dahurian Larch has sweeping horizontal tiers, short drooping laterals and a deciduous crown', () => {
  const tree = grow(p, 0)
  assert(!byID(id).evergreen)
  assert.notEqual(byID(id).latin, byID('larch').latin)
  assert(arms(tree).length >= 3 * p.branches && arms(tree).length <= 5 * p.branches)
  const stem = tree.limbs.find((l) => l.role === 'trunk').points
  for (const { points } of arms(tree)) {
    assert(stem.includes(points[0]))
    assert(points[9].y < points.at(-1).y)
    assert(points[0].y < points.at(-1).y)
  }
  const short = tree.limbs.filter((l) => l.role === 'branch' && l.points.length === 7)
  assert.equal(short.length, 7 * arms(tree).length)
  assert(short.every((l) => l.points.at(-1).y < l.points[0].y))
  assert.deepEqual(tree, grow(p, 0))
  assert.notDeepEqual(tree.limbs, grow({ ...p, seed: 991 }, 0).limbs)
})

test('Dahurian Larch needle fans share a spur and shedding rank across detail levels', () => {
  const opts = { ...p, branches: 4 }
  const basic = grow(opts, 1),
    fine = grow(opts, 2)
  const narrow = grow({ ...opts, clusterspread: 42 }, 1)
  assert.deepEqual(basic.limbs, fine.limbs)
  assert.deepEqual(basic.ornaments, fine.ornaments)
  assert.deepEqual(basic.limbs, narrow.limbs)
  assert.equal(basic.blades.length, narrow.blades.length)
  assert.equal(basic.blades.length * 5, fine.blades.length * 4)
  assert(basic.blades.length > 100)
  const nodes = new Set(basic.limbs.flatMap((l) => l.points))
  for (let i = 0; i < basic.blades.length; i += 4) {
    const fan = basic.blades.slice(i, i + 4)
    assert(nodes.has(fan[0].base))
    assert(fan.every((b) => b.base === fan[0].base && b.rank === fan[0].rank))
    assert.equal(fine.blades[(i * 5) / 4].rank, fan[0].rank)
    const other = narrow.blades[i]
    assert(fan[0].tip.distanceTo(other.tip) > 0.0001)
    assert(Math.abs(fan[0].tip.distanceTo(fan[0].base) - other.tip.distanceTo(other.base)) < 1e-9)
  }
})

test('Dahurian Larch cones stand erect and remain available to shake after needle fall', () => {
  const [buds, green, fall, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  const bare = defaults(id, 'Winter')
  assert.equal(decoration(byID(id), 'Winter').label, 'Old cones')
  assert.equal(grow(bare, 1).blades.length, 0)
  assert(winter.ornaments.length > 0 && winter.ornaments.length < fall.ornaments.length)
  for (const tree of [buds, green, winter]) {
    assert.deepEqual(tree.limbs, fall.limbs)
    for (const head of tree.ornaments) {
      assert(head.axis.y > 0.95)
      assert.deepEqual(head.center, fall.ornaments.find((o) => o.rank === head.rank).center)
      assert(arms(tree).some((l) => l.points[15] === head.center))
    }
  }
  assert(hasShedParts(bare))
  assert(!hasShedParts({ ...bare, bloom: 0 }))
  assert(!hasShedParts({ ...bare, loss: 1 }))
})

test('Dahurian Larch CLI job shakes the golden crown with adjustable open cones', () => {
  const job = plan(JSON.parse(readFileSync('Examples/dahurian-larch.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'shake')
  const tree = grow({ ...job.plant, accent: '#ad6342' }, 0)
  assert.equal(tree.ornaments[0].tint, '#ad6342')
  assert.equal(tree.ornaments[0].radii.x, grow(defaults(id, 'Autumn'), 0).ornaments[0].radii.x * 1.17)
  const svg = illustration(job.plant)
  assert(svg.includes('<ellipse') && !/NaN|undefined|Infinity/.test(svg))
})
