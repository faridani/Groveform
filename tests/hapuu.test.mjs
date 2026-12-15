import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { byID, defaults, seasons } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { plan } from '../tools/job.mjs'

const id = 'hapuu'
const p = defaults(id, 'Spring')

test('Hāpuʻu keeps one fibrous trunk and an evergreen frond crown all year', () => {
  const models = seasons.map((s) => grow(defaults(id, s), 0))
  assert.deepEqual(models[0], grow(p, 0))
  assert.equal(byID(id).kind, 'hapuu')
  assert.equal(byID(id).texture, 'hapuu')
  assert(byID(id).evergreen)
  const trunks = models[0].limbs.filter((l) => l.role === 'trunk')
  assert.equal(trunks.length, 1)
  assert(Math.abs(trunks[0].points.at(-1).y - 0.56) < 0.01)
  // Old stipe bases stub out of the trunk below the crown.
  const stubs = models[0].limbs.filter(
    (l) => l.role === 'branch' && l.points[0].y < 0.56 && l.points.length === 2,
  )
  assert(stubs.length > 30)
  for (const model of models) {
    assert.deepEqual(
      model.limbs.filter((l) => l.role === 'trunk'),
      trunks,
    )
    assert(model.blades.length > 300)
    const reach = Math.max(...model.blades.map((b) => Math.hypot(b.tip.x, b.tip.z)))
    const top = Math.max(...model.blades.map((b) => b.tip.y))
    assert(reach > 0.55 && top > 0.68)
  }
  // The same fronds carry every season; only shade and fiddleheads change.
  const geometry = (model) => model.blades.map(({ shade, ...blade }) => blade)
  for (const model of models.slice(1)) assert.deepEqual(geometry(model), geometry(models[0]))
})

test('Golden fiddleheads flush in spring and respect the crop controls', () => {
  const counts = seasons.map((s) => grow(defaults(id, s), 0).ornaments.length)
  assert(counts[0] > counts[3])
  assert(counts[0] >= counts[1] && counts[1] >= counts[2])
  const spring = grow(p, 0).ornaments
  // The pulu mound stays at the crown heart in every season.
  for (const s of seasons) {
    const mound = grow(defaults(id, s), 0).ornaments.find((h) => h.rank > 0.96)
    assert(mound && Math.abs(mound.center.y - 0.572) < 0.01)
  }
  const heads = spring.filter((h) => h.rank <= 0.96)
  assert(heads.length > 2)
  for (const head of heads) {
    assert.equal(head.tint, byID(id).form.stages.Spring.color)
    assert(head.center.y > 0.6)
    assert(Math.hypot(head.center.x, head.center.z) < 0.2)
  }
  const bare = grow({ ...p, bloom: 0 }, 0)
  assert.equal(bare.ornaments.length, 0)
  const curls = (tree) => tree.limbs.filter((l) => l.role === 'spike' && l.points.length === 23)
  assert.equal(curls(bare).length, 0)
  for (const bloom of [15, 35, 72, 100]) {
    const thinned = grow({ ...p, bloom }, 0)
    assert.equal(curls(thinned).length, thinned.ornaments.filter((o) => o.rank < 0.96).length)
  }
  const small = grow({ ...p, size: 60 }, 0)
  assert(small.blades[0].side.length() < grow(p, 0).blades[0].side.length())
  const large = grow({ ...p, bloomsize: 150, accent: '#e6b04a' }, 0)
  assert.equal(large.ornaments.length, spring.length)
  for (const [i, head] of large.ornaments.entries()) {
    assert.equal(head.tint, '#e6b04a')
    assert(Math.abs(head.radii.x - spring[i].radii.x * 1.5) < 1e-9)
  }
})

test('Hāpuʻu spring example exports a wind loop and a clean illustration', () => {
  const job = plan(JSON.parse(readFileSync('Examples/hapuu.json', 'utf8')))
  assert.equal(job.plant.id, id)
  assert.equal(job.plant.season, byID(id).form.cardSeason)
  assert.equal(job.animation, 'wind')
  const svg = illustration(p)
  assert(svg.length > 10000 && !/NaN|Infinity|undefined/.test(svg))
  const winter = illustration(defaults(id, 'Winter'))
  assert(!/NaN|Infinity|undefined/.test(winter))
})
