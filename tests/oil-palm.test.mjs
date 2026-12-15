import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { defaults, byID, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'oil-palm'
const p = defaults(id, 'Autumn')
test('Oil palm leaflets follow seeded arching fronds from a single ringed stem', () => {
  const full = { ...p, fullness: 100 }
  const tree = grow(full, 0)
  assert.deepEqual(tree, grow(full, 0))
  const fronds = tree.limbs.filter((l) => l.role === 'branch' && l.points.length === 41)
  assert.equal(fronds.length, full.branches)
  assert(fronds[0].points.at(-1).y < fronds[0].points[0].y)
  assert(fronds.at(-1).points.at(-1).y > 0.93)
  const joints = new Set(fronds.flatMap((l) => l.points))
  assert.equal(tree.blades.length, full.branches * 72)
  for (const leaf of tree.blades) {
    assert(joints.has(leaf.base))
    assert(leaf.side.length() > 0)
  }
  const stubCount = (specimen) => specimen.limbs.filter((l) => l.role === 'stubble').length
  assert(stubCount(tree) > stubCount(grow({ ...p, maturity: 25 }, 0)))
  assert.notDeepEqual(tree.blades[0], grow({ ...full, seed: 37 }, 0).blades[0])
})

test('Oil palm bunches mature at the spike attachments and thin after harvest', () => {
  const models = seasons.map((season) => grow(defaults(id, season), 0))
  const [spring, summer, fall, winter] = models
  const sites = new Map(spring.ornaments.map((h) => [h.rank, h.center]))
  assert(sites.size > 2)
  assert.equal(summer.ornaments.length, fall.ornaments.length)
  assert(winter.ornaments.length < fall.ornaments.length)
  assert(fall.ornaments[0].radii.x > summer.ornaments[0].radii.x)
  for (const tree of models) {
    assert.deepEqual(tree.limbs, spring.limbs)
    assert.deepEqual(tree.blades, spring.blades)
    const tips = new Set(tree.limbs.map((l) => l.points.at(-1)))
    for (const head of tree.ornaments) {
      assert(tips.has(head.center))
      assert.deepEqual(head.center, sites.get(head.rank))
      assert.equal(head.street, tree === spring ? 'palmBloom' : 'palmBunch')
      assert.equal(head.axis.y > 0, tree === spring)
    }
  }
})

test('Oil palm CLI job selects fruiting fronds in wind and keeps bunch controls independent', () => {
  const job = plan(JSON.parse(readFileSync('Examples/oil-palm.json', 'utf8')))
  assert.equal(job.animation, 'wind')
  assert.equal(job.plant.id, id)
  assert.equal(job.plant.season, byID(id).form.cardSeason)
  const base = grow(job.plant, 0)
  const picked = grow({ ...job.plant, bloom: 0 }, 0)
  assert.equal(picked.ornaments.length, 0)
  assert.deepEqual(base.blades, picked.blades)
  const large = grow({ ...job.plant, bloomsize: 130, accent: '#cc6622' }, 0)
  for (const [i, bunch] of large.ornaments.entries()) {
    assert.equal(bunch.tint, '#cc6622')
    assert.equal(bunch.radii.x, 1.3 * base.ornaments[i].radii.x)
  }
  const svg = illustration(job.plant)
  assert(svg.includes('<ellipse') && !/NaN|undefined|Infinity/.test(svg))
})
