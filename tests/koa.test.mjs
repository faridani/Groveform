import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { defaults, seasons, byID } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'koa'
const p = defaults(id, 'Winter')
test('Koa reproduces a tall straight bole and spreading crown from its seed', () => {
  const model = grow(p, 0)
  assert.deepEqual(model, grow(p, 0))
  assert.notDeepEqual(model.sprays, grow({ ...p, seed: 419 }, 0).sprays)
  assert.equal(byID(id).texture, 'koa')
  assert.equal(byID(id).evergreen, true)
  assert.equal(byID(id).form.cardSeason, 'Winter')
  assert.equal(byID(id).form.pendant, true)
  const trunk = model.limbs.find((l) => l.role === 'trunk')
  assert(trunk.points.at(-1).y > 0.85)
  for (const point of trunk.points) assert(Math.hypot(point.x, point.z) < 0.03)
  const branches = model.limbs.filter((l) => l.role === 'branch')
  assert(Math.min(...branches.map((l) => l.points[0].y)) > 0.4)
  const crown = model.sprays.map((s) => s.c.y)
  assert(Math.min(...crown) > 0.55 && Math.max(...crown) < 0.97)
})

test('Koa pods follow the winter puffballs at the same crown-edge sites', () => {
  const trees = seasons.map((season) => grow(defaults(id, season), 0))
  const kinds = ['koaBloom', 'koaPod', 'koaPod', 'koaBloom']
  const winter = new Map(trees[3].ornaments.map((h) => [h.rank, h.center]))
  for (const [i, tree] of trees.entries()) {
    assert.deepEqual(tree.limbs, trees[3].limbs)
    assert.deepEqual(tree.sprays, trees[3].sprays)
    assert(tree.ornaments.length > 10)
    const tips = new Set(tree.limbs.map((l) => l.points.at(-1)))
    for (const head of tree.ornaments) {
      assert.equal(head.street, kinds[i])
      assert(tips.has(head.center))
      assert.deepEqual(head.center, winter.get(head.rank))
      if (kinds[i] === 'koaBloom') assert(head.axis.y > 0.4)
      else assert(head.axis.y < -0.85)
    }
  }
  assert(trees[3].ornaments.length > trees[0].ornaments.length)
  assert(trees[1].ornaments.length > trees[2].ornaments.length)
})

test('Koa exports winter flowers with independent size and color', () => {
  const job = plan(JSON.parse(readFileSync('Examples/koa.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.plant.season, byID(id).form.cardSeason)
  assert.equal(job.animation, 'wind')
  const picked = grow({ ...p, bloom: 0 }, 0)
  assert.equal(picked.ornaments.length, 0)
  assert.deepEqual(picked.limbs, grow(p, 0).limbs)
  const tinted = { ...job.plant, bloomsize: 125, accent: '#f2d492' }
  const head = grow(tinted, 0).ornaments[0]
  assert.equal(head.radii.x, 1.25 * grow(job.plant, 0).ornaments[0].radii.x)
  assert.equal(head.tint, tinted.accent)
  const svg = illustration(tinted)
  assert(svg.includes('<ellipse') && !/NaN|Infinity|undefined/.test(svg))
})
