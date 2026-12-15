import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow, hasShedParts } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { drawStreetCrop } from '../src/street-crops.js'
import { plan } from '../tools/job.mjs'

const id = 'white-mulberry'
const p = defaults(id, 'Summer')
test('White Mulberry spreads from a short trunk with upright shoots and drooping fruit spurs', () => {
  assert.equal(byID(id).latin, 'Morus alba')
  const tree = grow(p, 0)
  assert.deepEqual(tree, grow(p, 0))
  assert.notDeepEqual(tree.limbs, grow({ ...p, seed: 645 }, 0).limbs)
  for (const branches of [3, 7, 14, 28]) {
    const sample = grow({ ...p, branches }, 0)
    const stem = sample.limbs.find((l) => l.role === 'trunk').points
    const leaders = sample.limbs.filter((l) => l.points.length === 21)
    assert(stem.at(-1).y < 0.34)
    assert(leaders.length >= 3 && leaders.length <= 5)
    assert(leaders.every((l) => stem.some((pt) => pt.distanceTo(l.points[0]) < 1e-8)))
    const shoots = sample.limbs.filter((l) => l.role === 'branch' && l.points.length === 11)
    assert.equal(shoots.length, branches)
    assert(shoots.every((l) => l.points.at(-1).y - l.points[0].y > 0.148))
    assert.equal(sample.sprays.length, branches * 5)
  }
})

test('Juvenile mulberry leaves are broader and use a lobed texture', () => {
  const form = byID(id).form
  assert.equal(form.juvenileTexture, 'mulberry-lobed')
  const ratio = (maturity) => {
    const b = grow({ ...p, maturity, branches: 5 }, 1).blades[0]
    return b.side.length() / b.base.distanceTo(b.tip)
  }
  assert(ratio(18) > ratio(95))
  assert(Math.abs(ratio(100) - form.leafWidth) < 1e-8)
})

test('White Mulberry catkins carry multiple fruit colors before the crown turns yellow and bare', () => {
  const [spring, summer, fall, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  const flowers = new Map(spring.ornaments.map((o) => [o.rank, o]))
  const tips = new Set(summer.limbs.map((l) => l.points.at(-1)))
  assert.equal(new Set(summer.ornaments.map((o) => o.tint)).size, 3)
  assert(spring.ornaments.length > summer.ornaments.length)
  for (const fruit of summer.ornaments) {
    const flower = flowers.get(fruit.rank)
    assert.equal(flower.street, 'catkin')
    assert.equal(fruit.street, 'mulberry')
    assert(tips.has(fruit.center))
    assert.deepEqual(flower.center, fruit.center)
    assert(fruit.axis.y < -0.92)
  }
  for (const stage of [spring, fall, winter]) assert.deepEqual(stage.limbs, summer.limbs)
  assert.equal(fall.ornaments.length + winter.ornaments.length, 0)
  assert(hasShedParts(defaults(id, 'Autumn')))
  assert(!hasShedParts(defaults(id, 'Winter')))
})

test('White Mulberry shake exports whole fruit and accepts accent, size and density overrides', () => {
  const job = plan(JSON.parse(readFileSync('Examples/white-mulberry.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'shake')
  const original = grow(job.plant, 0)
  const changed = grow({ ...job.plant, accent: '#da463a', bloomsize: 120 }, 0)
  assert(changed.ornaments.every((o) => o.tint === '#da463a'))
  assert.equal(changed.ornaments[0].radii.x, original.ornaments[0].radii.x * 1.2)
  assert.equal(grow({ ...job.plant, bloom: 0 }, 0).ornaments.length, 0)
  const svg = drawStreetCrop(p, original.ornaments[0])
  assert.equal(svg.match(/<ellipse /g).length, 24)
  assert(!/NaN|Infinity|undefined/.test(illustration(job.plant)))
})
