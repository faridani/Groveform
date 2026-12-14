import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three'
import { defaults, clean } from '../src/catalog.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { motionTracks } from '../src/export.js'
import { plan, parseFlags } from '../tools/job.mjs'

test('Snowcap survives CLI, editor and isometric sprite project round trips', () => {
  const job = plan({}, parseFlags(['--species', 'spruce', '--style', 'snowcap', '--season', 'winter']))
  assert.equal(job.plant.style, 'Snowcap')
  const project = clean({ ...job.plant, mode: '2.5D' })
  const restored = plan({ version: 1, plant: project })
  assert.equal(restored.sprites, 'isometric')
  assert.deepEqual(restored.plant, job.plant)
  assert.throws(() => plan({ species: 'spruce', style: 'snowcap', detail: 'high' }), /natural style/)
})

test('Snowcap raises the tops of foliage while preserving pivots, lower edges and export bounds', () => {
  for (const id of ['spruce', 'lotus', 'bleeding-heart']) {
    const p = { ...defaults(id), style: 'Snowcap' }
    const model = createPlant(p)
    const plain = createPlant({ ...p, style: 'Clay' })
    try {
      const geo = model.getObjectByName('Foliage').geometry
      const ref = plain.getObjectByName('Foliage').geometry.attributes
      const { position, color, fall, normal } = geo.attributes
      assert.deepEqual(fall.array, ref.fall.array)
      assert(geo.boundingBox.equals(new Box3().setFromBufferAttribute(position)))
      assert.equal(model.userData.heightUnit, new Box3().setFromObject(model).max.y)
      assert(normal.array.every(Number.isFinite))
      let covered = 0,
        bare = 0
      for (let i = 0; i < position.count; i++) {
        const lift = position.getY(i) - ref.position.getY(i)
        assert(lift >= 0 && lift < 0.025)
        if (lift > 0 && color.getZ(i) > 0.85) covered++
        if (!lift && color.getZ(i) < 0.2) bare++
      }
      assert(covered > 0 && bare > 0, id)
    } finally {
      disposePlant(model)
      disposePlant(plain)
    }
  }
})

test('Snowcap crowns stay sealed in baked clips and frost remains on bare winter branches', () => {
  const p = { ...defaults('maple'), style: 'Snowcap', windOn: true, shed: 100 }
  const model = createPlant(p)
  const bare = createPlant({ ...defaults('oak', 'Winter'), style: 'Snowcap' })
  try {
    assert(!bare.getObjectByName('Foliage'))
    const { normal, color } = bare.getObjectByName('Wood').geometry.attributes
    let frosted = 0
    for (let i = 0; i < color.count; i++) {
      if (color.getZ(i) > 0.75) {
        assert(normal.getY(i) > 0.25)
        frosted++
      }
    }
    assert(frosted > 0)
    const foliage = model.getObjectByName('Foliage')
    const { position, fall } = foliage.geometry.attributes
    const corners = new Map()
    const seams = []
    for (let i = 0; i < position.count && fall.getW(i) === fall.getW(0); i++) {
      const key = [position.getX(i), position.getY(i), position.getZ(i)].join(',')
      if (corners.has(key)) seams.push([corners.get(key), i])
      else corners.set(key, i)
    }
    assert(seams.length > 100)
    for (const clip of ['wind', 'shake', 'die']) {
      assert.equal(motionTracks(foliage, p, clip).length, 1)
      for (const target of foliage.geometry.morphAttributes.position) {
        for (const [a, b] of seams)
          for (let axis = 0; axis < 3; axis++)
            assert.equal(target.getComponent(a, axis), target.getComponent(b, axis))
      }
    }
  } finally {
    disposePlant(bare)
    disposePlant(model)
  }
})
