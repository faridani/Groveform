import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byID, defaults } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { decoration } from '../src/parameters.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { illustration } from '../src/illustration.js'

const p = defaults('lemon')
const tree = byID(p.id)
const leaves = (model) => model.blades.filter((b) => b.part === 'leaf')

test('lemon blossom, summer crop and sparse winter lemons use the same evergreen scaffold', () => {
  const [spring, summer, autumn, winter] = ['Spring', 'Summer', 'Autumn', 'Winter'].map((s) =>
    grow(defaults(p.id, s), 0),
  )
  assert.equal(decoration(tree, 'Spring').label, 'Blossoms')
  assert(spring.ornaments.length > 0)
  // Spring foliage is thinner. The other three seasons share the mature leaves.
  assert(leaves(spring).length < summer.blades.length)
  const petals = spring.blades.filter((b) => b.part === tree.form.petal)
  for (const pollen of spring.ornaments) {
    const flower = petals.filter((b) => b.rank === pollen.rank)
    assert.equal(flower.length, 5)
    assert(flower.every((b) => b.base === flower[0].base))
    assert(spring.limbs.some((l) => l.points.at(-1) === flower[0].base))
  }
  for (const [season, crop] of [
    ['Summer', summer],
    ['Autumn', autumn],
    ['Winter', winter],
  ]) {
    assert.deepEqual(crop.limbs, spring.limbs)
    assert.equal(crop.blades.length, summer.blades.length)
    crop.blades.forEach((blade, i) => assert.deepEqual(blade, summer.blades[i]))
    assert(crop.ornaments.length > 0)
    assert.equal(decoration(tree, season).label, 'Fruit')
    for (const fruit of crop.ornaments) {
      assert(fruit.lemon && fruit.axis.y < -0.9)
      assert.equal(fruit.tint, decoration(tree, season).color)
      assert(crop.limbs.some((l) => l.points.at(-1) === fruit.center))
      assert(petals.some((b) => b.rank === fruit.rank && b.base.equals(fruit.center)))
    }
  }
  assert(summer.ornaments.length >= autumn.ornaments.length)
  assert(autumn.ornaments.length > winter.ornaments.length)
})

test('fruit size and tint preserve the stalk attachment while health and bloom control yield', () => {
  const options = { ...p, spiral: 176, taper: -45, balance: 62, lean: -9, droop: 42 }
  const original = grow(options, 0)
  const large = grow({ ...options, accent: '#85cb38', bloomsize: 154 }, 0)
  const sick = grow({ ...options, health: 'Sick' }, 0)
  const bare = grow({ ...options, bloom: 0 }, 0)
  assert.equal(bare.blades.length, original.blades.length)
  bare.blades.forEach((blade, i) => assert.deepEqual(blade, original.blades[i]))
  assert.equal(bare.ornaments.length, 0)
  assert(sick.blades.length < original.blades.length)
  assert(sick.ornaments.length > 0 && sick.ornaments.length < original.ornaments.length)
  for (const [i, fruit] of large.ornaments.entries()) {
    const old = original.ornaments[i]
    assert.equal(fruit.tint, '#85cb38')
    assert(large.limbs.some((l) => l.points.at(-1) === fruit.center))
    assert.deepEqual(fruit.center, old.center)
    assert(fruit.radii.distanceTo(old.radii.clone().multiplyScalar(1.54)) < 1e-10)
  }
  const art = illustration({ ...options, style: 'Illustration', mode: '2D' })
  assert.equal(art.match(/fill="#fff7bf"/g).length, original.ornaments.length)
  assert.doesNotMatch(illustration({ ...options, bloom: 0 }), /#fff7bf/)
})

test('each lemon has a closed rind, stalk and tip sharing one pivot and shedding rank', () => {
  const spec = { ...p, branches: 4, style: 'Low poly' }
  const fruit = grow(spec, 0).ornaments[0]
  const group = createPlant(spec)
  try {
    const geo = group.getObjectByName('Foliage').geometry
    const { fall, position } = geo.attributes
    const rank = Math.fround(fruit.rank)
    const edges = new Map()
    const coords = (attr, i) => [attr.getX(i), attr.getY(i), attr.getZ(i)]
    const top = fruit.center.toArray().map(Math.fround)
    const tip = fruit.center
      .clone()
      .addScaledVector(fruit.axis, fruit.radii.y)
      .toArray()
      .map(Math.fround)
    const pivot = fruit.center
      .clone()
      .lerp(fruit.center.clone().addScaledVector(fruit.axis, fruit.radii.y), 0.54)
      .toArray()
      .map(Math.fround)
    const points = []
    for (let i = 0; i < fall.count; i++) {
      if (fall.getW(i) !== rank) continue
      points.push(coords(position, i))
      assert.deepEqual(coords(fall, i), pivot)
    }
    assert(points.length > 50)
    assert.deepEqual(points[0], top)
    assert.deepEqual(points.at(-1), tip)
    const indices = geo.index.array
    for (let i = 0; i < indices.length; i += 3) {
      if (fall.getW(indices[i]) !== rank) continue
      for (let j = 0; j < 3; j++) {
        const a = indices[i + j],
          b = indices[i + ((j + 1) % 3)]
        assert.equal(fall.getW(b), rank)
        const key = Math.min(a, b) + ',' + Math.max(a, b)
        edges.set(key, (edges.get(key) || 0) + 1)
      }
    }
    assert(edges.size > 100 && [...edges.values()].every((n) => n === 2))
  } finally {
    disposePlant(group)
  }
})
