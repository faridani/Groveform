import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, Box3, Color } from 'three'
import { clean, defaults } from '../src/catalog.js'
import { Wirework } from '../src/wirework.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const near = (a, b, eps = 1e-6) => assert(Math.abs(a - b) < eps, a + ' differs from ' + b)
const plant = (id) => ({ ...defaults(id), style: 'Wirework' })

test('Wirework and its thickness round-trip through editor jobs, flags and saved projects', () => {
  const job = plan(
    {},
    parseFlags([
      '--species',
      'lotus',
      '--style',
      'wirework',
      '--wirewidth',
      '135',
      '--sprites',
      'isometric',
    ]),
  )
  assert.equal(job.plant.style, 'Wirework')
  assert.equal(job.plant.wirewidth, 135)
  assert(schema.properties.style.enum.includes('wirework'))
  assert.equal(schema.properties.wirewidth.default, 100)
  const saved = clean({ ...job.plant, mode: '2.5D' })
  const restored = plan({ version: 1, plant: saved })
  assert.deepEqual(restored.plant, job.plant)
  assert.equal(restored.sprites, 'isometric')
  delete saved.wirewidth
  assert.equal(clean(saved).wirewidth, 100)
  assert.equal(clean({ id: 'maple' }).style, 'Natural')
  for (const wirewidth of [49, 200.1, 71.5])
    assert.throws(() => plan({ species: 'lotus', style: 'wirework', wirewidth }), /wirewidth/)
  assert.throws(() => plan({ species: 'lotus', style: 'wirework', detail: 'high' }), /natural style/)
})

// Every directed edge must have exactly one oppositely wound partner.
// This checks the caps and the last span across each closed-loop seam.
function closed(indices) {
  const edges = new Map()
  for (let i = 0; i < indices.length; i += 3)
    for (let j = 0; j < 3; j++) {
      const a = indices[i + j],
        b = indices[i + ((j + 1) % 3)]
      const key = a + ',' + b
      assert.notEqual(a, b)
      assert(!edges.has(key))
      edges.set(key, b + ',' + a)
    }
  for (const opposite of edges.values()) assert(edges.has(opposite))
}

test('swept wires close the seam and end caps, measuring the centerline once at any diameter', () => {
  const path = [new Vector3(0, 0, 0), new Vector3(0, 3, 0), new Vector3(4, 3, 0)]
  for (const wirewidth of [50, 100, 200]) {
    const wire = new Wirework({ ...plant('oak'), wirewidth })
    const points = [],
      indices = []
    const buf = {
      get n() {
        return points.length
      },
      point(v) {
        points.push(v.clone())
      },
      face(...idx) {
        indices.push(...idx)
      },
    }
    for (const loop of [true, false]) wire.sweep(buf, path, 0.1, new Color('white'), { loop, sides: 6 })
    assert.equal(wire.strands, 2)
    near(wire.length, 19)
    for (let i = 0; i < points.length; i++)
      near(points[i].distanceTo(path[Math.floor(i / 6) % 3]), wirewidth / 1000)
    closed(indices)
  }
})

test('Wirework builds metallic leaf hoops, veins and twisted branches with continuous motion anchors', () => {
  const p = plant('monstera')
  const tree = createPlant(p)
  const repeat = createPlant(p)
  try {
    assert(tree.userData.wire.strands > tree.userData.blades)
    assert.deepEqual(repeat.userData.wire, tree.userData.wire)
    for (const mesh of tree.children) {
      assert(mesh.material.metalness > 0.5 && mesh.material.roughness < 0.4)
      assert.equal(mesh.material.map, null)
      const geo = mesh.geometry
      closed(geo.index.array)
      const { position, normal, fall } = geo.attributes
      assert.deepEqual(
        position.array,
        repeat.getObjectByName(mesh.name).geometry.attributes.position.array,
      )
      for (let i = 0; i < normal.count; i++)
        near(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)), 1)
      if (!fall) continue
      for (let i = 0; i < geo.index.count; i++) {
        const a = geo.index.getX(i),
          b = geo.index.getX(i - (i % 3))
        for (let j = 0; j < 4; j++) assert.equal(fall.getComponent(a, j), fall.getComponent(b, j))
      }
    }
  } finally {
    disposePlant(tree)
    disposePlant(repeat)
  }
})

test('a bare winter maple keeps the braided trunk while its colored canopy and wire length change with season', () => {
  const p = plant('maple')
  const full = createPlant(p)
  const gold = createPlant({ ...p, gradient: 100, gradientcolor: '#ffbd21' })
  const bare = createPlant({ ...defaults('maple', 'Winter'), style: 'Wirework' })
  try {
    const w = full.userData.wire
    assert(w.strands > bare.userData.wire.strands && w.lengthMeters > bare.userData.wire.lengthMeters)
    assert.equal(bare.getObjectByName('Foliage'), undefined)
    assert(bare.getObjectByName('Wood').geometry.index.count > 0)
    const attrs = (t) => t.getObjectByName('Foliage').geometry.attributes
    assert.deepEqual(attrs(full).position.array, attrs(gold).position.array)
    assert.notDeepEqual(attrs(full).color.array, attrs(gold).color.array)
  } finally {
    for (const tree of [full, gold, bare]) disposePlant(tree)
  }
})

test('wire lengths and vertices scale in metres and the game mesh carries wind, shake and death', () => {
  const p = { ...plant('prickly-pear'), wirewidth: 145, litter: true, glide: 68, windOn: true }
  const base = createPlant(p)
  try {
    for (const clip of ['wind', 'shake', 'die']) {
      const { group, animations } = exportScene({ ...p, height: p.height * 2 }, false, clip)
      try {
        near(new Box3().setFromObject(group, true).max.y, p.height * 2)
        near(group.userData.wire.lengthMeters, base.userData.wire.lengthMeters * 2)
        assert.equal(group.userData.groveform.wirewidth, 145)
        assert(animations[0].validate())
        const geo = group.getObjectByName('Foliage').geometry
        assert(!geo.attributes.fall)
        assert(geo.morphAttributes.position.length > 0)
        for (const pose of geo.morphAttributes.position) assert(pose.array.every(Number.isFinite))
        assert(geo.morphAttributes.position.some((a) => a.array.some((x) => Math.abs(x) > 0.001)))
      } finally {
        disposePlant(group)
      }
    }
  } finally {
    disposePlant(base)
  }
})
