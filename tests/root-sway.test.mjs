import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { clean, defaults } from '../src/catalog.js'
import { weatherOf } from '../src/parameters.js'
import {
  motionSettings,
  releaseTime,
  rootRotation,
  flight,
  windFrame,
  windWeight,
  writeFallPose,
  smooth,
  tau,
} from '../src/physics.js'
import { motionUniforms } from '../src/materials.js'
import { animateSVG } from '../src/illustration.js'
import { disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { parseFlags, plan, schema } from '../tools/job.mjs'

const near = (a, b, eps = 1e-7) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)
const p = {
  ...defaults('spruce'),
  style: 'Low poly',
  wind: 100,
  windOn: true,
  rootsway: 100,
  flexibility: 0,
  flutter: 0,
  gusts: 0,
}

test('root sway is opt-in weather and permits a wind loop on a rigid bare tree', () => {
  const legacy = { ...p }
  delete legacy.rootsway
  assert.equal(clean(legacy).rootsway, 0)
  assert.deepEqual(motionSettings(legacy), motionSettings({ ...p, rootsway: 0 }))
  assert.equal(schema.properties.rootsway.default, 0)
  const old = { species: 'oak', season: 'winter', animation: 'wind', flexibility: 0, flutter: 0 }
  assert.throws(() => plan(old), /Wind needs/)
  const { plant } = plan(old, parseFlags(['--rootsway', '68']))
  assert.equal(weatherOf(plant).rootsway, 68)
  assert.deepEqual(plan({ version: 1, plant }).plant, plant)
  for (const rootsway of [-1, 1.01, 101]) assert.throws(() => plan({ ...old, rootsway }), /rootsway/)
  assert.throws(() => plan({ ...old, rootsway: 100, wind: 0 }), /nonzero/)
  const preset = plan(JSON.parse(readFileSync('Examples/root-sway.json', 'utf8')))
  assert.equal(preset.plant.rootsway, 100)
  assert.equal(preset.animation, 'wind')
  const bare = exportScene({ ...plant, style: 'Low poly' }, false, 'wind')
  try {
    assert.equal(bare.group.children.length, 1)
    assert(bare.animations[0].validate())
    assert(
      bare.group
        .getObjectByName('Wood')
        .geometry.morphAttributes.position.some((a) => a.array.some((v) => Math.abs(v) > 0.01)),
    )
  } finally {
    disposePlant(bare.group)
  }
})

test('pressure torque scales with squared wind, lever arm, shear and rotating wind direction', () => {
  const root = (patch, meters) => motionSettings({ ...p, ...patch }, meters).root
  assert.equal(root({ wind: 0 }), null)
  near(root({}).x, 1)
  near(root({ wind: 50 }).x, 0.25)
  near(root({ direction: 90 }).z, 1)
  near(root({ direction: 180 }).x, -1)
  // With linear wind shear the integrand is 2h³, whose integral is 1/2.
  near(root({ shear: 100 }).x, 0.5)
  // Under a 180 degree turn, integrate 2h*(cos(pi*h),sin(pi*h)).
  for (const meters of [1.2, 9, 13]) {
    const r = root({ veer: 180 }, meters)
    near(r.x, -4 / Math.PI ** 2)
    near(r.z, 2 / Math.PI)
  }
  near(root({ veer: -180 }).z, -2 / Math.PI)
  const r = root({})
  near(r.bound, 0.16 / Math.sqrt(1 + (1.6 / 4) ** 4))
  assert(root({ speed: 2 }).bound < r.bound)
  assert(root({ gusts: 80 }).bound > r.bound)
})

test('a shared rotation rises linearly up the stem, rocks lateral tips and closes the loop', () => {
  const s = motionSettings({ ...p, veer: 82, shear: 50, gusts: 93, windtravel: 1200 })
  for (let i = 0; i < 60; i++) {
    const phase = (tau * i) / 60
    const { x, z } = rootRotation(s.root, phase)
    const frame = windFrame(s, phase)
    const next = windFrame(s, phase + tau)
    for (const h of [0, 0.0001, 0.45, 1]) {
      const left = frame(-0.4, h, 0.18),
        right = frame(0.4, h, -0.18)
      near(left.x, h * x)
      near(right.z, h * z)
      near(left.x, right.x)
      near(left.y, -right.y)
      near(left.y, next(-0.4, h, 0.18).y)
      assert(Math.abs(right.y) <= h * 0.5)
      near(frame(0, h, 0).y, 0)
    }
  }
  const top = windFrame(motionSettings(p), Math.PI / 2)
  assert(top(0.7, 1, 0).y < 0 && top(-0.7, 1, 0).y > 0)
  near(top(0.0001, 1, 0).y / 0.0001, -top(0, 1, 0).x)
  const worst = motionSettings({
    ...p,
    flexibility: 200,
    health: 'Sick',
    girth: 25,
    gusts: 100,
    crowntilt: 100,
    windtravel: 1500,
  })
  for (let i = 0; i < 120; i++) {
    const pose = windFrame(worst, (tau * i) / 120)
    for (const h of [1e-6, 0.02, 0.4, 1])
      for (const x of [-3, -0.4, 0.8, 2]) assert(Math.abs(pose(x, h, 0.9).y) < h)
  }
})

test('SVG branches and flower heads follow the same root rotation, then return to rest', () => {
  const base = { x: 0.37, y: 0.71, z: 0.2 }
  const rig = {
    limbs: [{ points: [{ x: 0, y: 0, z: 0 }, base], radius: 0.003, end: 0.003 }],
    layers: [{ base }],
  }
  function setAttribute(k, v) {
    this[k] = v
  }
  const crown = { style: {}, setAttribute },
    path = { setAttribute }
  const node = { dataset: { r: '.8', x: '370', y: '-710', j: '0' }, setAttribute, removeAttribute() {} }
  const svg = {
    querySelector: (id) => (id === '#stems' ? { children: [path] } : crown),
    querySelectorAll: () => [node],
  }
  const s = motionSettings({ ...p, veer: -80, gusts: 47 })
  const m = motionUniforms()
  m.clock.value = 2
  m.breeze.value = 1
  const pose = windFrame(s, m.clock.value)(base.x, base.y, base.z)
  animateSVG(svg, m, s, rig)
  const [dx, dy] = node.transform.slice(10, -1).split(',').map(Number)
  near(dx, 1000 * pose.x)
  near(dy, -1000 * pose.y)
  const swaying = path.d
  m.loss.value = 1
  m.lifetime.value = releaseTime(s, 0.8, base.y)
  animateSVG(svg, m, s, rig)
  const [u, v] = node.transform
    .match(/translate\(([^,]+),([^)]+)\)/)
    .slice(1)
    .map(Number)
  near(u, 370 + dx)
  near(v, -710 + dy)
  m.loss.value = 0
  m.breeze.value = 0
  animateSVG(svg, m, s, rig)
  assert.notEqual(swaying, path.d)
  assert.equal(node.transform, 'translate(0,0)')
})

test('a leaf starts at its swaying joint and loses that offset continuously before landing', () => {
  const s = motionSettings({ ...p, veer: 80, gusts: 60, litter: true })
  const point = [0.27, 0.84, -0.16],
    rank = 0.2
  const fall = { getX: () => point[0], getY: () => point[1], getZ: () => point[2], getW: () => rank }
  const phase = tau - 0.1
  const joint = windFrame(s, phase)(...point)
  const release = releaseTime(s, rank, point[1])
  for (const elapsed of [0, 1e-5, 0.16, 0.62, 5, Infinity]) {
    const time = release + elapsed
    const clock = Number.isFinite(elapsed) ? (phase + (elapsed * tau) / s.period) % tau : phase
    const posed = [],
      base = []
    writeFallPose(posed, 0, s, fall, 0, ...point, time, false, clock)
    writeFallPose(base, 0, s, fall, 0, ...point, time, false)
    const { fraction } = flight(s, rank, point[1], time)
    near(posed[0] - base[0], (1 - smooth(fraction)) * joint.x)
    near(posed[1] - base[1], (1 - fraction) * joint.y)
    near(posed[2] - base[2], (1 - smooth(fraction)) * joint.z)
    if (fraction === 1) assert.deepEqual(posed, base)
  }
})

test('exported wind morphs match the pivot at every key and leave old litter on the ground', () => {
  const opts = {
    ...p,
    branches: 5,
    loss: 0.48,
    litter: true,
    gusts: 63,
    veer: 80,
    shear: 50,
    windtravel: 1000,
  }
  const scene = exportScene(opts, false, 'wind')
  const control = exportScene({ ...opts, rootsway: 0 }, false, 'static')
  try {
    const { group, animations } = scene
    const s = motionSettings(opts, opts.height / group.userData.heightUnit)
    assert(animations[0].validate())
    assert.equal(group.userData.groveform.rootsway, 100)
    for (const mesh of group.children) {
      const { attributes, morphAttributes } = mesh.geometry
      const targets = morphAttributes.position
      const pos = attributes.position
      assert.deepEqual(
        pos.array,
        control.group.getObjectByName(mesh.name).geometry.attributes.position.array,
      )
      assert.equal(targets.length, 4)
      const track = animations[0].tracks.find((a) => a.name.startsWith(mesh.name + '.'))
      let still = 0,
        moving = 0
      for (let j = 0; j < pos.count; j++) {
        if (mesh.name === 'Foliage' && pos.getY(j) < 0.03) {
          for (const m of targets) near(m.getX(j), 0)
          still++
        }
        if (Math.abs(targets[0].getX(j)) > 0.01) moving++
      }
      assert(moving > 0)
      if (mesh.name === 'Foliage') assert(still > 0)
      let tip = 0
      for (let j = 1; j < pos.count; j++) if (pos.getY(j) > pos.getY(tip)) tip = j
      for (const [i, time] of track.times.entries()) {
        const rotation = rootRotation(s.root, (time * tau) / s.period)
        let dx = 0,
          dz = 0
        for (const [k, target] of targets.entries()) {
          const w = track.values[i * 4 + k]
          near(w, windWeight(s, k, time), 1e-6)
          dx += w * target.getX(tip)
          dz += w * target.getZ(tip)
        }
        near(dx, pos.getY(tip) * rotation.x, 2e-6)
        near(dz, pos.getY(tip) * rotation.z, 2e-6)
      }
    }
  } finally {
    disposePlant(scene.group)
    disposePlant(control.group)
  }
})
