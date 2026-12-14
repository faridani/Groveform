import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean } from '../src/catalog.js'
import {
  tau,
  flight,
  windBend,
  windHeading,
  windMode,
  windPhaseLag,
  windWeight,
  motionSettings,
} from '../src/physics.js'
import { motionUniforms } from '../src/materials.js'
import { animateSVG } from '../src/illustration.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const plant = { ...defaults('pampas'), windOn: true, wind: 100, windtravel: 1440 }
const near = (a, b, eps = 1e-7) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)

test('wind travel defaults to zero in old projects and round-trips in 10 ms steps', () => {
  const old = defaults('bamboo')
  delete old.windtravel
  assert.equal(clean(old).windtravel, 0)
  assert.equal(motionSettings(old).waveNumber, 0)
  assert.equal(schema.properties.windtravel.default, 0)
  for (const value of [0, 10, 760, 1500]) {
    const { plant } = plan(
      {},
      parseFlags(['--species', 'pampas', '--windtravel', String(value), '--animation', 'wind']),
    )
    assert.equal(plant.windtravel, value)
    assert.deepEqual(plan({ version: 1, plant }).plant, plant)
  }
  for (const windtravel of [-10, 25, 1510])
    assert.throws(() => plan({ species: 'pampas', windtravel }), /windtravel/)
})

test('wave timing follows downwind distance, local veer and the fitted model height', () => {
  for (const speed of [0.5, 1.35, 2]) {
    const s = motionSettings(
      { ...plant, speed, direction: 37, shear: 60, veer: -107 },
      plant.height / 1.27,
    )
    for (const y of [0.21, 0.58, 1.27]) {
      const a = windHeading(s, y)
      const dx = Math.cos(a),
        dz = Math.sin(a)
      const delay = (x, z) => (windPhaseLag(s, x, z, dx, dz) * s.period) / tau
      near(delay(dx * 1.27, dz * 1.27), 1.44)
      near(delay(-dx * 0.635, -dz * 0.635), -0.72)
      near(delay(-dz, dx), 0)
    }
  }
})

test('sway, gusts, twist and flutter sample the same earlier instant and close the loop', () => {
  const p = {
    ...plant,
    windload: 74,
    direction: 28,
    veer: 119,
    shear: 60,
    torsion: 92,
    inertia: 38,
    speed: 1.75,
  }
  const s = motionSettings(p)
  const plain = motionSettings({ ...p, windtravel: 0 })
  function sample(settings, t, index, x, y, z) {
    const a = [],
      b = []
    windMode(a, 0, settings, index, x, y, z, 0.91, 0.47)
    windMode(b, 0, settings, index + 1, x, y, z, 0.91, 0.47)
    return a.map(
      (v, i) => v * windWeight(settings, index, t) + b[i] * windWeight(settings, index + 1, t),
    )
  }
  for (const point of [
    [0.3, 0.87, -0.15],
    [-0.55, 0.45, 0.41],
    [0.11, 0, -0.52],
  ]) {
    const [x, y, z] = point
    const a = windHeading(s, y)
    const delay = 1.44 * (x * Math.cos(a) + z * Math.sin(a))
    for (const index of [0, 2, 4]) {
      const expected = sample(plain, 0.38 - delay, index, ...point)
      for (const t of [0.38, 0.38 + s.period])
        sample(s, t, index, ...point).forEach((v, i) => near(v, expected[i]))
    }
    assert.deepEqual(windBend(s, y), windBend(plain, y))
    assert.deepEqual(flight(s, 0.43, y, 0.93), flight(plain, 0.43, y, 0.93))
  }
})

test('a wave crosses an SVG stem and its leaves, including depth along the wind axis', () => {
  const points = [-0.45, 0, 0.45].map((x) => ({ x, y: 0.8, z: x / 2 }))
  const rig = {
    limbs: [{ points, radius: 0.003, end: 0.003 }],
    layers: points.map((base) => ({ base })),
  }
  function setAttribute(k, v) {
    this[k] = v
  }
  const crown = { style: {}, setAttribute },
    path = { setAttribute }
  const nodes = points.map(({ x }, j) => ({
    dataset: { r: 0.5, x: 1000 * x, y: -800, j },
    setAttribute,
    removeAttribute() {},
  }))
  const element = {
    querySelector: (id) => (id === '#stems' ? { children: [path] } : crown),
    querySelectorAll: () => nodes,
  }
  const m = motionUniforms()
  m.breeze.value = 1
  const s = motionSettings({ ...plant, gusts: 0, flutter: 0 })
  animateSVG(element, m, s, rig)
  const wave = path.d
  for (const [i, pt] of points.entries()) {
    const phase = (-1.44 * pt.x * tau) / s.period
    near(
      parseFloat(nodes[i].transform.slice(10)),
      800 * Math.tan((3.15 * Math.sin(phase) * Math.PI) / 180),
    )
  }
  const across = motionSettings({ ...plant, direction: 90, flexibility: 0, flutter: 100 })
  animateSVG(element, m, across, rig)
  for (const [i, pt] of points.entries()) {
    const phase = (-1.44 * pt.z * tau) / s.period
    near(parseFloat(nodes[i].transform.split(',')[1]), 0.65 * 7 * Math.sin(6 * phase + 0.5 * 81))
  }
  m.breeze.value = 0
  animateSVG(element, m, s, rig)
  assert.notEqual(path.d, wave)
  assert(nodes.every((node) => node.transform === 'translate(0,0)'))
})

test('exported wind delays rotate each morph pair in metres without extra targets or keys', () => {
  const p = { ...plant, style: 'Low poly', branches: 4, torsion: 48, inertia: 23 }
  const plain = exportScene({ ...p, windtravel: 0 }, false, 'wind')
  const wave = exportScene(p, false, 'wind')
  try {
    assert.deepEqual(wave.animations[0].tracks, plain.animations[0].tracks)
    assert.equal(wave.group.userData.groveform.windtravel, 1440)
    for (const [i, mesh] of wave.group.children.entries()) {
      const geo = mesh.geometry
      const base = plain.group.children[i].geometry
      const pos = geo.attributes.position
      assert.deepEqual(pos.array, base.attributes.position.array)
      const before = base.morphAttributes.position,
        after = geo.morphAttributes.position
      assert.equal(after.length, mesh.name === 'Wood' ? 4 : 6)
      assert.equal(after.length, before.length)
      let moved = false
      for (let j = 0; j < pos.count; j += 7) {
        const delay = (1.44 * pos.getX(j)) / p.height
        for (let k = 0; k < after.length; k += 2) {
          const angle = ([1, 2, 6][k / 2] * tau * delay) / wave.animations[0].duration
          const c = Math.cos(angle),
            s = Math.sin(angle)
          for (let h = 3 * j; h < 3 * j + 3; h++) {
            const a = before[k].array[h],
              b = before[k + 1].array[h]
            near(after[k].array[h], a * c + b * s, 1e-6)
            near(after[k + 1].array[h], b * c - a * s, 1e-6)
            if (Math.abs(a - after[k].array[h]) > 1e-5) moved = true
          }
        }
      }
      assert(moved)
    }
  } finally {
    for (const out of [plain, wave]) disposePlant(out.group)
  }
})
