import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, hasClusters, seasons } from '../src/catalog.js'
import { grow, hasShedParts } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { decoration } from '../src/parameters.js'
import { streetCropMesh } from '../src/street-crops.js'
import { plan } from '../tools/job.mjs'

const stages = {
  'london-plane': ['pair', 'pair', 'pair', 'pair'],
  pohutukawa: ['bud', 'brush', 'capsule', null],
  'brisbane-box': ['star', 'star', 'capsule', 'capsule'],
  magnolia: ['cup', 'cup', 'cone', null],
}

for (const [id, kinds] of Object.entries(stages)) {
  test(id + ' preserves its branches as the crop develops at attached sites', () => {
    const tree = byID(id)
    assert.equal(tree.group, 'Trees')
    assert(hasClusters(tree))
    const { plant, target } = plan(JSON.parse(readFileSync('Examples/' + id + '.json', 'utf8')), {})
    assert.equal(plant.id, id)
    assert.equal(target, 'both')
    const p = defaults(id)
    const summer = grow(p, 0)
    const sites = new Map(summer.ornaments.map((head) => [head.rank, head.center]))
    assert(sites.size > 10)
    for (const [i, season] of seasons.entries()) {
      const model = grow(defaults(id, season), 0)
      assert.deepEqual(model.limbs, summer.limbs)
      assert.deepEqual(model.sprays, summer.sprays)
      const descriptor = decoration(tree, season)
      assert.equal(Boolean(descriptor), Boolean(kinds[i]))
      assert.equal(model.ornaments.length > 0, Boolean(kinds[i]))
      const tips = new Set(model.limbs.map((l) => l.points.at(-1)))
      for (const head of model.ornaments) {
        assert(tips.has(head.center))
        assert.equal(head.street, kinds[i])
        assert.equal(head.tint, descriptor.color)
        if (sites.has(head.rank)) assert.deepEqual(head.center, sites.get(head.rank))
      }
      if (kinds[i]) assert(illustration(defaults(id, season)).includes('<ellipse'))
    }
    assert.equal(grow({ ...p, bloom: 0 }, 0).ornaments.length, 0)
    const sparse = grow({ ...p, bloom: 55, bloomsize: 150, accent: '#ab3456' }, 0)
    assert(sparse.ornaments.length > 0 && sparse.ornaments.length < sites.size)
    for (const head of sparse.ornaments) {
      const old = summer.ornaments.find((h) => h.rank === head.rank)
      assert.deepEqual(head.center, old.center)
      assert.equal(head.radii.x, old.radii.x * 1.5)
      assert.equal(head.tint, '#ab3456')
    }
  })
}

test('every part of a flower or seed cluster shares a release point and participates in a face', () => {
  for (const id of Object.keys(stages))
    for (const season of seasons) {
      const p = defaults(id, season)
      const head = grow(p, 0).ornaments[0]
      if (!head) continue
      for (const [poly, high] of [
        [true, false],
        [false, false],
        [false, true],
      ]) {
        const used = new Set()
        const buffer = {
          n: 0,
          point(vertex, u, v, color, pivot, rank) {
            this.n++
            assert.equal(pivot, head.center)
            assert.equal(rank, head.rank)
            assert(Number.isFinite(vertex.length() + u + v + color.r + color.g + color.b))
          },
          face(a, b, c) {
            assert(a !== b && b !== c && a !== c)
            for (const index of [a, b, c]) {
              assert(index >= 0 && index < this.n)
              used.add(index)
            }
          },
        }
        streetCropMesh(buffer, p, head, poly, high)
        assert(buffer.n > 0)
        assert.equal(used.size, buffer.n)
      }
    }
})

test('a leafless London plane can shed its retained winter seed balls exactly once', () => {
  const p = defaults('london-plane', 'Winter')
  const model = grow(p)
  assert.equal(model.blades.length, 0)
  assert(hasShedParts(p))
  assert(!hasShedParts({ ...p, bloom: 0 }))
  assert(!hasShedParts({ ...p, fullness: 0 }))
  assert(
    !hasShedParts({ ...p, loss: Math.max(...model.ornaments.map((o) => Math.fround(o.rank))) + 0.01 }),
  )
})
