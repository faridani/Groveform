import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byID, defaults, seasons } from '../src/catalog.js'
import { decoration, vectorStyles } from '../src/parameters.js'
import { grow } from '../src/grow.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { drawFrangipani } from '../src/frangipani.js'
import { illustration } from '../src/illustration.js'
import { plan, parseFlags } from '../tools/job.mjs'

const p = defaults('frangipani')
const species = byID(p.id)

test('each fork ends in two leaf fans and retains its attachment sites through winter', () => {
  const year = seasons.map((season) => grow({ ...defaults(p.id, season), fullness: 100 }, 0))
  const [spring, summer, autumn, winter] = year
  const boughs = summer.limbs.filter((l) => l.role === 'branch')
  const joints = new Set(boughs.map((l) => l.points[0]))
  const tips = new Set(boughs.map((l) => l.points.at(-1)).filter((t) => !joints.has(t)))
  assert.equal(tips.size, 2 * p.branches)
  for (const tip of tips) {
    assert.equal(summer.ornaments.filter((o) => o.center === tip).length, 3)
    assert(summer.blades.some((b) => b.base === tip))
  }
  assert.deepEqual(
    seasons.map((s) => decoration(species, s)?.label),
    ['Buds', 'Flowers', 'Seed pods', undefined],
  )
  assert(spring.ornaments.length && spring.ornaments.every((o) => o.stage === 'bud'))
  assert(summer.ornaments.every((o) => o.stage === 'flower'))
  assert(
    autumn.ornaments.length &&
      autumn.ornaments.every((o) => o.stage === 'pod' && o.tint === species.form.pod),
  )
  assert.equal(new Set(autumn.ornaments.map((o) => o.center)).size, autumn.ornaments.length)
  assert.equal(winter.ornaments.length + winter.blades.length, 0)
  for (const tree of year) {
    assert.deepEqual(tree.limbs, summer.limbs)
    for (const o of tree.ornaments) {
      assert(tree.limbs.some((l) => l.points.at(-1) === o.center))
      assert.deepEqual(o.center, summer.ornaments.find((f) => f.rank === o.rank).center)
      assert(Math.abs(o.axis.length() - 1) < 1e-9)
    }
  }
})

test('Frangipani bloom controls survive project and CLI edits without moving the forks', () => {
  const job = plan(
    {},
    parseFlags([
      '--species',
      'frangipani',
      '--branches',
      '5',
      '--stembow',
      '23',
      '--spiral',
      '-95',
      '--taper',
      '33',
    ]),
  )
  const tree = grow(job.plant, 0)
  const sick = grow({ ...job.plant, health: 'Sick' }, 0)
  assert(sick.blades.length < tree.blades.length && sick.ornaments.length < tree.ornaments.length)
  assert.deepEqual(sick.limbs, tree.limbs)
  const bare = grow({ ...job.plant, bloom: 0 }, 0)
  assert.equal(bare.ornaments.length, 0)
  assert.deepEqual(bare.blades, tree.blades)
  const changed = plan(
    { version: 1, plant: job.plant },
    parseFlags(['--accent', '#496cef', '--bloomsize', '145']),
  )
  const large = grow(changed.plant, 2)
  assert.deepEqual(large.limbs, tree.limbs)
  assert.equal(large.ornaments.length, tree.ornaments.length)
  for (const [i, flower] of large.ornaments.entries()) {
    const before = tree.ornaments[i]
    assert.deepEqual(flower.center, before.center)
    assert.deepEqual(flower.axis, before.axis)
    assert.equal(flower.tint, '#496cef')
    assert(Math.abs(flower.radii.x / before.radii.x - 1.45) < 1e-9)
    const fills = (head) =>
      [...drawFrangipani(job.plant, head).art.matchAll(/fill="(#[a-f0-9]+)"/g)].map((m) => m[1])
    const colors = fills(flower),
      source = fills(before)
    assert.equal(colors.filter((color, i) => color !== source[i]).length, 5)
  }
})

test('a Frangipani bud, five petals and throat, or two seed pods shed as a single ornament', () => {
  for (const [season, parts] of [
    ['Spring', 1],
    ['Summer', 6],
    ['Autumn', 2],
  ]) {
    const settings = {
      ...defaults(p.id, season),
      style: 'Low poly',
      branches: 5,
      bloomsize: 180,
      droop: 100,
      lift: -60,
    }
    const model = grow(settings, 0)
    const plant = createPlant(settings, null, { model })
    try {
      const geo = plant.getObjectByName('Foliage').geometry
      const { position, fall } = geo.attributes
      const head = model.ornaments[0]
      const rank = Math.fround(head.rank)
      const pivot = drawFrangipani(settings, head).pivot.toArray().map(Math.fround)
      let vertices = 0
      for (let i = 0; i < position.count; i++) {
        if (fall.getW(i) !== rank) continue
        vertices++
        assert(position.getY(i) >= 0)
        assert.deepEqual([fall.getX(i), fall.getY(i), fall.getZ(i)], pivot)
      }
      const edges = new Map()
      let faces = 0
      const idx = geo.index.array
      for (let i = 0; i < idx.length; i += 3) {
        if (fall.getW(idx[i]) !== rank) continue
        faces++
        for (let j = 0; j < 3; j++) {
          const a = idx[i + j],
            b = idx[i + ((j + 1) % 3)]
          assert.equal(fall.getW(a), rank)
          const key = Math.min(a, b) + ',' + Math.max(a, b)
          edges.set(key, (edges.get(key) ?? 0) + 1)
        }
      }
      assert([...edges.values()].every((n) => n === 2))
      // Each closed swept component contributes two to the Euler characteristic.
      assert.equal(vertices - edges.size + faces, 2 * parts)
      for (const style of vectorStyles) {
        const svg = illustration({ ...settings, mode: '2D', style })
        assert.doesNotMatch(svg, /NaN|undefined|Infinity/)
        assert.equal(svg.match(/data-r=/g).length, model.blades.length + model.ornaments.length)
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
  }
})
