import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean, library } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { parseFlags, plan, schema } from '../tools/job.mjs'

test('taper is neutral for existing projects, signed in the CLI and saved by the editor', () => {
  const legacy = defaults('maple')
  delete legacy.taper
  assert.equal(clean(legacy).taper, 0)
  assert.equal(schema.properties.taper.default, 0)
  assert.deepEqual(grow(legacy, 0), grow(clean(legacy), 0))
  const p = plan({}, parseFlags(['--species', 'maple', '--taper', '-85'])).plant
  assert.equal(p.taper, -85)
  assert.deepEqual(plan({ version: 1, plant: p }).plant, p)
  for (const taper of [-101, 100.5, 101]) assert.throws(() => plan({ species: 'maple', taper }))
})

test('opposite tapers narrow opposite ends of the canopy and leave the roots fixed', () => {
  const p = defaults('spruce')
  const original = grow(p, 0)
  const narrowTop = grow({ ...p, taper: 100 }, 0)
  const narrowBase = grow({ ...p, taper: -100 }, 0)
  const roots = (m) => m.limbs.filter((l) => l.role === 'root')
  assert(roots(original).length)
  for (const shape of [narrowTop, narrowBase]) {
    assert.deepEqual(roots(shape), roots(original))
    assert.equal(shape.limbs.length, original.limbs.length)
    assert.equal(shape.sprays.length, original.sprays.length)
  }
  let low = 0,
    high = 0
  original.sprays.forEach((s, i) => {
    const a = narrowTop.sprays[i],
      b = narrowBase.sprays[i]
    for (const k of [a, b]) {
      assert.equal(s.c.y, k.c.y)
      assert.equal(s.ry, k.ry)
      const factor = k.rx / s.rx
      assert(Math.abs(k.rz / s.rz - factor) < 1e-10)
      assert(Math.abs(k.c.x - s.c.x * factor) < 1e-10)
      assert(Math.abs(k.c.z - s.c.z * factor) < 1e-10)
    }
    if (s.c.y < 0.3) {
      low++
      assert.equal(a.rx, s.rx)
      assert(b.rx < s.rx * 0.35)
    } else if (s.c.y > 0.89) {
      high++
      assert(a.rx < s.rx * 0.35)
      assert(b.rx > s.rx * 0.99)
    }
  })
  assert(low && high)
})

test('vector and high detail models use the same tapered framework and flower proportions', () => {
  const p = { ...defaults('maple'), taper: 85, branches: 3 }
  const basic = grow(p, 0),
    fine = grow(p, 2)
  assert.deepEqual(basic.sprays, fine.sprays)
  assert.deepEqual(basic.limbs, fine.limbs.slice(0, basic.limbs.length))
  assert.notEqual(illustration(p), illustration({ ...p, taper: 0 }))
  for (const id of ['poppy', 'calla', 'wisteria']) {
    const q = defaults(id, 'Spring')
    const a = grow(q, 0),
      b = grow({ ...q, taper: 85 }, 0)
    const petals = (m) => m.blades.filter((t) => t.part !== 'leaf')
    assert(petals(a).length, id)
    const after = petals(b)
    petals(a).forEach(({ base, tip }, i) => {
      const next = after[i]
      assert(tip.clone().sub(base).distanceTo(next.tip.clone().sub(next.base)) < 1e-9, id)
    })
    assert.notDeepEqual(petals(a)[0].base, after[0].base, id)
  }
})

test('both taper extremes produce finite seasonal artwork for every species', () => {
  for (const sp of library) {
    for (const taper of [-100, 100]) {
      const p = {
        ...defaults(sp.id, 'Spring'),
        taper,
        style: 'Illustration',
        mode: '2D',
        health: 'Semi-healthy',
        lift: 35,
        lean: -12,
      }
      const svg = illustration(p)
      assert(!/NaN|Infinity|undefined/.test(svg), sp.id)
    }
  }
})
