import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean } from '../src/catalog.js'
import { motionSettings, clipDuration, flight, dropTime, releaseTime } from '../src/physics.js'
import { animateSVG } from '../src/illustration.js'
import { motionUniforms } from '../src/materials.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const near = (a, b, eps = 1e-7) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)
const base = {
  ...defaults('ginkgo', 'Autumn'),
  style: 'Low poly',
  height: 5,
  drag: 0,
  litter: true,
  bounce: 100,
  rebounds: 4,
}

test('old projects keep one rebound and inactive rebound counts do not alter motion', () => {
  const legacy = { id: 'ginkgo', litter: true, bounce: 75 }
  assert.equal(clean(legacy).rebounds, 1)
  assert.equal(plan({ version: 1, plant: legacy }).plant.rebounds, 1)
  assert.equal(schema.properties.rebounds.default, 1)
  const flags = parseFlags([
    '--species',
    'ginkgo',
    '--rebounds',
    '4',
    '--bounce',
    '89',
    '--litter',
    'true',
  ])
  const { plant } = plan({}, flags)
  assert.equal(plant.rebounds, 4)
  assert.deepEqual(plan({ version: 1, plant }).plant, plant)
  for (const rebounds of [0, 2.1, 5]) assert.throws(() => plan({ species: 'ginkgo', rebounds }))
  for (const p of [
    { ...base, bounce: 0 },
    { ...base, litter: false },
  ]) {
    const one = { ...p, rebounds: 1 }
    assert.deepEqual(motionSettings(p), motionSettings(one))
    for (const clip of ['wind', 'static', 'shake', 'die'])
      assert.equal(clipDuration(p, clip), clipDuration(one, clip))
  }
})

test('successive impacts dissipate energy and sideways velocity at every takeoff', () => {
  for (const bounce of [75, 100])
    for (const rebounds of [2, 3, 4]) {
      const s = motionSettings({ ...base, bounce, rebounds, slide: 64, shaketravel: 210 }, 5, 'shake')
      const rank = 0.33,
        y = 0.9
      const fall = dropTime(y * s.meters, s.gravity, 0)
      let t = releaseTime(s, rank, y) + fall
      const pose = (time) => flight(s, rank, y, time)
      const initial = flight({ ...s, slide: 0 }, rank, y, Infinity)
      const distance = (time) => Math.hypot(pose(time).offsetX, pose(time).offsetZ)
      const speed = Math.hypot(initial.offsetX, initial.offsetZ) / fall
      for (let n = 1; n <= rebounds; n++) {
        const half = fall * (bounce / 200) ** n
        near(pose(t).hop, 0)
        near(pose(t + half).hop, y * (bounce / 200) ** (2 * n))
        near((distance(t + half) - distance(t)) / half, speed * s.slide ** n)
        t += 2 * half
      }
      near(pose(t).hop, 0)
      assert.equal(pose(t + 0.001).hop, 0)
      assert(distance(t + 0.01) > distance(t))
      assert.deepEqual(pose(t + 1), pose(Infinity))
    }
})

test('the SVG second apex follows the same arc and an earlier leaf stays at rest', () => {
  const s = motionSettings(base)
  const m = motionUniforms()
  m.loss.value = 1
  const node = {
    dataset: { x: 0, y: -1000, r: 0 },
    removeAttribute() {},
    setAttribute(k, v) {
      this[k] = v
    },
  }
  const svg = { querySelector: () => ({ style: {}, setAttribute() {} }), querySelectorAll: () => [node] }
  m.lifetime.value = 2.25 * dropTime(5, s.gravity, 0)
  function height(settings) {
    animateSVG(svg, m, settings)
    return Number(node.transform.match(/translate\([^,]+,([^)]+)\)/)[1])
  }
  near(height(s), -62.5)
  near(height({ ...s, rebounds: 1 }), 0)
  m.previousLoss.value = 1
  near(height(s), 0)
})

test('clip bounds include the last rebound and skid at extreme heights, drag and gravity', () => {
  for (const height of [0.15, 40])
    for (const drag of [0, 1, 100])
      for (const updraft of [0, 1.5])
        for (const gravity of [0.4, 2])
          for (const clip of ['shake', 'die']) {
            const p = {
              ...base,
              height,
              drag,
              updraft,
              gravity,
              shaketravel: 300,
              slide: 100,
              glide: 100,
            }
            const end = clipDuration(p, clip)
            near(end * 30, Math.round(end * 30))
            const s = motionSettings(p, height, clip)
            for (const rank of [0, 0.45, 1]) {
              assert.deepEqual(flight(s, rank, 1, end - 0.2), flight(s, rank, 1, Infinity))
            }
          }
})

test('baked clips resolve a second peak and end on the same ground layer as static models', () => {
  for (const clip of ['shake', 'die']) {
    const p = { ...base, branches: 4, shed: 100, slide: 80, force: 0, loss: 0.13 }
    const model = exportScene(p, false, clip)
    const rest = exportScene({ ...p, loss: 1 }, false, 'static')
    try {
      const geo = model.group.getObjectByName('Foliage').geometry
      const origin = geo.attributes.position
      const final = rest.group.getObjectByName('Foliage').geometry.attributes.position
      const poses = geo.morphAttributes.position
      assert(model.animations[0].validate())
      let twoHops = false
      for (let i = 0; i < origin.count; i++) {
        if (!twoHops) {
          const heights = poses.map((frame) => frame.getY(i) + origin.getY(i))
          const peaks = heights.filter((h, j) => h > 0.06 && h > heights[j - 1] && h > heights[j + 1])
          if (peaks.length >= 2 && peaks[0] > peaks[1]) twoHops = true
        }
        for (const axis of ['getX', 'getY', 'getZ'])
          near(origin[axis](i) + poses.at(-1)[axis](i), final[axis](i), 1e-5)
      }
      assert(twoHops)
    } finally {
      disposePlant(model.group)
      disposePlant(rest.group)
    }
  }
})
