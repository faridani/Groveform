import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { streetCropMesh } from '../src/street-crops.js'
import { plan } from '../tools/job.mjs'

const id = 'ohia-lehua'
const p = defaults(id, 'Spring')

test('ʻŌhiʻa lehua keeps a reproducible evergreen crown while the crop changes at shoot tips', () => {
  const [spring, summer, autumn, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  assert.deepEqual(spring, grow(p, 0))
  assert.notDeepEqual(spring.sprays, grow({ ...p, seed: 2142 }, 0).sprays)
  assert.equal(byID(id).evergreen, true)
  assert.equal(byID(id).texture, 'ohia')
  const kinds = ['lehua', 'lehua', 'ohiaCapsule', 'lehua']
  for (const [i, tree] of [spring, summer, autumn, winter].entries()) {
    assert.deepEqual(tree.limbs, spring.limbs)
    assert.deepEqual(tree.sprays, spring.sprays)
    assert(tree.ornaments.length > 10)
    assert(tree.ornaments.every((h) => h.street === kinds[i]))
    const tips = new Set(tree.limbs.map((l) => l.points.at(-1)))
    for (const h of tree.ornaments) {
      assert(tips.has(h.center))
      assert(h.axis.y > 0.5)
    }
  }
  // Flowering peaks in spring, thins through summer and returns
  // sparsely in winter; autumn capsules are smaller than the pompoms.
  assert(spring.ornaments.length > summer.ornaments.length)
  assert(summer.ornaments.length > winter.ornaments.length)
  const capsule = Math.max(...autumn.ornaments.map((h) => h.radii.x))
  const pompom = Math.min(...spring.ornaments.map((h) => h.radii.x))
  assert(capsule < pompom)
  assert(grow(defaults(id, 'Winter')).blades.length > 0)
})

test('ʻŌhiʻa lehua is upright and small-leaved beside its pōhutukawa relative', () => {
  const ohia = byID(id)
  const pohutukawa = byID('pohutukawa')
  assert(ohia.width < pohutukawa.width)
  assert(ohia.leaf < pohutukawa.leaf)
  const reach = (tree) =>
    Math.max(...tree.sprays.map((s) => Math.hypot(s.c.x, s.c.z) + s.rx))
  assert(reach(grow(p, 0)) < reach(grow(defaults('pohutukawa'), 0)))
  assert.equal(grow(defaults('pohutukawa', 'Winter'), 0).ornaments.length, 0)
  assert(grow(defaults(id, 'Winter'), 0).ornaments.length > 0)
})

test('Lehua pompoms and capsules mesh cleanly at every detail level', () => {
  for (const season of ['Spring', 'Autumn']) {
    const plant = defaults(id, season)
    const head = grow(plant, 0).ornaments[0]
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
      streetCropMesh(buffer, plant, head, poly, high)
      assert(buffer.n > 0)
      assert.equal(used.size, buffer.n)
    }
  }
})

test('ʻŌhiʻa lehua spring example exports wind and respects crop controls', () => {
  const job = plan(JSON.parse(readFileSync('Examples/ohia-lehua.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.plant.season, 'Spring')
  assert.equal(job.animation, 'wind')
  const flowers = grow(p, 0).ornaments
  assert.equal(grow({ ...p, bloom: 0 }, 0).ornaments.length, 0)
  const yellow = grow({ ...p, bloomsize: 120, accent: '#f2b705' }, 0)
  assert.deepEqual(yellow.limbs, grow(p, 0).limbs)
  for (const [i, h] of yellow.ornaments.entries()) {
    assert.equal(h.tint, '#f2b705')
    assert.equal(h.radii.x, flowers[i].radii.x * 1.2)
  }
  const svg = illustration(p)
  assert(svg.includes('<ellipse') && !/NaN|Infinity|undefined/.test(svg))
})
