import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byID, defaults, seasons, leafAmount } from '../src/catalog.js'
import { decoration, vectorStyles } from '../src/parameters.js'
import { grow, hasShedParts } from '../src/grow.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { drawLantern } from '../src/lantern.js'
import { illustration } from '../src/illustration.js'
import { exportScene } from '../src/export.js'
import { plan, parseFlags } from '../tools/job.mjs'

const preset = (season) => defaults('lantern', season)
const sp = byID('lantern')

test('lantern buds, flowers, bright husks and dry ribs grow on the same hooked stalks', () => {
  const year = seasons.map((season) => grow({ ...preset(season), fullness: 100 }, 0))
  const [spring, summer, autumn, winter] = year
  assert.equal(summer.blades.length, 9 * sp.branches)
  assert.equal(summer.ornaments.length, 4 * sp.branches)
  assert.deepEqual(
    seasons.map((s) => decoration(sp, s).label),
    ['Buds', 'Flowers & husks', 'Lanterns', 'Dry husks'],
  )
  assert(spring.ornaments.length && spring.ornaments.every((h) => h.stage === 'bud'))
  assert.deepEqual(new Set(summer.ornaments.map((h) => h.stage)), new Set(['husk', 'flower']))
  assert(
    autumn.ornaments.length &&
      autumn.ornaments.every((h) => h.stage === 'husk' && h.tint === sp.form.husk),
  )
  assert.equal(winter.blades.length, 0)
  assert(
    winter.ornaments.length &&
      winter.ornaments.every(
        (h) => h.stage === 'cage' && autumn.ornaments.some((a) => a.rank === h.rank),
      ),
  )
  for (const model of year) {
    assert.deepEqual(model.limbs, summer.limbs)
    const stems = model.limbs.filter((l) => l.role === 'trunk')
    const stalks = model.limbs.filter((l) => l.role === 'branch')
    assert.equal(stems.length, sp.branches)
    for (const stalk of stalks)
      assert(
        stems.some((stem) => stem.points.some((pt, i) => i % 6 === 0 && pt.equals(stalk.points[0]))),
      )
    for (const head of model.ornaments) {
      assert(stalks.some((s) => s.points.at(-1) === head.center))
      assert.deepEqual(head.center, summer.ornaments.find((h) => h.rank === head.rank).center)
      assert(Math.abs(head.axis.length() - 1) < 1e-9 && head.axis.y < 0)
    }
  }
})

test('health, color and density can change a Chinese Lantern crop independently of its shoots', () => {
  const p = { ...preset('Summer'), spiral: 81, stembow: -9, taper: 31, leafwidth: 129 }
  const plain = grow(p)
  const sick = grow({ ...p, health: 'Sick' })
  assert(sick.ornaments.length < plain.ornaments.length && sick.blades.length < plain.blades.length)
  assert.deepEqual(sick.limbs, plain.limbs)
  const bare = grow({ ...p, bloom: 0 })
  assert.deepEqual(bare.blades, plain.blades)
  assert.equal(bare.ornaments.length, 0)
  const job = plan({ version: 1, plant: p }, parseFlags(['--accent', '#8a4a9b', '--bloomsize', '130']))
  const changed = grow(job.plant, 2)
  assert.deepEqual(changed.limbs, plain.limbs)
  assert.deepEqual(changed.blades, plain.blades)
  assert.equal(changed.ornaments.length, plain.ornaments.length)
  for (const [i, head] of changed.ornaments.entries()) {
    const original = plain.ornaments[i]
    assert.deepEqual(head.center, original.center)
    assert.equal(head.tint, '#8a4a9b')
    assert.deepEqual(head.radii, original.radii.clone().multiplyScalar(1.3))
  }
})

test('each bell or fruit has a single fall pivot and closed components, including all ten winter ribs', () => {
  for (const season of seasons) {
    const p = {
      ...preset(season),
      style: 'Low poly',
      bloomsize: 180,
      lift: -60,
      droop: 100,
      fullness: 100,
    }
    const model = grow(p, 0)
    const plant = createPlant(p, null, { model })
    try {
      const geo = plant.getObjectByName('Foliage').geometry
      const { fall, position } = geo.attributes
      for (const stage of new Set(model.ornaments.map((h) => h.stage))) {
        const head = model.ornaments.find((h) => h.stage === stage)
        const rank = Math.fround(head.rank)
        const pivot = drawLantern(p, head).pivot.toArray().map(Math.fround)
        let vertices = 0,
          faces = 0
        for (let i = 0; i < position.count; i++) {
          if (fall.getW(i) !== rank) continue
          vertices++
          assert(position.getY(i) >= 0)
          assert.deepEqual([fall.getX(i), fall.getY(i), fall.getZ(i)], pivot)
        }
        const edges = new Map()
        const idx = geo.index.array
        for (let i = 0; i < idx.length; i += 3) {
          if (fall.getW(idx[i]) !== rank) continue
          faces++
          for (let k = 0; k < 3; k++) {
            const a = idx[i + k],
              b = idx[i + ((k + 1) % 3)]
            assert.equal(fall.getW(a), rank)
            const key = Math.min(a, b) + ',' + Math.max(a, b)
            edges.set(key, (edges.get(key) ?? 0) + 1)
          }
        }
        assert([...edges.values()].every((n) => n === 2))
        const count = { cage: 11, flower: 2, bud: 1, husk: 1 }[stage]
        assert.equal(vertices - edges.size + faces, 2 * count)
      }
      for (const style of vectorStyles) {
        const svg = illustration({ ...p, mode: '2D', style })
        assert.doesNotMatch(svg, /undefined|NaN|Infinity/)
        assert.equal(svg.match(/data-r=/g).length, model.blades.length + model.ornaments.length)
        const head = model.ornaments[0]
        const { pivot } = drawLantern(p, head)
        assert(
          svg.includes(
            'data-r="' +
              head.rank.toFixed(5) +
              '" data-x="' +
              Math.round(1000 * pivot.x) +
              '" data-y="' +
              Math.round(-1000 * pivot.y) +
              '"',
          ),
        )
      }
    } finally {
      disposePlant(plant)
    }
  }
})

test('the editor and CLI allow winter shedding only while husks remain', () => {
  const job = { species: 'lantern', season: 'winter', animation: 'shake', style: 'low-poly' }
  const { plant } = plan(job)
  assert.equal(leafAmount(plant), 0)
  assert(hasShedParts(plant))
  assert(!hasShedParts({ ...plant, bloom: 0 }))
  const last = Math.max(...grow(plant, 0).ornaments.map((h) => h.rank))
  const loss = (1 + last) / 2
  assert(!hasShedParts({ ...plant, loss }))
  assert.throws(() => plan({ ...job, loss }), /foliage/)
  for (const options of [{ bloom: 0 }, { fullness: 0 }, { species: 'oak' }])
    assert.throws(() => plan({ ...job, ...options }), /foliage/)
  const { group, animations } = exportScene(plant, false, 'shake')
  try {
    assert(animations[0].validate())
    const geometry = group.getObjectByName('Foliage').geometry
    assert(geometry.morphAttributes.position.some((target) => target.array.some((n) => n !== 0)))
  } finally {
    disposePlant(group)
  }
})
