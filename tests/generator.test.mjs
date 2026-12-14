import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean, library } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'

const vectorOK = (v) => Number.isFinite(v.x + v.y + v.z)
for (const sp of library) {
  test(sp.name + ' generates healthy geometry, winter state and SVG', () => {
    const p = defaults(sp.id)
    const plant = grow(p)
    assert(plant.limbs.length > 0 && plant.blades.length > 0)
    for (const { points, radius } of plant.limbs) {
      assert(radius > 0 && points.length > 1 && points.every(vectorOK))
    }
    assert(
      plant.blades.every(
        (b) => vectorOK(b.tip) && vectorOK(b.base) && vectorOK(b.side) && b.rank >= 0 && b.rank < 1,
      ),
    )
    const winter = grow({ ...p, season: 'Winter' })
    assert.equal(winter.blades.length > 0, sp.evergreen)
    const svg = illustration(p)
    assert(svg.startsWith('<svg') && !/undefined|NaN|Infinity/.test(svg))
  })
}

test('the seed is reproducible and fullness does not move the timber', () => {
  const p = defaults()
  const a = grow(p)
  const b = grow({ ...p, fullness: 30 })
  assert.deepEqual(b.limbs, a.limbs)
  assert(b.blades.length < a.blades.length)
  assert.deepEqual(grow(p).blades.slice(0, 10), a.blades.slice(0, 10))
  assert.notDeepEqual(grow({ ...p, seed: 232 }).sprays, a.sprays)
})

test('project input is bounded and strips unrecognized data', () => {
  assert.throws(() => clean({ id: 'invalid' }))
  const p = clean({
    ...defaults(),
    height: 200,
    branches: -8,
    style: 'foo',
    id: 'oak',
    color: '<script>',
    seed: 0,
    mode: '2D',
    unknown: true,
  })
  assert.equal(p.height, 40)
  assert.equal(p.seed, 1)
  assert.equal(p.branches, 3)
  assert.equal(p.style, 'Illustration')
  assert(!p.color.includes('<') && !('unknown' in p))
})

test('metres, vertex attributes and animation clips survive export preparation', () => {
  for (const clip of ['static', 'wind', 'shake', 'die']) {
    const p = { ...defaults('oak'), style: 'Low poly', height: 8, branches: 5 }
    const { group, animations } = exportScene(p, false, clip)
    assert(group.children.length === 2)
    // A morph-enabled bounding box includes all displacements. Measure the
    // actual base mesh to check its rest height.
    let restHeight = 0
    for (const mesh of group.children) {
      const pos = mesh.geometry.attributes.position
      for (let i = 0; i < pos.count; i++) restHeight = Math.max(restHeight, pos.getY(i))
    }
    assert(Math.abs(restHeight - 8) < 0.00001)
    assert.equal(animations.length, clip === 'static' ? 0 : 1)
    if (animations.length) assert(animations[0].validate())
    for (const m of group.children) {
      const geom = m.geometry
      assert(geom.attributes.position.array.every(Number.isFinite))
      assert(geom.index.array.every((v) => v >= 0 && v < geom.attributes.position.count))
      assert(!geom.attributes.fall)
      for (const target of geom.morphAttributes.position || [])
        assert(target.array.every(Number.isFinite))
    }
    disposePlant(group)
  }
  const dead = exportScene({ ...defaults(), style: 'Low poly', dead: true }, false, 'static').group
  assert.deepEqual(
    dead.children.map((m) => m.name),
    ['Wood'],
  )
  disposePlant(dead)
})
