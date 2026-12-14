import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { defaults, seasons, byID } from '../src/catalog.js'
import { decoration, vectorStyles } from '../src/parameters.js'
import { grow, hasShedParts } from '../src/grow.js'
import { drawRose, roseMesh } from '../src/rose.js'
import { illustration } from '../src/illustration.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'
import { plan, parseFlags } from '../tools/job.mjs'

const preset = (season) => defaults('rose', season)
const sp = byID('rose')

test('one terminal and two lateral roses per cane ripen at fixed sites', () => {
  const year = seasons.map((season) => grow({ ...preset(season), fullness: 100 }, 0))
  const [spring, summer, autumn, winter] = year
  assert.equal(summer.ornaments.length, 3 * sp.branches)
  assert.equal(summer.limbs.filter((l) => l.role === 'trunk').length, sp.branches)
  assert.deepEqual(
    seasons.map((season) => decoration(sp, season).label),
    ['Buds', 'Flowers', 'Rose hips', 'Dry hips'],
  )
  assert(spring.ornaments.length > 0 && spring.ornaments.every((h) => h.stage === 'bud'))
  assert(summer.ornaments.every((h) => h.stage === 'flower' && h.tint === sp.form.petal))
  assert(
    autumn.ornaments.length > 0 &&
      autumn.ornaments.every((h) => h.stage === 'hip' && h.tint === sp.form.hip),
  )
  assert(winter.ornaments.length > 0 && winter.ornaments.length < autumn.ornaments.length)
  assert(
    winter.ornaments.every((h) => h.stage === 'dry' && autumn.ornaments.some((a) => a.rank === h.rank)),
  )
  assert.equal(winter.blades.length, 0)
  for (const tree of year) {
    assert.deepEqual(tree.limbs, summer.limbs)
    for (const head of tree.ornaments) {
      const stem = tree.limbs.find((l) => l.points.at(-1) === head.center)
      assert(stem)
      assert(Math.abs(head.axis.length() - 1) < 1e-8 && head.axis.y > 0)
      const site = summer.ornaments.find((x) => x.rank === head.rank)
      assert.deepEqual(head.center, site.center)
      assert.deepEqual(head.axis, site.axis)
    }
    const groups = new Map()
    for (const b of tree.blades) {
      assert(tree.limbs.some((l) => l.points.includes(b.base)))
      groups.set(b.rank, (groups.get(b.rank) ?? 0) + 1)
    }
    for (const size of groups.values()) assert.equal(size, 5)
  }
  assert.equal(summer.blades.length, sp.branches * 11 * 5)
})

test('Hansa Rose responds to health, thinning and saved CLI controls while retaining the canes', () => {
  const p = { ...preset(), spiral: -78, stembow: 13, espalier: 53, leafwidth: 160 }
  const model = grow(p)
  const sick = grow({ ...p, health: 'Sick' })
  assert(sick.blades.length < model.blades.length && sick.ornaments.length < model.ornaments.length)
  assert.deepEqual(sick.limbs, model.limbs)
  const bare = grow({ ...p, bloom: 0 })
  assert.equal(bare.ornaments.length, 0)
  assert.deepEqual(bare.blades, model.blades)
  const job = plan({ version: 1, plant: p }, parseFlags(['--accent', '#e9aa42', '--bloomsize', '140']))
  assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  const tinted = grow(job.plant, 2)
  assert.deepEqual(tinted.limbs, model.limbs)
  assert.deepEqual(tinted.blades, model.blades)
  assert.equal(tinted.ornaments.length, model.ornaments.length)
  for (const [i, head] of tinted.ornaments.entries()) {
    assert.equal(head.tint, '#e9aa42')
    assert.deepEqual(head.center, model.ornaments[i].center)
    assert.deepEqual(head.radii, model.ornaments[i].radii.clone().multiplyScalar(1.4))
  }
})

test('curled petals, sepals and fruit use one SVG and mesh pivot, with real extra detail', () => {
  for (const season of seasons) {
    const p = { ...preset(season), bloomsize: 180, fullness: 100, droop: 100, lift: -60 }
    const model = grow(p, 0)
    const head = model.ornaments[0]
    const { pivot, art } = drawRose(p, head)
    const counts = []
    for (const [poly, detailed] of [
      [true, false],
      [false, false],
      [false, true],
    ]) {
      const points = [],
        indices = []
      const buf = {
        get n() {
          return points.length
        },
        point(pt, u, v, color, origin, rank) {
          assert(pt.y >= 0 && Number.isFinite(pt.lengthSq()))
          assert(u > 0.3 && u < 0.7 && v > 0.25 && v < 0.8)
          assert.deepEqual(origin, pivot)
          assert.equal(rank, head.rank)
          points.push(pt)
        },
        face(...tri) {
          indices.push(tri)
        },
      }
      roseMesh(buf, p, head, poly, detailed)
      const ab = new Vector3(),
        ac = new Vector3()
      for (const [a, b, c] of indices) {
        ab.subVectors(points[b], points[a])
        ac.subVectors(points[c], points[a])
        assert(ab.cross(ac).lengthSq() > 0)
      }
      counts.push(indices.length)
    }
    assert(counts[0] < counts[1] && counts[1] < counts[2])
    if (season === 'Summer') {
      assert(counts[2] > 4000)
      assert.equal(art.match(/<g transform="rotate/g).length, 22)
    }
    for (const style of vectorStyles) {
      const svg = illustration({ ...p, mode: '2D', style })
      assert.doesNotMatch(svg, /NaN|undefined|Infinity/)
      assert.equal(svg.match(/data-r=/g).length, model.ornaments.length + model.blades.length)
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
  }
})

test('winter hips support shaking until the last one falls and summer flowers carry all three clips', () => {
  const job = {
    species: 'rose',
    season: 'winter',
    animation: 'shake',
    shed: 100,
    litter: true,
    style: 'low-poly',
  }
  const { plant } = plan(job)
  assert(hasShedParts(plant))
  const last = Math.max(...grow(plant, 0).ornaments.map((h) => h.rank))
  for (const options of [{ bloom: 0 }, { fullness: 0 }, { loss: (last + 1) / 2 }]) {
    assert(!hasShedParts({ ...plant, ...options }))
    assert.throws(() => plan({ ...job, ...options }), /foliage/)
  }
  for (const [season, clip] of [
    ['Winter', 'shake'],
    ['Summer', 'wind'],
    ['Summer', 'shake'],
    ['Summer', 'die'],
  ]) {
    const p = { ...preset(season), style: 'Low poly', branches: 4, litter: true, shed: 100 }
    const { group, animations } = exportScene(p, false, clip)
    try {
      assert.equal(group.userData.groveform.id, 'rose')
      assert(animations[0].validate())
      const geo = group.getObjectByName('Foliage').geometry
      assert(geo.morphAttributes.position.some((a) => a.array.some((x) => Math.abs(x) > 0.001)))
      for (const pose of geo.morphAttributes.position) assert(pose.array.every(Number.isFinite))
    } finally {
      disposePlant(group)
    }
  }
})
