import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clean, defaults } from '../src/catalog.js'
import { motionSettings, fallDistance, dropTime, clipDuration, flight } from '../src/physics.js'
import { animateSVG } from '../src/illustration.js'
import { motionUniforms } from '../src/materials.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'
import { parseFlags, plan, schema } from '../tools/job.mjs'

const near = (a, b, eps = 1e-7) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)
const p = {
  ...defaults('ginkgo'),
  style: 'Low poly',
  height: 8,
  updraft: 1.35,
  drag: 92,
  gravity: 0.85,
  windOn: false,
  litter: true,
  bounce: 85,
  slide: 42,
}
test('updraft is opt-in, independent of wind and inert without drag', () => {
  assert.equal(clean({ id: 'oak' }).updraft, 0)
  assert.equal(schema.properties.updraft.default, 0)
  const job = plan({}, parseFlags(['--species', 'oak', '--updraft', '1.35', '--animation', 'shake']))
  assert.equal(job.plant.updraft, 1.35)
  assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  for (const updraft of [-0.05, 0.32, 1.55]) assert.throws(() => plan({ species: 'oak', updraft }))
  const free = motionSettings({ ...p, drag: 0 })
  for (const t of [0, 0.45, 1.2, 5])
    assert.deepEqual(flight(free, 0.42, 0.75, t), flight({ ...free, updraft: 0 }, 0.42, 0.75, t))
  assert.equal(clipDuration(p, 'wind'), clipDuration({ ...p, updraft: 0 }, 'wind'))
})

test('rising air delays contact, lowers terminal velocity and reduces rebound speed', () => {
  for (const g of [3.924, 9.81, 19.62])
    for (const k of [0.0052, 0.36, 1])
      for (const air of [0.05, 0.85, 1.5]) {
        for (const h of [0.0001, 0.15, 3, 40]) {
          const time = dropTime(h, g, k, air)
          assert(time > dropTime(h, g, k))
          near(fallDistance(g, k, time, air), h)
          near(
            fallDistance(g, k, time * 0.7, air),
            Math.log(
              Math.cosh(time * 0.7 * Math.sqrt(g * k)) +
                air * Math.sqrt(k / g) * Math.sinh(time * 0.7 * Math.sqrt(g * k)),
            ) /
              k -
              air * time * 0.7,
          )
        }
        near(fallDistance(g, k, 101, air) - fallDistance(g, k, 100, air), Math.sqrt(g / k) - air)
      }
  const s = motionSettings(p)
  const rank = 0.45
  const k = s.drag * (0.52 + 0.48 * rank)
  const t = dropTime(s.meters, s.gravity, k, s.updraft)
  const speed =
    (fallDistance(s.gravity, k, t + 1e-5, s.updraft) - fallDistance(s.gravity, k, t - 1e-5, s.updraft)) /
    2e-5
  const apexTime = (s.bounce * speed) / s.gravity
  const peak = flight(s, rank, 1, 0.66 * rank + t + apexTime)
  near(peak.hop * s.meters, 0.5 * s.gravity * apexTime ** 2)
  assert(speed < Math.sqrt(s.gravity / k) - s.updraft)
})

test('SVG foliage remains airborne after still-air contact and settles with previous litter', () => {
  const s = motionSettings(p)
  const m = motionUniforms()
  m.loss.value = 1
  m.lifetime.value = dropTime(p.height, s.gravity, s.drag * 0.52)
  const node = {
    dataset: { x: 0, y: -1000, r: 0 },
    removeAttribute() {},
    setAttribute(k, v) {
      this[k] = v
    },
  }
  const svg = { querySelector: () => ({ style: {}, setAttribute() {} }), querySelectorAll: () => [node] }
  function y() {
    animateSVG(svg, m, s)
    return Number(node.transform.match(/translate\([^,]+,([^)]+)\)/)[1])
  }
  assert(y() < -100)
  near(y(), -1000 * (1 - flight(s, 0, 1, m.lifetime.value).fraction))
  m.previousLoss.value = 1
  near(y(), 0)
})

test('shake and die clips allow for late contacts and finish on the static litter pose', () => {
  const q = {
    ...p,
    gravity: 0.4,
    updraft: 1.5,
    drag: 100,
    height: 40,
    branches: 4,
    shed: 100,
    bounce: 100,
    slide: 100,
  }
  for (const clip of ['shake', 'die']) {
    const duration = clipDuration(q, clip)
    const s = motionSettings(q)
    assert(duration > clipDuration({ ...q, updraft: 0 }, clip))
    near(duration * 30, Math.round(duration * 30))
    for (const rank of [0, 0.12, 0.85, 1])
      assert.deepEqual(flight(s, rank, 1, duration - 0.2), flight(s, rank, 1, 100))
    const model = exportScene(q, false, clip)
    const rest = exportScene({ ...q, loss: 1 }, false, 'static')
    try {
      near(model.animations[0].duration, duration, 1e-5)
      const geo = model.group.getObjectByName('Foliage').geometry
      const pose = geo.morphAttributes.position.at(-1)
      const settled = rest.group.getObjectByName('Foliage').geometry.attributes.position
      for (let j = 0; j < settled.count; j++)
        for (const axis of ['getX', 'getY', 'getZ'])
          near(geo.attributes.position[axis](j) + pose[axis](j), settled[axis](j), 1e-5)
    } finally {
      disposePlant(model.group)
      disposePlant(rest.group)
    }
  }
})
