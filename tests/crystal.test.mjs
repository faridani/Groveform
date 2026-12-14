import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Color, Vector3 } from 'three'
import { defaults, clean } from '../src/catalog.js'
import { Crystal } from '../src/crystal.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { parseFlags, plan, schema } from '../tools/job.mjs'

const settings = (id, extra = {}) => ({ ...defaults(id), style: 'Crystal', ...extra })
const near = (a, b) => assert(Math.abs(a - b) < 1e-6, a + ' differs from ' + b)

test('Crystal projects, isometric sprites, CLI flags and old style defaults agree', () => {
  const old = clean({ id: 'spruce', style: 'Beadwork', beadsize: 87 })
  assert.equal(old.style, 'Beadwork')
  assert.equal(old.beadsize, 87)
  assert(schema.properties.style.enum.includes('crystal'))
  for (const [key, initial] of [
    ['crystalsides', 6],
    ['crystaltip', 32],
  ]) {
    assert.equal(old[key], initial)
    assert.equal(schema.properties[key].default, initial)
  }
  const { plant } = plan(
    {},
    parseFlags([
      '--species',
      'traveler',
      '--style',
      'crystal',
      '--crystalsides',
      '9',
      '--crystaltip',
      '64',
    ]),
  )
  assert.equal(plant.style, 'Crystal')
  assert.equal(plant.crystalsides, 9)
  assert.equal(plant.crystaltip, 64)
  const loaded = plan({ version: 1, plant: clean({ ...plant, mode: '2.5D' }) })
  assert.deepEqual(loaded.plant, plant)
  assert.equal(loaded.sprites, 'isometric')
  const job = plan(JSON.parse(readFileSync('Examples/crystal.json', 'utf8')))
  assert.equal(job.animation, 'wind')
  assert.equal(job.plant.crystaltip, 42)
  for (const crystalsides of [3, 7.5, 11])
    assert.throws(() => plan({ species: 'lotus', crystalsides }), /crystalsides/)
  for (const crystaltip of [9, 35.5, 71])
    assert.throws(() => plan({ species: 'lotus', crystaltip }), /crystaltip/)
  assert.throws(() => plan({ species: 'lotus', style: 'crystal', detail: 'high' }), /natural style/)
})

function recorder() {
  const pts = [],
    faces = []
  return {
    pts,
    faces,
    get n() {
      return pts.length
    },
    point(pt, u, t, color, pivot, rank) {
      assert(Number.isFinite(pt.lengthSq() + u + t + color.r + color.g + color.b))
      assert(pt.y >= 0)
      pts.push({ pt: pt.clone(), t, rank, pivot })
    },
    face(...tri) {
      faces.push(tri)
    },
  }
}

test('prism cuts are closed and outward facing with matching motion weights at split corners', () => {
  for (const sides of [4, 5, 6, 10])
    for (const tip of [10, 32, 70]) {
      const cut = new Crystal(settings('agave', { crystalsides: sides, crystaltip: tip }))
      const buf = recorder(),
        pivot = new Vector3(0, 0.5, 0)
      cut.prism(
        buf,
        new Vector3(),
        new Vector3(0, 1, 0),
        new Vector3(1, 0, 0),
        0.33,
        0.16,
        new Color('#2fabcd'),
        pivot,
        0.18,
        0,
      )
      assert.equal(cut.prisms, 1)
      assert.equal(buf.faces.length, sides * 4)
      const edges = new Map(),
        points = new Map()
      for (const { pt, t, rank, pivot: origin } of buf.pts) {
        const key = pt.toArray().join(',')
        assert.equal(origin, pivot)
        assert.equal(rank, 0.18)
        near(pt.y, t)
        if (points.has(key)) assert.equal(points.get(key), t)
        points.set(key, t)
      }
      assert.equal(points.size, 2 * sides + 2)
      assert.deepEqual([...new Set(points.values())], [0, 0.16, 1 - tip / 100, 1])
      for (const tri of buf.faces) {
        const vertices = tri.map((i) => buf.pts[i].pt)
        const [a, b, c] = vertices
        const normal = b.clone().sub(a).cross(c.clone().sub(a))
        assert(normal.dot(a.clone().sub(new Vector3(0, 0.22, 0))) > 0)
        for (let i = 0; i < 3; i++) {
          const pair = [vertices[i], vertices[(i + 1) % 3]]
            .map((v) => v.toArray().join(','))
            .sort()
            .join('|')
          edges.set(pair, (edges.get(pair) || 0) + 1)
        }
      }
      for (const count of edges.values()) assert.equal(count, 2)
    }
})

test('a six-point crown grows directly from its branch and shares a release pivot', () => {
  const cut = new Crystal(settings('maple'))
  const buf = recorder()
  const center = new Vector3(0.07, 0.23, 0.02),
    anchor = new Vector3(0.034, 0.19, 0.018)
  cut.crown(buf, center, new Vector3(0.14, 0.12, 0.11), new Color('#ef475c'), 0.45, 1.4, 0.67, anchor)
  assert.equal(cut.prisms, 6)
  assert.equal(buf.pts.filter((p) => p.t === 0).length, 6 * cut.sides)
  for (const { pt, t, rank, pivot } of buf.pts) {
    assert.equal(rank, 0.45)
    assert.equal(pivot, center)
    if (t === 0) assert.deepEqual(pt, anchor)
  }
  const ground = recorder()
  cut.blade(
    ground,
    {
      base: new Vector3(0, 0.0001, 0),
      tip: new Vector3(0.28, 0.001, 0),
      side: new Vector3(1, 0, 0),
      bow: 0,
      rank: 0.14,
    },
    new Color('#229658'),
    0,
  )
  assert(ground.n > 0)
})

test('cut settings change the model, preserve the attachments and color each face separately', () => {
  for (const id of ['traveler', 'ginkgo', 'lotus', 'poppy', 'prickly-pear']) {
    const p = settings(id, { branches: 5 })
    const basic = createPlant(p),
      sharp = createPlant({ ...p, crystaltip: 68 }),
      fine = createPlant({ ...p, crystalsides: 9 })
    const rim = createPlant({ ...p, variegation: 100 })
    try {
      const { prisms, facets } = basic.userData.crystal
      assert(prisms > 0, id)
      assert.equal(facets, 18 * prisms)
      assert.equal(fine.userData.crystal.facets, 27 * prisms)
      assert(fine.userData.triangles > basic.userData.triangles)
      const attrs = (tree) => tree.getObjectByName('Foliage').geometry.attributes
      assert.deepEqual(attrs(basic).fall.array, attrs(sharp).fall.array)
      assert.notDeepEqual(attrs(basic).position.array, attrs(sharp).position.array)
      assert.deepEqual(attrs(basic).position.array, attrs(rim).position.array)
      assert.notDeepEqual(attrs(basic).color.array, attrs(rim).color.array)
      for (const mesh of basic.children) {
        assert.equal(mesh.material.roughness, 0.16)
        assert.equal(mesh.material.metalness, 0.28)
        const g = mesh.geometry
        assert(g.index.array.every((i) => i < g.attributes.position.count))
        assert(g.attributes.normal.array.every(Number.isFinite))
      }
    } finally {
      for (const tree of [basic, sharp, fine, rim]) disposePlant(tree)
    }
  }
})

test('bare trees keep their mineral stems and have zero foliage facets', () => {
  const tree = createPlant(settings('maple', { season: 'Winter' }))
  try {
    assert.deepEqual(tree.userData.crystal, { prisms: 0, facets: 0 })
    assert(tree.getObjectByName('Wood'))
    assert.equal(tree.getObjectByName('Foliage'), undefined)
  } finally {
    disposePlant(tree)
  }
})

test('wind, shake and death keep the crystal seams closed in the game mesh', () => {
  const p = settings('agave', {
    branches: 5,
    fullness: 100,
    windOn: true,
    wind: 75,
    rootsway: 44,
    crystalsides: 8,
    crystaltip: 44,
    litter: true,
    shed: 100,
  })
  for (const clip of ['wind', 'shake', 'die']) {
    const { group, animations } = exportScene(p, false, clip)
    try {
      assert(animations[0].validate())
      assert.deepEqual(group.userData.crystal, { prisms: 5, facets: 120 })
      assert.equal(group.userData.groveform.crystaltip, 44)
      const g = group.getObjectByName('Foliage').geometry
      const pos = g.attributes.position
      const targets = g.morphAttributes.position
      assert(targets.some((a) => a.array.some((x) => Math.abs(x) > 0.001)))
      const seen = new Map()
      for (let i = 0; i < pos.count; i++) {
        const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].join(',')
        if (seen.has(key)) {
          const j = seen.get(key)
          for (const m of targets)
            for (let k = 0; k < 3; k++) near(m.array[i * 3 + k], m.array[j * 3 + k])
        } else seen.set(key, i)
      }
      assert.equal(seen.size, 5 * (8 * 2 + 2))
    } finally {
      disposePlant(group)
    }
  }
})
