import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { defaults, seasons, byID } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { decoration } from '../src/parameters.js'
import { mangoMesh } from '../src/mango.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'mango'
const p = defaults(id)
test('mango buds, flowers and fruit share terminal twigs on an evergreen crown', () => {
  const [spring, summer, autumn, winter] = seasons.map((season) => grow(defaults(id, season), 0))
  assert(winter.ornaments.length > 0 && summer.ornaments.length > 8)
  assert.equal(autumn.ornaments.length, 0)
  assert.equal(decoration(byID(id), 'Autumn'), null)
  assert.equal(decoration(byID(id), 'Summer').label, 'Mangoes')
  for (const tree of [summer, autumn, winter]) {
    assert.deepEqual(tree.limbs, spring.limbs)
    assert.deepEqual(tree.sprays, spring.sprays)
  }
  for (const h of summer.ornaments) {
    assert.equal(h.street, 'mango')
    const bloom = spring.ornaments.find((a) => a.rank === h.rank)
    assert.equal(bloom.street, 'mangoBloom')
    assert.deepEqual(bloom.center, h.center)
    assert(h.axis.y < 0 && bloom.axis.y > 0)
    assert(summer.limbs.some((l) => l.points.at(-1) === h.center))
  }
  assert(winter.ornaments.every((h) => h.street === 'mangoBud'))
  assert.equal(grow({ ...p, bloom: 0 }, 0).ornaments.length, 0)
})
test('each mango and its stalk share a pivot and shake off ahead of most leaves', () => {
  const job = plan(JSON.parse(readFileSync('Examples/mango.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'shake')
  const model = grow(job.plant)
  const limit = job.plant.shed / 100
  assert(model.ornaments.every((o) => o.rank < limit))
  assert(model.blades.filter((b) => b.rank >= limit).length > model.blades.length * 0.6)
  const h = model.ornaments[0]
  for (const [poly, high] of [
    [true, false],
    [false, false],
    [false, true],
  ]) {
    const points = []
    const buf = {
      get n() {
        return points.length
      },
      point(pt, u, v, col, pivot, rank) {
        assert.equal(pivot, h.center)
        assert.equal(rank, h.rank)
        assert(Number.isFinite(pt.length() + u + v + col.r + col.g + col.b))
        points.push(pt)
      },
      face(i, j, k) {
        const edge = points[i].clone().sub(points[j])
        assert(edge.cross(points[k].clone().sub(points[j])).lengthSq() > 0)
      },
    }
    mangoMesh(buf, p, h, poly, high)
    assert(points.length > 24)
  }
})
test('mango skin uses the selected accent and size in SVG and the crop model', () => {
  const q = { ...p, bloomsize: 155, accent: '#7841ac' }
  assert.notEqual(illustration(q), illustration(p))
  const h = grow(q, 0).ornaments[0]
  assert.equal(h.tint, q.accent)
  assert.equal(h.radii.x, grow(p, 0).ornaments[0].radii.x * 1.55)
})
