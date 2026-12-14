import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { clean, defaults } from '../src/catalog.js'
import { weatherOf } from '../src/parameters.js'
import {
  motionSettings,
  dropTime,
  clipDuration,
  flight,
  releaseTime,
  windCarry,
} from '../src/physics.js'
import { animateSVG } from '../src/illustration.js'
import { motionUniforms } from '../src/materials.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'
import { parseFlags, plan, schema } from '../tools/job.mjs'

const near = (a, b, eps = 1e-7) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)
const p = {
  ...defaults('cherry', 'Spring'),
  height: 5,
  style: 'Low poly',
  branches: 4,
  windOn: true,
  wind: 80,
  windcarry: 2.5,
  drag: 90,
  litter: true,
  shed: 100,
}

test('wind carry is opt-in, travels with the weather controls and round-trips in CLI projects', () => {
  const old = { ...p }
  delete old.windcarry
  assert.equal(clean(old).windcarry, 0)
  assert.equal(schema.properties.windcarry.default, 0)
  const opts = parseFlags([
    '--species',
    'cherry',
    '--windcarry',
    '2.35',
    '--windon',
    'true',
    '--wind',
    '80',
  ])
  const { plant } = plan({}, opts)
  assert.equal(weatherOf(plant).windcarry, 2.35)
  near(motionSettings(plant).carry, 1.88)
  assert.deepEqual(plan({ version: 1, plant }).plant, plant)
  for (const windcarry of [-0.05, 1.12, 5.05])
    assert.throws(() => plan({ species: 'oak', windcarry }), /windcarry/)
  const example = plan(JSON.parse(readFileSync('Examples/wind-carry.json', 'utf8')))
  assert.equal(example.animation, 'shake')
  near(motionSettings(example.plant).carry, 2)
  for (const patch of [{ windOn: false }, { drag: 0 }, { wind: 0 }, { windcarry: 0 }]) {
    const params = { ...p, ...patch }
    assert.deepEqual(motionSettings(params), motionSettings({ ...params, windcarry: 0 }))
  }
})

test('horizontal drag accelerates from rest and approaches the local air speed', () => {
  const speed = 2,
    k = 0.5
  assert.deepEqual(windCarry(speed, k, 0), { distance: 0, velocity: 0 })
  near(windCarry(speed, k, 1).distance, 2 * (1 - Math.log(2)))
  near(windCarry(speed, k, 1).velocity, 1)
  for (const time of [0.000001, 0.00099, 0.01, 0.6, 10, 1000]) {
    const dt = time * 1e-5
    const before = windCarry(speed, k, time - dt)
    const after = windCarry(speed, k, time + dt)
    const pose = windCarry(speed, k, time)
    near((after.distance - before.distance) / (2 * dt), pose.velocity)
    near((after.velocity - before.velocity) / (2 * dt), k * (speed - pose.velocity) ** 2)
    assert(pose.velocity < speed && pose.distance > 0 && pose.distance < time * speed)
  }
})

function extra(s, rank, y, t) {
  const a = flight(s, rank, y, t)
  const b = flight({ ...s, carry: 0 }, rank, y, t)
  for (const key of ['fraction', 'hop', 'spin', 'settle']) assert.equal(a[key], b[key])
  return [(a.offsetX - b.offsetX) * s.meters, (a.offsetZ - b.offsetZ) * s.meters]
}

test('carry follows local shear and veer after release and stops accumulating at contact', () => {
  for (const meters of [2.5, 5, 7]) {
    const s = motionSettings(
      { ...p, direction: 60, veer: 120, shear: 100, shaketravel: 250, updraft: 0.5 },
      meters,
      'shake',
    )
    // At half height exposure is 1/2 and the turn is 120° x 1/4.
    const rank = 0.5,
      y = 2.5 / meters
    const start = releaseTime(s, rank, y)
    const k = 0.76 * s.drag
    const contact = dropTime(2.5, s.gravity, k, s.updraft)
    for (const t of [-0.1, 0, 0.31, contact / 2, contact + 0.001, Infinity]) {
      const [x, z] = extra(s, rank, y, start + t)
      const duration = Math.min(contact, Math.max(0, t))
      near(x, 0)
      near(z, windCarry(1, k, duration).distance)
    }
    const still = extra({ ...s, updraft: 0 }, rank, y, Infinity)
    const rising = extra(s, rank, y, Infinity)
    assert(rising[1] > still[1])
  }
})

test('bounce and slide inherit the final horizontal velocity even during a banked glide', () => {
  for (const updraft of [0, 0.84]) {
    const s = motionSettings({ ...p, glide: 76, bounce: 95, slide: 56, rebounds: 3, updraft })
    const rank = 0.31,
      y = 0.84,
      k = s.drag * (0.52 + 0.48 * rank)
    const contact = dropTime(y * s.meters, s.gravity, k, s.updraft)
    const landing = releaseTime(s, rank, y) + contact
    const { distance, velocity } = windCarry(s.carry, k, contact)
    const [x, z] = extra(s, rank, y, landing + 0.01)
    near(x, distance + 0.01 * velocity * s.slide)
    near(z, 0)
    assert(flight(s, rank, y, landing + 0.01).hop > 0)
    const stopped = flight(s, rank, y, Infinity)
    assert.deepEqual(flight(s, rank, y, 9), stopped)
  }
})

test('vector motion and earlier litter project the same downwind distance', () => {
  const s = motionSettings({ ...p, direction: 180 })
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
  function x(settings) {
    animateSVG(svg, m, settings)
    return Number(node.transform.match(/translate\(([^,]+),/)[1])
  }
  const k = s.drag * 0.52
  const contact = dropTime(p.height, s.gravity, k)
  m.lifetime.value = contact / 2
  for (const previous of [0, 1]) {
    m.previousLoss.value = previous
    const air = windCarry(s.carry, k, previous ? contact : contact / 2)
    near(x(s) - x({ ...s, carry: 0 }), (-1000 * air.distance) / p.height)
  }
})

test('shake and die conserve the rest pose across morph targets and static exports', () => {
  for (const clip of ['shake', 'die']) {
    const params = {
      ...p,
      glide: 55,
      windload: 37,
      veer: 82,
      shear: 35,
      loss: 0.22,
      slide: 78,
      bounce: 44,
      shaketravel: 170,
    }
    const scene = exportScene(params, false, clip)
    const still = exportScene({ ...params, loss: 1 }, false, 'static')
    const plain = exportScene({ ...params, windcarry: 0 }, false, clip)
    const geo = (s) => s.group.getObjectByName('Foliage').geometry
    try {
      assert(scene.animations[0].validate())
      assert.equal(scene.group.userData.groveform.windcarry, 2.5)
      near(scene.animations[0].duration, clipDuration(params, clip), 1e-5)
      const start = geo(scene).attributes.position.array
      const poses = geo(scene).morphAttributes.position
      const end = poses.at(-1).array
      const control = geo(plain).morphAttributes.position.at(-1).array
      const rest = geo(still).attributes.position.array
      assert(end.some((x, i) => Math.abs(x - control[i]) > 0.05))
      for (let j = 0; j < rest.length; j++) near(start[j] + end[j], rest[j], 1e-5)
    } finally {
      for (const m of [scene, plain, still]) disposePlant(m.group)
    }
  }
})
