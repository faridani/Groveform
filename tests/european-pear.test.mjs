import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow, hasShedParts } from '../src/grow.js'
import { drawStreetCrop, streetCropMesh } from '../src/street-crops.js'
import { plan } from '../tools/job.mjs'
import { illustration } from '../src/illustration.js'

const id = 'european-pear'
const p = defaults(id, 'Autumn')
test('European Pear bears short spurs on a tapered, seed-driven central leader', () => {
  assert.equal(byID(id).latin, 'Pyrus communis')
  const tree = grow(p, 0)
  assert.deepEqual(tree, grow(p, 0))
  assert.notDeepEqual(tree.limbs, grow({ ...p, seed: 889 }, 0).limbs)
  for (const branches of [3, 14, 28]) {
    const specimen = grow({ ...p, branches }, 0)
    const stem = specimen.limbs.find((l) => l.role === 'trunk').points
    const arms = specimen.limbs.filter((l) => l.points.length === 17)
    assert.equal(arms.length, branches)
    assert.equal(specimen.sprays.length, 4 * branches)
    assert.equal(specimen.limbs.filter((l) => l.points.length === 3).length, 12 * branches)
    assert(arms.every((l) => stem.some((pt) => pt.distanceTo(l.points[0]) < 1e-9)))
    assert(
      arms.at(-1).points.at(-1).distanceTo(arms.at(-1).points[0]) <
        arms[0].points.at(-1).distanceTo(arms[0].points[0]),
    )
  }
})

test('Five-flower clusters give way to hanging green pears, a smaller golden crop and bare spurs', () => {
  const [spring, summer, fall, winter] = seasons.map((s) => grow(defaults(id, s), 0))
  const flowers = new Map(spring.ornaments.map((o) => [o.rank, o]))
  assert.equal(
    drawStreetCrop(defaults(id, 'Spring'), spring.ornaments[0]).match(/<ellipse /g).length,
    35,
  )
  assert(spring.ornaments.length > summer.ornaments.length)
  assert(summer.ornaments.length > fall.ornaments.length && fall.ornaments.length > 0)
  assert.equal(winter.ornaments.length, 0)
  assert(!hasShedParts(defaults(id, 'Winter')))
  for (const tree of [summer, fall, winter]) {
    assert.deepEqual(tree.limbs, spring.limbs)
    const spurs = new Set(tree.limbs.filter((l) => l.points.length === 3).map((l) => l.points[2]))
    for (const fruit of tree.ornaments) {
      const flower = flowers.get(fruit.rank)
      assert.equal(flower.street, 'pearBloom')
      assert.equal(fruit.street, 'pear')
      assert(spurs.has(fruit.center) && fruit.axis.y < -0.96)
      assert.deepEqual(fruit.center, flower.center)
    }
  }
})

test('European Pear has a narrower neck and wider lower body than an avocado', () => {
  const head = grow(p, 0).ornaments[0]
  function profile(street) {
    const rows = []
    const mesh = {
      get n() {
        return rows.length
      },
      face() {},
      point(pt) {
        const ray = pt.clone().sub(head.center).divideScalar(head.radii.x)
        const h = ray.dot(head.axis)
        rows.push({ h, w: ray.addScaledVector(head.axis, -h).length() })
      },
    }
    streetCropMesh(mesh, p, { ...head, street }, false, false)
    return (h) => rows.find((row) => Math.abs(row.h - h) < 0.001).w
  }
  const pear = profile('pear'),
    avo = profile('avocado')
  assert(pear(1.642) < avo(1.642))
  assert(pear(2.822) > avo(2.822))
  const tinted = drawStreetCrop({ ...p, accent: '#fa8072' }, head)
  assert.notEqual(tinted, drawStreetCrop(p, head))
})

test('European Pear CLI job shakes golden pears and exports a finite illustration', () => {
  const job = plan(JSON.parse(readFileSync('Examples/european-pear.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'shake')
  const tree = grow({ ...job.plant, accent: '#d84052' }, 0)
  assert(tree.ornaments.every((o) => o.tint === '#d84052'))
  assert.equal(grow({ ...p, bloom: 0 }, 0).ornaments.length, 0)
  const svg = illustration(job.plant)
  assert(svg.includes('<path') && !/NaN|Infinity|undefined/.test(svg))
})
