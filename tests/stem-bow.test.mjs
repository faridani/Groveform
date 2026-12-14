import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { clean, defaults, library } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { bowStems } from '../src/stem-bow.js'
import { illustration } from '../src/illustration.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'
import { exportScene } from '../src/export.js'
import { createPlant, disposePlant } from '../src/mesh.js'

const near = (a, b, eps = 1e-8) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)

test('Stem bow is zero in existing projects and round-trips as a signed percentage', () => {
  const old = defaults('palm')
  delete old.stembow
  assert.equal(clean(old).stembow, 0)
  assert.deepEqual(grow(old, 0), grow(clean(old), 0))
  assert.equal(schema.properties.stembow.default, 0)
  for (const value of [-30, 0, 17, 30]) {
    const job = plan({}, parseFlags(['--species', 'palm', '--stembow', String(value)]))
    assert.equal(job.plant.stembow, value)
    assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  }
  for (const stembow of [-31, 12.5, 31])
    assert.throws(() => plan({ species: 'palm', stembow }), /stembow/)
})

test('a sparse stem bends at mid-height and a shared joint moves exactly once', () => {
  for (const stembow of [-30, 30]) {
    const base = new Vector3(0, 0, 0),
      top = new Vector3(0, 2, 0)
    const elbow = new Vector3(0, 1, 0)
    const tip = new Vector3(1, 1, 1)
    const foot = new Vector3(-1, 0, 1)
    const limbs = [
      { role: 'trunk', points: [base, elbow, top] },
      { role: 'branch', points: [elbow, tip] },
      { role: 'root', points: [elbow, new Vector3(-1, 0.4, 1), foot] },
    ]
    const sprays = [{ c: tip.clone().addScalar(0.1), anchor: tip }]
    bowStems({ limbs, sprays, blades: [], ornaments: [] }, { stembow })
    assert.equal(limbs[0].points.length, 17)
    assert.equal(limbs[0].points[8], elbow)
    assert.equal(limbs[1].points[0], elbow)
    assert.equal(limbs[2].points[0], elbow)
    near(elbow.x, stembow * 0.02)
    near(limbs[0].points[4].x, elbow.x * 0.75 ** 2)
    near(limbs[0].points[12].x, limbs[0].points[4].x)
    near(sprays[0].c.x, 1.1 + elbow.x)
    assert.deepEqual(base.toArray(), [0, 0, 0])
    assert.deepEqual(top.toArray(), [0, 2, 0])
    assert.deepEqual(foot.toArray(), [-1, 0, 1])
  }
})

test('structural curves keep roots planted and support the same shoots at high detail', () => {
  for (const id of ['oak', 'mangrove', 'spruce']) {
    const p = { ...defaults(id), spiral: 62, taper: 28, branches: 4 }
    const plain = grow(p, 0)
    const curved = grow({ ...p, stembow: 25 }, 0)
    const fine = grow({ ...p, stembow: 25 }, 2)
    assert.deepEqual(fine.sprays, curved.sprays)
    assert.deepEqual(fine.limbs.slice(0, curved.limbs.length), curved.limbs)
    assert(curved.sprays.some((s, i) => s.c.x - plain.sprays[i].c.x > 0.05))
    for (const [i, limb] of plain.limbs.entries()) {
      if (limb.role !== 'root') continue
      if (id === 'mangrove') assert.deepEqual(curved.limbs[i].points.at(-1), limb.points.at(-1))
      else assert.deepEqual(curved.limbs[i], limb)
    }
  }
})

test('petals, hanging flowers and segmented lotus pads follow their attachment intact', () => {
  for (const id of ['poppy', 'calla', 'lotus', 'fuchsia']) {
    const p = { ...defaults(id), spiral: 85, bloomsize: 128, health: 'Semi-healthy' }
    const plain = grow(p, 0),
      bent = grow({ ...p, stembow: -25 }, 0)
    assert.equal(plain.blades.length, bent.blades.length)
    let moved = false
    for (const [i, blade] of plain.blades.entries()) {
      if (blade.part === 'leaf' && id !== 'lotus') continue
      const b = bent.blades[i]
      near(blade.tip.x - blade.base.x, b.tip.x - b.base.x)
      near(blade.tip.distanceTo(blade.base), b.tip.distanceTo(b.base))
      if (Math.abs(b.base.x - blade.base.x) > 0.01) moved = true
    }
    for (const [i, head] of plain.ornaments.entries()) {
      const b = bent.ornaments[i]
      assert.deepEqual(head.radii, b.radii)
      assert.deepEqual(head.axis, b.axis)
      if (Math.abs(b.center.x - head.center.x) > 0.01) moved = true
    }
    assert(moved, id)
  }
})

test('basal leaves bow between the endpoints with matching sheaths and fall pivots', () => {
  for (const id of ['agave', 'grass']) {
    const p = { ...defaults(id), stembow: 30, spiral: -60, branches: 5 }
    const model = grow(p, 0)
    const blade = model.blades[0]
    const { base, tip, arcX } = blade
    assert(model.blades.some((b) => Math.abs(b.arcX) > 0.04))
    const support = model.limbs.find((l) => l.points[0] === base).points[1]
    near(support.x, base.x + 0.12 * (tip.x - base.x) + 4 * 0.12 * 0.88 * arcX)
    const pivot = (base.x + tip.x) / 2 + arcX
    for (const style of ['Low poly', 'Wirework']) {
      const tree = createPlant({ ...p, style })
      try {
        const { fall } = tree.getObjectByName('Foliage').geometry.attributes
        near(fall.getX(0), pivot, 1e-6)
      } finally {
        disposePlant(tree)
      }
    }
    assert(illustration(p).includes('data-x="' + Math.round(pivot * 1000) + '"'))
  }
})

test('the entire plant library stays finite at both extremes in 2D', () => {
  for (const { id } of library) {
    const p = {
      ...defaults(id),
      mode: '2D',
      style: 'Illustration',
      balance: 54,
      lift: 23,
      health: 'Semi-healthy',
    }
    const left = illustration({ ...p, stembow: -30 })
    const right = illustration({ ...p, stembow: 30 })
    assert(!/NaN|undefined|Infinity/.test(left + right), id)
    assert(left !== right, id)
  }
})

test('animated exports keep the curved rest shape and requested top height', () => {
  for (const stembow of [-25, 25]) {
    const p = { ...defaults('palm'), style: 'Low poly', twist: 0, windOn: true, stembow }
    const { group, animations } = exportScene(p, false, 'wind')
    try {
      const wood = group.getObjectByName('Wood').geometry.attributes.position
      const box = new Box3().setFromBufferAttribute(wood)
      const foliage = group.getObjectByName('Foliage').geometry.attributes.position
      box.union(new Box3().setFromBufferAttribute(foliage))
      near(box.max.y, p.height, 1e-5)
      let sum = 0,
        count = 0
      for (let i = 0; i < wood.count; i++)
        if (Math.abs(wood.getY(i) / p.height - 0.5) < 0.05) {
          sum += wood.getX(i)
          count++
        }
      assert((Math.sign(stembow) * sum) / count > 0.1 * p.height)
      assert.equal(group.userData.groveform.stembow, stembow)
      assert(animations[0].validate())
    } finally {
      disposePlant(group)
    }
  }
})
