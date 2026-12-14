import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { decoration, vectorStyles } from '../src/parameters.js'
import { illustration } from '../src/illustration.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'

const p = defaults('prickly-pear')
const species = byID(p.id)

test('connected cactus pads bear flowers, then red and purple fruits, then rest', () => {
  const [spring, summer, autumn, winter] = seasons.map((s) => grow(defaults(p.id, s)))
  assert.deepEqual(spring.limbs, winter.limbs)
  assert.deepEqual(summer.blades, winter.blades)
  assert(spring.ornaments.length && summer.ornaments.length > autumn.ornaments.length)
  assert(autumn.ornaments.length > 0)
  assert.equal(winter.ornaments.length, 0)
  assert.equal(decoration(species, 'Winter'), null)
  for (const [season, plant] of [
    ['Spring', spring],
    ['Summer', summer],
    ['Autumn', autumn],
  ]) {
    const info = decoration(species, season)
    assert.equal(info.noun, season === 'Spring' ? 'Flower' : 'Fruit')
    for (const head of plant.ornaments) {
      assert.equal(head.flower, season === 'Spring')
      assert.equal(head.tint, info.color)
      const fruit = summer.ornaments.find((b) => b.rank === head.rank)
      assert(fruit.center.equals(head.center))
    }
  }
})

test('the fork chain stays connected as it grows, bends, thins and sheds outer pads first', () => {
  for (const health of ['Healthy', 'Semi-healthy', 'Sick'])
    for (const fullness of [1, 28, 61, 100]) {
      const model = grow({
        ...p,
        health,
        fullness,
        lean: 20,
        spiral: -215,
        balance: 78,
        taper: 64,
        droop: 78,
      })
      const nodes = new Map(model.limbs.map((l) => [l.points.at(-1), 1]))
      for (const pad of model.blades) {
        assert(nodes.get(pad.base) > pad.rank)
        assert(pad.tip.distanceTo(pad.base) > 0)
        nodes.set(pad.tip, pad.rank)
      }
      for (const fruit of model.ornaments) assert(nodes.get(fruit.center) > fruit.rank)
    }
  const full = grow(p)
  const sick = grow({ ...p, health: 'Sick' })
  assert(sick.blades.length < full.blades.length)
  assert(sick.blades[0].side.length() < full.blades[0].side.length())
  assert.deepEqual(sick.limbs, full.limbs)
  assert.equal(grow({ ...p, fullness: 0 }).blades.length, 0)
})

test('pad width and crop controls operate independently in the model and vector artwork', () => {
  const model = grow(p)
  const wider = grow({ ...p, size: 140 })
  const bare = grow({ ...p, bloom: 0 })
  const tuned = grow({ ...p, bloomsize: 125, accent: '#c23da4' })
  assert.equal(bare.ornaments.length, 0)
  assert.deepEqual(bare.blades, model.blades)
  assert.deepEqual(tuned.blades, model.blades)
  assert.deepEqual(wider.ornaments, model.ornaments)
  assert(wider.blades[0].side.length() > model.blades[0].side.length())
  for (const [i, fruit] of tuned.ornaments.entries()) {
    assert.equal(fruit.tint, '#c23da4')
    assert(fruit.center.equals(model.ornaments[i].center))
    assert(fruit.radii.distanceTo(model.ornaments[i].radii.clone().multiplyScalar(1.25)) < 1e-10)
  }
  for (const style of vectorStyles) {
    const rig = {}
    const art = illustration({ ...p, mode: '2D', style }, rig)
    assert.doesNotMatch(art, /NaN|Infinity|undefined/)
    assert.equal(rig.layers.length, model.blades.length + model.ornaments.length)
    if (style === 'Illustration') assert.equal(art.match(/#883629/g).length, model.ornaments.length)
  }
})

test('each cactus pad and its areoles share one pivot and every surface is closed', () => {
  for (const season of ['Spring', 'Summer']) {
    const spec = { ...p, season, style: 'Low poly', branches: 3 }
    const plant = grow(spec, 0)
    const group = createPlant(spec)
    try {
      const geo = group.getObjectByName('Foliage').geometry
      const { fall } = geo.attributes
      const pivots = new Map()
      for (let i = 0; i < fall.count; i++) {
        const rank = fall.getW(i)
        const point = [fall.getX(i), fall.getY(i), fall.getZ(i)]
        if (!pivots.has(rank)) pivots.set(rank, point)
        else assert.deepEqual(point, pivots.get(rank))
      }
      assert.equal(pivots.size, plant.blades.length + plant.ornaments.length)
      const edges = new Map()
      const idx = geo.index.array
      for (let i = 0; i < idx.length; i += 3) {
        for (let j = 0; j < 3; j++) {
          const a = idx[i + j],
            b = idx[i + ((j + 1) % 3)]
          assert.equal(fall.getW(a), fall.getW(b))
          const key = Math.min(a, b) + ',' + Math.max(a, b)
          edges.set(key, (edges.get(key) || 0) + 1)
        }
      }
      assert([...edges.values()].every((n) => n === 2))
    } finally {
      disposePlant(group)
    }
  }
})

test('a shake releases fruit before any supporting pads', () => {
  const base = { ...p, style: 'Low poly', shed: 25 }
  const model = grow(base, 0)
  const { group, animations } = exportScene(base, false, 'shake')
  const { group: bare } = exportScene({ ...base, loss: 0.25 }, false, 'static')
  const { group: noCrop } = exportScene({ ...base, bloom: 0 }, false, 'static')
  try {
    assert(animations[0].validate())
    assert(model.ornaments.every((o) => o.rank < 0.25))
    assert(model.blades.every((b) => b.rank > 0.25))
    const faces = (g) => g.getObjectByName('Foliage').geometry.index.count
    assert.equal(faces(bare), faces(noCrop))
    assert(faces(bare) < faces(group))
  } finally {
    for (const plant of [group, bare, noCrop]) disposePlant(plant)
  }
})
