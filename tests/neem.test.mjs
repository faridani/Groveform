import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, leafAmount, seasons } from '../src/catalog.js'
import { grow, hasShedParts } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { drawStreetCrop } from '../src/street-crops.js'
import { plan } from '../tools/job.mjs'

const id = 'neem'
const p = defaults(id, 'Spring')

test('Neem Tree carries five side shoots on each arching limb', () => {
  assert.equal(byID(id).latin, 'Azadirachta indica')
  assert.equal(byID(id).texture, 'neem')
  assert.deepEqual(grow(p, 0), grow(p, 0))
  assert.notDeepEqual(grow(p, 0).limbs, grow({ ...p, seed: 910 }, 0).limbs)
  for (const branches of [3, 9, 16, 28]) {
    const tree = grow({ ...p, branches }, 0)
    const stem = tree.limbs.find((l) => l.role === 'trunk').points
    const arms = tree.limbs.filter((l) => l.points.length === 19)
    assert.equal(arms.length, branches)
    assert.equal(tree.sprays.length, 5 * branches)
    for (const { points } of arms) {
      assert(stem.some((pt) => pt.distanceTo(points[0]) < 1e-9))
      assert(points[0].y < points[6].y && points[6].y < points[18].y)
    }
  }
})

test('Neem holds a thin canopy during the dry season while other evergreens keep their density', () => {
  const winter = defaults(id, 'Winter')
  const summer = defaults(id, 'Summer')
  assert.equal(leafAmount(winter), leafAmount(summer) * 0.55)
  assert.equal(leafAmount(defaults('avocado', 'Winter')), leafAmount(defaults('avocado', 'Summer')))
  assert(hasShedParts(winter))
  const sparse = grow(winter, 1),
    full = grow(summer, 1)
  assert(sparse.blades.length > 0 && sparse.blades.length < full.blades.length)
  assert.deepEqual(sparse.limbs, full.limbs)
  assert.equal(sparse.ornaments.length, 0)
})

test('Neem flower sprays become hanging green and yellow fruit on the same spurs', () => {
  const [spring, summer, late, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  const flowers = new Map(spring.ornaments.map((o) => [o.rank, o]))
  assert(spring.ornaments.length > summer.ornaments.length)
  assert(summer.ornaments.length > late.ornaments.length && late.ornaments.length > 0)
  for (const tree of [summer, late, winter]) {
    assert.deepEqual(tree.limbs, spring.limbs)
    const ends = new Set(tree.limbs.map((l) => l.points.at(-1)))
    for (const fruit of tree.ornaments) {
      const flower = flowers.get(fruit.rank)
      assert.equal(flower.street, 'neemFlower')
      assert.equal(fruit.street, 'neemFruit')
      assert.deepEqual(flower.center, fruit.center)
      assert(fruit.axis.y < 0 && ends.has(fruit.center))
    }
  }
  const panicle = drawStreetCrop(p, spring.ornaments[0])
  assert.equal(panicle.match(/<ellipse /g).length, 1 + 8 * 7)
  assert.equal(
    drawStreetCrop(defaults(id, 'Summer'), summer.ornaments[0]).match(/<ellipse /g).length,
    11,
  )
})

test('Neem CLI example exports wind and editable flower clusters', () => {
  const job = plan(JSON.parse(readFileSync('Examples/neem.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'wind')
  const base = grow(job.plant, 0)
  const changed = grow({ ...job.plant, accent: '#ed7c75', bloomsize: 125 }, 0)
  assert.equal(changed.ornaments[0].radii.x, base.ornaments[0].radii.x * 1.25)
  assert(changed.ornaments.every((o) => o.tint === '#ed7c75'))
  assert.equal(grow({ ...p, bloom: 0 }, 0).ornaments.length, 0)
  assert(!/NaN|Infinity|undefined/.test(illustration(job.plant)))
})
