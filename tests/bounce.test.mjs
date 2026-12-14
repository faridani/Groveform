import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean } from '../src/catalog.js'
import { motionSettings, clipDuration, flight, dropTime } from '../src/physics.js'
import { animateSVG } from '../src/illustration.js'
import { motionUniforms } from '../src/materials.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const near = (a, b, eps = 1e-6) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)
const base = { ...defaults('ginkgo'), litter: true, height: 4, drag: 0, bounce: 100, style: 'Low poly' }
test('bounce is opt-in, saved by the CLI and inactive when leaves disappear', () => {
  assert.equal(clean({ id: 'ginkgo' }).bounce, 0)
  assert.equal(schema.properties.bounce.default, 0)
  const flags = parseFlags(['--species', 'ginkgo', '--litter', 'true', '--bounce', '86'])
  const p = plan({}, flags).plant
  assert.equal(p.bounce, 86)
  assert.deepEqual(plan({ version: 1, plant: p }).plant, p)
  assert.throws(() => parseFlags(['--bounce', '101']))
  const off = { ...base, litter: false, height: 40 }
  assert.deepEqual(motionSettings(off), motionSettings({ ...off, bounce: 0 }))
  for (const clip of ['wind', 'shake', 'die', 'static'])
    assert.equal(clipDuration(off, clip), clipDuration({ ...off, bounce: 0 }, clip))
})

test('rebound conserves the requested share of impact speed and drag limits the apex', () => {
  for (const bounce of [25, 60, 100])
    for (const drag of [0, 73, 100]) {
      const s = motionSettings({ ...base, bounce, drag })
      const rank = 0.3,
        cy = 0.8,
        h = cy * s.meters
      const k = s.drag * (0.52 + 0.48 * rank)
      const contact = 0.66 * rank + dropTime(h, s.gravity, k)
      const impact = k
        ? Math.sqrt((s.gravity * (1 - Math.exp(-2 * k * h))) / k)
        : Math.sqrt(2 * s.gravity * h)
      const peakTime = (impact * bounce) / 200 / s.gravity
      const pose = (t) => flight(s, rank, cy, contact + t)
      near(pose(0).hop, 0)
      near(pose(peakTime).hop * s.meters, 0.5 * s.gravity * peakTime ** 2)
      near(pose(peakTime * 2).hop, 0)
      assert(pose(peakTime).hop > 0)
      if (drag) assert(pose(peakTime).hop < cy * (bounce / 200) ** 2)
      assert.deepEqual(pose(-0.02), flight({ ...s, bounce: 0 }, rank, cy, contact - 0.02))
      assert.deepEqual(pose(peakTime * 2 + 0.1), pose(100))
    }
})

test('the SVG rebound peaks at the expected height and previous litter stays put', () => {
  const s = motionSettings(base)
  const crown = { style: {}, setAttribute() {} }
  const node = {
    dataset: { y: -1000, x: 0, r: 0 },
    removeAttribute() {},
    setAttribute(k, v) {
      this[k] = v
    },
  }
  const svg = { querySelector: () => crown, querySelectorAll: () => [node] }
  const m = motionUniforms()
  m.loss.value = 1
  m.lifetime.value = 1.5 * dropTime(4, s.gravity, 0)
  const height = () => {
    animateSVG(svg, m, s)
    return Number(node.transform.match(/translate\([^,]+,([^)]+)\)/)[1])
  }
  near(height(), -250)
  m.previousLoss.value = 0.1
  near(height(), 0)
})

test('baked shake and death clips capture a rebound then match the final static litter', () => {
  const p = { ...base, branches: 4, shed: 100, slide: 85, force: 0 }
  for (const clip of ['shake', 'die']) {
    const baked = exportScene(p, false, clip)
    const rest = exportScene({ ...p, loss: 1 }, false, 'static')
    try {
      const mesh = baked.group.getObjectByName('Foliage').geometry
      const origin = mesh.attributes.position
      const final = rest.group.getObjectByName('Foliage').geometry.attributes.position
      const frames = mesh.morphAttributes.position
      let bounced = false
      for (let i = 0; i < origin.count; i++) {
        const heights = frames.map((frame) => frame.getY(i) + origin.getY(i))
        if (heights.some((y, j) => j > 0 && y > heights[j - 1] + 0.12)) bounced = true
        for (const axis of ['getX', 'getY', 'getZ'])
          near(origin[axis](i) + frames.at(-1)[axis](i), final[axis](i), 1e-5)
      }
      assert(bounced)
      assert(baked.animations[0].validate())
    } finally {
      disposePlant(rest.group)
      disposePlant(baked.group)
    }
  }
  for (const drag of [0, 1, 100])
    for (const gravity of [0.4, 2]) {
      const q = { ...p, height: 40, drag, gravity, slide: 100 }
      const s = motionSettings(q)
      const end = clipDuration(q, 'die')
      assert.deepEqual(flight(s, 1, 1, end - 0.2), flight(s, 1, 1, 100))
    }
})
