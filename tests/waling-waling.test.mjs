import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byID, defaults, seasons } from '../src/catalog.js'
import { decoration, vectorStyles } from '../src/parameters.js'
import { grow } from '../src/grow.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { drawWaling } from '../src/waling-waling.js'
import { illustration } from '../src/illustration.js'
import { plan, parseFlags } from '../tools/job.mjs'

const p = defaults('waling-waling')
const species = byID(p.id)

test('mounted stems keep strap leaves and aerial roots through every season', () => {
  const year = seasons.map((season) => grow({ ...defaults(p.id, season), fullness: 100 }, 0))
  const [spring, summer, autumn, winter] = year
  // A trunk mount with a stub, one stem per branch and three flower spikes.
  assert.equal(autumn.limbs.filter((l) => l.role === 'trunk').length, 2)
  assert.equal(autumn.limbs.filter((l) => l.role === 'branch').length, p.branches)
  assert.equal(autumn.limbs.filter((l) => l.role === 'spike').length, 3)
  // Silvery aerial roots and their tips outnumber the stems many times over.
  assert(autumn.limbs.filter((l) => l.role === 'stubble').length > 8 * p.branches)
  assert.deepEqual(
    seasons.map((s) => decoration(species, s)?.label),
    ['Buds', 'Flowers', 'Flowers', 'Flowers'],
  )
  assert(spring.ornaments.length && spring.ornaments.every((o) => o.stage === 'bud'))
  assert(summer.ornaments.some((o) => o.stage === 'flower'))
  assert(summer.ornaments.some((o) => o.stage === 'bud'))
  assert(autumn.ornaments.every((o) => o.stage === 'flower'))
  // A few long-lasting blooms linger into winter above evergreen leaves.
  assert(winter.ornaments.length > 0 && winter.ornaments.length < autumn.ornaments.length)
  assert(winter.blades.length > 0)
  for (const plant of year) {
    assert.deepEqual(plant.limbs, autumn.limbs)
    for (const o of plant.ornaments) {
      assert(Math.abs(o.axis.length() - 1) < 1e-9)
      assert(o.center.y > 0.4)
    }
  }
})

test('Waling-Waling stays mounted with dense stems and attaches every flower to a spike', () => {
  for (const branches of [3, 8, 28]) {
    const tree = grow({ ...p, branches, fullness: 100 }, 0)
    const mount = tree.limbs.find((l) => l.role === 'trunk')
    const nodes = new Set(tree.limbs.filter((l) => l.role === 'spike').flatMap((l) => l.points))
    assert(tree.ornaments.length > 0)
    for (const head of tree.ornaments) assert(nodes.has(head.center))
    for (const stem of tree.limbs.filter((l) => l.role === 'branch')) {
      assert(mount.points.some((pt) => pt.distanceTo(stem.points[0]) < 1e-8))
      assert(stem.points.every((pt) => pt.y >= 0))
    }
  }
})

test('Waling-Waling bloom controls survive project and CLI edits without moving the mount', () => {
  const job = plan(
    {},
    parseFlags([
      '--species',
      'waling-waling',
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
  const plant = grow(job.plant, 0)
  const sick = grow({ ...job.plant, health: 'Sick' }, 0)
  assert(sick.blades.length < plant.blades.length && sick.ornaments.length < plant.ornaments.length)
  assert.deepEqual(sick.limbs, plant.limbs)
  const bare = grow({ ...job.plant, bloom: 0 }, 0)
  assert.equal(bare.ornaments.length, 0)
  assert.deepEqual(bare.blades, plant.blades)
  const changed = plan(
    { version: 1, plant: job.plant },
    parseFlags(['--accent', '#496cef', '--bloomsize', '145']),
  )
  const large = grow(changed.plant, 2)
  assert.deepEqual(large.limbs, plant.limbs)
  assert.equal(large.ornaments.length, plant.ornaments.length)
  for (const [i, flower] of large.ornaments.entries()) {
    const before = plant.ornaments[i]
    assert.deepEqual(flower.center, before.center)
    assert.deepEqual(flower.axis, before.axis)
    assert.equal(flower.tint, '#496cef')
    assert(Math.abs(flower.radii.x / before.radii.x - 1.45) < 1e-9)
    const fills = (head) =>
      [...drawWaling(job.plant, head).art.matchAll(/fill="(#[a-f0-9]+)"/g)].map((m) => m[1])
    const colors = fills(flower),
      source = fills(before)
    assert(colors.some((color, i) => color !== source[i]))
  }
})

test('a Waling-Waling bud or two-tone flower sheds as a single ornament', () => {
  for (const [season, parts] of [
    ['Spring', 2],
    ['Autumn', 8],
  ]) {
    const settings = {
      ...defaults(p.id, season),
      style: 'Low poly',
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
      const pivot = drawWaling(settings, head).pivot.toArray().map(Math.fround)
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
