import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { decoration } from '../src/parameters.js'
import { drawStreetCrop } from '../src/street-crops.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'river-red-gum'
const p = defaults(id)
const stem = (tree) => tree.limbs.find((l) => l.role === 'trunk').points
const boughs = (tree) => tree.limbs.filter((l) => l.role === 'branch' && l.points.length === 21)

test('River Red Gum develops a leaning bole and sweeping arms with exposed elbows', () => {
  const tree = grow(p, 0)
  const arms = boughs(tree)
  assert.equal(arms.length, p.branches)
  assert.equal(tree.sprays.length, 5 * p.branches)
  assert(arms[0].radius > arms.at(-1).radius * 2)
  assert(arms.some((b) => b.points[12].y < b.points[8].y))
  for (const arm of arms) assert(stem(tree).some((pt) => pt.distanceTo(arm.points[0]) < 1e-9))
  const drift = (tree) => {
    const top = stem(tree).at(-1)
    return Math.hypot(top.x, top.z)
  }
  assert(drift(tree) > drift(grow({ ...p, maturity: 10 }, 0)))
  assert.deepEqual(tree, grow(p, 0))
  assert.notDeepEqual(arms, boughs(grow({ ...p, seed: 772 }, 0)))
  assert.notEqual(byID(id).latin, byID('gum').latin)
})

test('River Red Gum carries narrow hanging leaves through winter and wider juvenile leaves', () => {
  const winter = defaults(id, 'Winter')
  const old = grow({ ...winter, branches: 4 }, 1)
  const young = grow({ ...winter, branches: 4, maturity: 12 }, 1)
  const width = (b) => b.side.length() / b.tip.distanceTo(b.base)
  assert(old.blades.length > 0 && old.blades.every((b) => b.tip.y < b.base.y))
  assert(young.blades.every((b) => width(b) > 0.27))
  assert(old.blades.every((b) => Math.abs(width(b) - byID(id).form.leafWidth) < 1e-8))
})

test('River Red Gum carries seven beaked buds, cream flowers and four-valved gumnuts on fixed sites', () => {
  const [buds, flowers, green, woody] = seasons.map((s) => grow(defaults(id, s), 0))
  assert.equal(decoration(byID(id), 'Winter').label, 'Woody gumnuts')
  assert.equal(buds.ornaments.length, flowers.ornaments.length)
  assert(woody.ornaments.length > 0 && woody.ornaments.length < flowers.ornaments.length)
  for (const tree of [buds, green, woody]) {
    assert.deepEqual(tree.limbs, flowers.limbs)
    assert.deepEqual(tree.sprays, flowers.sprays)
    for (const head of tree.ornaments) {
      const bloom = flowers.ornaments.find((h) => h.rank === head.rank)
      assert.equal(bloom.street, 'gumBlossom')
      assert.deepEqual(head.center, bloom.center)
      assert.deepEqual(head.axis, bloom.axis)
      assert.equal(head.street, tree === buds ? 'gumBud' : 'gumnut')
    }
  }
  const count = (tree) => drawStreetCrop(p, tree.ornaments[0]).match(/<ellipse /g).length
  assert.equal(count(buds), 7 * 4)
  assert.equal(count(woody), 7 * 8)
  assert(count(flowers) > count(woody))
  assert.equal(grow({ ...p, bloom: 0 }, 0).ornaments.length, 0)
})

test('River Red Gum CLI example scales summer stamens and preserves animation', () => {
  const job = plan(JSON.parse(readFileSync('Examples/river-red-gum.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'wind')
  const head = grow({ ...job.plant, accent: '#ffeedd' }, 0).ornaments[0]
  assert.equal(head.tint, '#ffeedd')
  assert.equal(head.radii.x, 1.18 * grow(p, 0).ornaments[0].radii.x)
  const svg = illustration(job.plant)
  assert(svg.includes('<ellipse') && !/undefined|NaN|Infinity/.test(svg))
})
