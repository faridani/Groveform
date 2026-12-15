import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, leafAmount, seasons } from '../src/catalog.js'
import { grow, hasShedParts } from '../src/grow.js'
import { decoration } from '../src/parameters.js'
import { illustration } from '../src/illustration.js'
import { drawStreetCrop } from '../src/street-crops.js'
import { plan } from '../tools/job.mjs'

const id = 'almond'
const p = defaults(id, 'Spring')

test('Almond Tree divides low on the trunk into three or four outward scaffolds', () => {
  assert.equal(byID(id).latin, 'Prunus amygdalus')
  assert.match(byID(id).form.aliases, /Prunus dulcis/)
  const tree = grow(p, 0)
  assert.deepEqual(tree, grow(p, 0))
  assert.notDeepEqual(tree.limbs, grow({ ...p, seed: 771 }, 0).limbs)
  for (const branches of [3, 7, 8, 14, 28]) {
    const specimen = grow({ ...p, branches }, 0)
    const stem = specimen.limbs.find((l) => l.role === 'trunk').points
    assert(stem.at(-1).y < 0.3)
    const limbs = specimen.limbs.filter((l) => l.role === 'branch' && l.points.length === 19)
    assert.equal(limbs.length, branches < 8 ? 3 : 4)
    for (const { points } of limbs) {
      assert(stem.some((pt) => pt.distanceTo(points[0]) < 1e-9))
      const end = points.at(-1)
      assert(Math.hypot(end.x, end.z) > 0.09)
    }
    assert.equal(specimen.sprays.length, branches * 5)
  }
})

test('Almond blossoms can shake free before the first leaves emerge', () => {
  const spring = grow(p, 1)
  assert.equal(leafAmount(p), 0)
  assert.equal(spring.blades.length, 0)
  assert(spring.ornaments.length > 100)
  assert(hasShedParts(p))
  assert(!hasShedParts({ ...p, bloom: 0 }))
  assert(!hasShedParts({ ...p, fullness: 0 }))
  assert(!hasShedParts({ ...p, loss: 1 }))
  assert(!hasShedParts(defaults(id, 'Winter')))
  assert(grow(defaults(id, 'Summer'), 1).blades.length > 0)
  // Five petals, the central eye, and six stamens with a filament and anther.
  assert.equal(drawStreetCrop(p, spring.ornaments[0]).match(/<ellipse /g).length, 18)
})

test('Green and split almond hulls stay attached to the original flower spurs', () => {
  const [spring, green, split, bare] = seasons.map((s) => grow(defaults(id, s), 0))
  assert.equal(decoration(byID(id), 'Autumn').label, 'Split hulls')
  assert.equal(bare.ornaments.length, 0)
  assert(spring.ornaments.length > green.ornaments.length)
  assert(green.ornaments.length > split.ornaments.length)
  assert(split.ornaments.length > 0)
  const starts = new Map(spring.ornaments.map((o) => [o.rank, o]))
  for (const tree of [green, split, bare]) {
    assert.deepEqual(tree.limbs, spring.limbs)
    assert.deepEqual(tree.sprays, spring.sprays)
    const tips = new Set(tree.limbs.map((l) => l.points.at(-1)))
    for (const fruit of tree.ornaments) {
      assert.equal(fruit.street, tree === split ? 'almondSplit' : 'almondDrupe')
      assert(fruit.axis.y < 0 && tips.has(fruit.center))
      const flower = starts.get(fruit.rank)
      assert.equal(flower.street, 'almondBloom')
      assert.deepEqual(flower.center, fruit.center)
    }
  }
})

test('Almond job exports a blossom shake with independent petal color and size', () => {
  const job = plan(JSON.parse(readFileSync('Examples/almond.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'shake')
  const changed = grow({ ...job.plant, accent: '#df96c8' }, 0)
  const base = grow(p, 0)
  assert.equal(changed.ornaments.length, base.ornaments.length)
  assert.equal(changed.ornaments[0].radii.x, base.ornaments[0].radii.x * 1.12)
  assert.equal(changed.ornaments[0].tint, '#df96c8')
  const svg = illustration(job.plant)
  assert(svg.includes('<ellipse') && !/NaN|undefined|Infinity/.test(svg))
})
