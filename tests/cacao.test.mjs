import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { defaults, seasons, byID } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { cacaoPodMesh } from '../src/cacao.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'cacao'
const p = defaults(id, 'Autumn')

test('Cacao spreads lateral branches in tiers of up to five and bears directly on old wood', () => {
  const tree = grow(p, 0)
  assert.deepEqual(tree, grow(p, 0))
  assert.notDeepEqual(tree.sprays, grow({ ...p, seed: 701 }, 0).sprays)
  const limbs = tree.limbs.filter((l) => l.points.length === 17)
  const levels = limbs.map((l) => l.points[0].y)
  assert.deepEqual(
    [...new Set(levels)].map((y) => levels.filter((z) => z === y).length),
    [5, 5, 3],
  )
  assert(tree.ornaments.some((h) => h.center.y < 0.27))
  assert(tree.ornaments.some((h) => h.center.y > 0.45))
  const wood = new Set(
    tree.limbs.filter((l) => l.role === 'trunk' || limbs.includes(l)).flatMap((l) => l.points),
  )
  for (const pod of tree.ornaments) {
    const stalk = tree.limbs.find((l) => l.points.at(-1) === pod.center)
    assert(wood.has(stalk.points[0]))
  }
})

test('Cacao pods follow the original flower sites and leave the leafy canopy intact', () => {
  const [spring, summer, fall, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  const sites = new Map(spring.ornaments.map((h) => [h.rank, h.center]))
  assert(spring.ornaments.every((h) => h.street === 'cacaoFlower'))
  assert.equal(summer.ornaments.length, fall.ornaments.length)
  assert(summer.ornaments[0].radii.x < fall.ornaments[0].radii.x)
  assert(winter.ornaments.length < fall.ornaments.length)
  for (const model of [summer, fall, winter]) {
    assert.deepEqual(model.limbs, spring.limbs)
    assert.deepEqual(model.sprays, spring.sprays)
    for (const h of model.ornaments) {
      assert.equal(h.street, 'cacaoPod')
      assert.deepEqual(h.center, sites.get(h.rank))
      assert(h.axis.y < 0)
    }
  }
  assert.equal(grow({ ...p, bloom: 0 }, 0).ornaments.length, 0)
})

test('Cacao pods are closed around a single release pivot and large pods stay above ground', () => {
  const options = { ...p, bloomsize: 180, size: 175, accent: '#d04432' }
  const tree = grow(options, 0)
  for (const pod of tree.ornaments) {
    assert.equal(pod.tint, options.accent)
    const verts = [],
      edges = new Map()
    const buf = {
      get n() {
        return verts.length
      },
      point(pt, u, v, color, pivot, rank) {
        assert.equal(rank, pod.rank)
        assert.equal(pivot, pod.center)
        assert(pt.y >= 0)
        verts.push(pt)
      },
      face(a, b, c) {
        for (const [i, j] of [
          [a, b],
          [b, c],
          [c, a],
        ]) {
          const key = Math.min(i, j) + ',' + Math.max(i, j)
          edges.set(key, (edges.get(key) || 0) + 1)
        }
      },
    }
    cacaoPodMesh(buf, options, pod, false, true)
    assert.equal(verts[0], pod.center)
    assert([...edges.values()].every((n) => n === 2))
  }
})

test('Cacao CLI job exports wind and draws ridged pods in the vector view', () => {
  const job = plan(JSON.parse(readFileSync('Examples/cacao.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.plant.season, byID(id).form.cardSeason)
  assert.equal(job.animation, 'wind')
  const art = illustration(job.plant)
  assert(art.includes('#857233') && !/NaN|undefined|Infinity/.test(art))
  assert(!illustration({ ...job.plant, bloom: 0 }).includes('#857233'))
})
