import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { decoration } from '../src/parameters.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'black-spruce'
const p = defaults(id)
const arms = (tree) => tree.limbs.filter((l) => l.role === 'branch' && l.points.length === 13)
const top = (tree) => tree.limbs.filter((l) => l.role === 'branch' && l.points.length === 9)

test('Black Spruce forms hanging whorls with rising tips beneath a separate club-shaped crown', () => {
  const tree = grow(p, 0)
  const boughs = arms(tree)
  assert(boughs.length >= 3 * p.branches && boughs.length <= 5 * p.branches)
  const stem = tree.limbs.find((l) => l.role === 'trunk').points
  for (const { points } of boughs) {
    assert(stem.some((x) => x.distanceTo(points[0]) < 1e-9))
    assert(points[6].y < points[0].y)
    assert(points.at(-1).y > points[6].y)
  }
  assert.equal(top(tree).length, 15)
  assert(top(tree).every((l) => l.points[0].y > 0.85))
  assert.equal(tree.sprays.length, 3 * boughs.length + 16)
  assert.deepEqual(tree, grow(p, 0))
  assert.notDeepEqual(arms(tree), arms(grow({ ...p, seed: 4056 }, 0)))
  assert.equal(byID(id).texture, id)
})

test('Black Spruce retains older cones next to upright purple conelets and keeps its needles in winter', () => {
  const [spring, summer, fall, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  const old = spring.ornaments.filter((h) => h.street === 'blackSpruceCone')
  const buds = spring.ornaments.filter((h) => h.street === 'blackSpruceBud')
  assert(buds.length > 0 && old.length > 0)
  assert(buds.every((h) => h.axis.y > 0))
  assert(old.every((h) => h.axis.y < 0))
  for (const tree of [summer, fall, winter]) {
    assert.deepEqual(tree.limbs, spring.limbs)
    assert.deepEqual(tree.sprays, spring.sprays)
    assert.equal(tree.ornaments.length, spring.ornaments.length)
    const sites = new Set(top(tree).flatMap((l) => l.points))
    for (const head of tree.ornaments) {
      assert(sites.has(head.center))
      assert(head.axis.y < 0)
      const initial = spring.ornaments.find((h) => h.rank === head.rank)
      assert.deepEqual(head.center, initial.center)
      if (old.includes(initial)) assert.deepEqual(head, initial)
      else assert.notEqual(head.tint, initial.tint)
    }
  }
  assert.equal(decoration(byID(id), 'Winter').label, 'Retained cones')
  assert(grow(defaults(id, 'Winter'), 1).blades.length > 0)
  assert.equal(grow({ ...p, bloom: 0 }, 0).ornaments.length, 0)
})

test('Black Spruce job animates the spring crown with a controllable crop', () => {
  const job = plan(JSON.parse(readFileSync('Examples/black-spruce.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'wind')
  const tree = grow({ ...job.plant, accent: '#c84989' }, 0)
  const base = grow(defaults(id, 'Spring'), 0)
  assert.deepEqual(tree.limbs, base.limbs)
  assert.equal(tree.ornaments.length, base.ornaments.length)
  for (const [i, h] of tree.ornaments.entries()) {
    assert.equal(h.radii.x, 1.22 * base.ornaments[i].radii.x)
    assert.equal(h.tint, '#c84989')
  }
  const svg = illustration(job.plant)
  assert(svg.includes('<ellipse') && !/NaN|undefined|Infinity/.test(svg))
})
