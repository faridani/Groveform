import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFile } from 'node:fs/promises'
import { clean, defaults } from '../src/catalog.js'
import {
  clipDuration,
  dropTime,
  flight,
  motionSettings,
  releaseTime,
  skidPreview,
} from '../src/physics.js'
import { animateSVG } from '../src/illustration.js'
import { motionUniforms } from '../src/materials.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const close = (a, b, eps = 1e-7) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)
const gap = (a, b) => Math.hypot(a.offsetX - b.offsetX, a.offsetZ - b.offsetZ)
const base = {
  ...defaults('apple', 'Autumn'),
  height: 4,
  gravity: 0.8,
  drag: 70,
  windOn: false,
  litter: true,
  slide: 100,
  friction: 0.85,
}

test('legacy scenes use the original 0.08 coefficient and friction survives the CLI and project loader', async () => {
  const legacy = { id: 'apple', slide: 85, litter: true }
  const p = clean(legacy)
  assert.equal(p.friction, 0.08)
  const { friction, ...old } = p
  assert.deepEqual(motionSettings(old), motionSettings(p))
  assert.equal(plan({ version: 1, plant: legacy }).plant.friction, 0.08)
  assert.equal(schema.properties.friction.default, 0.08)
  assert.equal(motionUniforms().groundFriction.value, 0.08)
  const example = JSON.parse(await readFile('Examples/ground-friction.json', 'utf8'))
  const rough = plan(example).plant
  assert.equal(rough.friction, 0.85)
  const slick = plan(example, parseFlags(['--friction', '0.02'])).plant
  assert.equal(slick.friction, 0.02)
  assert.deepEqual(plan({ version: 1, plant: slick }).plant, slick)
  for (const value of [0, 0.005, 1.01, 0.771]) assert.throws(() => plan({ ...example, friction: value }))
  for (const inactive of [{ litter: false }, { slide: 0 }]) {
    const off = { ...base, ...inactive }
    assert.deepEqual(motionSettings(off), motionSettings({ ...off, friction: 0.01 }))
    assert.deepEqual(skidPreview(off), { distance: 0, seconds: 0, capped: false })
  }
})

test('a sliding leaf decelerates at μg and the preview reports its actual stopping time and distance', () => {
  for (const gravity of [0.4, 0.8, 2]) {
    const p = { ...base, gravity }
    const s = motionSettings(p)
    const slick = { ...s, friction: 0.01 }
    const air = dropTime(s.meters, s.gravity, s.drag * 0.76)
    const t = releaseTime(s, 0.5, 1) + air
    const pose = (settings, dt) => flight(settings, 0.5, 1, t + dt)
    const start = pose(s, 0)
    assert.deepEqual(pose(s, -0.01), pose(slick, -0.01))
    const speed = (Math.hypot(start.offsetX, start.offsetZ) * s.meters) / air
    const stop = speed / (p.friction * s.gravity)
    const preview = skidPreview(p)
    assert.equal(preview.capped, false)
    close(preview.seconds, stop)
    close(preview.distance, (speed * stop) / 2)
    for (const portion of [0.01, 0.4, 0.85, 1, 1.3]) {
      const elapsed = stop * portion
      const dt = Math.min(elapsed, stop)
      close(gap(start, pose(s, elapsed)) * s.meters, speed * dt - 0.5 * p.friction * s.gravity * dt * dt)
    }
    assert.deepEqual(pose(s, stop + 0.001), pose(s, Infinity))
    assert(gap(start, pose(slick, Infinity)) > gap(start, pose(s, Infinity)))
    const limit = skidPreview({ ...p, friction: 0.01 })
    assert(limit.capped)
    close(limit.seconds, Math.min(1, air))
  }
})

test('ground friction leaves all rebound arcs intact and brakes the remaining wind and glide momentum', () => {
  const p = {
    ...base,
    windOn: true,
    wind: 83,
    direction: 58,
    veer: 80,
    windcarry: 1.5,
    glide: 60,
    slide: 79,
    bounce: 90,
    rebounds: 3,
  }
  const s = motionSettings(p)
  const k = s.drag * 0.76
  const air = dropTime(s.meters, s.gravity, k)
  const impact = Math.sqrt((-s.gravity * Math.expm1(-2 * k * s.meters)) / k)
  const at = (time, friction = s.friction) => flight({ ...s, friction }, 0.5, 1, time)
  let t = releaseTime(s, 0.5, 1) + air
  for (let i = 1; i <= s.rebounds; i++) {
    const half = (impact * s.bounce ** i) / s.gravity
    assert(at(t + half).hop > 0)
    assert.deepEqual(at(t + half), at(t + half, 0.01))
    t += 2 * half
  }
  const sample = skidPreview(p)
  close(gap(at(t), at(Infinity)) * s.meters, sample.distance)
  close(gap(at(t + sample.seconds), at(Infinity)), 0)
  assert(gap(at(Infinity, 0.01), at(Infinity)) > 0.005)
  for (const clip of ['shake', 'die']) {
    const end = clipDuration(p, clip)
    assert.equal(end, clipDuration({ ...p, friction: 0.01 }, clip))
    assert.deepEqual(at(end - 0.2, 0.01), at(Infinity, 0.01))
  }
})

test('2D settled foliage follows the same horizontal skid as detached 3D leaves', () => {
  const m = motionUniforms()
  m.loss.value = m.previousLoss.value = 1
  const node = {
    dataset: { x: 32, y: -1000, r: 0.5 },
    removeAttribute() {},
    setAttribute(key, val) {
      this[key] = val
    },
  }
  const svg = { querySelector: () => ({ style: {}, setAttribute() {} }), querySelectorAll: () => [node] }
  const offsets = []
  for (const friction of [0.02, 0.85]) {
    const s = motionSettings({ ...base, friction })
    animateSVG(svg, m, s)
    const x = Number(node.transform.match(/translate\(([^,]+)/)[1])
    close(x, 32 + 1000 * flight(s, 0.5, 1, Infinity).offsetX)
    offsets.push(x)
  }
  assert(Math.abs(offsets[0] - offsets[1]) > 5)
})

test('Shake and Die morphs finish on the static ground layer for each surface', () => {
  for (const clip of ['shake', 'die']) {
    const positions = []
    for (const friction of [0.02, 0.85]) {
      const p = { ...base, friction, style: 'Low poly', branches: 4, shed: 100, loss: 0.15, force: 0 }
      const motion = exportScene(p, false, clip)
      const still = exportScene({ ...p, loss: 1 }, false, 'static')
      try {
        assert(motion.animations[0].validate())
        const geo = motion.group.getObjectByName('Foliage').geometry
        const delta = geo.morphAttributes.position.at(-1).array
        const final = still.group.getObjectByName('Foliage').geometry.attributes.position.array
        for (let i = 0; i < final.length; i++)
          close(geo.attributes.position.array[i] + delta[i], final[i], 1e-5)
        positions.push(final)
      } finally {
        disposePlant(motion.group)
        disposePlant(still.group)
      }
    }
    assert(positions[0].some((v, i) => Math.abs(v - positions[1][i]) > 0.01))
    for (let i = 1; i < positions[0].length; i += 3) close(positions[0][i], positions[1][i])
  }
})
