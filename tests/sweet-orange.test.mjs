import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { orangeMesh } from '../src/sweet-orange.js'
import { plan } from '../tools/job.mjs'

const id = 'sweet-orange'
const p = defaults(id, 'Winter')

test('Sweet orange keeps a reproducible evergreen canopy while fruit grows at blossom sites', () => {
  const [spring, summer, autumn, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  assert.deepEqual(winter, grow(p, 0))
  assert.notDeepEqual(winter.sprays, grow({ ...p, seed: 2142 }, 0).sprays)
  assert.equal(byID(id).texture, 'sweet-orange')
  assert(spring.ornaments.length > summer.ornaments.length)
  const flowers = new Map(spring.ornaments.map((h) => [h.rank, h.center]))
  assert(spring.ornaments.every((h) => h.street === 'orangeBloom'))
  for (const tree of [summer, autumn, winter]) {
    assert.deepEqual(tree.limbs, spring.limbs)
    assert.deepEqual(tree.sprays, spring.sprays)
    assert.equal(tree.ornaments.length, winter.ornaments.length)
    const tips = new Set(tree.limbs.map((l) => l.points.at(-1)))
    for (const h of tree.ornaments) {
      assert.equal(h.street, 'orange')
      assert(h.axis.y < -0.9)
      assert(tips.has(h.center))
      assert.deepEqual(h.center, flowers.get(h.rank))
    }
  }
  assert(winter.ornaments.length > 10)
  for (const [i, fruit] of winter.ornaments.entries()) {
    assert(fruit.radii.x > autumn.ornaments[i].radii.x)
    assert(autumn.ornaments[i].radii.x > summer.ornaments[i].radii.x)
  }
})

test('Navel oranges have a closed rind and an indented blossom end at every detail level', () => {
  const fruit = grow(p, 0).ornaments[0]
  for (const [low, high] of [
    [true, false],
    [false, false],
    [false, true],
  ]) {
    const points = [],
      edges = new Map()
    const buffer = {
      get n() {
        return points.length
      },
      point(pt, u, v, color, pivot, rank) {
        assert.equal(rank, fruit.rank)
        points.push(pt)
      },
      face(a, b, c) {
        for (const [i, j] of [
          [a, b],
          [b, c],
          [c, a],
        ]) {
          const key = [Math.min(i, j), Math.max(i, j)].join('-')
          edges.set(key, 1 + (edges.get(key) ?? 0))
        }
      },
    }
    orangeMesh(buffer, p, fruit, low, high)
    assert.deepEqual(points[0], fruit.center)
    const height = points.map((pt) => pt.clone().sub(fruit.center).dot(fruit.axis))
    assert(Math.max(...height) - height.at(-1) > fruit.radii.x * 0.09)
    assert([...edges.values()].every((n) => n === 2))
  }
})

test('Sweet orange winter harvest exports a Shake clip and respects crop controls', () => {
  const job = plan(JSON.parse(readFileSync('Examples/sweet-orange.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.plant.season, byID(id).form.cardSeason)
  assert.equal(job.animation, 'shake')
  assert(job.plant.litter)
  const fruit = grow(p, 0).ornaments
  const picked = grow({ ...p, bloom: 0 }, 0)
  assert.equal(picked.ornaments.length, 0)
  const large = grow({ ...p, bloomsize: 120, accent: '#ea7431' }, 0)
  assert.deepEqual(large.limbs, picked.limbs)
  for (const [i, h] of large.ornaments.entries()) {
    assert.equal(h.tint, '#ea7431')
    assert.equal(h.radii.x, fruit[i].radii.x * 1.2)
    assert(h.rank < job.plant.shed / 100)
  }
  const svg = illustration(p)
  assert(svg.includes('#51742b') && !/NaN|Infinity|undefined/.test(svg))
})
