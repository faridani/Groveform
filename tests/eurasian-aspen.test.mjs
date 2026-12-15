import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { defaults, clean, byID, seasons } from '../src/catalog.js'
import { grow, hasShedParts } from '../src/grow.js'
import { decoration } from '../src/parameters.js'
import { motionSettings } from '../src/physics.js'
import { plan } from '../tools/job.mjs'
import { illustration } from '../src/illustration.js'

const id = 'eurasian-aspen'
const sp = byID(id)
test('Eurasian aspen catkins ripen into downy seed clusters on the original shoots', () => {
  const [early, summer, autumn, winter] = seasons.map((season) => grow(defaults(id, season)))
  assert(early.blades.length < summer.blades.length * 0.5)
  assert(autumn.blades.length > 0 && autumn.blades.length < summer.blades.length)
  assert.equal(winter.blades.length, 0)
  assert(!hasShedParts(defaults(id, 'Winter')))
  assert(early.ornaments.length > summer.ornaments.length && summer.ornaments.length > 5)
  assert(early.ornaments.every((head) => head.street === 'catkin'))
  for (const head of summer.ornaments) {
    assert.equal(head.street, 'down')
    const source = early.ornaments.find((site) => site.rank === head.rank)
    assert.deepEqual(source.center, head.center)
    assert(head.axis.y < -0.95)
    assert(summer.limbs.some((l) => l.points.at(-1) === head.center))
  }
  for (const tree of [autumn, winter]) {
    assert.equal(tree.ornaments.length, 0)
    assert.deepEqual(tree.limbs, early.limbs)
  }
  assert.equal(decoration(sp, 'Spring').label, 'Catkins')
  assert.equal(decoration(sp, 'Summer').label, 'Seed tufts')
  assert.equal(decoration(sp, 'Autumn'), null)
  assert.equal(decoration(sp, 'Winter'), null)
})
test('aspen flutter follows species defaults, with project and CLI overrides', () => {
  const job = plan(JSON.parse(readFileSync('Examples/eurasian-aspen.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.animation, 'wind')
  assert.equal(motionSettings(job.plant).flutter, 1.65)
  assert.equal(clean({ id, flutter: 0 }).flutter, 0)
  assert.equal(plan({ species: id, flutter: 41 }).plant.flutter, 41)
  assert.equal(defaults('poplar').flutter, 100)
})
test('aspen catkin density, size and accent respond without rearranging shoots', () => {
  const p = defaults(id, 'Spring')
  const full = grow(p, 0)
  const bare = grow({ ...p, bloom: 0 }, 0)
  assert.equal(bare.ornaments.length, 0)
  assert.deepEqual(full.limbs, bare.limbs)
  const changed = { ...p, bloomsize: 125, accent: '#8ca135' }
  const next = grow(changed, 0)
  for (const [i, catkin] of next.ornaments.entries()) {
    assert.equal(catkin.tint, changed.accent)
    assert.equal(catkin.radii.x, full.ornaments[i].radii.x * 1.25)
  }
  assert(illustration(changed).includes('<ellipse'))
})
