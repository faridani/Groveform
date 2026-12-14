import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean } from '../src/catalog.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'
import { motionSettings, windTwist, windMode, windWeight, tau } from '../src/physics.js'
import { motionUniforms } from '../src/materials.js'
import { illustration, animateSVG } from '../src/illustration.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'

const plant = {
  ...defaults('mangrove'),
  wind: 93,
  windOn: true,
  torsion: 85,
  direction: 37,
  gusts: 81,
  shear: 30,
  speed: 1.15,
  style: 'Low poly',
}
const near = (a, b, eps = 1e-6) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)

test('wind torsion is opt-in, bounded and preserved by CLI and project loading', () => {
  assert.equal(clean({ id: 'oak' }).torsion, 0)
  assert.equal(schema.properties.torsion.default, 0)
  const job = plan({}, parseFlags(['--species', 'oak', '--animation', 'wind', '--torsion', '83']))
  assert.equal(job.plant.torsion, 83)
  assert.equal(plan({ version: 1, plant: job.plant }).plant.torsion, 83)
  for (const torsion of [-1, 101]) assert.throws(() => plan({ species: 'oak', torsion }))
  for (const settings of [{ torsion: 0 }, { flexibility: 0 }, { wind: 0 }]) {
    const s = motionSettings({ ...plant, ...settings })
    assert.equal(windTwist(s, 1, s.wind, 0.31), 0)
  }
})

test('torsion adds a delayed tangential displacement to sway and gusts while pinning the base', () => {
  const s = motionSettings(plant, plant.height / 1.2)
  const reversed = motionSettings({ ...plant, direction: plant.direction + 180 }, plant.height / 1.2)
  for (const [x, y, z] of [
    [0.4, 0, -0.2],
    [0.21, 0.44, 0.1],
    [-0.4, 1.2, 0.3],
    [0, 0.8, 0],
  ]) {
    for (const time of [0, 0.73, 2.1, s.period]) {
      const phase = (tau * time) / s.period
      const turn = windTwist(s, y, s.wind, phase)
      near(turn, -windTwist(reversed, y, s.wind, phase))
      let dx = 0,
        dz = 0
      for (let mode = 0; mode < 6; mode++) {
        const old = [],
          current = []
        windMode(old, 0, { ...s, torsion: 0 }, mode, x, y, z, 0.8, 0.46)
        windMode(current, 0, s, mode, x, y, z, 0.8, 0.46)
        near(current[1], old[1])
        dx += (current[0] - old[0]) * windWeight(s, mode, time)
        dz += (current[2] - old[2]) * windWeight(s, mode, time)
      }
      near(dx, z * turn)
      near(dz, -x * turn)
      near(x * dx + z * dz, 0)
      if (y === 0) near(Math.hypot(dx, dz), 0)
    }
  }
  const still = motionSettings({ ...plant, gusts: 0, direction: 0, shear: 0 })
  assert(windTwist(still, 0.25, 1, 0.55) > 0 && windTwist(still, 0.9, 1, 0.55) < 0)
  near(windTwist({ ...still, shear: 1 }, 0.5, 1, 0), windTwist(still, 0.5, 1, 0) / 4)
})

test('2D branches and foreground layers follow their depth and reset when wind stops', () => {
  const rig = {}
  const svg = illustration({ ...plant, mode: '2D', style: 'Illustration' }, rig)
  const d = [
    ...svg
      .split('<g id="stems">')[1]
      .split('</g>')[0]
      .matchAll(/<path d="([^"]+)"/g),
  ].map((m) => m[1])
  const attr = function (k, v) {
    this[k] = v
  }
  const children = d.map((path) => ({ d: path, setAttribute: attr }))
  const leaves = rig.layers.map((_, j) => ({
    dataset: { x: 0, y: -400, r: 0.5, j },
    setAttribute: attr,
    removeAttribute() {},
  }))
  const element = {
    querySelector: (id) => (id === '#stems' ? { children } : { style: {}, setAttribute: attr }),
    querySelectorAll: () => leaves,
  }
  const s = motionSettings({ ...plant, flutter: 0 })
  const m = motionUniforms()
  m.breeze.value = s.wind
  animateSVG(element, m, s, rig)
  assert(children.some((p, i) => p.d !== d[i]))
  for (const sign of [-1, 1]) {
    const i = rig.layers.findIndex((l) => !l.tip && l.base.z * sign > 0.12)
    assert(i >= 0)
    const { base } = rig.layers[i]
    const shift = Number(leaves[i].transform.slice(10).split(',')[0])
    near(shift, 1000 * base.z * windTwist(s, base.y, s.wind, 0))
    assert(Math.abs(shift) > 0.01)
  }
  m.breeze.value = 0
  animateSVG(element, m, s, rig)
  assert.deepEqual(
    children.map((p) => p.d),
    d,
  )
  assert(leaves.every((l) => l.transform === 'translate(0,0)'))
})

test('wind exports twist both bark and foliage without extra targets or motion in settled litter', () => {
  const p = { ...plant, litter: true, loss: 0.4 }
  const a = exportScene({ ...p, torsion: 0 }, false, 'wind')
  const b = exportScene(p, false, 'wind')
  try {
    assert.deepEqual(a.animations[0].tracks, b.animations[0].tracks)
    for (const [index, mesh] of b.group.children.entries()) {
      const geo = mesh.geometry
      const old = a.group.children[index].geometry.morphAttributes.position
      const modes = geo.morphAttributes.position
      assert.equal(modes.length, index ? 6 : 4)
      const pos = geo.attributes.position
      let changed = 0,
        settled = 0
      for (let i = 0; i < pos.count; i++) {
        const delta = modes[0].getX(i) - old[0].getX(i)
        if (Math.abs(delta) > 1e-4) changed++
        if (index && pos.getY(i) < 0.02) {
          for (const mode of modes) near(Math.hypot(mode.getX(i), mode.getY(i), mode.getZ(i)), 0)
          settled++
        }
      }
      assert(changed > 0)
      if (index) assert(settled > 0)
    }
  } finally {
    disposePlant(a.group)
    disposePlant(b.group)
  }
})
