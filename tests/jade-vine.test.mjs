import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byID, defaults } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { decoration } from '../src/parameters.js'

const spring = defaults('jade-vine', 'Spring')
function chains(plant) {
  const groups = new Map()
  for (const axis of plant.blades) {
    if (axis.part === 'leaf') continue
    assert(!groups.has(axis.rank))
    groups.set(axis.rank, { axis, flowers: [] })
  }
  for (const flower of plant.ornaments) {
    if (flower.stage === 'pod') continue
    const group = groups.get(flower.rank)
    assert(group, 'Each claw flower needs a supporting stalk')
    group.flowers.push(flower)
  }
  return groups
}
const stages = (plant) => {
  const counts = {}
  for (const ornament of plant.ornaments) counts[ornament.stage] = (counts[ornament.stage] || 0) + 1
  return counts
}

test('jade vine twists woody stems and hangs long turquoise claw chains in spring', () => {
  const plant = grow(spring, 0)
  const summer = grow(defaults('jade-vine'), 0)
  const autumn = grow(defaults('jade-vine', 'Autumn'), 0)
  const winter = grow(defaults('jade-vine', 'Winter'), 0)
  assert.equal(decoration(byID('jade-vine'), 'Spring').label, 'Claw flowers')
  assert.equal(decoration(byID('jade-vine'), 'Winter').label, 'Buds')
  // Spring peaks, summer keeps a shorter flush, then only buds remain.
  assert(stages(plant).claw > stages(summer).claw && stages(summer).claw > 0)
  assert.equal(stages(autumn).claw, undefined)
  assert.equal(stages(winter).claw, undefined)
  assert(stages(summer).pod > 0 && stages(autumn).pod > 0)
  assert(stages(autumn).bud > stages(winter).bud && stages(winter).bud > 0)
  // Evergreen: the scaffold and canopy sites never move between seasons.
  for (const season of [summer, autumn, winter]) {
    assert.deepEqual(season.limbs, plant.limbs)
    assert.equal(season.sprays.length, plant.sprays.length)
  }
  const vines = plant.limbs.filter((limb) => limb.points[0].y === 0 && limb.role === 'branch')
  assert.equal(vines.length, 3)
  assert(vines.every((vine) => vine.points.at(-1).y > 0.7))
  const groups = chains(plant)
  assert(groups.size > spring.branches)
  let longest = 0
  for (const { axis, flowers } of groups.values()) {
    assert(plant.limbs.some((l) => l.points.some((pt) => pt.distanceTo(axis.base) < 1e-8)))
    assert(flowers.length > 5)
    longest = Math.max(longest, axis.base.y - axis.tip.y)
    for (let i = 1; i < flowers.length; i++) assert(flowers[i].center.y < flowers[i - 1].center.y)
    // Open claws sit above the mint buds still waiting at the chain tip.
    const claws = flowers.filter((flower) => flower.stage === 'claw')
    assert(claws.length > flowers.length / 2)
    assert(claws.every((flower) => flower.axis.y < 0 && flower.radii.y > flower.radii.x))
  }
  // The chains hang far below their shoots, well past a wisteria raceme.
  assert(longest > 0.4)
  // Claws start on a stalk and pods start directly on a woody node.
  for (const { axis, flowers } of groups.values()) {
    const direction = axis.tip.clone().sub(axis.base)
    for (const flower of flowers) {
      const step = flower.center.clone().sub(axis.base)
      assert(step.cross(direction).length() < 1e-9)
    }
  }
  const nodes = summer.limbs.flatMap((l) => l.points)
  for (const pod of summer.ornaments.filter((o) => o.stage === 'pod')) {
    assert(nodes.some((pt) => pt.distanceTo(pod.center) < 1e-8))
  }
  for (const curl of plant.limbs.filter((l) => l.points.length === 10)) {
    assert(plant.limbs.some((l) => l !== curl && l.points.at(-1) === curl.points[0]))
  }
})

test('jade vine density, health and scale treat each hanging chain as a unit', () => {
  const original = chains(grow(spring, 0))
  const accent = '#ff7390'
  const enlarged = chains(grow({ ...spring, bloomsize: 145, accent }, 0))
  assert.equal(enlarged.size, original.size)
  for (const [rank, { axis, flowers }] of enlarged) {
    const reference = original.get(rank)
    assert.deepEqual(axis.base, reference.axis.base)
    assert.equal(axis.part, accent)
    assert.equal(flowers.length, reference.flowers.length)
    for (const [i, flower] of flowers.entries()) {
      const previous = reference.flowers[i]
      assert.equal(flower.tint, accent)
      assert(
        Math.abs(flower.center.distanceTo(axis.base) - previous.center.distanceTo(axis.base) * 1.45) <
          1e-8,
      )
    }
  }
  for (const overrides of [{ health: 'Sick' }, { bloom: 35 }]) {
    const thinner = chains(grow({ ...spring, ...overrides }, 0))
    assert(thinner.size > 0 && thinner.size < original.size)
    for (const [rank, { flowers }] of thinner)
      assert.equal(flowers.length, original.get(rank).flowers.length)
  }
  assert.equal(chains(grow({ ...spring, bloom: 0 }, 0)).size, 0)
})
