import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, leafAmount, seasons } from '../src/catalog.js'
import { grow, hasShedParts } from '../src/grow.js'
import { beechNutFaces } from '../src/european-beech.js'
import { drawStreetCrop } from '../src/street-crops.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'european-beech'
const p = defaults(id)

test('European Beech carries low boughs and a narrower top on a smooth bole', () => {
  const tree = grow(p, 0)
  const stem = tree.limbs.find((l) => l.role === 'trunk').points
  const arms = tree.limbs.filter((l) => l.role === 'branch' && l.points.length === 17)
  assert.equal(arms.length, p.branches)
  assert(arms[0].points[0].y < 0.2)
  for (const { points } of arms) assert(stem.some((v) => v.distanceTo(points[0]) < 1e-9))
  const span = (arm) => arm.points.at(-1).clone().sub(arm.points[0]).setY(0).length()
  assert(span(arms.at(-1)) < 0.5 * span(arms[0]))
  assert.equal(tree.sprays.length, p.branches * 4)
  assert.equal(byID(id).texture, 'beech')
  assert.deepEqual(tree, grow(p, 0))
  assert.notDeepEqual(tree.limbs, grow({ ...p, seed: 2239 }, 0).limbs)
})

test('Young beeches retain dry winter foliage that can shake free', () => {
  const winter = defaults(id, 'Winter')
  const young = { ...winter, maturity: 20 }
  const tree = grow(young, 1)
  assert(tree.blades.length > 0)
  assert.equal(tree.ornaments.length, 0)
  assert(leafAmount(young) > leafAmount({ ...winter, maturity: 60 }))
  assert(hasShedParts(young))
  assert(!hasShedParts(winter))
  assert.equal(grow(winter, 1).blades.length, 0)
  assert.equal(leafAmount({ ...defaults('almond', 'Winter'), maturity: 20 }), 0)
  assert.deepEqual(tree.limbs, grow({ ...young, season: 'Summer' }, 1).limbs)
})

test('European Beech flowers give way to bristled husks and paired three-sided nuts', () => {
  const [flowers, burrs, nuts, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  assert(nuts.ornaments.length > 5)
  assert.equal(winter.ornaments.length, 0)
  for (const tree of [flowers, burrs, winter]) assert.deepEqual(tree.limbs, nuts.limbs)
  for (const head of nuts.ornaments) {
    const flower = flowers.ornaments.find((o) => o.rank === head.rank)
    const burr = burrs.ornaments.find((o) => o.rank === head.rank)
    assert.equal(flower.street, 'beechFlower')
    assert.equal(burr.street, 'beechBurr')
    assert.deepEqual(head.center, flower.center)
    assert.deepEqual(head.center, burr.center)
    let faces = 0
    beechNutFaces(head, (a, b, c) => {
      const area = b.clone().sub(a).cross(c.clone().sub(a)).length()
      assert(Number.isFinite(area) && area > 1e-10)
      faces++
    })
    assert.equal(faces, 12)
    assert.equal(drawStreetCrop(p, head).match(/<polygon /g).length, 12)
  }
})

test('European Beech job preserves wind and adjustable autumn husks', () => {
  const job = plan(JSON.parse(readFileSync('Examples/european-beech.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'wind')
  const tree = grow({ ...job.plant, accent: '#aa7744' }, 0)
  const base = grow(defaults(id, 'Autumn'), 0)
  assert.equal(tree.ornaments[0].radii.x, base.ornaments[0].radii.x * 1.12)
  assert.equal(tree.ornaments[0].tint, '#aa7744')
  const svg = illustration(job.plant)
  assert(svg.includes('<polygon') && !/NaN|undefined|Infinity/.test(svg))
})
