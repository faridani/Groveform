import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean } from '../src/catalog.js'
import { motionSettings, windBend } from '../src/physics.js'
import { motionUniforms } from '../src/materials.js'
import { animateSVG } from '../src/illustration.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const p = { ...defaults('birch'), windOn: true, wind: 100, windload: 100, gusts: 0 }
const near = (a, b, eps = 1e-6) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)

test('steady wind load is opt-in and round-trips through AI jobs and projects', () => {
  assert.equal(clean({ id: 'oak' }).windload, 0)
  assert.equal(schema.properties.windload.default, 0)
  const job = plan({}, parseFlags(['--species', 'birch', '--windload', '85', '--animation', 'wind']))
  assert.equal(job.plant.windload, 85)
  assert.equal(plan({ version: 1, plant: job.plant }).plant.windload, 85)
  for (const windload of [-1, 101, 35.5])
    assert.throws(() => plan({ species: 'birch', windload }), /windload/)
  for (const flags of [
    { windload: 0 },
    { windOn: false },
    { wind: 0 },
    { flexibility: 0 },
    { windload: undefined },
  ]) {
    assert.equal(motionSettings({ ...p, ...flags }).pressure, null)
  }
  assert(motionSettings({ ...p, windOn: false }, p.height, 'wind').pressure)
})

test('distributed pressure gives a clamped beam profile and scales with wind strength squared', () => {
  const s = motionSettings(p, p.height / 1.27)
  const half = motionSettings({ ...p, wind: 50 }, s.meters)
  for (const t of [0, 0.1, 0.25, 0.5, 0.75, 1]) {
    const h = t * 1.27
    const bend = windBend(s, h)
    near(bend.x / 1.27, 0.05 * t * t * (6 - 4 * t + t * t), 1e-5)
    near(bend.z, 0)
    near(windBend(half, h).x, bend.x / 4)
    if (t > 0 && t < 1) near(bend.slopeX, (windBend(s, h + 1e-5).x - windBend(s, h - 1e-5).x) / 2e-5)
  }
  near(windBend(s, 0).slopeX, 0)
  near(windBend(s, 1.27).slopeX, 0.2)
  near(windBend(motionSettings({ ...p, shear: 100 }), 1).x, 0.2 * (3 / 5 - 1 / 6))
  assert(windBend(motionSettings({ ...p, girth: 200 }), 1).x < 0.15)
  assert(windBend(motionSettings({ ...p, health: 'Sick' }), 1).x > 0.15)
})

test('upper wind layers pull lower joints even when their local wind points elsewhere', () => {
  const model = { ...p, veer: 180, shear: 40 }
  const forward = motionSettings(model)
  const reverse = motionSettings({ ...model, direction: 180 })
  for (const h of [0.18, 0.6, 1]) {
    const a = windBend(forward, h)
    const b = windBend(reverse, h)
    assert(a.x < 0 && a.z > 0)
    near(a.x, -b.x)
    near(a.z, -b.z)
    const faster = motionSettings({ ...model, inertia: 100, speed: 2, gusts: 100 })
    assert.deepEqual(windBend(faster, h), a)
  }
})

test('2D stems, attached layers and shed leaves follow the loaded pose and reset in calm air', () => {
  const joint = { x: 0, y: 0.8, z: 0 }
  const rig = {
    limbs: [{ points: [{ x: 0, y: 0, z: 0 }, joint], radius: 0.004, end: 0.002 }],
    layers: [{ base: joint }],
  }
  const attr = function (k, v) {
    this[k] = v
  }
  const stem = { setAttribute: attr }
  const leaf = {
    dataset: { x: '0', y: '-800', r: '0.5', j: '0' },
    setAttribute: attr,
    removeAttribute() {},
  }
  const element = {
    querySelector: (id) => (id === '#stems' ? { children: [stem] } : { style: {}, setAttribute: attr }),
    querySelectorAll: () => [leaf],
  }
  const s = motionSettings({ ...p, flutter: 0, litter: true })
  const m = motionUniforms()
  m.breeze.value = 1
  animateSVG(element, m, s, rig)
  const shift = () => Number(leaf.transform.slice(10).split(',')[0])
  const bend = 1000 * windBend(s, joint.y).x
  near(shift(), bend)
  const path = stem.d
  m.loss.value = m.previousLoss.value = 1
  animateSVG(element, m, s, rig)
  const landing = shift()
  animateSVG(element, m, { ...s, pressure: null }, rig)
  near(landing - shift(), bend)
  m.breeze.value = m.loss.value = m.previousLoss.value = 0
  animateSVG(element, m, s, rig)
  assert.notEqual(stem.d, path)
  near(shift(), 0)
})

test('wind load bends rest positions and normals in metres while preserving wind morphs and timing', () => {
  const tree = { ...p, style: 'Low poly', branches: 5, gusts: 45, direction: 40, veer: 33 }
  const base = exportScene({ ...tree, windload: 0 }, false, 'wind')
  const loaded = exportScene(tree, false, 'wind')
  const still = exportScene(tree, false, 'static')
  try {
    assert.deepEqual(base.animations[0].tracks, loaded.animations[0].tracks)
    const s = motionSettings(tree)
    for (const [index, mesh] of loaded.group.children.entries()) {
      const original = base.group.children[index].geometry
      const geometry = mesh.geometry
      const { position, normal } = geometry.attributes
      const rest = original.attributes.position
      assert.deepEqual(position.array, still.group.children[index].geometry.attributes.position.array)
      assert.notDeepEqual(normal.array, original.attributes.normal.array)
      for (const [i, mode] of geometry.morphAttributes.position.entries()) {
        assert.deepEqual(mode.array, original.morphAttributes.position[i].array)
      }
      for (let i = 0; i < rest.count; i++) {
        const bend = windBend(s, rest.getY(i) / p.height)
        near(position.getX(i) - rest.getX(i), bend.x * p.height, 2e-6)
        near(position.getZ(i) - rest.getZ(i), bend.z * p.height, 2e-6)
        assert.equal(position.getY(i), rest.getY(i))
      }
    }
  } finally {
    for (const result of [base, loaded, still]) disposePlant(result.group)
  }
})

test('the final shedding pose agrees with settled litter after wind load, bounce and glide', () => {
  const settings = {
    ...p,
    style: 'Low poly',
    branches: 4,
    veer: -113,
    shear: 52,
    litter: true,
    bounce: 64,
    glide: 82,
    slide: 67,
    shaketravel: 170,
  }
  for (const clip of ['shake', 'die']) {
    const animated = exportScene(settings, false, clip)
    const rest = exportScene(
      { ...settings, loss: clip === 'die' ? 1 : settings.shed / 100 },
      false,
      'static',
    )
    try {
      const geo = animated.group.getObjectByName('Foliage').geometry
      const final = geo.morphAttributes.position.at(-1)
      const target = rest.group.getObjectByName('Foliage').geometry.attributes.position
      for (let i = 0; i < target.array.length; i++) {
        near(geo.attributes.position.array[i] + final.array[i], target.array[i], 3e-6)
      }
    } finally {
      disposePlant(animated.group)
      disposePlant(rest.group)
    }
  }
})
