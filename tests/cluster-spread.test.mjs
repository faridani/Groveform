import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3 } from 'three'
import { clean, defaults, library } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { vectorStyles } from '../src/parameters.js'
import { exportScene } from '../src/export.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { expandedCrownFrame } from '../src/viewport.js'
import { catalog, parseFlags, plan, schema } from '../tools/job.mjs'

const near = (a, b, eps = 1e-8) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)

test('cluster spread defaults to the original plant and round-trips through projects and CLI overrides', () => {
  const legacy = defaults('pine')
  delete legacy.clusterspread
  assert.equal(clean(legacy).clusterspread, 100)
  assert.equal(schema.properties.clusterspread.default, 100)
  assert.deepEqual(grow(legacy), grow(clean(legacy)))
  assert.equal(illustration(legacy), illustration(clean(legacy)))
  for (const clusterspread of [30, 68, 100, 170]) {
    const job = plan(
      { species: 'pine', clusterspread: 137 },
      parseFlags(['--clusterspread', String(clusterspread)]),
    )
    assert.equal(job.plant.clusterspread, clusterspread)
    assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  }
  for (const clusterspread of [29, 52.4, 171])
    assert.throws(() => plan({ species: 'pine', clusterspread }), /clusterspread/)
})

test('CLI and editor availability follow the growth model across the whole library', () => {
  const presets = catalog()
  for (const [index, { id }] of library.entries()) {
    const p = { ...defaults(id), mode: '2D', style: 'Illustration', branches: 4 }
    const before = grow(p, 0)
    const compact = { ...p, clusterspread: 30 }
    const after = grow(compact, 0)
    const available = before.sprays.length > 0
    assert.equal(presets[index].clustered, available, id)
    assert.equal(presets[index].defaults.clusterspread, 100)
    assert.equal(after.sprays.length, before.sprays.length, id)
    if (!available) {
      assert.deepEqual(after, before, id)
      continue
    }
    assert.deepEqual(after.limbs.slice(0, before.limbs.length), before.limbs, id)
    assert(illustration(p) !== illustration(compact), id)
    for (const [i, s] of after.sprays.entries())
      for (const key of ['rx', 'ry', 'rz']) near(s[key], 0.3 * before.sprays[i][key])
  }
})

test('a compact crown adds attached spurs and redistributes the same full-size leaves at either detail level', () => {
  const p = { ...defaults('pine'), branches: 4, seed: 9010 }
  const compact = { ...p, clusterspread: 30 }
  const sketch = grow(compact, 0)
  const base = grow(p, 0)
  assert(sketch.limbs.length > base.limbs.length)
  for (const [i, s] of sketch.sprays.entries()) {
    assert.deepEqual(s.c, base.sprays[i].c)
    const d = s.anchor.clone().sub(s.c)
    assert(Math.hypot(d.x / s.rx, d.y / s.ry, d.z / s.rz) < 0.7)
    assert(sketch.limbs.some((l) => l.points.includes(s.anchor)))
  }
  for (const detail of [1, 2]) {
    const small = grow(compact, detail)
    const wide = grow({ ...p, clusterspread: 170 }, detail)
    assert.deepEqual(small.sprays, sketch.sprays)
    assert.deepEqual(small.limbs.slice(0, sketch.limbs.length), sketch.limbs)
    assert.equal(small.blades.length, wide.blades.length)
    assert(small.blades.length > 100)
    let moved = 0
    for (const [i, b] of small.blades.entries()) {
      const other = wide.blades[i]
      assert.equal(b.rank, other.rank)
      near(b.base.distanceTo(b.tip), other.base.distanceTo(other.tip))
      near(b.side.length(), other.side.length())
      if (b.base.distanceTo(other.base) > 0.01) moved++
    }
    assert(moved > 0.9 * small.blades.length)
  }
})

test('orchard fruit and blossoms move with each cluster while keeping their size and shedding rank', () => {
  for (const season of ['Spring', 'Summer']) {
    const p = { ...defaults('apple', season), branches: 5, fullness: 100 }
    const before = grow(p, 0)
    const after = grow({ ...p, clusterspread: 50 }, 0)
    function check(a, b) {
      assert(before.sprays.some(({ c }) => c.clone().lerp(a, 0.5).distanceTo(b) < 1e-8))
    }
    assert(before.blades.length + before.ornaments.length > 10)
    assert.equal(after.ornaments.length, before.ornaments.length)
    assert.equal(after.blades.length, before.blades.length)
    for (const [i, fruit] of before.ornaments.entries()) {
      const other = after.ornaments[i]
      check(fruit.center, other.center)
      assert.equal(other.rank, fruit.rank)
      assert.deepEqual(other.radii, fruit.radii)
    }
    for (const [i, petal] of before.blades.entries()) {
      const other = after.blades[i]
      check(petal.base, other.base)
      assert.equal(other.rank, petal.rank)
      near(petal.tip.distanceTo(petal.base), other.tip.distanceTo(other.base))
    }
  }
})

test('all vector styles respond on a trained crown and keep its wind rig finite', () => {
  const p = {
    ...defaults('maple'),
    branches: 4,
    mode: '2D',
    health: 'Semi-healthy',
    espalier: 65,
    taper: 52,
    stembow: 8,
    spiral: -70,
  }
  for (const style of vectorStyles) {
    const rig = {}
    const a = illustration({ ...p, style, clusterspread: 30 }, rig)
    const b = illustration({ ...p, style, clusterspread: 170 })
    assert(a !== b, style)
    assert(!/NaN|undefined|Infinity/.test(a + b), style)
    assert(rig.layers.length > 0)
    assert(rig.layers.every(({ base }) => base.toArray().every(Number.isFinite)))
  }
})

test('large stylized crowns fit the reset camera throughout a full turn', () => {
  const group = createPlant({
    ...defaults('maple'),
    style: 'Low poly',
    clusterspread: 170,
    leafwidth: 200,
    size: 175,
    fullness: 100,
  })
  try {
    for (const iso of [false, true]) {
      const { width, height } = expandedCrownFrame(group, iso)
      assert(width > 1.5 && height > 1)
      const pitch = iso ? Math.PI / 6 : 0.168
      const vertex = group.getObjectByName('Foliage').geometry.attributes.position
      for (let j = 0; j < 8; j++) {
        const angle = (Math.PI * j) / 4,
          sin = Math.sin(angle),
          cos = Math.cos(angle)
        for (let i = 0; i < vertex.count; i++) {
          const x = vertex.getX(i),
            y = vertex.getY(i) - (iso ? 0.468 : 0.502),
            z = vertex.getZ(i)
          assert(Math.abs(cos * x - sin * z) < width / 2)
          assert(Math.abs(Math.cos(pitch) * y - Math.sin(pitch) * (sin * x + cos * z)) < height / 2)
        }
      }
    }
  } finally {
    disposePlant(group)
  }
})

test('isometric and 3D game meshes retain height and animate the redistributed foliage', () => {
  for (const [mode, style, clip] of [
    ['3D', 'Crystal', 'wind'],
    ['2.5D', 'Cartoon', 'shake'],
    ['3D', 'Low poly', 'die'],
  ]) {
    const p = { ...defaults('ginkgo'), height: 3.1, branches: 3, mode, style, fullness: 40 }
    const original = exportScene(p, false, 'static')
    const changed = exportScene({ ...p, clusterspread: 160 }, false, clip)
    try {
      const { group, animations } = changed
      assert.equal(group.userData.groveform.clusterspread, 160)
      const leaf = (g) => g.getObjectByName('Foliage').geometry
      const geom = leaf(group)
      const old = leaf(original.group)
      assert.equal(geom.attributes.position.count, old.attributes.position.count)
      assert(
        geom.attributes.position.array.some(
          (v, i) => Math.abs(v - old.attributes.position.array[i]) > 0.005,
        ),
      )
      assert(animations[0].validate())
      assert(geom.morphAttributes.position.length > 0)
      assert(geom.morphAttributes.position.every((t) => t.array.every(Number.isFinite)))
      const bounds = new Box3()
      for (const mesh of group.children)
        bounds.union(new Box3().setFromBufferAttribute(mesh.geometry.attributes.position))
      near(bounds.max.y, p.height, 1e-5)
    } finally {
      disposePlant(original.group)
      disposePlant(changed.group)
    }
  }
})
