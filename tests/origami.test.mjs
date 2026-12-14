import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Color, Vector3 } from 'three'
import { clean, defaults } from '../src/catalog.js'
import { Origami } from '../src/origami.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const near = (a, b) => assert(Math.abs(a - b) < 1e-6, a + ' differs from ' + b)
const plant = (id, foldangle = 35) => ({ ...defaults(id), style: 'Origami', foldangle })
const foliage = (group) => group.getObjectByName('Foliage').geometry
const vector = (a, i) => new Vector3().fromBufferAttribute(a, i)

test('Origami round-trips through flags and projects, including legacy defaults and a flat sheet', () => {
  const job = plan(
    {},
    parseFlags([
      '--species',
      'lotus',
      '--style',
      'origami',
      '--foldangle',
      '0',
      '--sprites',
      'isometric',
    ]),
  )
  assert.equal(job.plant.style, 'Origami')
  assert.equal(job.plant.foldangle, 0)
  assert(schema.properties.style.enum.includes('origami'))
  assert.equal(schema.properties.foldangle.default, 35)
  const saved = clean({ ...job.plant, mode: '2.5D' })
  const restored = plan({ version: 1, plant: saved })
  assert.deepEqual(restored.plant, job.plant)
  assert.equal(restored.sprites, 'isometric')
  delete saved.foldangle
  assert.equal(clean(saved).foldangle, 35)
  assert.equal(clean({ id: 'maple' }).style, 'Natural')
  for (const foldangle of [-1, 66, 33.5])
    assert.throws(() => plan({ species: 'maple', style: 'origami', foldangle }), /foldangle/)
  assert.throws(() => plan({ species: 'maple', style: 'origami', detail: 'high' }), /natural style/)
})

test('accordion folds preserve paper width, attachment, tip and the shared release pivot', () => {
  const base = new Vector3(0, 0, 0),
    tip = new Vector3(0, 0, 2)
  for (const foldangle of [0, 35, 65]) {
    const sheet = new Origami(plant('agave', foldangle))
    const points = []
    const buf = {
      get n() {
        return points.length
      },
      point(pt, u, v, color, pivot, rank) {
        assert.deepEqual(pivot, new Vector3(0, 0, 1))
        assert.equal(rank, 0.34)
        points.push(pt)
      },
      face(a, b, c) {
        const ab = points[b].clone().sub(points[a])
        const ac = points[c].clone().sub(points[a])
        assert(ab.cross(ac).lengthSq() > 0)
      },
    }
    sheet.blade(
      buf,
      { base, tip, side: new Vector3(0.5, 0, 0), rank: 0.34, part: 'leaf', bow: 0 },
      new Color('green'),
      0,
    )
    assert.equal(sheet.pieces, 1)
    assert.equal(sheet.creases, 7)
    assert.deepEqual(points[0], base)
    assert.deepEqual(points.at(-1), tip)
    const mid = points.filter((p) => p.z === 1)
    assert.equal(mid.length, 9)
    const angle = (foldangle * Math.PI) / 180
    near(mid[0].distanceTo(mid.at(-1)), Math.cos(angle))
    for (let j = 1; j < mid.length; j++) {
      near(mid[j].distanceTo(mid[j - 1]), 1 / 8)
      near(mid[j].y, (-(j % 2) * Math.sin(angle)) / 8)
    }
  }
})

test('folding changes geometry while retaining panel layout, anchors and hard facet normals', () => {
  for (const id of ['maple', 'lotus', 'monstera', 'prickly-pear']) {
    const open = createPlant(plant(id, 0)),
      steep = createPlant(plant(id, 65))
    try {
      assert.deepEqual(open.userData.origami, steep.userData.origami)
      const { pieces, creases } = steep.userData.origami
      assert(pieces > 0 && creases >= 3 * pieces)
      for (const mesh of steep.children) {
        assert.equal(mesh.material.roughness, 0.96)
        const a = mesh.geometry.attributes,
          b = open.getObjectByName(mesh.name).geometry.attributes
        assert.equal(a.position.count, b.position.count)
        assert.notDeepEqual(a.position.array, b.position.array)
        if (a.fall) assert.deepEqual(a.fall.array, b.fall.array)
        let folded = false
        for (let i = 0; i < a.normal.count; i += 3) {
          const normal = vector(a.normal, i)
          near(normal.length(), 1)
          assert(normal.equals(vector(a.normal, i + 1)) && normal.equals(vector(a.normal, i + 2)))
          if (i && normal.dot(vector(a.normal, i - 1)) < 0.85) folded = true
        }
        assert(folded, id + ' ' + mesh.name)
      }
    } finally {
      disposePlant(open)
      disposePlant(steep)
    }
  }
})

test('paper canopies respond to leaf markings, stress and winter', () => {
  const p = plant('maple')
  const full = createPlant(p),
    marked = createPlant({ ...p, variegation: 100 }),
    sick = createPlant({ ...p, health: 'Sick' })
  const winter = createPlant({ ...defaults('maple', 'Winter'), style: 'Origami' })
  try {
    assert.deepEqual(foliage(full).attributes.position.array, foliage(marked).attributes.position.array)
    for (const tree of [marked, sick])
      assert.notDeepEqual(foliage(full).attributes.color.array, foliage(tree).attributes.color.array)
    assert.equal(winter.getObjectByName('Foliage'), undefined)
    assert(
      winter.userData.origami.pieces > 0 &&
        winter.userData.origami.pieces < full.userData.origami.pieces,
    )
  } finally {
    for (const tree of [full, marked, sick, winter]) disposePlant(tree)
  }
})

test('duplicate corners of a crease stay together in exported wind, shake and death clips', () => {
  const p = { ...plant('agave', 53), windOn: true, torsion: 66, glide: 65, litter: true }
  for (const clip of ['wind', 'shake', 'die']) {
    const { group, animations } = exportScene(p, false, clip)
    try {
      assert(animations[0].validate())
      assert.equal(group.userData.groveform.foldangle, 53)
      const geo = foliage(group),
        { position, normal } = geo.attributes
      assert(!geo.attributes.fall)
      const poses = geo.morphAttributes.position
      assert(poses.some((a) => a.array.some((x) => Math.abs(x) > 0.001)))
      const seen = new Map()
      let seams = 0
      for (let i = 0; i < position.count; i++) {
        const key = vector(position, i).toArray().join(',')
        const other = seen.get(key)
        if (other === undefined) {
          seen.set(key, i)
          continue
        }
        if (vector(normal, i).dot(vector(normal, other)) > 0.85) continue
        for (const pose of poses) assert(vector(pose, i).equals(vector(pose, other)), clip)
        seams++
      }
      assert(seams > 50)
    } finally {
      disposePlant(group)
    }
  }
})
