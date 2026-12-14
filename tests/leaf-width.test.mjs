import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { clean, defaults, library } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { lotusPads } from '../src/herbs.js'
import { illustration } from '../src/illustration.js'
import { disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const near = (a, b, eps = 1e-8) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)

test('Leaf width keeps old projects at 100% and round-trips through CLI and project files', () => {
  const old = defaults('banana')
  delete old.leafwidth
  assert.equal(clean(old).leafwidth, 100)
  assert.deepEqual(grow(old), grow(clean(old)))
  assert.equal(schema.properties.leafwidth.default, 100)
  for (const value of [40, 100, 153, 200]) {
    const { plant } = plan({}, parseFlags(['--species', 'banana', '--leafwidth', String(value)]))
    assert.equal(plant.leafwidth, value)
    assert.deepEqual(plan({ version: 1, plant }).plant, plant)
    assert.equal(clean(plant).leafwidth, value)
  }
  for (const leafwidth of [39, 80.5, 201])
    assert.throws(() => plan({ species: 'banana', leafwidth }), /leafwidth/)
})

test('changing blade width preserves shoots, attachment, tip, shedding order and blossoms', () => {
  for (const [id, detail] of [
    ['poppy', 0],
    ['agave', 1],
    ['oak', 2],
  ]) {
    const p = {
      ...defaults(id),
      branches: 4,
      size: 120,
      health: 'Semi-healthy',
      droop: 47,
      spiral: -85,
      stembow: 16,
    }
    const plain = grow(p, detail)
    const wide = grow({ ...p, leafwidth: 185 }, detail)
    assert.deepEqual(wide.limbs, plain.limbs)
    assert.deepEqual(wide.ornaments, plain.ornaments)
    assert.equal(plain.blades.length, wide.blades.length)
    assert(plain.blades.some((b) => b.part === 'leaf'))
    for (const [i, blade] of plain.blades.entries()) {
      const side = blade.part === 'leaf' ? blade.side.clone().multiplyScalar(1.85) : blade.side
      assert.deepEqual(wide.blades[i], { ...blade, side })
    }
  }
})

test('stylized crowns scale horizontal area while retaining their height and branch center', () => {
  const p = defaults('ginkgo')
  const a = grow(p, 0)
  const b = grow({ ...p, leafwidth: 40 }, 0)
  assert(a.sprays.length)
  assert.deepEqual(b.limbs, a.limbs)
  for (const [i, spray] of a.sprays.entries()) {
    const small = b.sprays[i]
    near(small.rx * small.rz, 0.4 * spray.rx * spray.rz)
    assert.deepEqual(small.c, spray.c)
    assert.equal(small.ry, spray.ry)
  }
})

test('each lotus pad widens across its own slope with one stationary petiole', () => {
  const p = defaults('lotus')
  const a = grow(p)
  const b = grow({ ...p, leafwidth: 200 })
  assert.deepEqual(b.limbs, a.limbs)
  const wide = lotusPads(b.blades)
  assert(wide.size > 0)
  for (const [rank, pad] of lotusPads(a.blades)) {
    const other = wide.get(rank)
    for (const [i, blade] of pad.entries()) {
      assert.equal(other[i].base, other[0].base)
      assert.deepEqual(other[i].base, blade.base)
      near(other[i].tip.y, blade.tip.y)
      if (i % 24 === 0) near(other[i].tip.distanceTo(blade.tip), 0)
      if (i % 24 === 12) {
        const radius = ({ base, tip }) => Math.hypot(tip.x - base.x, tip.z - base.z)
        near(radius(other[i]), 2 * radius(blade))
      }
    }
  }
})

test('width changes every leafy species in SVG and leaves prickly pear stem pads intact', () => {
  for (const { id } of library) {
    const p = { ...defaults(id), mode: '2D', style: 'Illustration' }
    const thin = illustration({ ...p, leafwidth: 40 })
    const wide = illustration({ ...p, leafwidth: 200 })
    assert(!/NaN|undefined|Infinity/.test(thin + wide), id)
    assert.equal(thin === wide, id === 'prickly-pear', id)
  }
})

test('isometric and detailed wind exports keep the selected agave blade width', () => {
  for (const high of [false, true]) {
    const spans = [50, 175].map((leafwidth) => {
      const p = { ...defaults('agave'), mode: high ? '3D' : '2.5D', style: 'Low poly', leafwidth }
      const { group, animations } = exportScene(p, high, 'wind')
      try {
        assert(animations[0].validate())
        assert.equal(group.userData.groveform.leafwidth, leafwidth)
        const geo = group.getObjectByName('Foliage').geometry
        assert(geo.morphAttributes.position.length)
        const vertex = (i) => new Vector3().fromBufferAttribute(geo.attributes.position, i)
        return vertex(0).distanceTo(vertex(2))
      } finally {
        disposePlant(group)
      }
    })
    near(spans[1] / spans[0], 3.5, 1e-4)
  }
})
