import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean } from '../src/catalog.js'
import { motionSettings, windTwist, windMode, windWeight, tau } from '../src/physics.js'
import { animateSVG } from '../src/illustration.js'
import { motionUniforms } from '../src/materials.js'
import { disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const plant = { ...defaults('bottlebrush'), windOn: true, wind: 100, gusts: 90, inertia: 100 }
const near = (a, b, eps = 1e-6) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)

test('branch inertia defaults to immediate response and round-trips in AI jobs and projects', () => {
  assert.equal(schema.properties.inertia.default, 0)
  const old = clean({ id: 'oak' })
  assert.equal(old.inertia, 0)
  delete old.inertia
  const s = motionSettings(old)
  assert.deepEqual(s.sway, { gain: 1, lag: 0 })
  assert.deepEqual(s.gust, s.sway)
  const job = plan({}, parseFlags(['--species', 'pine', '--inertia', '72', '--animation', 'wind']))
  assert.equal(job.plant.inertia, 72)
  assert.equal(plan({ version: 1, plant: job.plant }).plant.inertia, 72)
  for (const inertia of [-1, 101, 12.4])
    assert.throws(() => plan({ species: 'pine', inertia }), /inertia/)
})

test('a damped branch lags a quarter turn at its natural frequency and filters faster gusts', () => {
  const s = motionSettings(plant)
  near(s.sway.gain, Math.SQRT1_2)
  near(s.sway.lag, Math.PI / 2)
  near(s.gust.gain, 1 / Math.sqrt(17))
  assert(s.gust.lag > s.sway.lag)
  const fast = motionSettings({ ...plant, speed: 2 })
  assert.deepEqual(fast.sway, s.gust)
  assert(motionSettings({ ...plant, girth: 200 }).sway.lag < s.sway.lag)
  assert(motionSettings({ ...plant, flexibility: 180 }).sway.lag > s.sway.lag)
  // Verify the spring equation against a unit-amplitude periodic load.
  for (const r of [1, 2]) {
    const { gain, lag } = r === 1 ? s.sway : s.gust
    for (const t of [0, 0.4, 1.6, 2.7]) {
      const x = gain * Math.sin(t - lag),
        v = r * gain * Math.cos(t - lag)
      near((1 - r * r) * x + Math.SQRT2 * v, Math.sin(t))
    }
  }
})

test('the vector preview and baked wind modes use the same filtered sway, gust and torsion', () => {
  const s = motionSettings({ ...plant, torsion: 83, flutter: 0, flexibility: 116, inertia: 71 })
  const m = motionUniforms()
  m.breeze.value = s.wind
  const crown = {
    style: {},
    setAttribute(k, v) {
      this[k] = v
    },
  }
  const element = { querySelector: () => crown, querySelectorAll: () => [] }
  for (const phase of [0, 0.68, 2, 4.2, tau]) {
    m.clock.value = phase
    animateSVG(element, m, s)
    const slow = phase - s.sway.lag,
      fast = phase * 2 - s.gust.lag
    const sway = s.sway.gain * Math.sin(slow) + 0.72 * s.gusts * s.gust.gain * Math.sin(fast)
    near(parseFloat(crown.transform.slice(6)), -3.15 * s.wind * s.flex * sway)
    const x = -0.32,
      y = 0.85,
      z = 0.19
    const twist = windTwist(s, y, s.wind, phase)
    near(
      twist,
      s.torsion *
        s.wind *
        y *
        (s.sway.gain * Math.sin(slow - 1.1 * y) +
          0.35 * s.gusts * s.gust.gain * Math.sin(fast - 2.2 * y - 0.3)),
    )
    let dx = 0,
      dz = 0
    for (let i = 0; i < 4; i++) {
      const output = []
      windMode(output, 0, s, i, x, y, z, 0.4, 0.17)
      const weight = windWeight(s, i, (s.period * phase) / tau)
      dx += weight * output[0]
      dz += weight * output[2]
    }
    const load = y * y * s.flex * s.wind
    near(
      dx,
      load *
        (0.055 * s.sway.gain * Math.sin(slow + 2 * z - 0.62 * y) +
          0.04 * s.gusts * s.gust.gain * Math.sin(fast - 4 * x - 0.85 * y)) +
        z * twist,
    )
    near(dz, load * 0.016 * s.sway.gain * Math.sin(slow - 4 * x - 0.85 * y) - x * twist)
  }
})

test('wind export changes branch response while keeping loop timing, settled litter and flutter intact', () => {
  const p = { ...plant, style: 'Low poly', branches: 3, litter: true, loss: 0.5 }
  const light = exportScene({ ...p, inertia: 0 }, false, 'wind')
  const heavy = exportScene(p, false, 'wind')
  try {
    assert.deepEqual(light.animations[0].tracks, heavy.animations[0].tracks)
    for (const [i, mesh] of heavy.group.children.entries()) {
      const before = light.group.children[i].geometry.morphAttributes.position
      const after = mesh.geometry.morphAttributes.position
      assert.equal(after.length, i ? 6 : 4)
      for (let j = 0; j < 4; j++) assert.notDeepEqual(after[j].array, before[j].array)
      for (let j = 4; j < after.length; j++) assert.deepEqual(after[j].array, before[j].array)
      const y = mesh.geometry.attributes.position
      let pinned = 0
      for (let j = 0; j < y.count; j++)
        if (y.getY(j) < (i ? 0.01 : 1e-7)) {
          for (const mode of after) near(Math.hypot(mode.getX(j), mode.getY(j), mode.getZ(j)), 0)
          pinned++
        }
      assert(pinned > 0)
    }
  } finally {
    disposePlant(light.group)
    disposePlant(heavy.group)
  }
})
