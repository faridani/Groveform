import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clean, defaults } from '../src/catalog.js'
import {
  motionSettings,
  fallDistance,
  dropTime,
  clipDuration,
  flight,
  releaseTime,
} from '../src/physics.js'
import { animateSVG } from '../src/illustration.js'
import { motionUniforms } from '../src/materials.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'
import { parseFlags, plan, schema } from '../tools/job.mjs'

const near = (a, b, eps = 1e-7) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)

const p = {
  ...defaults('maple', 'Autumn'),
  style: 'Low poly',
  height: 5,
  branches: 6,
  glide: 75,
  drag: 80,
  updraft: 0.5,
  litter: true,
  shed: 100,
}

test('glide is opt-in, persists in project jobs and needs air resistance', () => {
  assert.equal(clean({ id: 'maple' }).glide, 0)
  assert.equal(schema.properties.glide.default, 0)
  const job = plan({}, parseFlags(['--species', 'maple', '--glide', '75', '--drag', '80']))
  assert.equal(job.plant.glide, 75)
  assert.equal(motionSettings(job.plant).glide, 0.6)
  assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  for (const glide of [-1, 20.1, 101]) assert.throws(() => plan({ species: 'maple', glide }))
  const free = motionSettings({ ...p, drag: 0 })
  for (const t of [0.5, 1, 5])
    assert.deepEqual(flight(free, 0.25, 1, t), flight({ ...free, glide: 0 }, 0.25, 1, t))
  for (const clip of ['shake', 'die', 'wind'])
    assert.equal(clipDuration(p, clip), clipDuration({ ...p, glide: 0 }, clip))
})

test('glide integrates a rotating heading over the height lost, independently of wind drift', () => {
  const s = motionSettings(
    { ...p, windOn: true, wind: 90, veer: -145, shear: 65, shaketravel: 230 },
    6,
    'shake',
  )
  const still = { ...s, glide: 0 }
  // Include straight flight, a semicircle, and both signs of curvature.
  for (const r of [0, Math.PI / 74, 0.15, 0.8]) {
    const k = s.drag * (0.52 + 0.48 * r)
    for (const y of [0.2, 5 / 6]) {
      const start = releaseTime(s, r, y)
      assert.deepEqual(flight(s, r, y, start), flight(still, r, y, start))
      for (const f of [0.25, 0.67, 1]) {
        const t = start + dropTime(y * s.meters * f, s.gravity, k, s.updraft)
        const a = flight(s, r, y, t),
          b = flight(still, r, y, t)
        near(a.fraction, f)
        for (const field of ['fraction', 'spin', 'settle', 'hop']) assert.equal(a[field], b[field])
        // Numerically integrate the tangent to check the analytic chord.
        let x = 0,
          z = 0
        const step = f / 1024
        for (let i = 0; i < 1024; i++) {
          const heading = 83 * r + Math.PI * Math.sin(37 * r) * (i + 0.5) * step
          x += Math.cos(heading) * y * s.glide * step
          z += Math.sin(heading) * y * s.glide * step
        }
        near(a.offsetX - b.offsetX, x, 2e-7)
        near(a.offsetZ - b.offsetZ, z, 2e-7)
      }
    }
  }
})

test('ground slide carries the final tangent through the rebound and comes to rest', () => {
  const r = Math.PI / 74,
    h = 0.91
  for (const updraft of [0, 1.5]) {
    const s = motionSettings({ ...p, updraft, slide: 80, bounce: 95 })
    const k = s.drag * (0.52 + 0.48 * r)
    const contact = dropTime(h * s.meters, s.gravity, k, updraft)
    const time = releaseTime(s, r, h) + contact
    const dist = (dt) => fallDistance(s.gravity, k, contact + dt, updraft)
    const retained = (s.slide * s.glide * (dist(1e-5) - dist(-1e-5))) / (2e-5 * s.meters)
    const heading = 83 * r + Math.PI
    for (const [axis, direction] of [
      ['offsetX', Math.cos(heading)],
      ['offsetZ', Math.sin(heading)],
    ]) {
      const extra = (dt) =>
        flight(s, r, h, time + dt)[axis] - flight({ ...s, glide: 0 }, r, h, time + dt)[axis]
      near((extra(0.011) - extra(0.001)) / 0.01, retained * direction)
    }
    assert(flight(s, r, h, time + 0.011).hop > 0)
    assert.deepEqual(
      flight(s, r, h, clipDuration({ ...p, updraft, slide: 80, bounce: 95 }, 'die')),
      flight(s, r, h, Infinity),
    )
  }
})

test('SVG layers use the same glide while falling and when replaying prior litter', () => {
  const s = motionSettings(p)
  const m = motionUniforms()
  m.loss.value = 1
  m.lifetime.value = dropTime(2.5, s.gravity, s.drag * 0.52, s.updraft)
  const node = {
    dataset: { x: 0, y: -1000, r: 0 },
    removeAttribute() {},
    setAttribute(k, v) {
      this[k] = v
    },
  }
  const svg = { querySelector: () => ({ style: {}, setAttribute() {} }), querySelectorAll: () => [node] }
  function x(settings) {
    animateSVG(svg, m, settings)
    return Number(node.transform.match(/translate\(([^,]+),/)[1])
  }
  near(x(s) - x({ ...s, glide: 0 }), 300)
  m.previousLoss.value = 1
  near(x(s) - x({ ...s, glide: 0 }), 600)
})

test('Shake and Die bake curved travel and match the final static ground pose', () => {
  for (const clip of ['shake', 'die']) {
    const model = exportScene(p, false, clip)
    const plain = exportScene({ ...p, glide: 0 }, false, clip)
    const rest = exportScene({ ...p, loss: 1 }, false, 'static')
    try {
      assert(model.animations[0].validate())
      const geo = model.group.getObjectByName('Foliage').geometry
      const poses = geo.morphAttributes.position
      const straight = plain.group.getObjectByName('Foliage').geometry.morphAttributes.position
      const mid = poses.at(-10)
      assert(mid.array.some((v, i) => Math.abs(v - straight.at(-10).array[i]) > 0.01))
      const settled = rest.group.getObjectByName('Foliage').geometry.attributes.position
      for (let j = 0; j < settled.array.length; j++)
        near(geo.attributes.position.array[j] + poses.at(-1).array[j], settled.array[j], 1e-5)
    } finally {
      for (const m of [model, plain, rest]) disposePlant(m.group)
    }
  }
})
