import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'norway-spruce'
const p = defaults(id)
test('Norway spruce suspends lateral branchlets below mature boughs while the tips turn up', () => {
  const model = grow(p, 0)
  const arms = model.limbs.filter((l) => l.role === 'branch' && l.points.length === 15)
  assert.equal(arms.length, 4 * p.branches + Math.ceil(p.branches / 2))
  const first = arms[0].points
  assert(first.at(-1).y < first[0].y)
  assert(first.at(-1).y > first.at(-2).y)
  const last = arms.at(-1).points
  assert(last.at(-1).y > last[0].y)
  assert(model.sprays.some((s) => s.pendant))
  assert(!grow({ ...p, maturity: 0 }, 0).sprays.some((s) => s.pendant))
  assert.deepEqual(model, grow(p, 0))
  assert.notDeepEqual(model.sprays, grow({ ...p, seed: 682 }, 0).sprays)
})

test('Norway spruce has downward foliage on curtains and upward foliage near the leader', () => {
  const full = grow({ ...p, fullness: 100 })
  const up = full.blades.filter((b) => b.tip.y > b.base.y)
  const down = full.blades.filter((b) => b.tip.y < b.base.y)
  assert(up.length > 100 && down.length > 100)
  assert(down.every((b) => b.base.y < 0.9))
  assert(up.some((b) => b.tip.y > 0.97))
  assert.equal(byID(id).texture, id)
})

test('Norway spruce conelets turn into pendant cones near the top of the same evergreen branches', () => {
  const [spring, summer, fall, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  assert(spring.ornaments.length > 7)
  assert.equal(spring.ornaments.length, fall.ornaments.length)
  assert(winter.ornaments.length < fall.ornaments.length)
  for (const tree of [summer, fall, winter]) {
    assert.deepEqual(tree.limbs, spring.limbs)
    assert.deepEqual(tree.sprays, spring.sprays)
    const tips = new Set(tree.limbs.map((l) => l.points.at(-1)))
    for (const cone of tree.ornaments) {
      const bud = spring.ornaments.find((h) => h.rank === cone.rank)
      assert(tips.has(cone.center))
      assert.deepEqual(cone.center, bud.center)
      assert(bud.axis.y > 0 && cone.axis.y < 0)
      assert.equal(cone.street, 'spruceCone')
      assert(cone.center.y > 0.5 && cone.radii.x > bud.radii.x)
    }
  }
})

test('Norway spruce CLI exports autumn wind and independently adjustable cones', () => {
  const job = plan(JSON.parse(readFileSync('Examples/norway-spruce.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.plant.season, 'Autumn')
  assert.equal(job.animation, 'wind')
  const hidden = grow({ ...job.plant, bloom: 0 }, 0)
  const larger = grow({ ...job.plant, bloomsize: 150, accent: '#be7745' }, 0)
  assert.equal(hidden.ornaments.length, 0)
  assert.deepEqual(hidden.limbs, larger.limbs)
  assert.equal(larger.ornaments[0].tint, '#be7745')
  assert.equal(larger.ornaments[0].radii.x, grow(job.plant, 0).ornaments[0].radii.x * 1.5)
  const svg = illustration(job.plant)
  assert(svg.includes('<ellipse') && !/NaN|undefined|Infinity/.test(svg))
})
