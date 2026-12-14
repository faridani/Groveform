import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three'
import { clean, defaults, library } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'

test('legacy projects retain their natural balance and the CLI accepts signed whole percentages', () => {
  const p = defaults('oak')
  delete p.balance
  assert.equal(clean(p).balance, 0)
  assert.deepEqual(grow(p, 0), grow(clean(p), 0))
  assert.equal(schema.properties.balance.default, 0)
  for (const balance of [-100, -15, 100]) {
    const job = plan({}, parseFlags(['--species', 'oak', '--balance', String(balance)]))
    assert.equal(job.plant.balance, balance)
    assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  }
  for (const balance of [-101, 101, 1.25]) assert.throws(() => plan({ species: 'oak', balance }))
})

test('crown balance shortens just the opposing branches while keeping the root spread and cluster shapes', () => {
  const p = { ...defaults('oak'), taper: 36 }
  const original = grow(p, 0)
  for (const sign of [-1, 1]) {
    const q = { ...p, balance: sign * 100 }
    const next = grow(q, 0)
    const fine = grow(q, 2)
    assert.deepEqual(fine.sprays, next.sprays)
    assert.deepEqual(fine.limbs.slice(0, next.limbs.length), next.limbs)
    const roots = (model) => model.limbs.filter((l) => l.role === 'root')
    assert.deepEqual(roots(next), roots(original))
    let trimmed = 0,
      retained = 0
    for (const [i, s] of next.sprays.entries()) {
      const old = original.sprays[i]
      for (const k of ['rx', 'ry', 'rz']) assert.equal(s[k], old[k])
      assert.equal(s.c.y, old.c.y)
      assert.equal(s.c.z, old.c.z)
      if (old.c.x * sign < 0) {
        assert(Math.abs(s.c.x) < Math.abs(old.c.x) * 0.25)
        trimmed++
      } else {
        assert(Math.abs(s.c.x - old.c.x) < 1e-10)
        retained++
      }
    }
    assert(trimmed && retained)
    assert(illustration(q) !== illustration(p))
  }
})

test('balance combines with taper and health without moving grounded tips or distorting blooms', () => {
  for (const id of ['poppy', 'calla', 'wisteria', 'mangrove']) {
    const p = { ...defaults(id, 'Spring'), taper: -50, health: 'Semi-healthy' }
    const a = grow(p, 0)
    const b = grow({ ...p, balance: 93 }, 0)
    const flowers = (m) => m.blades.filter((x) => x.part !== 'leaf' && x.part !== 'stem')
    const before = flowers(a),
      after = flowers(b)
    assert(before.length && before.length === after.length)
    assert(
      before.some((blade, i) => blade.base.distanceTo(after[i].base) > 1e-5),
      id,
    )
    for (const [i, blade] of before.entries()) {
      const v = blade.tip.clone().sub(blade.base)
      assert(v.distanceTo(after[i].tip.clone().sub(after[i].base)) < 1e-8, id)
    }
    for (const [i, limb] of a.limbs.entries()) {
      for (const [k, pt] of limb.points.entries())
        if (pt.y === 0) assert.deepEqual(b.limbs[i].points[k], pt)
    }
  }
  for (const sp of library) {
    const art = illustration({
      ...defaults(sp.id),
      mode: '2D',
      style: 'Illustration',
      balance: -100,
      taper: 100,
    })
    assert(!/NaN|undefined|Infinity/.test(art), sp.id)
  }
})

test('the exported wind clip keeps the biased rest shape and requested height', () => {
  for (const balance of [-100, 100]) {
    const p = { ...defaults('oak'), balance, style: 'Cartoon', windOn: true }
    const { group, animations } = exportScene(p, false, 'wind')
    try {
      // The geometry bounding box also includes motion. Measure the base positions in metres.
      const positions = group.getObjectByName('Foliage').geometry.attributes.position
      const box = new Box3().setFromBufferAttribute(positions)
      assert((box.max.x + box.min.x) * Math.sign(balance) > 0.1 * p.height)
      assert(Math.abs(box.max.y - p.height) < 1e-5)
      assert(animations[0].validate())
    } finally {
      disposePlant(group)
    }
  }
})
