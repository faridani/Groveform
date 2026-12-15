import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow, hasShedParts } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { motionSettings } from '../src/physics.js'
import { plan } from '../tools/job.mjs'

const id = 'quaking-aspen'
const p = defaults(id)
const trunks = (tree) => tree.limbs.filter((l) => l.role === 'trunk')

test('Quaking aspen adds shorter, root-connected stems as the clone matures', () => {
  for (const [maturity, count] of [
    [0, 1],
    [34, 1],
    [35, 2],
    [69, 2],
    [70, 3],
    [100, 3],
  ]) {
    for (const branches of [3, 25, 28]) {
      const model = grow({ ...p, maturity, branches }, 0)
      const stems = trunks(model)
      assert.equal(stems.length, count)
      for (const [i, stem] of stems.entries()) {
        const foot = stem.points[0]
        assert.equal(foot.y, 0)
        if (i === 0) continue
        assert(stem.points.at(-1).y < stems[i - 1].points.at(-1).y)
        assert(
          model.limbs.some(
            (l) =>
              l.role === 'root' && l.points[0].equals(stems[0].points[0]) && l.points[2].equals(foot),
          ),
        )
      }
    }
  }
  const base = grow(p, 0)
  const extended = grow({ ...p, rootreach: 100 }, 0)
  assert.deepEqual(trunks(extended), trunks(base))
  for (const stem of trunks(extended).slice(1)) {
    assert(
      extended.limbs.some(
        (l) => l.role === 'root' && l.points[0].length() === 0 && l.points[6].equals(stem.points[0]),
      ),
    )
  }
  assert.equal(base.sprays.length, p.branches * 3)
  assert.deepEqual(base, grow(p, 0))
  assert.notDeepEqual(trunks(base), trunks(grow({ ...p, seed: 1648 }, 0)))
})

test('Male quaking aspen flowers before full leaf-out without producing seed tufts', () => {
  const [spring, summer, fall, winter] = seasons.map((s) => grow(defaults(id, s)))
  assert(spring.ornaments.length > 10)
  const tips = new Set(spring.limbs.map((l) => l.points.at(-1)))
  assert(spring.ornaments.every((h) => h.street === 'maleCatkin' && tips.has(h.center) && h.axis.y < 0))
  assert(spring.blades.length < summer.blades.length / 2)
  assert(fall.blades.length > 0 && fall.blades.length < summer.blades.length)
  assert.equal(winter.blades.length, 0)
  assert(!hasShedParts(defaults(id, 'Winter')))
  for (const tree of [summer, fall, winter]) {
    assert.equal(tree.ornaments.length, 0)
    assert.deepEqual(tree.limbs, spring.limbs)
  }
})

test('Quaking aspen autumn wind and spring catkin controls persist through the CLI', () => {
  const job = plan(JSON.parse(readFileSync('Examples/quaking-aspen.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.plant.season, byID(id).form.cardSeason)
  assert.equal(job.animation, 'wind')
  assert.equal(motionSettings(job.plant).flutter, 1.89)
  const options = plan({
    species: id,
    season: 'spring',
    flutter: 0,
    accent: '#bb4433',
    bloomsize: 130,
  }).plant
  assert.equal(motionSettings(options).flutter, 0)
  const flowers = grow(options, 0)
  assert.equal(flowers.ornaments[0].tint, '#bb4433')
  assert.equal(flowers.ornaments[0].radii.x, 1.3 * grow(defaults(id, 'Spring'), 0).ornaments[0].radii.x)
  assert.equal(grow({ ...options, bloom: 0 }, 0).ornaments.length, 0)
  const svg = illustration(options)
  assert(svg.includes('<ellipse') && !/NaN|Infinity|undefined/.test(svg))
})
