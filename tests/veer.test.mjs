import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean } from '../src/catalog.js'
import { motionSettings, windHeading, windMode, windTwist, flight } from '../src/physics.js'
import { animateSVG } from '../src/illustration.js'
import { motionUniforms } from '../src/materials.js'
import { disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const plant = { ...defaults('bamboo'), windOn: true, wind: 100, veer: 120 }
const near = (a, b, tolerance = 1e-7) => assert(Math.abs(a - b) < tolerance, a + ' differs from ' + b)

test('veer is opt-in and the CLI carries signed angles and the wind switch through projects', () => {
  const old = defaults('oak')
  delete old.veer
  assert.equal(clean(old).veer, 0)
  assert.equal(schema.properties.veer.default, 0)
  assert.equal(motionSettings(old).veer, 0)
  for (const veer of [-180, 0, 73, 180]) {
    const flags = parseFlags([
      '--species',
      'bamboo',
      '--animation',
      'shake',
      '--veer',
      String(veer),
      '--windon',
      'true',
    ])
    const { plant: p } = plan({}, flags)
    assert.equal(p.veer, veer)
    assert(p.windOn)
    const project = { version: 1, plant: p }
    assert.deepEqual(plan(project).plant, p)
    assert.equal(plan(project, { windon: false }).plant.windOn, false)
  }
  for (const veer of [0.1, -181, 181]) assert.throws(() => plan({ species: 'bamboo', veer }), /veer/)
  assert.equal(plan({ species: 'bamboo', animation: 'shake' }).plant.windOn, false)
  assert.equal(plan({ species: 'bamboo', animation: 'wind', windon: false }).plant.windOn, true)
})

test('sway, gusts, flutter and torsion turn into the local wind at each height', () => {
  const p = { ...plant, direction: 35, shear: 100, inertia: 57, torsion: 63 }
  const s = motionSettings(p, p.height / 1.2)
  for (const y of [-0.1, 0, 0.3, 0.6, 1.2, 1.4]) {
    const level = Math.max(0, Math.min(1, y / 1.2))
    const direction = p.direction + p.veer * level ** 2
    near(windHeading(s, y), (direction * Math.PI) / 180)
    const constant = motionSettings({ ...p, veer: 0, direction }, s.meters)
    near(windTwist(s, y, 1, 0.87), windTwist(constant, y, 1, 0.87))
    for (let mode = 0; mode < 6; mode++) {
      const a = [],
        b = []
      const point = [mode, 0.31, y, -0.14, 0.86, 0.43]
      windMode(a, 0, s, ...point)
      windMode(b, 0, constant, ...point)
      a.forEach((value, i) => near(value, b[i]))
    }
  }
})

test('drift through veering air agrees with numerical integration through the layers', () => {
  const rank = 0.43,
    height = 0.83
  for (const veer of [-180, 1, 135])
    for (const shear of [0, 44, 100]) {
      const s = motionSettings({ ...plant, direction: 282, veer, shear, drag: 83, updraft: 0.55 })
      for (const t of [0.1, 0.7, 1.52, 100]) {
        const current = flight(s, rank, height, t)
        const still = flight({ ...s, drift: 0 }, rank, height, t)
        near(current.fraction, still.fraction)
        const n = 4096,
          step = current.fraction / n
        let x = 0,
          z = 0
        for (let i = 0; i < n; i++) {
          const level = height * (1 - step * (i + 0.5))
          const speed = level ** s.shear
          const heading = s.direction + s.veer * level ** (1 + s.shear)
          x += step * speed * Math.cos(heading)
          z += step * speed * Math.sin(heading)
        }
        const drag = (0.4 + 1.2 * s.drag) * (0.1 + 0.15 * rank)
        near(current.offsetX - still.offsetX, x * drag, 1e-6)
        near(current.offsetZ - still.offsetZ, z * drag, 1e-6)
      }
    }
})

test('2D stems and leaf bases follow the same veering wind and reset when it stops', () => {
  const settings = motionSettings({ ...plant, veer: 180, gusts: 0, flutter: 0 })
  const m = motionUniforms()
  m.clock.value = Math.PI / 2
  m.breeze.value = 1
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
  const push = Math.tan((3.15 * Math.PI) / 180)
  for (const [i, node] of nodes.entries()) {
    const shift = parseFloat(node.transform.slice(10))
    const h = points[i].y
    near(shift + 1000 * h * push, 1000 * h * Math.tan((3.15 * Math.cos(Math.PI * h) * Math.PI) / 180))
  }
  const displaced = path.d
  m.breeze.value = 0
  animateSVG(el, m, settings, rig)
  assert.notEqual(path.d, displaced)
  assert(nodes.every((n) => n.transform === 'translate(0,0)'))
})

test('baked wind and shedding clips share their old timing and turn only wind-driven movement', () => {
  const base = { ...plant, style: 'Low poly', branches: 3, litter: true, shed: 85 }
  for (const clip of ['wind', 'shake', 'die']) {
    const straight = exportScene({ ...base, veer: 0 }, false, clip)
    const turned = exportScene(base, false, clip)
    try {
      assert.deepEqual(straight.animations[0].tracks, turned.animations[0].tracks)
      for (const [i, mesh] of turned.group.children.entries()) {
        const before = straight.group.children[i].geometry.morphAttributes.position ?? []
        const after = mesh.geometry.morphAttributes.position ?? []
        assert.equal(before.length, after.length)
        if (clip === 'shake') assert.deepEqual(before[0].array, after[0].array)
        const moved = after.some((target, k) =>
          target.array.some((v, j) => Math.abs(v - before[k].array[j]) > 1e-5),
        )
        assert.equal(moved, i === 1 || clip === 'wind')
      }
    } finally {
      disposePlant(straight.group)
      disposePlant(turned.group)
    }
  }
})
