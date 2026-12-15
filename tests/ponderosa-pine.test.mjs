import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Color } from 'three'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { decoration } from '../src/parameters.js'
import { ponderosaBark } from '../src/ponderosa-pine.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'ponderosa-pine'
const p = defaults(id)
const boughs = ({ limbs }) => limbs.filter((l) => l.role === 'branch' && l.points.length === 15)

test('Ponderosa Pine clears its lower trunk, lightens and keeps four tufts per bough', () => {
  const old = grow(p, 0)
  const young = grow({ ...p, maturity: 12 }, 0)
  const arms = boughs(old)
  assert(arms.length >= 3 * p.branches && arms.length <= 5 * p.branches)
  assert.equal(old.sprays.length, 4 * arms.length + 1)
  assert(arms[0].points[0].y > 0.35)
  assert(boughs(young)[0].points[0].y < 0.2)
  const stem = old.limbs.find((l) => l.role === 'trunk').points
  assert(arms.every((b) => stem.some((at) => at.distanceTo(b.points[0]) < 1e-9)))
  const color = new Color(p.bark)
  assert(ponderosaBark(color.clone(), 12, true).r < 0.25 * color.r)
  assert(ponderosaBark(color.clone(), 100, true).equals(color))
  assert(ponderosaBark(color.clone(), 100, false).r < 0.5 * color.r)
  assert.equal(byID(id).texture, 'triple-needles')
  assert.deepEqual(old, grow(p, 0))
  assert.notDeepEqual(arms, boughs(grow({ ...p, seed: 341 }, 0)))
})

test('Ponderosa pollen sits on shoots and suspended seed cones persist into winter', () => {
  const [spring, summer, fall, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  assert.equal(decoration(byID(id), 'Spring').label, 'Pollen cones')
  for (const tree of [spring, summer, fall, winter]) {
    assert.deepEqual(tree.limbs, fall.limbs)
    assert.deepEqual(tree.sprays, fall.sprays)
    assert(tree.ornaments.length > 0)
    const shoots = tree.limbs.filter((l) => l.points.length === 4)
    for (const cone of tree.ornaments) {
      if (tree === spring) {
        assert.equal(cone.street, 'pinePollen')
        assert(cone.axis.y > 0)
        assert(shoots.some((s) => s.points[2] === cone.center))
      } else {
        assert.equal(cone.street, 'ponderosaCone')
        assert(cone.axis.y < 0)
        assert(boughs(tree).some((b) => b.points.at(-1) === cone.center))
        assert.deepEqual(cone.center, fall.ornaments.find((c) => c.rank === cone.rank).center)
      }
    }
  }
  assert.notEqual(summer.ornaments[0].tint, fall.ornaments[0].tint)
  assert(winter.ornaments.length < fall.ornaments.length)
  const bare = grow({ ...p, bloom: 0 }, 0)
  assert.equal(bare.ornaments.length, 0)
  assert.deepEqual(bare.limbs, fall.limbs)
})

test('Ponderosa Pine job preserves wind, cone size and color in autumn', () => {
  const job = plan(JSON.parse(readFileSync('Examples/ponderosa-pine.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'wind')
  const changed = grow({ ...job.plant, accent: '#bc5611' }, 0)
  const base = grow(defaults(id, 'Autumn'), 0)
  assert(changed.ornaments.length > 5)
  for (const [i, cone] of changed.ornaments.entries()) {
    assert.equal(cone.tint, '#bc5611')
    assert(Math.abs(cone.radii.x - 1.12 * base.ornaments[i].radii.x) < 1e-9)
  }
  const svg = illustration(job.plant)
  assert(svg.includes('<ellipse') && !/NaN|undefined|Infinity/.test(svg))
})
