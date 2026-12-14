import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three'
import { clean, defaults } from '../src/catalog.js'
import {
  arrival,
  releaseTime,
  motionSettings,
  kick,
  flight,
  writeFallPose,
  clipDuration,
} from '../src/physics.js'
import { motionTracks } from '../src/export.js'
import { motionUniforms } from '../src/materials.js'
import { animateSVG } from '../src/illustration.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const p = { ...defaults('foxglove'), shaketravel: 260, direction: 33, damping: 18, height: 2 }
const near = (x, y, eps = 1e-7) => assert(Math.abs(x - y) < eps, x + ' differs from ' + y)

test('travel is opt-in and round-trips from flags to editor projects', () => {
  const old = { ...p }
  delete old.shaketravel
  assert.equal(clean(old).shaketravel, 0)
  assert.equal(schema.properties.shaketravel.default, 0)
  assert.equal(motionSettings(old, 2, 'shake').travel, 0)
  for (const value of [0, 10, 150, 300]) {
    const job = plan(
      {},
      parseFlags(['--species', 'foxglove', '--animation', 'shake', '--shaketravel', String(value)]),
    )
    assert.equal(job.plant.shaketravel, value)
    assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  }
  for (const shaketravel of [-10, 11, 301])
    assert.throws(() => plan({ species: 'apple', shaketravel }), /shaketravel/)
})

test('a disturbance moves from root to tip in fitted space, delaying release without changing the fall', () => {
  const s = motionSettings(p, 4, 'shake')
  const base = motionSettings({ ...p, shaketravel: 0 }, 4, 'shake')
  for (const height of [0, 0.1, 0.25, 0.5, 0.7]) {
    const dt = 0.26 * Math.min(2 * height, 1)
    near(arrival(s, height), dt)
    near(kick(s, dt, height), 0)
    near(kick(s, dt + 0.071, height), kick(base, 0.071))
    near(releaseTime(s, 0.3, height), dt + 0.198)
    assert.equal(flight(s, 0.3, height, dt + 0.197).fraction, 0)
    const dropped = flight(s, 0.3, height, 0.41 + dt)
    const normal = flight(base, 0.3, height, 0.41)
    for (const [k, n] of Object.entries(dropped)) near(n, normal[k])
  }
  assert.equal(motionSettings(p, p.height, 'bend').travel, 0.26)
  for (const action of ['die', 'static', 'wind']) {
    assert.equal(motionSettings(p, p.height, action).travel, 0)
    assert.equal(clipDuration(p, action), clipDuration({ ...p, shaketravel: 0 }, action))
  }
  for (const key of ['force', 'flexibility'])
    assert.equal(motionSettings({ ...p, [key]: 0 }, 2, 'shake').travel, 0)
  for (const height of [0.15, 40]) {
    const params = {
      ...p,
      height,
      gravity: 0.4,
      drag: 100,
      updraft: 1.5,
      bounce: 100,
      litter: true,
      slide: 100,
    }
    const end = clipDuration(params, 'shake')
    near(end * 30, Math.round(end * 30))
    const settings = motionSettings(params, height, 'shake')
    assert.deepEqual(flight(settings, 1, 1, end), flight(settings, 1, 1, Infinity))
  }
})

test('the 2D rig bends at each joint when the wave arrives and straightens at rest', () => {
  const settings = motionSettings({ ...p, direction: 0 }, 2, 'bend')
  const m = motionUniforms()
  m.lifetime.value = 0.18
  function setAttribute(k, v) {
    this[k] = v
  }
  const crown = { style: {}, setAttribute }
  const path = { setAttribute }
  const points = [0, 0.5, 1].map((y) => ({ x: 0, y, z: 0 }))
  const rig = {
    limbs: [{ points, radius: 0.003, end: 0.003 }],
    layers: points.map((base) => ({ base })),
  }
  const nodes = points.map(({ y }, j) => ({
    dataset: { r: 0.5, x: 0, y: -1000 * y, j },
    setAttribute,
    removeAttribute() {},
  }))
  const el = {
    querySelector: (id) => (id === '#stems' ? { children: [path] } : crown),
    querySelectorAll: () => nodes,
  }

  animateSVG(el, m, settings, rig)
  const shifts = nodes.map((node) => parseFloat(node.transform.slice(10)))
  near(shifts[0], 0)
  near(shifts[1], 250 * kick(settings, 0.05))
  near(shifts[2], 0)
  const bent = path.d
  animateSVG(el, m, motionSettings(p), rig)
  assert.notEqual(path.d, bent)
  assert(nodes.every((n) => n.transform === 'translate(0,0)'))
})

function trackAt(mesh, plant) {
  const [track] = motionTracks(mesh, plant, 'shake')
  const shapes = mesh.geometry.morphAttributes.position
  assert(track.validate())
  return (frame, vertex, axis) =>
    shapes.reduce(
      (d, shape, j) => d + shape.getComponent(vertex, axis) * track.values[frame * shapes.length + j],
      0,
    )
}

test('the baked wavefront and damped tail reproduce every frame on wood and retained leaves', () => {
  for (const shaketravel of [10, 130, 260, 300]) {
    const plant = { ...p, shaketravel }
    const s = motionSettings(plant, plant.height, 'shake')
    const heights = [0, 0.18, 0.58, 0.79, 1]
    const geo = new BufferGeometry()
    geo.setAttribute(
      'position',
      new Float32BufferAttribute(
        heights.flatMap((y) => [0, y, 0]),
        3,
      ),
    )
    const mesh = new Mesh(geo)
    mesh.name = 'Test'
    try {
      for (const leaves of [false, true]) {
        if (leaves)
          geo.setAttribute(
            'fall',
            new Float32BufferAttribute(
              heights.flatMap((y) => [0, y, 0, 0.95]),
              4,
            ),
          )
        const delta = trackAt(mesh, plant)
        const last = Math.round(30 * clipDuration(plant, 'shake'))
        for (let f = 0; f <= last; f++)
          for (let i = 0; i < heights.length; i++) {
            const h = heights[i]
            const offset = f === last ? 0 : h * h * kick(s, f / 30, h)
            near(delta(f, i, 0), offset * s.dx)
            near(delta(f, i, 2), offset * s.dz)
          }
      }
    } finally {
      geo.dispose()
      mesh.material.dispose()
    }
  }
})

test('released leaves keep their launch position and settle without the remaining branch oscillation', () => {
  const plant = { ...p, shaketravel: 300, loss: 0.1, shed: 55, litter: true, slide: 60, bounce: 60 }
  const s = motionSettings(plant, plant.height, 'shake')
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute([0, 1, 0, 0, 0.01, 0], 3))
  const fall = new Float32BufferAttribute([0, 1, 0, 0.25, 0, 0.01, 0, 0.05], 4)
  geo.setAttribute('fall', fall)
  const mesh = new Mesh(geo)
  mesh.name = 'Leaves'
  try {
    const delta = trackAt(mesh, plant)
    const release = releaseTime(s, 0.25, 1)
    const pose = []
    writeFallPose(pose, 0, s, fall, 0, 0, 1, 0, release)
    near(pose[0], s.dx * kick(s, release, 1))
    writeFallPose(pose, 0, s, fall, 0, 0, 1, 0, release + 1e-9)
    near(pose[0], s.dx * kick(s, release, 1))
    const end = Math.round(30 * clipDuration(plant, 'shake'))
    for (const f of [1, 8, 9, 11, 13, 15, 17, 19, end]) {
      writeFallPose(pose, 0, s, fall, 0, 0, 1, 0, f / 30)
      for (let axis = 0; axis < 3; axis++) {
        near(delta(f, 0, axis), pose[axis])
        near(delta(f, 1, axis), 0)
      }
    }
  } finally {
    geo.dispose()
    mesh.material.dispose()
  }
})
