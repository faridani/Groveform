import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byID, defaults } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { decoration } from '../src/parameters.js'

const spring = defaults('wisteria', 'Spring')
function racemes(plant) {
  const clusters = new Map()
  for (const axis of plant.blades) {
    if (axis.part === 'leaf') continue
    assert(!clusters.has(axis.rank))
    clusters.set(axis.rank, { axis, flowers: [] })
  }
  for (const flower of plant.ornaments) {
    const cluster = clusters.get(flower.rank)
    assert(cluster, 'Each floret needs a supporting stalk')
    cluster.flowers.push(flower)
  }
  return clusters
}

test('wisteria has a braided trunk and pendant spring flowers that thin through summer', () => {
  const plant = grow(spring, 0)
  const summer = grow(defaults('wisteria'), 0)
  const autumn = grow(defaults('wisteria', 'Autumn'), 0)
  const winter = grow(defaults('wisteria', 'Winter'), 0)
  assert.equal(decoration(byID('wisteria'), 'Spring').seasonText, 'Spring and summer')
  assert(plant.ornaments.length > summer.ornaments.length && summer.ornaments.length > 0)
  for (const season of [summer, autumn, winter]) assert.deepEqual(season.limbs, plant.limbs)
  for (const season of [autumn, winter]) {
    assert.equal(season.ornaments.length, 0)
    assert.equal(season.blades.length, 0)
  }
  const vines = plant.limbs.filter((limb) => limb.points[0].y === 0 && limb.role === 'branch')
  assert.equal(vines.length, 3)
  assert(vines.every((vine) => vine.points.at(-1).y > 0.6))
  const clusters = racemes(plant)
  assert(clusters.size > spring.branches)
  for (const { axis, flowers } of clusters.values()) {
    assert(plant.limbs.some((l) => l.points.some((pt) => pt.distanceTo(axis.base) < 1e-8)))
    assert(flowers.length > 8)
    assert(flowers[0].center.y < axis.base.y)
    assert(flowers.at(-1).center.y > axis.tip.y)
    assert(flowers.at(-1).radii.x < flowers[0].radii.x / 2)
    for (let i = 1; i < flowers.length; i++) assert(flowers[i].center.y < flowers[i - 1].center.y)
  }
})

test('wisteria density, health and scale treat each hanging flower cluster as a unit', () => {
  const original = racemes(grow(spring, 0))
  const accent = '#ff7390'
  const enlarged = racemes(grow({ ...spring, bloomsize: 145, accent }, 0))
  assert.equal(enlarged.size, original.size)
  for (const [rank, { axis, flowers }] of enlarged) {
    const reference = original.get(rank)
    assert.deepEqual(axis.base, reference.axis.base)
    assert.equal(axis.part, accent)
    assert.equal(flowers.length, reference.flowers.length)
    for (const [i, bud] of flowers.entries()) {
      const previous = reference.flowers[i]
      assert.equal(bud.tint, accent)
      assert(
        Math.abs(bud.center.distanceTo(axis.base) - previous.center.distanceTo(axis.base) * 1.45) < 1e-8,
      )
    }
  }
  for (const overrides of [{ health: 'Sick' }, { bloom: 35 }]) {
    const thinner = racemes(grow({ ...spring, ...overrides }, 0))
    assert(thinner.size > 0 && thinner.size < original.size)
    for (const [rank, { flowers }] of thinner)
      assert.equal(flowers.length, original.get(rank).flowers.length)
  }
  assert.equal(racemes(grow({ ...spring, bloom: 0 }, 0)).size, 0)
})
