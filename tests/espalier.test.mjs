import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { clean, defaults, library } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const near = (a, b, eps = 1e-8) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)
const trained = (id, season) => ({ ...defaults(id, season), espalier: 100 })

test('espalier accepts whole percentages and leaves old projects untrained', () => {
  const old = defaults('apple')
  delete old.espalier
  assert.equal(clean(old).espalier, 0)
  assert.deepEqual(grow(old), grow(clean(old)))
  assert.equal(schema.properties.espalier.default, 0)
  for (const value of [0, 38, 100]) {
    const job = plan({}, parseFlags(['--species', 'apple', '--espalier', String(value)]))
    assert.equal(job.plant.espalier, value)
    assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
    assert.deepEqual(clean(job.plant), job.plant)
  }
  for (const espalier of [-1, 21.5, 101])
    assert.throws(() => plan({ species: 'apple', espalier }), /espalier/)
})

test('apple branches follow three horizontal guides without losing their fruit or supports', () => {
  const original = grow(defaults('apple'), 0)
  const half = grow({ ...defaults('apple'), espalier: 50 }, 0)
  const tree = grow(trained('apple'), 0)
  const fine = grow(trained('apple'), 2)
  assert.equal(tree.guides, 3)
  assert.deepEqual(tree.sprays, fine.sprays)
  assert.deepEqual(tree.limbs, fine.limbs.slice(0, tree.limbs.length))
  const bottom = Math.min(...original.sprays.map((s) => s.c.y))
  const top = Math.max(...original.sprays.map((s) => s.c.y))
  const pitch = (top - bottom) / 2
  const error = ({ c }) => {
    const h = (c.y - bottom) / pitch
    return Math.abs(h - Math.round(h))
  }
  const meanError = ({ sprays }) => sprays.reduce((sum, s) => sum + error(s), 0) / sprays.length
  assert(meanError(tree) < meanError(half) && meanError(half) < meanError(original))
  for (const [i, s] of tree.sprays.entries()) {
    const before = original.sprays[i]
    near(s.c.z, before.c.z * 0.09)
    near(s.rz, before.rz * 0.18)
    near(half.sprays[i].c.distanceTo(before.c.clone().lerp(s.c, 0.5)), 0)
    const delta = s.c.clone().sub(s.anchor)
    assert(Math.hypot(delta.x / s.rx, delta.y / s.ry, delta.z / s.rz) <= 0.651)
    assert(tree.limbs.some((l) => l.points.some((pt) => pt.distanceTo(s.anchor) < 1e-8)))
  }
  assert(tree.ornaments.length > 20)
  assert.equal(tree.ornaments.length, original.ornaments.length)
  for (const [i, fruit] of tree.ornaments.entries()) {
    const prev = original.ornaments[i]
    assert.equal(fruit.rank, prev.rank)
    assert.deepEqual(fruit.radii, prev.radii)
    // A fruit remains at the same fractional offset in its parent spray.
    assert(
      original.sprays.some((s, k) => {
        const t = tree.sprays[k]
        return ['x', 'y', 'z'].every(
          (a) =>
            Math.abs((prev.center[a] - s.c[a]) / s['r' + a] - (fruit.center[a] - t.c[a]) / t['r' + a]) <
            1e-7,
        )
      }),
    )
  }
})

test('roots stay planted, stilt root forks remain joined and winter still has the same trained limbs', () => {
  for (const id of ['apple', 'mangrove']) {
    const basic = grow(defaults(id), 0)
    const tree = grow(trained(id), 0)
    assert(basic.limbs.some((l) => l.role === 'root'))
    for (const [i, limb] of basic.limbs.entries()) {
      if (limb.role !== 'root') continue
      const next = tree.limbs[i]
      assert.deepEqual(next.points.at(-1), limb.points.at(-1))
      if (id === 'apple') assert.deepEqual(next, limb)
      else assert(tree.limbs.some((l) => l !== next && l.points.includes(next.points[0])))
    }
  }
  const winter = grow(trained('apple', 'Winter'), 0)
  assert.equal(winter.ornaments.length, 0)
  assert.deepEqual(winter.limbs, grow(trained('apple'), 0).limbs)
})

test('fan training preserves blade spans, sheaths, whole lotus pads and flowering heads', () => {
  for (const id of ['agave', 'grass', 'lotus', 'wisteria', 'poppy', 'calla']) {
    const p = { ...defaults(id, id === 'wisteria' ? 'Spring' : 'Summer'), fullness: 100 }
    const before = grow(p, 0)
    const tree = grow({ ...p, espalier: 100 }, 0)
    assert.equal(tree.blades.length, before.blades.length)
    assert(tree.blades.length > 0)
    const offsets = new Map()
    for (const [i, b] of tree.blades.entries()) {
      const old = before.blades[i]
      near(b.base.distanceTo(b.tip), old.base.distanceTo(old.tip))
      near(b.side.length(), old.side.length())
      if (b.part !== 'leaf' || id === 'lotus') {
        const shift = b.base.clone().sub(old.base)
        if (!offsets.has(b.rank)) offsets.set(b.rank, shift)
        near(b.tip.clone().sub(old.tip).distanceTo(offsets.get(b.rank)), 0)
      }
      if (id === 'agave' || id === 'grass') {
        const sheath = tree.limbs.find((l) => l.points[0] === b.base).points[1]
        for (const k of ['x', 'z']) near(sheath[k] - b.base[k], 0.12 * (b.tip[k] - b.base[k]))
      }
    }
  }
})

test('espalier changes each species in SVG and composes with other growth and health controls', () => {
  for (const { id } of library) {
    const p = {
      ...defaults(id),
      style: 'Illustration',
      mode: '2D',
      spiral: 95,
      stembow: -12,
      taper: 25,
      balance: -22,
      health: 'Semi-healthy',
    }
    const a = illustration(p)
    const b = illustration({ ...p, espalier: 100 })
    assert(!/NaN|undefined|Infinity/.test(b), id)
    assert(a !== b, id)
  }
})

test('isometric and game meshes measure the rest shape in metres and keep motion clips', () => {
  for (const [style, clip] of [
    ['Low poly', 'wind'],
    ['Origami', 'shake'],
    ['Cartoon', 'die'],
  ]) {
    const p = { ...trained('apple'), branches: 5, style, mode: '2.5D', height: 2.4 }
    const { group, animations } = exportScene(p, false, clip)
    try {
      assert(animations[0].validate())
      assert.equal(group.userData.groveform.espalier, 100)
      assert(group.getObjectByName('Foliage').geometry.morphAttributes.position.length)
      const { widthMeters, depthMeters, guides } = group.userData.espalier
      assert(guides >= 2)
      assert(widthMeters > depthMeters * 2)
      const box = new Box3()
      for (const mesh of group.children)
        box.union(new Box3().setFromBufferAttribute(mesh.geometry.attributes.position))
      const size = box.getSize(new Vector3())
      near(box.max.y, p.height, 1e-5)
      near(size.x, widthMeters, 1e-5)
      near(size.z, depthMeters, 1e-5)
    } finally {
      disposePlant(group)
    }
  }
})
