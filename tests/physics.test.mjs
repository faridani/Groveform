import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clean, defaults, library, leafAmount } from '../src/catalog.js'
import { healthStates, modelStyles, vectorStyles, slug } from '../src/parameters.js'
import {
  motionSettings,
  windExposure,
  kick,
  clipDuration,
  windMode,
  windWeight,
  dropTime,
  fallDistance,
  flight,
} from '../src/physics.js'
import { grow } from '../src/grow.js'
import { illustration, animateSVG } from '../src/illustration.js'
import { motionUniforms } from '../src/materials.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const near = (a, b, limit = 1e-5) => assert(Math.abs(a - b) < limit, a + ' differs from ' + b)
test('legacy projects load with healthy leaves and standard physics, and controls round trip', () => {
  const original = defaults('oak')
  assert.deepEqual(clean({ id: 'oak' }), original)
  assert.equal(clean({ ...original, health: 'bogus' }).health, 'Healthy')
  for (const style of modelStyles) {
    const job = plan({
      species: 'oak',
      health: 'semi-healthy',
      style: slug(style),
      lean: -14,
      droop: 27,
      direction: 270,
      speed: 0.75,
      variation: 51,
      gravity: 1.2,
      drag: 0,
      litter: true,
    })
    assert.equal(job.plant.style, style)
    assert.equal(job.plant.health, 'Semi-healthy')
    assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  }
  assert.throws(() => plan({ species: 'oak', gravity: 0.26 }))
  assert.throws(() => plan({ species: 'oak', health: 'dead' }))
  assert.throws(() => plan({ species: 'oak', style: 'cubism', detail: 'high' }))
  assert.deepEqual(schema.properties.style.enum, modelStyles.map(slug))
})

test('health changes leaf density while preserving perennial branches and roots', () => {
  for (const sp of library) {
    const healthy = defaults(sp.id)
    const reduced = { ...healthy, health: 'Semi-healthy' }
    const sick = { ...healthy, health: 'Sick' }
    assert(leafAmount(healthy) > leafAmount(reduced) && leafAmount(reduced) > leafAmount(sick))
    const { limbs, blades } = grow(healthy)
    const other = grow(sick)
    assert.equal(limbs.length, other.limbs.length, sp.id)
    for (let i = 0; i < limbs.length; i++)
      assert.deepEqual(limbs[i].points[0], other.limbs[i].points[0], sp.id)
    assert(other.blades.every((b) => Number.isFinite(b.tip.x + b.tip.y + b.tip.z)))
    assert(blades.length > 0)
  }
})

test('calla spathes, spadices and leaf lobes keep their attachments', () => {
  const p = { ...defaults('calla'), fullness: 100 }
  const summer = grow(p)
  assert.equal(summer.ornaments.length, p.branches)
  const flowers = summer.blades.filter((b) => b.part !== 'leaf')
  for (const bud of summer.ornaments) {
    const panels = flowers.filter((b) => b.rank === bud.rank)
    assert.equal(panels.length, 24)
    assert(panels.every((b) => b.base.equals(panels[0].base)))
    assert(bud.center.y > panels[0].base.y)
    assert(panels.some((b) => b.tip.y > bud.center.y + bud.radii.y))
    assert(panels.some((b) => b.tip.y < bud.center.y))
  }
  const bare = grow({ ...p, bloom: 0 })
  assert.equal(bare.ornaments.length, 0)
  assert.deepEqual(
    bare.blades,
    summer.blades.filter((b) => b.part === 'leaf'),
  )
  for (const blade of bare.blades)
    assert.equal(bare.blades.filter((b) => b.rank === blade.rank).length, 3)
  const winter = grow({ ...p, season: 'Winter' })
  assert.equal(winter.blades.length + winter.ornaments.length, 0)
  assert.deepEqual(winter.limbs, summer.limbs)
})

test('wind reverses in the horizontal plane and loops at fractional speed, roots stay pinned', () => {
  const base = { ...defaults('maple'), wind: 100, speed: 1.15 }
  const s = motionSettings(base)
  const reversed = motionSettings({ ...base, direction: 180 })
  const a = [],
    b = []
  for (let k = 0; k < 6; k++) {
    near(windWeight(s, k, 0), windWeight(s, k, clipDuration(base, 'wind')))
    windMode(a, 0, s, k, 0.6, 0.9, 0.15, 0.6, 0.75)
    windMode(b, 0, reversed, k, 0.6, 0.9, 0.15, 0.6, 0.75)
    near(a[0], -b[0])
    near(a[2], -b[2])
    near(a[1], b[1])
    windMode(a, 0, s, k, 0.2, 0, 0.1, 0, 0)
    near(Math.hypot(...a), 0)
  }
  const mellow = motionSettings({ ...base, damping: 95 })
  const lively = motionSettings({ ...base, damping: 5 })
  assert(Math.abs(kick(lively, 0.63)) > Math.abs(kick(mellow, 0.63)))
  assert.equal(kick({ ...s, force: 0 }, 0.12), 0)
})

test('wind shear attenuates air speed by height and preserves older projects', () => {
  const legacy = clean({ id: 'willow' })
  assert.equal(legacy.shear, 0)
  const job = plan({}, parseFlags(['--species', 'willow', '--shear', '50']))
  assert.equal(job.plant.shear, 50)
  assert.equal(plan({ version: 1, plant: job.plant }).plant.shear, 50)
  assert.throws(() => plan({ species: 'willow', shear: 101 }))
  assert.equal(schema.properties.shear.default, 0)
  const s = motionSettings(job.plant, job.plant.height / 1.2)
  near(windExposure(s, -1), 0)
  near(windExposure(s, 0.3), 0.5)
  near(windExposure(s, 1.2), 1)
  near(windExposure(s, 2), 1)
  near(windExposure(motionSettings(legacy), 0), 1)
})

test('wind morphs scale sway by pressure and flutter by speed at each vertex', () => {
  const base = { ...defaults('calla'), style: 'Low poly', wind: 80, windOn: true }
  const calm = exportScene(base, false, 'wind')
  const sheltered = exportScene({ ...base, shear: 100 }, false, 'wind')
  try {
    assert.deepEqual(sheltered.animations[0].tracks, calm.animations[0].tracks)
    for (const [index, mesh] of sheltered.group.children.entries()) {
      const geo = mesh.geometry
      const verts = geo.attributes.position
      const original = calm.group.children[index].geometry.morphAttributes.position
      assert.equal(geo.morphAttributes.position.length, index ? 6 : 4)
      for (const [mode, morph] of geo.morphAttributes.position.entries()) {
        let changed = false
        for (let i = 0; i < verts.count; i++) {
          const speed = Math.min(1, Math.max(0, verts.getY(i) / base.height))
          const ratio = mode < 4 ? speed ** 2 : speed
          for (const axis of ['getX', 'getY', 'getZ']) {
            const before = original[mode][axis](i)
            const after = morph[axis](i)
            near(after, before * ratio, 1e-6)
            if (Math.abs(before - after) > 1e-5) changed = true
          }
        }
        assert(changed, mesh.name + ' mode ' + mode)
      }
    }
  } finally {
    disposePlant(calm.group)
    disposePlant(sheltered.group)
  }
})

test('a leaf accumulates wind drift even as the air becomes calmer near the ground', () => {
  const s = motionSettings({ ...defaults('maple'), shear: 100, wind: 100, windOn: true, direction: 0 })
  const drift = (t, settings) =>
    flight(settings, 0.5, 0.5, t).offsetX - flight({ ...settings, drift: 0 }, 0.5, 0.5, t).offsetX
  let last = 0
  for (let i = 0; i < 100; i++) {
    const next = drift(i / 20, s)
    assert(next + 1e-9 >= last)
    last = next
  }
  near(last, drift(100, { ...s, shear: 0 }) / 4)
  assert(last > 0)
})

test('the 2D illustration shelters lower leaves without reducing flutter at the top', () => {
  const crown = { style: {}, setAttribute() {} }
  const leaves = [-1000, -500].map((y) => ({
    dataset: { y, x: 0, r: 0 },
    removeAttribute() {},
    setAttribute(key, value) {
      this[key] = value
    },
  }))
  const element = { querySelector: () => crown, querySelectorAll: () => leaves }
  const m = motionUniforms()
  m.clock.value = Math.PI / 12
  m.breeze.value = 1
  animateSVG(element, m, motionSettings({ ...defaults('oak'), shear: 100 }))
  const x = leaves.map((node) => Number(node.transform.slice(10).split(',')[0]))
  near(x[0], 7)
  near(x[1], 3.5)
})

test('free fall, drag, gravity, height and ground contact agree for every slider extreme', () => {
  near(fallDistance(9.81, 0, 1), 4.905)
  assert(fallDistance(9.81, 0.7, 1) < 4.905)
  for (const height of [0.15, 1, 8, 40])
    for (const gravity of [0.4, 1, 2])
      for (const drag of [0, 1, 100]) {
        const p = { ...defaults(), height, gravity, drag }
        const s = motionSettings(p)
        const time = dropTime(height, s.gravity, s.drag)
        near(fallDistance(s.gravity, s.drag, time), height)
        const end = clipDuration(p, 'die')
        assert(time + 0.66 < end)
        assert.equal(flight(s, 1, 1, end).fraction, 1)
        assert.equal(flight(s, 0.75, 1, 0.03).fraction, 0)
      }
})

test('growth and flower settings work independently of leaf color, in 2D and in 3D', () => {
  for (const id of ['poppy', 'apple', 'cattail', 'shrub', 'calla']) {
    const p = defaults(id)
    const normal = grow(p)
    const tuned = grow({ ...p, bloom: 0 })
    assert.deepEqual(tuned.limbs, normal.limbs)
    assert.equal(tuned.ornaments.length, 0)
    assert(tuned.blades.every((b) => b.part === 'leaf' || b.part === 'stem'))
    assert(normal.ornaments.length + normal.blades.length > tuned.blades.length)
    assert.notEqual(illustration({ ...p, bloom: 0 }), illustration(p))
    const tinted = grow({ ...p, bloomsize: 150, accent: '#489ad3' })
    assert(
      tinted.blades.some((b) => b.part === '#489ad3') ||
        tinted.ornaments.some((b) => b.tint === '#489ad3'),
    )
  }
  for (const species of library) {
    const p = defaults(species.id)
    const sapling = grow({ ...p, maturity: 0, lift: -60, lean: -22, droop: 90, health: 'Sick' })
    assert(sapling.limbs.length > 0)
    for (const limb of sapling.limbs)
      for (const vertex of limb.points) assert(Number.isFinite(vertex.lengthSq()), species.id)
  }
})

test('every stylized model builds finite geometry for all species', () => {
  for (const style of modelStyles.filter((s) => s !== 'Natural')) {
    for (const [i, sp] of library.entries()) {
      const p = {
        ...defaults(sp.id),
        style,
        branches: 7,
        health: healthStates[i % 3],
        variation: 61,
        lean: -6,
      }
      const { group } = exportScene(p, false, 'static')
      assert(group.children.length >= 1, sp.id + style)
      for (const mesh of group.children) {
        const { attributes, index } = mesh.geometry
        assert(index.count > 0 && index.count % 3 === 0)
        for (const key of ['normal', 'position', 'color', 'uv'])
          assert(attributes[key].array.every(Number.isFinite), sp.id + ' ' + style + ' ' + key)
      }
      disposePlant(group)
    }
  }
})

test('all three health presets are available in each vector style', () => {
  for (const health of healthStates)
    for (const style of vectorStyles) {
      const p = clean({ ...defaults('apple'), mode: '2D', style, health, variation: 41 })
      assert.equal(p.style, style)
      const art = illustration(p)
      assert(art.includes('path') && !/undefined|NaN|Infinity/.test(art))
      if (style === 'Ink') assert.match(art, /<pattern/)
    }
})

test('settled leaves in an exported static pose coincide with the last frame of a die clip', () => {
  const p = {
    ...defaults('apple'),
    litter: true,
    style: 'Cartoon',
    drag: 85,
    gravity: 0.6,
    windOn: true,
    wind: 50,
    shear: 63,
    direction: 230,
  }
  const { group, animations } = exportScene(p, false, 'die')
  const rest = exportScene({ ...p, loss: 1, dead: true }, false, 'static').group
  const leaves = group.children[1].geometry
  const pose = rest.children[1].geometry.attributes.position
  near(animations[0].duration, clipDuration(p, 'die'))
  const last = leaves.morphAttributes.position.at(-1)
  const verts = leaves.attributes.position
  assert.equal(pose.count, verts.count)
  for (let i = 0; i < verts.count; i++) {
    for (const axis of ['getX', 'getY', 'getZ']) near(verts[axis](i) + last[axis](i), pose[axis](i))
    assert(pose.getY(i) >= 0 && pose.getY(i) < 0.02)
  }
  disposePlant(group)
  disposePlant(rest)
})
