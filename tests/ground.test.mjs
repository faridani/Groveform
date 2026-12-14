import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean } from '../src/catalog.js'
import { motionSettings, flight, clipDuration, dropTime } from '../src/physics.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const distance = (pose) => Math.hypot(pose.offsetX, pose.offsetZ)
const near = (a, b, eps = 1e-6) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)
test('ground slide is opt-in, preserved in projects and idle with litter disabled', () => {
  const p = clean({ id: 'ginkgo' })
  assert.equal(p.slide, 0)
  assert.equal(schema.properties.slide.default, 0)
  const flags = parseFlags(['--species', 'ginkgo', '--litter', 'true', '--slide', '82'])
  const job = plan({}, flags)
  assert.equal(job.plant.slide, 82)
  assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  assert.throws(() => parseFlags(['--slide', '101']))
  const off = { ...p, slide: 100, litter: false }
  assert.deepEqual(motionSettings(off), motionSettings(p))
  for (const clip of ['shake', 'die', 'wind', 'static'])
    assert.equal(clipDuration(off, clip), clipDuration(p, clip))
})

test('friction slows only grounded foliage, with continuous contact and no motion after rest', () => {
  const p = { ...defaults('apple'), litter: true, windOn: true, wind: 75, slide: 100 }
  const s = motionSettings(p)
  const rank = 0.26,
    cy = 0.74
  const contact = 0.66 * rank + dropTime(cy * s.meters, s.gravity, s.drag * (0.52 + 0.48 * rank))
  const pose = (after, settings = s) => flight(settings, rank, cy, contact + after)
  const still = { ...s, slide: 0 }
  assert.deepEqual(pose(-0.06), pose(-0.06, still))
  const start = distance(pose(0, still))
  near(distance(pose(1e-9)), start)
  const first = distance(pose(0.02)),
    second = distance(pose(0.04))
  assert(second > first && first > start)
  assert(first - start > second - first)
  const rest = pose(3)
  assert(distance(rest) <= start * 1.5 + 1e-8)
  assert(distance(rest) > distance(pose(3, { ...s, slide: 0.5 })))
  assert.equal(rest.fraction, 1)
  assert.equal(rest.settle, 1)
  assert.deepEqual(rest, pose(100))
  near(rest.offsetX * pose(0).offsetZ, rest.offsetZ * pose(0).offsetX)
})

test('shake and die clips allow the last release to come to rest at slider extremes', () => {
  for (const height of [0.15, 1, 8, 40])
    for (const drag of [0, 1, 100])
      for (const gravity of [0.4, 2]) {
        const p = { ...defaults('wisteria'), height, drag, gravity, litter: true, slide: 100 }
        const s = motionSettings(p)
        for (const clip of ['shake', 'die']) {
          const end = clipDuration(p, clip)
          near(end * 30, Math.round(end * 30))
          assert.deepEqual(flight(s, 1, 1, end - 0.2), flight(s, 1, 1, 100))
        }
      }
})

test('retained leaves in the last shake frame match the exported static ground layer', () => {
  const p = {
    ...defaults('apple'),
    branches: 4,
    style: 'Low poly',
    litter: true,
    slide: 87,
    loss: 0.15,
    shed: 45,
    windOn: true,
    wind: 67,
    shear: 34,
  }
  const clip = exportScene(p, false, 'shake')
  const rest = exportScene({ ...p, loss: p.loss + p.shed / 100 }, false, 'static')
  try {
    const mesh = clip.group.getObjectByName('Foliage').geometry
    const base = mesh.attributes.position
    const delta = mesh.morphAttributes.position.at(-1)
    const final = rest.group.getObjectByName('Foliage').geometry.attributes.position
    let moved = 0
    for (let i = 0; i < base.count; i++) {
      for (const axis of ['getX', 'getY', 'getZ'])
        near(base[axis](i) + delta[axis](i), final[axis](i), 1e-5)
      if (delta.getY(i) < -0.1) {
        assert(final.getY(i) >= 0 && final.getY(i) < 0.02)
        moved++
      }
    }
    assert(moved > 0)
    assert(clip.animations[0].validate())
  } finally {
    disposePlant(clip.group)
    disposePlant(rest.group)
  }
})
