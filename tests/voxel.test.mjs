import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three'
import { defaults, clean } from '../src/catalog.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { voxelSurface, voxelResolution } from '../src/voxel.js'
import { motionTracks, exportScene } from '../src/export.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

test('voxel is a mesh style with isometric sprites and round-tripping editor projects', () => {
  const job = plan({}, parseFlags(['--species', 'lotus', '--style', 'voxel', '--sprites', 'isometric']))
  assert.equal(job.plant.style, 'Voxel')
  const saved = clean({ ...job.plant, mode: '2.5D' })
  const reopened = plan({ version: 1, plant: saved })
  assert.deepEqual(reopened.plant, job.plant)
  assert.equal(reopened.sprites, 'isometric')
  assert.throws(() => plan({ species: 'lotus', style: 'voxel', detail: 'high' }))
})

test('voxel block size has a stable default and round-trips across styles and CLI jobs', () => {
  const old = { ...defaults('oak'), style: 'Voxel', width: 2.1 }
  delete old.blocksize
  const restored = clean(old)
  assert.equal(restored.blocksize, 100)
  assert.equal(schema.properties.blocksize.default, 100)
  assert.equal(voxelResolution(old), Math.round(52 / old.width))
  assert.equal(voxelResolution(restored), voxelResolution(old))
  for (const blocksize of [50, 119, 250]) {
    const job = plan(
      {},
      parseFlags(['--species', 'oak', '--style', 'voxel', '--blocksize', String(blocksize)]),
    )
    assert.equal(job.plant.blocksize, blocksize)
    assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
    assert.equal(clean({ ...job.plant, style: 'Cartoon' }).blocksize, blocksize)
  }
  for (const blocksize of [49, 251, 83.5])
    assert.throws(() => plan({ species: 'oak', style: 'voxel', blocksize }))
})

test('block size changes mesh density while preserving the requested physical height', () => {
  const p = { ...defaults('lotus'), style: 'Voxel', height: 1.8, seed: 712 }
  let previous
  for (const blocksize of [50, 100, 200, 250]) {
    const { group } = exportScene({ ...p, blocksize }, false, 'static')
    try {
      const { voxel, triangles } = group.userData
      let top = 0
      for (const mesh of group.children) {
        const pos = mesh.geometry.attributes.position
        for (let i = 0; i < pos.count; i += 4) {
          const length = Math.hypot(...['getX', 'getY', 'getZ'].map((k) => pos[k](i) - pos[k](i + 1)))
          assert(Math.abs(length - voxel.edgeMeters) < 1e-6)
        }
        top = Math.max(top, mesh.geometry.boundingBox.max.y)
      }
      assert(Math.abs(top - p.height) < 1e-6)
      assert.equal(voxel.rows, Math.round(top / voxel.edgeMeters))
      if (previous) {
        assert(triangles < previous.triangles)
        assert(voxel.edgeMeters > previous.voxel.edgeMeters)
        assert(voxel.rows < previous.voxel.rows)
      }
      previous = { triangles, voxel }
    } finally {
      disposePlant(group)
    }
  }
})

function twoBlocks(separate) {
  const source = new BufferGeometry()
  const positions = [],
    anchors = []
  for (const x of [0, 1]) {
    for (const [u, v] of [
      [0, 0],
      [0.12, 0],
      [0, 0.12],
    ]) {
      positions.push((x + u) / 32, 0.5 + v / 32, 0)
      anchors.push(x / 32, 0.5, 0, separate && x ? 0.7 : 0.1)
    }
  }
  source.setAttribute('position', new Float32BufferAttribute(positions, 3))
  source.setAttribute(
    'color',
    new Float32BufferAttribute(
      positions.map(() => 0.25),
      3,
    ),
  )
  source.setAttribute('fall', new Float32BufferAttribute(anchors, 4))
  source.setIndex([0, 1, 2, 3, 4, 5])
  return voxelSurface(source, { width: 1, seed: 123 })
}

test('voxel hides only shared internal faces and keeps faces exposed by leaf loss', () => {
  for (const separate of [true, false]) {
    const mesh = twoBlocks(separate)
    try {
      const { position, normal, fall } = mesh.attributes
      assert.equal(mesh.index.count, (separate ? 12 : 10) * 6)
      assert.equal(
        new Set(Array.from({ length: fall.count }, (_, i) => fall.getX(i))).size,
        separate ? 2 : 1,
      )
      for (let i = 0; i < position.count; i += 4) {
        const a = new Vector3().fromBufferAttribute(position, i)
        const b = new Vector3().fromBufferAttribute(position, i + 1).sub(a)
        const c = new Vector3().fromBufferAttribute(position, i + 2).sub(a)
        assert(Math.abs(b.length() - 1 / 32) < 1e-6)
        assert(b.cross(c).normalize().equals(new Vector3().fromBufferAttribute(normal, i)))
      }
    } finally {
      mesh.dispose()
    }
  }
})

test('voxel corners within each leaf stay joined in wind and shake clips', () => {
  const p = { ...defaults('lotus'), style: 'Voxel', branches: 3, windOn: true, shed: 80 }
  const group = createPlant(p)
  try {
    const leaf = group.getObjectByName('Foliage')
    const geo = leaf.geometry
    const { position, fall } = geo.attributes
    const indices = new Map(),
      shared = []
    for (let i = 0; i < position.count; i++) {
      const key = [position.getX(i), position.getY(i), position.getZ(i), fall.getW(i)].join(',')
      if (indices.has(key)) shared.push([indices.get(key), i])
      else indices.set(key, i)
    }
    assert(shared.length > 100)
    for (const clip of ['wind', 'shake']) {
      assert.equal(motionTracks(leaf, p, clip).length, 1)
      for (const frame of geo.morphAttributes.position)
        for (const [a, b] of shared)
          for (const k of ['getX', 'getY', 'getZ']) assert.equal(frame[k](a), frame[k](b))
    }
  } finally {
    disposePlant(group)
  }
})
