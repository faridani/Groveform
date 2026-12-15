import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { drawStreetCrop, streetCropMesh } from '../src/street-crops.js'
import { plan } from '../tools/job.mjs'

const id = 'avocado'
const p = defaults(id, 'Autumn')

test('Avocado Tree has a low fork and a seeded set of four flushes per bough', () => {
  assert.equal(byID(id).latin, 'Persea americana')
  assert.deepEqual(grow(p, 0), grow(p, 0))
  assert.notDeepEqual(grow(p, 0).limbs, grow({ ...p, seed: 117 }, 0).limbs)
  for (const branches of [3, 4, 12, 27, 28]) {
    const tree = grow({ ...p, branches }, 0)
    const stem = tree.limbs.find((l) => l.role === 'trunk').points
    assert(stem.at(-1).y < 0.28)
    const leaders = tree.limbs.filter((l) => l.points.length === 22)
    assert.equal(leaders.length, Math.min(branches, 4))
    for (const leader of leaders) assert(stem.some((pt) => pt.distanceTo(leader.points[0]) < 1e-9))
    assert.equal(tree.sprays.length, branches * 4)
  }
})

test('Avocados hang from the original flower tips and keep their leaves through winter', () => {
  const [spring, summer, fall, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  const flowers = new Map(spring.ornaments.map((o) => [o.rank, o]))
  assert(spring.ornaments.every((o) => o.street === 'avocadoBloom' && o.axis.y > 0))
  assert(spring.ornaments.length > summer.ornaments.length)
  assert(summer.ornaments.length > fall.ornaments.length)
  assert(fall.ornaments.length > winter.ornaments.length && winter.ornaments.length > 0)
  for (const tree of [summer, fall, winter]) {
    assert.deepEqual(tree.limbs, spring.limbs)
    assert.deepEqual(tree.sprays, spring.sprays)
    const tips = new Set(tree.limbs.map((l) => l.points.at(-1)))
    for (const o of tree.ornaments) {
      assert.equal(o.street, 'avocado')
      assert.deepEqual(o.center, flowers.get(o.rank).center)
      assert(o.axis.y < -0.98 && tips.has(o.center))
    }
  }
  assert(grow(defaults(id, 'Winter'), 1).blades.length > 0)
  const noCrop = grow({ ...p, bloom: 0 }, 0)
  assert.equal(noCrop.ornaments.length, 0)
  assert.deepEqual(noCrop.limbs, fall.limbs)
})

test('Avocado Tree job includes a pear-shaped fruit with a narrow neck in all mesh qualities', () => {
  const job = plan(JSON.parse(readFileSync('Examples/avocado.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'wind')
  const head = grow(job.plant, 0).ornaments[0]
  const svg = illustration(job.plant)
  assert(!/NaN|Infinity|undefined/.test(svg))
  assert.equal(drawStreetCrop(p, head).match(/<path /g).length, 4)
  for (const [poly, detail] of [
    [true, false],
    [false, false],
    [false, true],
  ]) {
    const points = []
    const mesh = {
      get n() {
        return points.length
      },
      point(pt, u, v, color, center, rank) {
        assert.equal(rank, head.rank)
        assert.equal(center, head.center)
        const diff = pt.clone().sub(center).divideScalar(head.radii.x)
        const h = diff.dot(head.axis)
        points.push({ h, w: diff.addScaledVector(head.axis, -h).length() })
      },
      face(...indices) {
        assert(indices.every((i) => points[i]))
      },
    }
    streetCropMesh(mesh, p, head, poly, detail)
    const half = (a, b) => Math.max(...points.filter((pt) => pt.h > a && pt.h < b).map((pt) => pt.w))
    assert(half(1.4, 1.8) > 0.19)
    assert(half(2.5, 3.1) > 1.5 * half(1.4, 1.8))
  }
})
