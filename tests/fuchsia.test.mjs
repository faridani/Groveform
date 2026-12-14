import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byID, defaults, seasons } from '../src/catalog.js'
import { decoration, vectorStyles } from '../src/parameters.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { drawFuchsia } from '../src/fuchsia.js'
import { parseFlags, plan } from '../tools/job.mjs'

const p = defaults('fuchsia'),
  species = byID(p.id)

test('fuchsia retains its arching canes and the same pendant sites through the four seasons', () => {
  const year = seasons.map((s) => grow(defaults('fuchsia', s), 0))
  const [spring, summer, autumn, winter] = year
  assert.equal(summer.limbs.filter((l) => l.role === 'trunk').length, p.branches)
  assert.deepEqual(
    seasons.map((season) => decoration(species, season)?.label),
    ['Buds', 'Flowers', 'Berries', undefined],
  )
  assert(spring.ornaments.length && spring.ornaments.every((o) => o.stage === 'bud'))
  assert(summer.ornaments.some((o) => o.stage === 'flower'))
  assert(
    autumn.ornaments.length &&
      autumn.ornaments.every((o) => o.stage === 'berry' && o.tint === species.form.berry),
  )
  assert.equal(winter.ornaments.length + winter.blades.length, 0)
  for (const plant of year) {
    assert.deepEqual(plant.limbs, summer.limbs)
    for (const o of plant.ornaments) {
      assert(plant.limbs.some((l) => l.points.includes(o.center)))
      assert.deepEqual(summer.ornaments.find((t) => t.rank === o.rank).center, o.center)
      assert(Math.abs(o.axis.length() - 1) < 1e-9 && o.axis.y < -0.9)
    }
  }
})

test('health thins fuchsia and its CLI bloom controls keep shared joints and violet corollas', () => {
  const flags = parseFlags([
    '--species',
    'fuchsia',
    '--spiral',
    '112',
    '--balance',
    '-56',
    '--taper',
    '36',
    '--lean',
    '-4',
  ])
  const job = plan({}, flags)
  const full = grow(job.plant, 0)
  const sick = grow({ ...job.plant, health: 'Sick' }, 0)
  const bare = grow({ ...job.plant, bloom: 0 }, 0)
  assert(sick.blades.length < full.blades.length && sick.ornaments.length < full.ornaments.length)
  assert.equal(bare.ornaments.length, 0)
  assert.deepEqual(bare.blades, full.blades)
  const project = plan(
    { version: 1, plant: job.plant },
    parseFlags(['--bloomsize', '145', '--accent', '#ff8a00']),
  )
  const changed = grow(project.plant, 2)
  assert.equal(changed.ornaments.length, full.ornaments.length)
  for (const [i, o] of changed.ornaments.entries()) {
    const original = full.ornaments[i]
    assert.equal(o.tint, '#ff8a00')
    assert.deepEqual(o.center, original.center)
    assert.deepEqual(o.axis, original.axis)
    assert(Math.abs(o.radii.y / original.radii.y - 1.45) < 1e-9)
    if (o.stage === 'flower') {
      const fills = (head) =>
        [...drawFuchsia(job.plant, head).art.matchAll(/fill="(#[\da-f]{6})"/gi)].map((m) => m[1])
      assert.deepEqual(fills(o).slice(0, -2), fills(original).slice(0, -2))
      assert.notEqual(fills(o).at(-2), fills(original).at(-2))
    }
  }
})

test('a hanging fuchsia and its stamens share one pivot and shedding rank in the mesh and SVG', () => {
  const settings = { ...p, style: 'Low poly', bloomsize: 180, droop: 83, lift: -40, branches: 4 }
  const model = grow(settings, 0)
  const plant = createPlant(settings, null, { model })
  try {
    const geo = plant.getObjectByName('Foliage').geometry
    const { fall, position } = geo.attributes
    const head = model.ornaments.find((o) => o.stage === 'flower')
    const pivot = drawFuchsia(settings, head).pivot.toArray().map(Math.fround)
    const rank = Math.fround(head.rank)
    const edges = new Map()
    let count = 0
    for (let i = 0; i < fall.count; i++) {
      if (fall.getW(i) !== rank) continue
      assert.deepEqual([fall.getX(i), fall.getY(i), fall.getZ(i)], pivot)
      count++
    }
    assert(count >= 260)
    const ranks = new Set(model.ornaments.map((o) => Math.fround(o.rank)))
    for (let i = 0; i < fall.count; i++) if (ranks.has(fall.getW(i))) assert(position.getY(i) >= 0)
    const idx = geo.index.array
    for (let i = 0; i < idx.length; i += 3) {
      if (fall.getW(idx[i]) !== rank) continue
      for (let j = 0; j < 3; j++) {
        const a = idx[i + j],
          b = idx[i + ((j + 1) % 3)]
        assert.equal(fall.getW(a), rank)
        const key = Math.min(a, b) + ',' + Math.max(a, b)
        edges.set(key, (edges.get(key) ?? 0) + 1)
      }
    }
    assert(edges.size > 300 && [...edges.values()].every((n) => n === 2))
    for (const style of vectorStyles) {
      const svg = illustration({ ...settings, mode: '2D', style })
      assert.doesNotMatch(svg, /undefined|NaN|Infinity/)
      assert.equal(svg.match(/data-r=/g).length, model.ornaments.length + model.blades.length)
      assert(
        svg.includes(
          'data-r="' +
            head.rank.toFixed(5) +
            '" data-x="' +
            Math.round(1000 * pivot[0]) +
            '" data-y="' +
            Math.round(-1000 * pivot[1]) +
            '"',
        ),
      )
    }
  } finally {
    disposePlant(plant)
  }
})
