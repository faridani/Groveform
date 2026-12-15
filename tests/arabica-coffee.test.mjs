import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { decoration } from '../src/parameters.js'
import { illustration } from '../src/illustration.js'
import { drawStreetCrop } from '../src/street-crops.js'
import { plan } from '../tools/job.mjs'

const id = 'arabica-coffee'
const p = defaults(id)
test('Arabica Coffee has two opposite branches per tier and opposite leaves at shared nodes', () => {
  const tree = grow(p, 0)
  const stem = tree.limbs.find((l) => l.role === 'trunk').points
  const arms = tree.limbs.filter((l) => l.role === 'branch' && stem.includes(l.points[0]))
  assert.equal(arms.length, p.branches * 2)
  for (let i = 0; i < arms.length; i += 2) {
    const a = arms[i].points,
      b = arms[i + 1].points
    assert.equal(a[0], b[0])
    const left = a.at(-1).clone().sub(a[0]).setY(0).normalize()
    const right = b.at(-1).clone().sub(b[0]).setY(0).normalize()
    assert(left.dot(right) < -0.85)
  }
  assert(tree.blades.length > 200)
  for (let i = 0; i < tree.blades.length; i += 2) {
    const a = tree.blades[i],
      b = tree.blades[i + 1]
    assert.equal(a.base, b.base)
    assert.equal(a.rank, b.rank)
    const first = a.tip.clone().sub(a.base).setY(0).normalize()
    const other = b.tip.clone().sub(b.base).setY(0).normalize()
    assert(first.dot(other) < -0.999)
  }
  assert.deepEqual(tree, grow(p, 1))
  assert.notDeepEqual(tree.limbs, grow({ ...p, seed: 341 }, 0).limbs)
})

test('Arabica flowers and coffee cherries stay on the same branch nodes as the crop thins', () => {
  const [spring, green, ripe, late] = seasons.map((s) => grow(defaults(id, s), 0))
  assert.equal(decoration(byID(id), 'Autumn').label, 'Ripe cherries')
  assert(spring.ornaments.length > green.ornaments.length)
  assert(green.ornaments.length > ripe.ornaments.length)
  assert(ripe.ornaments.length > late.ornaments.length && late.ornaments.length > 0)
  const starts = new Map(spring.ornaments.map((h) => [h.rank, h]))
  for (const tree of [green, ripe, late]) {
    assert.deepEqual(tree.limbs, spring.limbs)
    assert.deepEqual(tree.blades, spring.blades)
    const sites = new Set(tree.limbs.flatMap((l) => l.points))
    for (const cherry of tree.ornaments) {
      assert.equal(cherry.street, 'coffeeCherry')
      assert(sites.has(cherry.center))
      const flower = starts.get(cherry.rank)
      assert.equal(flower.street, 'coffeeBloom')
      assert.deepEqual(flower.center, cherry.center)
      assert.deepEqual(flower.axis, cherry.axis)
    }
  }
  assert.equal(drawStreetCrop(p, spring.ornaments[0]).match(/<ellipse /g).length, 12)
  assert.notEqual(green.ornaments[0].tint, ripe.ornaments[0].tint)
  const bare = grow({ ...p, bloom: 0 }, 0)
  assert.equal(bare.ornaments.length, 0)
  assert.deepEqual(bare.blades, green.blades)
})

test('Arabica Coffee job animates ripe cherries with separate color and size controls', () => {
  const job = plan(JSON.parse(readFileSync('Examples/arabica-coffee.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'wind')
  const tree = grow({ ...job.plant, accent: '#f97113' }, 0)
  const base = grow(defaults(id, 'Autumn'), 0)
  assert.equal(tree.ornaments.length, base.ornaments.length)
  assert.equal(tree.ornaments[0].radii.x, base.ornaments[0].radii.x * 1.14)
  assert.equal(tree.ornaments[0].tint, '#f97113')
  const svg = illustration(job.plant)
  assert(svg.includes('<ellipse') && !/undefined|NaN|Infinity/.test(svg))
})
