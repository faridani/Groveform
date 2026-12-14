import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PlaneGeometry, Float32BufferAttribute, Box3 } from 'three'
import { defaults, clean } from '../src/catalog.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { layeredWood, layersPerUnit } from '../src/laminate.js'
import { exportScene, motionTracks } from '../src/export.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

test('Layered wood is available in 3D, isometric projects and agent jobs', () => {
  const flags = parseFlags(['--species', 'maple', '--style', 'layered-wood', '--sprites', 'isometric'])
  const job = plan({}, flags)
  assert(schema.properties.style.enum.includes('layered-wood'))
  assert.equal(job.plant.style, 'Layered wood')
  const project = clean({ ...job.plant, mode: '2.5D' })
  const restored = plan({ version: 1, plant: project })
  assert.deepEqual(restored.plant, job.plant)
  assert.equal(restored.sprites, 'isometric')
  assert.throws(() => plan({ ...flags, detail: 'high' }), /natural style/)
})

test('wood thickness defaults to the original spacing and round-trips through projects and flags', () => {
  const old = { ...defaults('maple'), style: 'Layered wood', mode: '2.5D' }
  delete old.layerthickness
  assert.equal(clean(old).layerthickness, 100)
  assert.equal(layersPerUnit(old.layerthickness), 30)
  assert.equal(layersPerUnit(50), 60)
  assert.equal(layersPerUnit(250), 12)
  assert.throws(() => layersPerUnit(0), RangeError)
  assert.equal(schema.properties.layerthickness.default, 100)
  const project = { version: 1, plant: old }
  assert.equal(plan(project).plant.layerthickness, 100)
  for (const value of [50, 137, 250]) {
    const job = plan(project, parseFlags(['--layerthickness', String(value)]))
    assert.equal(job.plant.layerthickness, value)
    assert.equal(job.sprites, 'isometric')
    assert.equal(clean({ ...job.plant, style: 'Clay' }).layerthickness, value)
    assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  }
  for (const layerthickness of [49, 251, 70.5])
    assert.throws(
      () => plan({ species: 'maple', style: 'layered-wood', layerthickness }),
      /layerthickness/,
    )
})

test('the fitted cut spacing matches the model at different thicknesses and preserves plant height', () => {
  const p = { ...defaults('maple'), style: 'Layered wood', branches: 5, height: 6.5 }
  let previous
  for (const layerthickness of [50, 100, 137, 250]) {
    const { group } = exportScene({ ...p, layerthickness }, false, 'static')
    try {
      const { layers, thicknessMeters } = group.userData.veneer
      const triangles = group.userData.triangles
      assert(Math.abs(new Box3().setFromObject(group).max.y - p.height) < 1e-5)
      assert.equal(group.userData.groveform.layerthickness, layerthickness)
      assert.equal(layers, Math.ceil(p.height / thicknessMeters))
      if (previous) {
        assert(layers < previous.layers && thicknessMeters > previous.thicknessMeters)
        assert(triangles < previous.triangles)
      }
      previous = { layers, thicknessMeters, triangles }
      // Read actual cut heights on both meshes. A single shared grid must run
      // through the trunk and the crown even with a fractional number of layers.
      for (const mesh of group.children) {
        const pos = mesh.geometry.attributes.position
        const rows = new Set()
        for (let i = 0; i < pos.count; i++) {
          const row = pos.getY(i) / thicknessMeters
          if (row > 0 && Math.abs(row - Math.round(row)) < 1e-5) rows.add(Math.round(row))
        }
        assert(rows.size >= 3, mesh.name + ' is missing the expected sheet boundaries')
      }
    } finally {
      disposePlant(group)
    }
  }
})

test('slicing a continuous sheet preserves coverage, winding and UVs across all the ledges', () => {
  // The interior diagonal crosses every layer in both directions. A row of
  // source vertices lies exactly on the middle plane.
  const panel = new PlaneGeometry(1, 1, 1, 2).translate(0.5, 0.5, 0)
  panel.setAttribute('color', new Float32BufferAttribute(new Float32Array(18).fill(0.32), 3))
  const mesh = layeredWood(panel, 7)
  const { position, uv, normal } = mesh.attributes
  const indices = mesh.index.array
  let area = 0,
    ledges = 0,
    sides = 0
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2]
    const dx = position.getX(b) - position.getX(a)
    const dy = position.getY(b) - position.getY(a)
    const triangle =
      dx * (position.getY(c) - position.getY(a)) - dy * (position.getX(c) - position.getX(a))
    assert(triangle > 0, 'each clipped face points forward')
    area += triangle / 2
    const dt = uv.getY(b) - uv.getY(a)
    if (Math.abs(dt) > 1e-5) {
      if (dy / dt < 0.5) ledges++
      if (dy / dt > 2) sides++
    }
  }
  assert(Math.abs(area - 1) < 1e-6)
  assert(ledges > 10 && sides > 10)
  for (let i = 0; i < position.count; i++) {
    assert.equal(position.getX(i), uv.getX(i))
    assert.equal(normal.getZ(i), 1)
  }
  mesh.dispose()
})

test('cut edges keep their sharp colors and stay joined through wind, shaking and falling', () => {
  const p = {
    ...defaults('poppy'),
    branches: 3,
    style: 'Layered wood',
    layerthickness: 173,
    windOn: true,
    veer: 82,
    litter: true,
    bounce: 60,
    shed: 100,
  }
  const tree = createPlant(p)
  const original = createPlant({ ...p, style: 'Low poly' })
  const column = (point, fall, i) => [point.getX(i), point.getZ(i), fall.getW(i)].join(',')
  try {
    const leaves = tree.getObjectByName('Foliage')
    const geo = leaves.geometry
    const { position, color, uv, fall } = geo.attributes
    // Poppy petals overlap at the flower base but use separate pivots.
    // Ignore those original corners. Slicing changes only the Y axis.
    const source = original.getObjectByName('Foliage').geometry.attributes
    const existing = new Set(
      Array.from({ length: source.position.count }, (_, i) => column(source.position, source.fall, i)),
    )
    const seen = new Map(),
      seams = []
    for (let i = 0; i < position.count; i++) {
      if (existing.has(column(position, fall, i))) continue
      const key = [position.getX(i), position.getY(i), position.getZ(i), fall.getW(i)].join(',')
      const j = seen.get(key)
      if (j === undefined) seen.set(key, i)
      else if (Math.abs(color.getX(i) - color.getX(j)) > 0.03) seams.push([i, j])
    }
    assert(seams.length > 100)
    function joined(attr) {
      for (const [i, j] of seams)
        for (let k = 0; k < attr.itemSize; k++)
          assert.equal(attr.getComponent(i, k), attr.getComponent(j, k))
    }
    joined(uv)
    joined(fall)
    for (const clip of ['wind', 'shake', 'die']) {
      assert.equal(motionTracks(leaves, p, clip).length, 1)
      for (const target of geo.morphAttributes.position) joined(target)
    }
  } finally {
    disposePlant(tree)
    disposePlant(original)
  }
})

test('the style keeps the requested export height, exposed winter wood and seasonal stains', () => {
  const p = { ...defaults('maple'), style: 'Layered wood', branches: 3, height: 4.3 }
  const red = exportScene(p, false, 'static')
  const green = exportScene({ ...p, color: '#4b9a36' }, false, 'static')
  const winter = exportScene({ ...p, season: 'Winter' }, false, 'static')
  try {
    const foliage = (scene) => scene.group.getObjectByName('Foliage').geometry.attributes
    assert.deepEqual(foliage(red).position.array, foliage(green).position.array)
    assert(foliage(red).color.array.some((n, i) => Math.abs(n - foliage(green).color.array[i]) > 0.1))
    assert.deepEqual(
      winter.group.children.map((m) => m.name),
      ['Wood'],
    )
    for (const { group } of [red, green, winter]) {
      const box = new Box3().setFromObject(group)
      assert(Math.abs(box.max.y - p.height) < 1e-5)
      for (const mesh of group.children) {
        assert(!mesh.material.map)
        assert(mesh.geometry.attributes.color.array.every((v) => v >= 0 && v <= 1))
      }
    }
  } finally {
    for (const { group } of [red, green, winter]) disposePlant(group)
  }
})
