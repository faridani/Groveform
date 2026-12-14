import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean } from '../src/catalog.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { motionTracks } from '../src/export.js'
import { plan, parseFlags } from '../tools/job.mjs'

test('stained glass survives editor, isometric sprite and CLI project round trips', () => {
  const job = plan(
    {},
    parseFlags(['--species', 'poppy', '--style', 'stained-glass', '--sprites', 'isometric']),
  )
  assert.equal(job.plant.style, 'Stained glass')
  const project = clean({ ...job.plant, mode: '2.5D' })
  const restored = plan({ version: 1, plant: project })
  assert.equal(restored.sprites, 'isometric')
  assert.deepEqual(restored.plant, job.plant)
  assert.throws(() => plan({ species: 'poppy', style: 'stained-glass', detail: 'high' }))
})

test('glass panes and lead borders share positions and move together in wind and shake', () => {
  const p = { ...defaults('poppy'), style: 'Stained glass', windOn: true, shear: 68 }
  const plant = createPlant(p)
  try {
    const leaves = plant.getObjectByName('Foliage')
    const geo = leaves.geometry
    const { position, uv, color, fall } = geo.attributes
    assert.equal(geo.index.count * 9, position.count * 21)
    assert(position.count > 0)
    const pairs = []
    for (let i = 0; i < position.count; i += 9) {
      assert.equal(fall.getW(i), fall.getW(i + 8))
      assert(Math.max(color.getX(i + 6), color.getY(i + 6), color.getZ(i + 6)) > color.getZ(i))
      for (let j = 3; j < 6; j++) pairs.push(i + j)
    }
    const closed = (attribute) => {
      for (const i of pairs)
        for (let axis = 0; axis < attribute.itemSize; axis++)
          assert.equal(attribute.getComponent(i, axis), attribute.getComponent(i + 3, axis))
    }
    for (const attribute of [position, uv, fall]) closed(attribute)
    for (const clip of ['wind', 'shake']) {
      assert.equal(motionTracks(leaves, p, clip).length, 1)
      for (const target of geo.morphAttributes.position) closed(target)
    }
  } finally {
    disposePlant(plant)
  }
})
