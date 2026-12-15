import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow, hasShedParts } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'red-maple'
const p = defaults(id)
test('Red maple has paired boughs on alternating trunk nodes', () => {
  const tree = grow(p, 0)
  assert.deepEqual(tree, grow(p, 0))
  assert.notDeepEqual(tree.sprays, grow({ ...p, seed: 436 }, 0).sprays)
  const arms = tree.limbs.filter((l) => l.role === 'branch' && l.points.length === 13)
  assert.equal(arms.length, p.branches)
  for (let i = 1; i < arms.length; i += 2) {
    const a = arms[i - 1].points,
      b = arms[i].points
    assert(a[0].equals(b[0]))
    const dir = (pts) => pts.at(-1).clone().sub(pts[0]).setY(0).normalize()
    assert(dir(a).dot(dir(b)) < -0.75)
  }
})

test('Red maple leaves face opposite ways and successive pairs turn a quarter turn', () => {
  for (const detail of [1, 2]) {
    const tree = grow({ ...p, branches: 3, fullness: 100 }, detail)
    const direction = (leaf) => leaf.tip.clone().sub(leaf.base).setY(0).normalize()
    for (let i = 0; i < tree.blades.length; i += detail === 1 ? 10 : 16) {
      const [a, b, c] = tree.blades.slice(i, i + 3)
      assert(a.base.equals(b.base))
      assert(!a.base.equals(c.base))
      assert(direction(a).dot(direction(b)) < -0.999)
      assert(Math.abs(direction(a).dot(direction(c))) < 1e-8)
    }
  }
})

test('Red maple flowers set paired samaras before autumn leaf drop', () => {
  const [spring, summer, fall, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  assert(spring.ornaments.length > summer.ornaments.length)
  assert(spring.ornaments.every((h) => h.street === 'redMapleBloom'))
  const flowers = new Map(spring.ornaments.map((h) => [h.rank, h.center]))
  assert(summer.ornaments.length > 10)
  const tips = new Set(summer.limbs.map((l) => l.points.at(-1)))
  for (const h of summer.ornaments) {
    assert.equal(h.street, 'redMaplePair')
    assert(tips.has(h.center))
    assert.deepEqual(h.center, flowers.get(h.rank))
  }
  for (const tree of [summer, fall, winter]) {
    assert.deepEqual(tree.limbs, spring.limbs)
    assert.deepEqual(tree.sprays, spring.sprays)
  }
  assert.equal(fall.ornaments.length + winter.ornaments.length, 0)
  assert(!hasShedParts(defaults(id, 'Winter')))
  assert.notEqual(byID(id).latin, byID('maple').latin)
})

test('Red maple Shake job releases samaras and supports recoloring and thinning them', () => {
  const job = plan(JSON.parse(readFileSync('Examples/red-maple.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'shake')
  assert(job.plant.litter && job.plant.windOn)
  const scaled = grow({ ...job.plant, bloomsize: 140, accent: '#ee9944' }, 0)
  const base = grow(job.plant, 0)
  for (const [i, pair] of scaled.ornaments.entries()) {
    assert.equal(pair.tint, '#ee9944')
    assert.equal(pair.radii.x, base.ornaments[i].radii.x * 1.4)
    assert(pair.rank < job.plant.shed / 100)
  }
  assert.equal(grow({ ...p, bloom: 0 }, 0).ornaments.length, 0)
  const svg = illustration(p)
  assert(svg.includes('<ellipse') && !/NaN|Infinity|undefined/.test(svg))
})
