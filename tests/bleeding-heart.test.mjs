import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byID, defaults } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { decoration } from '../src/parameters.js'

const spring = defaults('bleeding-heart', 'Spring')
const species = byID(spring.id)
test('bleeding heart keeps its arches and stalks through bloom, seed and winter', () => {
  const plant = grow(spring, 0)
  const summer = grow(defaults(spring.id), 0)
  const autumn = grow(defaults(spring.id, 'Autumn'), 0)
  const winter = grow(defaults(spring.id, 'Winter'), 0)
  for (const other of [summer, autumn, winter]) assert.deepEqual(other.limbs, plant.limbs)
  assert.equal(plant.ornaments.length, 6 * spring.branches)
  assert(plant.ornaments.length > summer.ornaments.length && summer.ornaments.length > 0)
  assert.equal(plant.limbs.filter((l) => l.points.length === 25).length, spring.branches)
  for (const bud of plant.ornaments) {
    const stem = plant.limbs.find((l) => l.points.at(-1) === bud.center)
    assert(stem && stem.points[0].y > bud.center.y)
    assert.equal(bud.tint, species.form.petal)
  }
  assert.equal(decoration(species, 'Autumn').label, 'Seed pods')
  assert(autumn.ornaments.length > 0)
  assert(autumn.ornaments.every((b) => b.tint === species.form.pod && b.radii.y > 3 * b.radii.x))
  assert.equal(winter.blades.length + winter.ornaments.length, 0)
})

test('flower size and color preserve the ivory tip while health and bloom density thin the arches', () => {
  const original = grow(spring, 0)
  const p = { ...spring, accent: '#844be1', bloomsize: 150, health: 'Sick', balance: -45 }
  const changed = grow(p, 0)
  assert(changed.ornaments.length > 0 && changed.ornaments.length < original.ornaments.length)
  assert(changed.blades.length < original.blades.length)
  for (const b of changed.ornaments) {
    const source = original.ornaments.find((old) => old.rank === b.rank)
    assert.equal(b.tint, p.accent)
    assert(Math.abs(b.radii.x / source.radii.x - 1.5) < 1e-9)
    assert(changed.limbs.some((l) => l.points.at(-1) === b.center))
  }
  const svg = illustration({ ...p, mode: '2D', style: 'Illustration' })
  assert.equal(svg.match(/fill="#fff8eb"/g).length, changed.ornaments.length)
  const empty = grow({ ...spring, bloom: 0 }, 0)
  assert.equal(empty.ornaments.length, 0)
  assert.deepEqual(empty.blades, original.blades)
})

test('each 3D heart and its ivory drop have closed surfaces and one shared fall pivot', () => {
  const p = { ...spring, style: 'Low poly', branches: 3 }
  const flower = grow(p, 0).ornaments[0]
  const group = createPlant(p)
  try {
    const geometry = group.getObjectByName('Foliage').geometry
    const { fall, position, color } = geometry.attributes
    const corners = geometry.index.array
    const edges = new Map()
    const pivot = [fall.getX(0), fall.getY(0), fall.getZ(0)]
    let top = -Infinity,
      bottom = Infinity,
      ivory = false
    for (let i = 0; i < corners.length; i += 3) {
      if (fall.getW(corners[i]) !== Math.fround(flower.rank)) continue
      for (let j = 0; j < 3; j++) {
        const a = corners[i + j],
          b = corners[i + ((j + 1) % 3)]
        assert.deepEqual([fall.getX(a), fall.getY(a), fall.getZ(a)], pivot)
        assert.equal(fall.getW(a), Math.fround(flower.rank))
        const edge = Math.min(a, b) + ',' + Math.max(a, b)
        edges.set(edge, (edges.get(edge) || 0) + 1)
        top = Math.max(top, position.getY(a))
        bottom = Math.min(bottom, position.getY(a))
        if (color.getY(a) > 0.5) ivory = true
      }
    }
    assert(top > flower.center.y && bottom < flower.center.y - 1.9 * flower.radii.x)
    assert(ivory && edges.size > 100)
    assert([...edges.values()].every((count) => count === 2))
  } finally {
    disposePlant(group)
  }
})
