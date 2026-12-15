import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { defaults, seasons, byID, leafAmount } from '../src/catalog.js'
import { grow, hasShedParts } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'narra'
const p = defaults(id)
test('Narra reproduces its umbrella crown and plank buttresses from its seed', () => {
  const model = grow(p, 0)
  assert.deepEqual(model, grow(p, 0))
  assert.notDeepEqual(model.sprays, grow({ ...p, seed: 419 }, 0).sprays)
  assert.equal(byID(id).texture, 'narra')
  assert.equal(byID(id).form.cardSeason, 'Spring')
  const fins = model.limbs.filter((l) => l.role === 'root' && l.end === 0.0011)
  assert.equal(fins.length, 6)
  for (const fin of fins) {
    const foot = fin.points.at(-1)
    assert(foot.y < 0.01)
    assert(Math.hypot(foot.x, foot.z) > byID(id).radius * 2)
    assert(fin.points[0].y > foot.y + 0.05)
  }
  const young = grow({ ...p, maturity: 15 }, 0)
  const reach = (m) =>
    Math.max(
      ...m.limbs
        .filter((l) => l.role === 'root' && l.end === 0.0011)
        .map((l) => Math.hypot(l.points.at(-1).x, l.points.at(-1).z)),
    )
  assert(reach(model) > reach(young))
  const top = Math.max(...model.sprays.map((s) => s.c.y + s.ry))
  const width = Math.max(...model.sprays.map((s) => Math.hypot(s.c.x, s.c.z) + s.rx))
  assert(top > 0.9 && width > 0.55)
})

test('Narra panicles become winged disc pods at the same twig sites', () => {
  const trees = seasons.map((season) => grow(defaults(id, season), 0))
  for (const [i, tree] of trees.entries()) {
    const earlier = trees[Math.max(0, i - 1)]
    const sites = new Map(earlier.ornaments.map((h) => [h.rank, h.center]))
    assert.deepEqual(tree.limbs, earlier.limbs)
    assert.deepEqual(tree.sprays, earlier.sprays)
    assert(tree.ornaments.length > 5)
    const tips = new Set(tree.limbs.map((l) => l.points.at(-1)))
    for (const head of tree.ornaments) {
      assert.equal(head.street, i === 0 ? 'narraBloom' : 'narraPod')
      assert(tips.has(head.center))
      assert.deepEqual(head.center, sites.get(head.rank))
      if (i === 0) assert(head.axis.y > 0.4)
      else assert(head.axis.y < -0.8)
    }
  }
  assert(trees[3].ornaments.length < trees[2].ornaments.length)
  // Spring bloom follows the dry-season leaf drop, so the yellow
  // panicles stand over a thinner canopy than summer carries.
  assert(leafAmount(defaults(id, 'Spring')) < leafAmount(defaults(id, 'Summer')) * 0.6)
})

test('Narra can shake off its last disc pods on bare winter wood', () => {
  const winter = defaults(id, 'Winter')
  const model = grow(winter)
  assert.equal(model.blades.length, 0)
  assert(hasShedParts(winter))
  const job = { species: id, season: 'winter', animation: 'shake' }
  assert.equal(plan(job).animation, 'shake')
  for (const options of [{ bloom: 0 }, { fullness: 0 }, { loss: 0.8 }]) {
    assert(!hasShedParts({ ...winter, ...options }))
  }
  assert.throws(() => plan({ ...job, bloom: 0 }))
})

test('Narra exports spring panicles with independent size and color', () => {
  const job = plan(JSON.parse(readFileSync('Examples/narra.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.plant.season, 'Spring')
  assert.equal(job.animation, 'wind')
  const tinted = { ...job.plant, bloomsize: 125, accent: '#ff9bbe' }
  const head = grow(tinted, 0).ornaments[0]
  assert.equal(head.radii.x, 1.25 * grow(job.plant, 0).ornaments[0].radii.x)
  assert.equal(head.tint, tinted.accent)
  const svg = illustration(tinted)
  assert(svg.includes('<ellipse') && !/NaN|Infinity|undefined/.test(svg))
})
