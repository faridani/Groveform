import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { plan } from '../tools/job.mjs'
import { illustration } from '../src/illustration.js'

const id = 'lodgepole-pine'
const p = defaults(id, 'Summer')
const branches = (tree) => tree.limbs.filter((l) => l.role === 'branch' && l.points.length === 15)
test('Lodgepole Pine sheds its lower whorls as the pole grows', () => {
  const tree = grow(p, 0)
  assert.equal(byID(id).latin, 'Pinus contorta')
  assert(byID(id).evergreen)
  assert.deepEqual(tree, grow(p, 0))
  assert.notDeepEqual(tree.limbs, grow({ ...p, seed: 418 }, 0).limbs)
  const stem = tree.limbs.find((l) => l.role === 'trunk').points
  assert.equal(stem.length, 161)
  const arms = branches(tree)
  assert(arms.length >= p.branches * 4 && arms.length <= p.branches * 6)
  assert(arms.every((l) => stem.includes(l.points[0]) && l.points[0].y > 0.34))
  const juvenile = grow({ ...p, maturity: 10 }, 0)
  assert(branches(juvenile)[0].points[0].y < 0.15)
  assert.equal(tree.sprays.length, 5 * arms.length + 1)
})

test('Short Lodgepole Pine needles spiral around shoots and shed in attached pairs', () => {
  const opts = { ...p, branches: 4 }
  const base = grow(opts, 1)
  const fine = grow(opts, 2)
  const tight = grow({ ...opts, clusterspread: 45 }, 1)
  assert.deepEqual(base.limbs, fine.limbs)
  assert.deepEqual(base.ornaments, fine.ornaments)
  assert.deepEqual(base.limbs, tight.limbs)
  assert.equal(base.blades.length, tight.blades.length)
  const nodes = new Set(base.limbs.flatMap((l) => l.points))
  assert(base.blades.length > 200)
  assert(fine.blades.length > base.blades.length)
  for (let i = 0; i < base.blades.length; i += 2) {
    const a = base.blades[i],
      b = base.blades[i + 1]
    assert(nodes.has(a.base))
    assert.equal(a.base, b.base)
    assert.equal(a.rank, b.rank)
    assert(a.tip.distanceTo(b.tip) > 0.0001)
    const other = tight.blades[i]
    assert(a.tip.distanceTo(other.tip) > 0.0001)
    assert(Math.abs(a.tip.distanceTo(a.base) - other.tip.distanceTo(other.base)) < 1e-9)
  }
  const detailed = new Set(fine.blades.map((b) => b.rank))
  for (const b of base.blades) assert(detailed.has(b.rank))
})

test('Lodgepole Pine retains mature seed cones on older wood under the new crops', () => {
  const [spring, summer, fall, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  assert(spring.ornaments.some((o) => o.street === 'pinePollen' && o.axis.y > 0))
  assert(summer.ornaments.some((o) => o.street === 'lodgepoleBud' && o.axis.y > 0))
  assert(winter.ornaments.length > 0)
  const retained = (tree) =>
    tree.ornaments
      .filter((o) => o.street === 'lodgepoleCone')
      .map(({ center, rank }) => ({ center, rank }))
  for (const tree of [spring, summer, fall]) {
    assert.deepEqual(tree.limbs, winter.limbs)
    assert.deepEqual(retained(tree), retained(winter))
  }
  for (const o of winter.ornaments) {
    assert(o.axis.y < 0)
    assert(branches(winter).some((l) => l.points[6] === o.center))
  }
  assert(grow(defaults(id, 'Winter'), 1).blades.length > 0)
  assert.equal(grow({ ...p, bloom: 0 }, 0).ornaments.length, 0)
})

test('Lodgepole Pine summer job exports wind, tinted conelets and a valid illustration', () => {
  const job = plan(JSON.parse(readFileSync('Examples/lodgepole-pine.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'wind')
  const tinted = grow({ ...job.plant, accent: '#8c3324' }, 0)
  assert(tinted.ornaments.every((o) => o.tint === '#8c3324'))
  const svg = illustration(job.plant)
  assert(svg.includes('<ellipse') && !/NaN|Infinity|undefined/.test(svg))
})
