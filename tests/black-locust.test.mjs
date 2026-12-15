import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { defaults, seasons, byID } from '../src/catalog.js'
import { grow, hasShedParts } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'black-locust'
const p = defaults(id)
test('Black locust reproduces crooked branches and paired spines from its seed', () => {
  const model = grow(p, 0)
  assert.deepEqual(model, grow(p, 0))
  assert.notDeepEqual(model.sprays, grow({ ...p, seed: 419 }, 0).sprays)
  assert.equal(byID(id).texture, 'locust')
  const spines = model.limbs.filter((l) => l.end === 0.00011)
  assert.equal(spines.length, p.branches * 16)
  for (let i = 0; i < spines.length; i += 2) {
    assert.equal(spines[i].points[0], spines[i + 1].points[0])
    assert(spines[i].points[1].distanceTo(spines[i + 1].points[1]) > 0.01)
  }
})

test('Black locust pods mature and thin at the original raceme sites', () => {
  const trees = seasons.map((season) => grow(defaults(id, season), 0))
  for (const [i, tree] of trees.entries()) {
    const earlier = trees[Math.max(0, i - 1)]
    const sites = new Map(earlier.ornaments.map((h) => [h.rank, h.center]))
    assert.deepEqual(tree.limbs, earlier.limbs)
    assert.deepEqual(tree.sprays, earlier.sprays)
    assert(tree.ornaments.length > 5)
    const tips = new Set(tree.limbs.map((l) => l.points.at(-1)))
    for (const head of tree.ornaments) {
      assert.equal(head.street, i === 0 ? 'locustBloom' : 'locustPod')
      assert(tips.has(head.center))
      assert.deepEqual(head.center, sites.get(head.rank))
      assert(head.axis.y < -0.85)
    }
  }
  assert(trees[3].ornaments.length < trees[2].ornaments.length)
})

test('Black locust can shake off its last pods on bare winter wood', () => {
  const winter = defaults(id, 'Winter')
  const model = grow(winter)
  assert.equal(model.blades.length, 0)
  assert(hasShedParts(winter))
  const job = { species: id, season: 'winter', animation: 'shake' }
  assert.equal(plan(job).animation, 'shake')
  for (const options of [{ bloom: 0 }, { fullness: 0 }, { loss: 0.8 }]) {
    assert(!hasShedParts({ ...winter, ...options }))
  }
  assert.throws(() => plan({ ...job, bloom: 0 }))
})

test('Black locust exports spring flowers with independent size and color', () => {
  const job = plan(JSON.parse(readFileSync('Examples/black-locust.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.plant.season, 'Spring')
  assert.equal(job.animation, 'wind')
  const tinted = { ...job.plant, bloomsize: 125, accent: '#ff9bbe' }
  const head = grow(tinted, 0).ornaments[0]
  assert.equal(head.radii.x, 1.25 * grow(job.plant, 0).ornaments[0].radii.x)
  assert.equal(head.tint, tinted.accent)
  const svg = illustration(tinted)
  assert(svg.includes('<ellipse') && !/NaN|Infinity|undefined/.test(svg))
})
