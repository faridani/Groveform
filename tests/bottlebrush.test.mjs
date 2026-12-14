import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byID, defaults } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { decoration } from '../src/parameters.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { illustration } from '../src/illustration.js'

const summer = defaults('bottlebrush')
const species = byID(summer.id)

test('bottlebrush keeps its woody canes and evergreen leaves through bloom and seed', () => {
  const seasons = ['Spring', 'Summer', 'Autumn', 'Winter'].map((s) => grow(defaults(summer.id, s), 0))
  const [spring, plant, autumn, winter] = seasons
  assert.equal(plant.limbs.filter((s) => s.role === 'trunk').length, summer.branches)
  assert(spring.ornaments.length >= plant.ornaments.length && plant.ornaments.length > 0)
  for (const specimen of seasons) {
    assert.deepEqual(specimen.limbs, plant.limbs)
    assert(specimen.blades.length > 0)
    for (const b of specimen.ornaments) {
      assert(specimen.limbs.some((stem) => stem.points.at(-1) === b.center))
      assert(Math.abs(b.axis.length() - 1) < 1e-8)
      assert(b.radii.y > 3 * b.radii.x)
    }
  }
  assert(autumn.ornaments.length > 0)
  assert(autumn.ornaments.every((b) => b.capsule && b.tint === species.form.pod))
  assert.equal(decoration(species, 'Autumn').label, 'Seed capsules')
  assert.equal(winter.ornaments.length, 0)
  assert.deepEqual(winter.blades, plant.blades)
})

test('bottlebrush spike size, color and density follow the editor without moving the stem tips', () => {
  const p = { ...summer, balance: -72, taper: 42, lean: 9 }
  const full = grow(p, 0)
  const bare = grow({ ...p, bloom: 0 }, 0)
  assert.equal(bare.ornaments.length, 0)
  assert.deepEqual(bare.blades, full.blades)
  const changed = { ...p, accent: '#6a48ec', bloomsize: 148, health: 'Sick' }
  const sick = grow(changed, 0)
  assert(sick.ornaments.length > 0 && sick.ornaments.length < full.ornaments.length)
  assert(sick.blades.length < full.blades.length)
  for (const b of sick.ornaments) {
    const original = full.ornaments.find((o) => o.rank === b.rank)
    assert.equal(b.tint, changed.accent)
    assert.deepEqual(b.center, original.center)
    assert(Math.abs(b.radii.y / original.radii.y - 1.48) < 1e-8)
  }
  const art = illustration({ ...p, mode: '2D', style: 'Illustration' })
  assert.equal(art.match(/fill="#ffce58"/g).length, full.ornaments.length)
  assert.doesNotMatch(illustration({ ...p, bloom: 0, style: 'Illustration' }), /#ffce58/)
})

test('the filament spiral, pollen tips and central stalk fall as one closed set of surfaces', () => {
  const p = { ...summer, style: 'Low poly', branches: 3 }
  const head = grow(p, 0).ornaments[0]
  const plant = createPlant(p)
  try {
    const geo = plant.getObjectByName('Foliage').geometry
    const { fall, color } = geo.attributes
    const pivot = head.center
      .clone()
      .addScaledVector(head.axis, head.radii.y * 0.5)
      .toArray()
      .map(Math.fround)
    const edges = new Map()
    let tips = 0
    for (let i = 0; i < fall.count; i++) {
      if (fall.getW(i) !== Math.fround(head.rank)) continue
      assert.deepEqual([fall.getX(i), fall.getY(i), fall.getZ(i)], pivot)
      if (color.getY(i) > 0.5) tips++
    }
    assert(tips >= 60)
    const idx = geo.index.array
    for (let i = 0; i < idx.length; i += 3) {
      if (fall.getW(idx[i]) !== Math.fround(head.rank)) continue
      for (let j = 0; j < 3; j++) {
        const a = idx[i + j],
          b = idx[i + ((j + 1) % 3)]
        const edge = Math.min(a, b) + ',' + Math.max(a, b)
        edges.set(edge, (edges.get(edge) || 0) + 1)
      }
    }
    assert(edges.size > 200)
    assert([...edges.values()].every((n) => n === 2))
  } finally {
    disposePlant(plant)
  }
})
