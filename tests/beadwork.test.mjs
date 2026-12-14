import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Color, Vector3 } from 'three'
import { defaults, clean } from '../src/catalog.js'
import { Beadwork } from '../src/beadwork.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const plant = (id, beadsize = 100) => ({ ...defaults(id), style: 'Beadwork', beadsize })
const workshop = () => new Beadwork(plant('agave'), { blades: [], sprays: [] })
const near = (x, y) => assert(Math.abs(x - y) < 1e-6)

test('Beadwork and bead size round-trip through the CLI, saved projects and isometric sprites', () => {
  const { plant: p } = plan(
    {},
    parseFlags(['--species', 'sunflower', '--style', 'beadwork', '--beadsize', '78']),
  )
  assert.equal(p.style, 'Beadwork')
  assert.equal(p.beadsize, 78)
  assert(schema.properties.style.enum.includes('beadwork'))
  assert.equal(schema.properties.beadsize.default, 100)
  assert.equal(clean({ id: 'agave' }).beadsize, 100)
  const loaded = plan({ version: 1, plant: clean({ ...p, mode: '2.5D' }) })
  assert.deepEqual(loaded.plant, p)
  assert.equal(loaded.sprites, 'isometric')
  for (const beadsize of [59, 181, 87.5])
    assert.throws(() => plan({ species: 'palm', style: 'beadwork', beadsize }), /beadsize/)
  assert.throws(() => plan({ species: 'palm', style: 'beadwork', detail: 'high' }), /natural style/)
})

test('a pearl is a closed surface with outward faces, even when compressed against the ground', () => {
  const beads = workshop()
  for (const [size, relief] of [
    [0.01, 0],
    [0.02, 0],
    [0.04, 0],
    [0.04, 1],
  ]) {
    const pts = [],
      faces = [],
      edges = new Map()
    const pivot = new Vector3(0.02, 0.01, 0.04)
    const buf = {
      get n() {
        return pts.length
      },
      point(pt, u, v, c, center, rank) {
        assert.equal(center, pivot)
        assert.equal(rank, 0.37)
        assert(u >= 0 && u <= 1 && v >= 0 && v <= 1)
        assert(pt.y >= 0)
        pts.push(pt.clone())
      },
      face(...tri) {
        faces.push(tri)
      },
    }
    beads.bead(
      buf,
      pivot,
      new Vector3(size, 0, 0),
      new Vector3(0, 2 * size, 0),
      new Vector3(0, 0, size),
      new Color('#ff4334'),
      { center: pivot, rank: 0.37, relief },
    )
    const mid = pts.reduce((sum, x) => sum.add(x), new Vector3()).divideScalar(pts.length)
    for (const [a, b, c] of faces) {
      const normal = pts[b].clone().sub(pts[a]).cross(pts[c].clone().sub(pts[a]))
      assert(normal.dot(pts[a].clone().sub(mid)) > 0)
      for (const [i, j] of [
        [a, b],
        [b, c],
        [c, a],
      ]) {
        const edge = Math.min(i, j) + '-' + Math.max(i, j)
        edges.set(edge, (edges.get(edge) ?? 0) + 1)
      }
    }
    assert([...edges.values()].every((n) => n === 2))
    assert.equal(pts.length - edges.size + faces.length, 2)
  }
  assert.equal(beads.foliage, 4)
})

test('equal spacing on a stem follows arc length and spans both endpoints', () => {
  const beads = workshop()
  const poles = []
  beads.bead = (buf, center, u, v) => poles.push([center.y - v.y, center.y + v.y])
  const buf = { n: 0, point() {}, face() {} }
  beads.branch(
    buf,
    [0, 0.001, 0.029, 0.117, 0.12].map((travel) => ({
      pos: new Vector3(0, travel, 0),
      radius: 0.006,
      travel,
      normal: new Vector3(0, 0, 1),
    })),
    'trunk',
  )
  assert.equal(poles.length, 4)
  for (const [i, [base, tip]] of poles.entries()) {
    near(base, i * 0.03)
    near(tip, (i + 1) * 0.03)
  }
})

test('finer strings add beads to crowns, rows and lotus pads while preserving indexed meshes and materials', () => {
  for (const id of ['maple', 'traveler', 'lotus', 'cedar']) {
    const fine = createPlant(plant(id, 60))
    const coarse = createPlant(plant(id, 180))
    try {
      for (const key of ['stems', 'foliage']) {
        assert(fine.userData.beadwork[key] > coarse.userData.beadwork[key], id + ' ' + key)
        assert(coarse.userData.beadwork[key] > 0)
      }
      for (const mesh of fine.children) {
        assert.equal(mesh.material.roughness, 0.21)
        assert.equal(mesh.material.metalness, 0.18)
        const g = mesh.geometry,
          { position, normal, fall } = g.attributes
        assert(g.boundingBox.min.y >= -1e-7)
        assert(g.index.array.every((i) => i < position.count))
        assert(normal.array.every(Number.isFinite))
        if (fall) assert.equal(fall.count, position.count)
      }
    } finally {
      disposePlant(fine)
      disposePlant(coarse)
    }
  }
})

test('markings tint the same beads, while a bare winter tree retains just the stem strings', () => {
  const p = plant('maple', 150)
  const full = createPlant(p),
    marked = createPlant({ ...p, variegation: 100 })
  const winter = createPlant({ ...p, season: 'Winter' })
  try {
    const a = full.getObjectByName('Foliage').geometry.attributes
    const b = marked.getObjectByName('Foliage').geometry.attributes
    assert.deepEqual(a.position.array, b.position.array)
    assert.deepEqual(a.fall.array, b.fall.array)
    assert.notDeepEqual(a.color.array, b.color.array)
    assert.equal(winter.userData.beadwork.stems, full.userData.beadwork.stems)
    assert.equal(winter.userData.beadwork.foliage, 0)
    assert.equal(winter.getObjectByName('Foliage'), undefined)
  } finally {
    for (const group of [full, marked, winter]) disposePlant(group)
  }
})

test('a strung blade releases as one, and wind, shake and die keep the bead counts and animated geometry', () => {
  const p = {
    ...plant('agave', 135),
    branches: 4,
    fullness: 100,
    windOn: true,
    crowntilt: 48,
    litter: true,
    shed: 100,
  }
  const source = createPlant(p)
  const counts = source.userData.beadwork
  try {
    const fall = source.getObjectByName('Foliage').geometry.attributes.fall
    const anchors = new Map()
    for (let i = 0; i < fall.count; i++) {
      const pivot = [fall.getX(i), fall.getY(i), fall.getZ(i)]
      const rank = fall.getW(i)
      if (!anchors.has(rank)) anchors.set(rank, pivot)
      else assert.deepEqual(anchors.get(rank), pivot)
    }
    assert.equal(anchors.size, 4)
    assert(counts.foliage > anchors.size)
  } finally {
    disposePlant(source)
  }
  for (const clip of ['wind', 'shake', 'die']) {
    const { group, animations } = exportScene(p, false, clip)
    try {
      assert(animations[0].validate())
      assert.deepEqual(group.userData.beadwork, counts)
      assert.equal(group.userData.groveform.beadsize, 135)
      const g = group.getObjectByName('Foliage').geometry
      assert(!g.attributes.fall)
      assert(g.morphAttributes.position.every((a) => a.array.every(Number.isFinite)))
      assert(g.morphAttributes.position.some((a) => a.array.some((x) => Math.abs(x) > 0.001)))
    } finally {
      disposePlant(group)
    }
  }
})
