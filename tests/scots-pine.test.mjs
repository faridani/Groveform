import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Color } from 'three'
import { defaults, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { pineBark } from '../src/scots-pine.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'scots-pine'
const p = defaults(id)

test('Scots pine retains its crown and carries cones on the same shoots through winter', () => {
  const summer = grow(p, 0)
  for (const season of seasons) {
    const tree = grow(defaults(id, season), 0)
    assert.deepEqual(tree.limbs, summer.limbs)
    assert.deepEqual(tree.sprays, summer.sprays)
    assert(tree.ornaments.length > 10)
    const ends = new Set(tree.limbs.map((l) => l.points.at(-1)))
    for (const cone of tree.ornaments) {
      assert.equal(cone.street, season === 'Spring' ? 'opencone' : 'pinecone')
      assert(ends.has(cone.center))
      assert(cone.axis.y < -0.8)
      assert.deepEqual(cone.center, summer.ornaments.find((h) => h.rank === cone.rank).center)
    }
  }
  const thin = grow({ ...p, bloom: 0 }, 0)
  assert.equal(thin.ornaments.length, 0)
  assert.deepEqual(thin.limbs, summer.limbs)
})

test('mature Scots pine raises the crown and exposes copper-colored upper bark', () => {
  const low = (maturity) => Math.min(...grow({ ...p, maturity }, 0).sprays.map((s) => s.c.y))
  assert(low(100) > low(30) + 0.08)
  const lower = pineBark(new Color(p.bark), 0.1)
  const upper = pineBark(new Color(p.bark), 0.7)
  assert(upper.r > lower.r && upper.b < lower.b)
  const job = plan(JSON.parse(readFileSync('Examples/scots-pine.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'wind')
  const art = illustration({ ...job.plant, accent: '#b16942', bloomsize: 135 })
  assert(art.includes('<ellipse') && !/NaN|undefined|Infinity/.test(art))
})
