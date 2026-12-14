import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three'
import { defaults, clean } from '../src/catalog.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { exportScene, motionTracks } from '../src/export.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

test('Snowcap survives CLI, editor and isometric sprite project round trips', () => {
  const job = plan({}, parseFlags(['--species', 'spruce', '--style', 'snowcap', '--season', 'winter']))
  assert.equal(job.plant.style, 'Snowcap')
  const project = clean({ ...job.plant, mode: '2.5D' })
  const restored = plan({ version: 1, plant: project })
  assert.equal(restored.sprites, 'isometric')
  assert.deepEqual(restored.plant, job.plant)
  assert.throws(() => plan({ species: 'spruce', style: 'snowcap', detail: 'high' }), /natural style/)
})

test('snow buildup validates integer percentages and keeps the original snowline in older projects', () => {
  assert.equal(schema.properties.snow.default, 50)
  const old = { ...defaults('pine'), style: 'Snowcap' }
  delete old.snow
  const restored = clean(old)
  assert.equal(restored.snow, 50)
  const original = createPlant(old)
  const reopened = createPlant(restored)
  try {
    for (const name of ['Foliage', 'Wood']) {
      const a = original.getObjectByName(name).geometry.attributes
      const b = reopened.getObjectByName(name).geometry.attributes
      assert.deepEqual(a.position.array, b.position.array)
      assert.deepEqual(a.color.array, b.color.array)
    }
  } finally {
    disposePlant(original)
    disposePlant(reopened)
  }
  for (const snow of [0, 72, 100]) {
    const job = plan({}, parseFlags(['--species', 'fir', '--style', 'snowcap', '--snow', String(snow)]))
    assert.equal(job.plant.snow, snow)
    assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  }
  for (const snow of [-1, 20.5, 101]) assert.throws(() => plan({ species: 'fir', snow }), /snow/)
})

test('deeper snow spreads across foliage, measures the peak in metres and keeps game export height', () => {
  for (const id of ['maple', 'lotus']) {
    const p = { ...defaults(id), style: 'Snowcap', snow: 0 }
    const clear = createPlant(p)
    try {
      const baseline = clear.getObjectByName('Foliage').geometry.attributes.position
      assert.equal(clear.userData.snow.peakMeters, 0)
      let coverage = 0,
        depth = 0
      for (const snow of [20, 50, 100]) {
        const { group } = exportScene({ ...p, snow }, false, 'static')
        try {
          const raised = group.getObjectByName('Foliage').geometry.attributes.position
          const scale = p.height / group.userData.heightUnit
          let count = 0,
            peak = 0
          for (let i = 0; i < raised.count; i++) {
            const delta = raised.getY(i) - baseline.getY(i) * scale
            assert(delta > -1e-6)
            if (delta > 1e-6) count++
            peak = Math.max(peak, delta)
          }
          assert(count > coverage && peak > depth)
          assert(Math.abs(peak - group.userData.snow.peakMeters) < 1e-6)
          assert(Math.abs(new Box3().setFromObject(group).max.y - p.height) < 1e-5)
          coverage = count
          depth = peak
        } finally {
          disposePlant(group)
        }
      }
    } finally {
      disposePlant(clear)
    }
  }
})

test('branch frost varies on a bare oak without adding depth or changing other styles', () => {
  for (const style of ['Snowcap', 'Cartoon']) {
    let previous = -1
    for (const snow of [0, 50, 100]) {
      const plant = createPlant({ ...defaults('oak', 'Winter'), style, snow })
      try {
        const wood = plant.getObjectByName('Wood')
        const sum = wood.geometry.attributes.color.array.reduce((a, b) => a + b, 0)
        if (style === 'Snowcap') {
          assert.equal(plant.userData.snow.peakMeters, 0)
          assert(sum > previous)
        } else {
          assert.equal(plant.userData.snow, undefined)
          if (snow > 0) assert.equal(sum, previous)
        }
        previous = sum
      } finally {
        disposePlant(plant)
      }
    }
  }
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
