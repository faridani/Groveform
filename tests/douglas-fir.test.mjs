import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { defaults, seasons, byID } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { decoration } from '../src/parameters.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'douglas-fir'
const p = defaults(id)
test('Douglas-fir has a straight leader, drooping lower whorls and ascending upper arms', () => {
  const tree = grow(p, 0)
  const stem = tree.limbs.find((l) => l.role === 'trunk').points
  const arms = tree.limbs.filter((l) => l.role === 'branch' && l.points.length === 13)
  assert.equal(arms.length, p.branches * 4 + Math.ceil(p.branches / 3))
  for (const { points } of arms) {
    const start = points[0],
      tip = points.at(-1)
    assert(stem.some((pt) => pt.distanceTo(start) < 1e-9))
    if (start.y < 0.38) assert(tip.y < start.y)
    if (start.y > 0.79) assert(tip.y > start.y)
  }
  assert.deepEqual(tree, grow(p, 0))
  assert.notDeepEqual(tree.sprays, grow({ ...p, seed: 334 }, 0).sprays)
})
test('Douglas-fir conelets turn down on fixed tips and thin out in winter', () => {
  const [spring, summer, fall, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  for (const tree of [spring, summer, winter]) {
    assert.deepEqual(tree.limbs, fall.limbs)
    assert.deepEqual(tree.sprays, fall.sprays)
    assert(tree.ornaments.length > 0)
    const ends = new Set(tree.limbs.map((l) => l.points.at(-1)))
    for (const cone of tree.ornaments) {
      const ripe = fall.ornaments.find((h) => h.rank === cone.rank)
      assert(ends.has(cone.center))
      assert.deepEqual(cone.center, ripe.center)
      assert.equal(cone.axis.y > 0, tree === spring)
      assert.equal(cone.street, tree === spring ? 'firBud' : 'firCone')
    }
  }
  assert(winter.ornaments.length < fall.ornaments.length)
  assert.equal(grow({ ...p, bloom: 0 }, 0).ornaments.length, 0)
  assert.equal(decoration(byID(id), 'Spring').label, 'Conelets')
})
test('Douglas-fir job exports seasonal cones and keeps their controls independent', () => {
  const job = plan(JSON.parse(readFileSync('Examples/douglas-fir.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'wind')
  const changed = grow({ ...job.plant, accent: '#aabbcc' }, 0)
  const base = grow(defaults(id, 'Autumn'), 0)
  assert(changed.ornaments.length > 5)
  for (const [i, cone] of changed.ornaments.entries()) {
    assert.equal(cone.tint, '#aabbcc')
    assert.equal(cone.radii.x, 1.15 * base.ornaments[i].radii.x)
  }
  const svg = illustration(job.plant)
  assert(svg.includes('<ellipse') && !/NaN|Infinity|undefined/.test(svg))
})
