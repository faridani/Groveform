import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clean, defaults } from '../src/catalog.js'
import { weatherOf } from '../src/parameters.js'
import { motionUniforms } from '../src/materials.js'
import { animateSVG } from '../src/illustration.js'
import { motionSettings, tau, windFrame, windMode } from '../src/physics.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'
import { parseFlags, plan, schema } from '../tools/job.mjs'

const p = { ...defaults('acacia'), crowntilt: 100, wind: 100, windOn: true }
const near = (a, b, e = 1e-7) => assert(Math.abs(a - b) < e, a + ' differs from ' + b)
const mode = (s, k, x, y, z) => {
  const v = []
  windMode(v, 0, s, k, x, y, z, 0.7, 0.48)
  return v
}

test('crown tilt defaults to zero in saved projects and is part of the CLI and weather settings', () => {
  const old = { id: 'acacia', windOn: true, wind: 100 }
  assert.equal(clean(old).crowntilt, 0)
  assert.equal(plan({ version: 1, plant: old }).plant.crowntilt, 0)
  assert.equal(schema.properties.crowntilt.default, 0)
  const job = plan({}, parseFlags(['--species', 'acacia', '--crowntilt', '83', '--animation', 'wind']))
  assert.equal(weatherOf(job.plant).crowntilt, 83)
  assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  for (const crowntilt of [-1, 0.5, 101])
    assert.throws(() => plan({ species: 'acacia', crowntilt }), /crowntilt/)
  const legacy = { ...p }
  delete legacy.crowntilt
  const prior = motionSettings(legacy)
  for (let k = 0; k < 6; k++)
    assert.deepEqual(
      mode(prior, k, 0.23, 0.9, 0.07),
      mode(motionSettings({ ...p, crowntilt: 0 }), k, 0.23, 0.9, 0.07),
    )
})

test('a tip dips into the sway, the opposite tip rises and the stem center stays level', () => {
  const s = motionSettings({ ...p, gusts: 0 })
  const phase = Math.PI / 2 + 0.62
  const frame = windFrame(s, phase)
  const right = frame(0.62, 1, 0)
  const left = frame(-0.62, 1, 0)
  near(right.x, 0.055)
  assert(right.y < 0 && left.y > 0)
  near(right.y, -left.y)
  near(frame(0, 1, 0).y, 0)
  near(frame(0.62, 0, 0).y, 0)
  near(frame(0.62, -0.25, 0).y, 0)
  assert(Math.abs(right.y) > Math.abs(frame(0.31, 1, 0).y))
  // Near the axis the small-angle rotation is the derivative of h² sway.
  near(frame(0.0001, 1, 0).y / 0.0001, -2 * right.x)
  const reverse = windFrame(motionSettings({ ...p, gusts: 0, direction: 180 }), phase)
  near(reverse(0.62, 1, 0).y, left.y)
  const rigid = windFrame(motionSettings({ ...p, flexibility: 0 }), phase)
  near(rigid(0.62, 1, 0).y, 0)
})

test('tilt follows wind phase and shear without changing horizontal movement, torsion or flutter', () => {
  const options = {
    ...p,
    windtravel: 1100,
    direction: 35,
    veer: 100,
    inertia: 32,
    shear: 70,
    torsion: 90,
    speed: 1.2,
  }
  const s = motionSettings(options)
  const off = motionSettings({ ...options, crowntilt: 0 })
  const untwisted = motionSettings({ ...options, torsion: 0 })
  const point = [0.39, 0.7, -0.42]
  for (let k = 0; k < 6; k++) {
    const [x, y, z] = mode(s, k, ...point)
    const plain = mode(off, k, ...point)
    near(x, plain[0])
    near(z, plain[2])
    near(y, mode(untwisted, k, ...point)[1])
    if (k < 4) {
      assert(Math.abs(y) > 1e-6)
      near(plain[1], 0)
    } else near(y, plain[1])
  }
  const time = 1.7
  const start = windFrame(s, time)(...point)
  const end = windFrame(s, time + tau)(...point)
  near(start.y, end.y)
  const local = motionSettings({ ...p, windtravel: 1000, gusts: 0 })
  near(
    windFrame(local, time)(...point).y,
    windFrame(motionSettings({ ...p, gusts: 0 }), time - (tau * point[0]) / local.period)(...point).y,
  )
})

test('near-ground branches under extreme loads retain at least half their rest height', () => {
  const s = motionSettings({
    ...p,
    flexibility: 200,
    girth: 25,
    health: 'Sick',
    shear: 100,
    gusts: 100,
    veer: 180,
    windtravel: 1500,
  })
  for (let t = 0; t < 120; t++) {
    const pose = windFrame(s, (t * tau) / 120)
    for (const h of [0.00001, 0.17, 0.66, 1])
      for (const x of [-3, -0.6, 0, 2]) {
        const y = pose(x, h, 1.4).y
        assert(Number.isFinite(y) && Math.abs(y) <= h * 0.5)
      }
  }
})

test('SVG tilt moves both ends of a horizontal paddle with their joints and resets with the wind', () => {
  const base = { x: 0.15, y: 0.68, z: -0.1 },
    tip = { x: 0.54, y: 0.68, z: -0.1 }
  const rig = {
    limbs: [{ points: [base, tip], radius: 0.003, end: 0.003 }],
    layers: [{ base, tip }, { base }],
  }
  function setAttribute(k, v) {
    this[k] = v
  }
  const crown = { style: {}, setAttribute },
    path = { setAttribute }
  const nodes = rig.layers.map((_, j) => ({
    dataset: { r: '0.3', x: '150', y: '-680', j },
    setAttribute,
    removeAttribute() {},
  }))
  const element = {
    querySelector: (k) => (k === '#stems' ? { children: [path] } : crown),
    querySelectorAll: () => nodes,
  }
  const m = motionUniforms()
  m.breeze.value = 1
  m.clock.value = 2
  const s = motionSettings({ ...p, flutter: 0, windtravel: 600 })
  const pose = windFrame(s, m.clock.value)
  animateSVG(element, m, s, rig)
  const tilted = path.d
  const [, b, , , , f] = nodes[0].transform.slice(7, -1).split(' ').map(Number)
  for (const pt of [base, tip]) near(b * pt.x * 1000 + f, -1000 * pose(pt.x, pt.y, pt.z).y)
  near(Number(nodes[1].transform.slice(10, -1).split(',')[1]), -1000 * pose(base.x, base.y, base.z).y)
  m.breeze.value = 0
  animateSVG(element, m, s, rig)
  assert.notEqual(path.d, tilted)
  assert(nodes.every((n) => n.transform === 'translate(0,0)'))
})

test('wind clips tilt wood and foliage with the existing tracks and keep ground litter still', () => {
  const settings = { ...p, style: 'Low poly', loss: 0.54, litter: true, branches: 6, windload: 52 }
  const flat = exportScene({ ...settings, crowntilt: 0 }, false, 'wind')
  const tilted = exportScene(settings, false, 'wind')
  try {
    assert.deepEqual(tilted.animations[0].tracks, flat.animations[0].tracks)
    assert.equal(tilted.group.userData.groveform.crowntilt, 100)
    for (const mesh of tilted.group.children) {
      const g = mesh.geometry
      const plain = flat.group.getObjectByName(mesh.name).geometry
      assert.deepEqual(g.attributes.position.array, plain.attributes.position.array)
      assert.equal(g.morphAttributes.position.length, mesh.name === 'Wood' ? 4 : 6)
      let changed = 0,
        still = 0
      for (const [k, target] of g.morphAttributes.position.entries()) {
        const original = plain.morphAttributes.position[k]
        for (let j = 0; j < target.count; j++) {
          near(target.getX(j), original.getX(j))
          near(target.getZ(j), original.getZ(j))
          if (k >= 4) near(target.getY(j), original.getY(j))
          else if (Math.abs(target.getY(j)) > 0.001) changed++
          if (mesh.name === 'Foliage' && g.attributes.position.getY(j) < 0.02) {
            near(target.getY(j), 0)
            still++
          }
        }
      }
      assert(changed > 0)
      if (mesh.name === 'Foliage') assert(still > 0)
    }
  } finally {
    disposePlant(flat.group)
    disposePlant(tilted.group)
  }
})
