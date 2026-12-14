import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, byID } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { lotusPads } from '../src/herbs.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { illustration } from '../src/illustration.js'
import { decoration } from '../src/parameters.js'

const summer = defaults('lotus')
const petals = (model) => model.blades.filter((b) => b.part !== 'leaf')
const pads = (model) => lotusPads(model.blades)

test('lotus flowers unfurl, set seed and leave the same framework in winter', () => {
  const [spring, open, autumn, winter] = ['Spring', 'Summer', 'Autumn', 'Winter'].map((season) =>
    grow(defaults('lotus', season), 0),
  )
  for (const m of [spring, autumn, winter]) assert.deepEqual(m.limbs, open.limbs)
  const reach = (m) =>
    Math.max(...petals(m).map((b) => Math.hypot(b.tip.x - b.base.x, b.tip.z - b.base.z)))
  assert(reach(open) > reach(spring) * 2)
  assert.equal(spring.ornaments.length, 0)
  assert(open.ornaments.some((b) => b.tint === '#ffb521'))
  assert(autumn.ornaments.some((b) => b.tint === '#482c20'))
  assert.equal(decoration(byID('lotus'), 'Autumn').label, 'Seed heads')
  assert.equal(winter.ornaments.length + winter.blades.length, 0)
  assert.equal(petals(open).length % 20, 0)
  assert.equal(open.ornaments.length, (petals(open).length / 20) * 14)
  const accent = '#aa4598'
  const tinted = grow({ ...defaults('lotus', 'Autumn'), accent }, 0)
  assert(tinted.ornaments.some((b) => b.tint === accent))
  assert(tinted.ornaments.some((b) => b.tint === '#482c20'))
})

test('fullness and health thin whole pads, independently of flower controls', () => {
  const healthy = grow(summer, 0)
  const sick = grow({ ...summer, health: 'Sick' }, 0)
  const bare = grow({ ...summer, bloom: 0 }, 0)
  assert.deepEqual(pads(bare), pads(healthy))
  assert.equal(bare.ornaments.length + petals(bare).length, 0)
  assert(pads(sick).size > 0 && pads(sick).size < pads(healthy).size)
  for (const [rank, points] of pads(sick)) {
    assert.equal(points.length, 48)
    assert(points.every((b) => b.base === points[0].base))
    assert(points[0].tip.y < pads(healthy).get(rank)[0].tip.y)
  }
  const svg = illustration({ ...summer, bloom: 0, style: 'Illustration' })
  assert.equal(svg.match(/data-r=/g).length, pads(healthy).size)
})

test('lotus pads have one shared fall pivot, a closed fan of triangles and a radial margin', () => {
  const p = { ...summer, style: 'Low poly', bloom: 0, variegation: 95, taper: 37 }
  const model = grow(p, 1)
  const plant = createPlant(p, undefined, { model })
  try {
    const g = plant.getObjectByName('Foliage').geometry
    const { fall, normal, position, color } = g.attributes
    const count = 1 + 3 * 48
    assert.equal(position.count, pads(model).size * count)
    assert.equal(g.index.count, pads(model).size * 48 * 5 * 3)
    let first = 0
    for (const [rank, edges] of pads(model)) {
      const { base } = edges[0]
      assert(model.limbs.some((l) => l.points.at(-1).distanceTo(base) < 1e-8))
      assert(normal.getY(first) > 0)
      for (let i = first; i < first + count; i++) {
        assert.equal(fall.getW(i), Math.fround(rank))
        assert.equal(fall.getX(i), Math.fround(base.x))
        assert.equal(fall.getY(i), Math.fround(base.y))
        assert.equal(fall.getZ(i), Math.fround(base.z))
      }
      assert(color.getX(first + count - 1) > color.getX(first + 2))
      first += count
    }
  } finally {
    disposePlant(plant)
  }
})
