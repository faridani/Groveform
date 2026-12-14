import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three'
import { clean, defaults, library } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'

test('old projects start at zero and the CLI accepts signed whole degrees', () => {
  const old = defaults('calla')
  delete old.spiral
  assert.equal(clean(old).spiral, 0)
  assert.deepEqual(grow(old), grow(clean(old)))
  assert.equal(schema.properties.spiral.default, 0)
  for (const spiral of [-270, 33, 270]) {
    const job = plan({}, parseFlags(['--species', 'calla', '--spiral', String(spiral)]))
    assert.equal(job.plant.spiral, spiral)
    assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  }
  for (const spiral of [-271, 271, 95.5]) assert.throws(() => plan({ species: 'calla', spiral }))
})

test('shared joints turn once, with fixed feet, unchanged radii and the same scaffold at high detail', () => {
  for (const id of ['oak', 'mangrove', 'bamboo']) {
    const p = defaults(id)
    const plain = grow(p, 0)
    for (const spiral of [-210, 210]) {
      const q = { ...p, spiral }
      const shaped = grow(q, 0)
      const fine = grow(q, 2)
      assert.deepEqual(fine.sprays, shaped.sprays)
      assert.deepEqual(fine.limbs.slice(0, shaped.limbs.length), shaped.limbs)
      let changed = 0
      for (const [i, limb] of plain.limbs.entries()) {
        for (const [k, point] of limb.points.entries()) {
          const next = shaped.limbs[i].points[k]
          if (point.y <= 0 || (limb.role === 'root' && id === 'oak')) {
            assert.deepEqual(next, point)
            continue
          }
          const t = Math.min(1, point.y)
          const a = ((spiral * Math.PI) / 180) * t * t * (3 - 2 * t)
          assert.equal(next.y, point.y)
          assert(Math.abs(next.x - (point.x * Math.cos(a) - point.z * Math.sin(a))) < 1e-10, id)
          assert(Math.abs(next.z - (point.x * Math.sin(a) + point.z * Math.cos(a))) < 1e-10, id)
          if (point.distanceTo(next) > 0.01) changed++
        }
      }
      assert(changed > 10, id)
      for (const [i, spray] of plain.sprays.entries()) {
        const after = shaped.sprays[i]
        for (const key of ['rx', 'ry', 'rz']) assert.equal(after[key], spray[key])
        assert(Math.abs(spray.c.length() - after.c.length()) < 1e-10)
      }
    }
  }
})

test('flower heads stay intact and basal leaves turn with their supporting sheaths', () => {
  for (const id of ['calla', 'poppy', 'wisteria', 'lotus', 'bottlebrush', 'grass', 'agave']) {
    const p = { ...defaults(id, 'Spring'), fullness: 100 }
    const plain = grow(p, 0)
    const shaped = grow({ ...p, spiral: -235 }, 0)
    assert.equal(plain.blades.length, shaped.blades.length)
    assert(plain.blades.length > 0)
    const bases = new Map()
    for (const [i, b] of shaped.blades.entries()) {
      const old = plain.blades[i]
      assert(Math.abs(b.base.distanceTo(b.tip) - old.base.distanceTo(old.tip)) < 1e-9, id)
      assert(Math.abs(b.side.length() - old.side.length()) < 1e-9, id)
      if (!bases.has(b.rank)) bases.set(b.rank, i)
      const j = bases.get(b.rank)
      assert(
        Math.abs(b.tip.distanceTo(shaped.blades[j].tip) - old.tip.distanceTo(plain.blades[j].tip)) <
          1e-9,
        id,
      )
      if (id === 'grass' || id === 'agave') {
        const support = shaped.limbs.find((l) => l.points[0] === b.base).points[1]
        for (const k of ['x', 'z'])
          assert(Math.abs(support[k] - b.base[k] - 0.12 * (b.tip[k] - b.base[k])) < 1e-9, id)
      }
    }
    assert(
      plain.blades.some((b, i) => b.tip.distanceTo(shaped.blades[i].tip) > 0.01),
      id,
    )
  }
})

test('extreme spirals compose with health and crown controls in vector art across the library', () => {
  for (const sp of library) {
    const p = {
      ...defaults(sp.id),
      mode: '2D',
      style: 'Illustration',
      health: 'Semi-healthy',
      taper: -36,
      balance: 18,
    }
    const left = illustration({ ...p, spiral: -270 }),
      right = illustration({ ...p, spiral: 270 })
    assert(!/NaN|undefined|Infinity/.test(left + right), sp.id)
    assert(left !== right, sp.id)
  }
})

test('opposite spirals change the exported rest mesh with the same height and valid wind clips', () => {
  const positions = []
  for (const spiral of [-210, 210]) {
    const p = {
      ...defaults('calla'),
      style: 'Cartoon',
      branches: 7,
      seed: 872,
      spiral,
      windOn: true,
      torsion: 65,
    }
    const { group, animations } = exportScene(p, false, 'wind')
    try {
      const vertices = group.getObjectByName('Foliage').geometry.attributes.position
      positions.push(vertices.array.slice())
      const box = new Box3().setFromBufferAttribute(vertices)
      assert(Math.abs(box.max.y - p.height) < 1e-5)
      assert(animations[0].validate())
    } finally {
      disposePlant(group)
    }
  }
  assert(positions[0].some((n, i) => Math.abs(n - positions[1][i]) > 0.05))
})
