import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'monterey-pine'
const p = defaults(id)

test('Monterey pine extends a mature, wind-swept crown toward a seeded bearing', () => {
  const adult = grow(p, 0)
  const lean = (tree) => {
    const tip = tree.limbs.find((l) => l.role === 'trunk').points.at(-1)
    return Math.hypot(tip.x, tip.z)
  }
  assert(lean(adult) > 0.09)
  assert(lean(grow({ ...p, maturity: 30 }, 0)) < 0.04)
  assert.equal(lean(grow({ ...p, twist: 0 }, 0)), 0)
  assert.deepEqual(adult, grow(p, 0))
  assert.notDeepEqual(adult.sprays, grow({ ...p, seed: 39 }, 0).sprays)
  assert.equal(byID(id).texture, 'triple-needles')
})

test('Monterey pine keeps paired cones on fixed joints through winter', () => {
  const base = grow(p, 0)
  for (const season of seasons) {
    const tree = grow(defaults(id, season), 0)
    assert.deepEqual(tree.limbs, base.limbs)
    assert.deepEqual(tree.sprays, base.sprays)
    assert.deepEqual(
      tree.ornaments.map((h) => h.center),
      base.ornaments.map((h) => h.center),
    )
    const points = new Set(tree.limbs.flatMap((l) => l.points))
    assert(tree.ornaments.length > 10)
    for (let i = 0; i < tree.ornaments.length; i += 2) {
      const left = tree.ornaments[i],
        right = tree.ornaments[i + 1]
      assert.equal(left.street, 'radiataCone')
      assert(points.has(left.center))
      assert.equal(left.center, right.center)
      assert.equal(left.rank, right.rank)
      assert(left.axis.dot(right.axis) < 0.6)
      assert(left.axis.y < 0 && right.axis.y < 0)
    }
  }
})

test('Monterey pine CLI selects autumn wind and scales or hides cones without moving timber', () => {
  const job = plan(JSON.parse(readFileSync('Examples/monterey-pine.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.plant.season, 'Autumn')
  assert.equal(job.animation, 'wind')
  const base = grow(job.plant, 0)
  const larger = grow({ ...job.plant, bloomsize: 140, accent: '#cd9e66' }, 0)
  const bare = grow({ ...job.plant, bloom: 0 }, 0)
  assert.equal(bare.ornaments.length, 0)
  assert.deepEqual(bare.limbs, base.limbs)
  assert.equal(larger.ornaments[0].tint, '#cd9e66')
  assert.equal(larger.ornaments[0].radii.x, base.ornaments[0].radii.x * 1.4)
  const svg = illustration(job.plant)
  assert(svg.includes('<ellipse') && !/NaN|Infinity|undefined/.test(svg))
})
