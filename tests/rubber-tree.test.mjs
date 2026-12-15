import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { decoration } from '../src/parameters.js'
import { drawStreetCrop } from '../src/street-crops.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'rubber-tree'
const p = defaults(id)
const primary = (tree) => tree.limbs.filter((l) => l.role === 'branch' && l.points.length === 17)

test('Rubber Tree sends upright boughs from close tiers along one leader', () => {
  const tree = grow(p, 0)
  const stem = tree.limbs.find((l) => l.role === 'trunk').points
  const arms = primary(tree)
  assert.equal(arms.length, p.branches)
  assert.equal(tree.sprays.length, arms.length * 5 + 1)
  assert.deepEqual(tree, grow(p, 0))
  assert.notDeepEqual(arms, primary(grow({ ...p, seed: 1184 }, 0)))
  for (const [i, arm] of arms.entries()) {
    const at = arm.points[0]
    assert(stem.some((pt) => pt.distanceTo(at) < 1e-9))
    assert(arm.points.at(-1).y > at.y + 0.1)
    if (i === 0) continue
    const gap = at.y - arms[i - 1].points[0].y
    assert(i % 3 === 0 ? gap > 0.085 : gap < 0.014)
  }
  for (const branches of [3, 7, 17, 28]) {
    const varied = grow({ ...p, branches }, 0)
    assert.equal(primary(varied).length, branches)
    assert(varied.sprays.every((s) => Number.isFinite(s.c.y)))
  }
})

test('Hevea lifts drooping spring leaves and sheds them during wintering', () => {
  assert.equal(byID(id).texture, 'hevea')
  const samples = seasons.map((s) => grow({ ...defaults(id, s), branches: 3 }, 1))
  const [spring, summer, autumn, winter] = samples
  for (const tree of samples) assert.deepEqual(tree.limbs, summer.limbs)
  assert(spring.blades.length > 0 && spring.blades.every((b) => b.tip.y < b.base.y))
  assert(summer.blades.some((b) => b.tip.y > b.base.y))
  assert(autumn.blades.length > 0)
  assert.equal(winter.blades.length, 0)
  assert.equal(winter.ornaments.length, 0)
  assert.equal(decoration(byID(id), 'Winter'), null)
})

test('Rubber Tree flowers and three-lobed capsules occupy the same lateral nodes', () => {
  const [spring, green, ripe] = seasons.slice(0, 3).map((s) => grow(defaults(id, s), 0))
  assert(spring.ornaments.length >= green.ornaments.length)
  assert(green.ornaments.length > ripe.ornaments.length)
  assert(ripe.ornaments.length > 5)
  for (const fruit of ripe.ornaments) {
    assert.equal(fruit.street, 'heveaFruit')
    const flower = spring.ornaments.find((f) => f.rank === fruit.rank)
    const immature = green.ornaments.find((f) => f.rank === fruit.rank)
    assert.equal(flower.street, 'heveaBloom')
    assert(flower.axis.y > 0 && fruit.axis.y < 0)
    assert.deepEqual(flower.center, fruit.center)
    assert.deepEqual(immature.center, fruit.center)
    assert.notEqual(immature.tint, fruit.tint)
    // One stalk, three lobes with a ridge each, one cap.
    assert.equal(drawStreetCrop(defaults(id, 'Autumn'), fruit).match(/<ellipse /g).length, 8)
  }
  const noCrop = grow({ ...p, bloom: 0 }, 0)
  assert.equal(noCrop.ornaments.length, 0)
  assert.deepEqual(noCrop.limbs, spring.limbs)
})

test('Rubber Tree CLI example animates the spring flush and scales flower sprays', () => {
  const job = plan(JSON.parse(readFileSync('Examples/rubber-tree.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'wind')
  const tree = grow({ ...job.plant, accent: '#ffeabc' }, 0)
  const base = grow(defaults(id, 'Spring'), 0)
  assert.equal(tree.ornaments.length, base.ornaments.length)
  assert.equal(tree.ornaments[0].radii.x, 1.18 * base.ornaments[0].radii.x)
  assert.equal(tree.ornaments[0].tint, '#ffeabc')
  const svg = illustration(job.plant)
  assert(svg.includes('<ellipse') && !/NaN|undefined|Infinity/.test(svg))
})
