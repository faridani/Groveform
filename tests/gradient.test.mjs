import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'
import { clean, defaults, library } from '../src/catalog.js'
import { foliagePalette } from '../src/condition.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { catalog, parseFlags, plan, schema } from '../tools/job.mjs'

test('legacy projects have no gradient, and the second color survives CLI and season changes', () => {
  const legacy = clean({ id: 'birch' })
  assert.equal(legacy.gradient, 0)
  assert.equal(schema.properties.gradient.default, 0)
  assert.equal(schema.properties.gradientcolor.default, legacy.gradientcolor)
  assert(catalog().every((entry) => entry.defaults.gradientcolor === legacy.gradientcolor))
  const flags = parseFlags(['--species', 'birch', '--gradient', '-78', '--gradientcolor', '#ff6f25'])
  const plant = plan({}, flags).plant
  assert.equal(plant.gradient, -78)
  assert.equal(plant.gradientcolor, '#ff6f25')
  const project = { version: 1, plant }
  assert.deepEqual(plan(project).plant, plant)
  const spring = plan(project, parseFlags(['--season', 'spring'])).plant
  assert.equal(spring.color, defaults('birch', 'Spring').color)
  assert.equal(spring.gradientcolor, plant.gradientcolor)
  for (const gradient of [-101, 101, 0.5]) assert.throws(() => plan({ species: 'birch', gradient }))
  assert.throws(() => parseFlags(['--gradientcolor', 'gold']))
  assert.equal(clean({ ...plant, gradientcolor: 'bad' }).gradientcolor, legacy.gradientcolor)
})

test('the vertical ramp fits the canopy and reverses without tinting the opposite end', () => {
  const model = { sprays: [{ c: { y: 0.5 } }, { c: { y: 0.9 } }], blades: [] }
  const palette = (gradient) =>
    foliagePalette({ color: '#000000', gradientcolor: '#ffffff', gradient }, model)
  const upper = palette(100),
    lower = palette(-100)
  for (const y of [0.1, 0.5, 0.6, 0.7, 0.8, 0.9, 1.2]) {
    assert(Math.abs(upper({ y }).r + lower({ y }).r - 1) < 1e-8)
    assert(Math.abs(palette(50)({ y }).r - upper({ y }).r * 0.5) < 1e-8)
  }
  assert.equal(upper({ y: 0.5 }).r, 0)
  assert.equal(lower({ y: 0.9 }).r, 0)
  assert.equal(upper({ y: 1.3 }).r, 1)
  assert.equal(lower({ y: 0.1 }).r, 1)
  const base = { y: 0 },
    tip = { y: 0.4 }
  const flat = foliagePalette(
    { color: '#000000', gradientcolor: '#ffffff', gradient: 100 },
    {
      sprays: [],
      blades: [
        { base, tip, part: 'leaf' },
        { base, tip: { y: 1 }, part: 'petal' },
      ],
    },
  )
  assert.equal(flat(base, tip).r, 0.5)
})

test('all preset silhouettes stay intact when the gradient reverses in the illustration and game mesh', () => {
  for (const { id } of library) {
    const a = {
      ...defaults(id),
      style: 'Low poly',
      branches: 7,
      gradient: 100,
      gradientcolor: '#ff4f1a',
    }
    const b = { ...a, gradient: -100 }
    const svg = (p) => illustration({ ...p, mode: '2D', style: 'Illustration' })
    const upper = svg(a),
      lower = svg(b)
    assert(upper !== lower, id)
    const strip = (s) => s.replace(/#[\da-f]{6}/gi, '#')
    assert(strip(upper) === strip(lower), id)
    const top = createPlant(a),
      bottom = createPlant(b)
    try {
      const attributes = (plant, name) => plant.getObjectByName(name)?.geometry.attributes
      const x = attributes(top, 'Foliage'),
        y = attributes(bottom, 'Foliage')
      assert(!isDeepStrictEqual(x.color.array, y.color.array), id)
      for (const key of ['position', 'uv', 'fall'])
        assert(isDeepStrictEqual(x[key].array, y[key].array), id)
      assert(
        isDeepStrictEqual(attributes(top, 'Wood')?.color.array, attributes(bottom, 'Wood')?.color.array),
        id,
      )
    } finally {
      disposePlant(top)
      disposePlant(bottom)
    }
  }
})

test('color follows individual blades without recoloring blooms or changing wind targets', () => {
  const p = {
    ...defaults('calla'),
    style: 'Low poly',
    windOn: true,
    gradientcolor: '#ee3625',
    variegation: 54,
  }
  const tuned = { ...p, gradient: 100 }
  const leaves = grow(p, 0)
  const flowers = new Set(leaves.ornaments.map((bud) => Math.fround(bud.rank)))
  const plain = createPlant(p),
    tinted = createPlant(tuned)
  try {
    const a = plain.getObjectByName('Foliage').geometry.attributes
    const b = tinted.getObjectByName('Foliage').geometry.attributes
    let blooms = 0,
      changed = 0
    for (let i = 0; i < a.color.count; i++) {
      if (flowers.has(a.fall.getW(i))) {
        blooms++
        for (let axis = 0; axis < 3; axis++)
          assert.equal(a.color.getComponent(i, axis), b.color.getComponent(i, axis))
      } else if (a.color.getX(i) !== b.color.getX(i)) changed++
    }
    assert(blooms > 0 && changed > 0)
  } finally {
    disposePlant(plain)
    disposePlant(tinted)
  }
  const a = exportScene(p, false, 'wind'),
    b = exportScene(tuned, false, 'wind')
  try {
    assert(b.animations[0].validate())
    const original = a.group.getObjectByName('Foliage').geometry
    const painted = b.group.getObjectByName('Foliage').geometry
    assert(!isDeepStrictEqual(original.attributes.color.array, painted.attributes.color.array))
    assert(original.morphAttributes.position.length > 0)
    for (const [i, target] of original.morphAttributes.position.entries())
      assert(isDeepStrictEqual(target.array, painted.morphAttributes.position[i].array))
  } finally {
    disposePlant(a.group)
    disposePlant(b.group)
  }
})
