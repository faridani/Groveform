import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Color, Vector3 } from 'three'
import { byID, defaults, seasons } from '../src/catalog.js'
import { decoration, vectorStyles } from '../src/parameters.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { drawTraveler, paddleMesh, travelerMesh } from '../src/traveler.js'
import { parseFlags, plan } from '../tools/job.mjs'

const sp = byID('traveler')
const preset = (season) => ({ ...defaults(sp.id, season), fullness: 100 })

test('two ranks of stalks carry evergreen paddles and two spikes change in place', () => {
  const p = preset('Summer')
  const tree = grow(p)
  const stalks = tree.limbs.filter((l) => l.role === 'branch')
  assert.equal(stalks.length, p.branches)
  assert.equal(tree.blades.length, p.branches)
  assert.equal(tree.ornaments.length, 8)
  assert.equal(tree.limbs.filter((l) => l.role === 'root').length, 10)
  assert.deepEqual(grow(p, 2), grow(p, 0))
  assert.notDeepEqual(grow({ ...p, seed: 98 }).limbs, tree.limbs)
  const { blades } = tree
  assert(blades[0].tip.x < -0.5 && blades.at(-1).tip.x > 0.5)
  assert(blades[Math.floor(blades.length / 2)].tip.y > 0.91)
  for (const [i, blade] of blades.entries()) {
    assert.equal(blade.base, stalks[i].points.at(-1))
    assert(Math.abs(blade.tip.z) < 0.23)
    if (i) assert(blade.base.z * blades[i - 1].base.z < 0)
  }
  assert.deepEqual(
    seasons.map((s) => decoration(sp, s).label),
    ['Buds', 'Flower spikes', 'Blue seeds', 'Dry bracts'],
  )
  for (const season of seasons) {
    const model = grow(preset(season))
    assert.deepEqual(model.limbs, tree.limbs)
    assert(model.blades.length >= 3)
    for (const head of model.ornaments) {
      assert.equal(head.tint, decoration(sp, season).color)
      assert(model.limbs.some((l) => l.role === 'spike' && l.points.includes(head.center)))
      const prior = tree.ornaments.find((h) => h.rank === head.rank)
      assert.deepEqual(head.center, prior.center)
    }
  }
})

test('training preserves attachments and the CLI round-trips new fan settings', () => {
  const p = preset('Autumn')
  const job = plan(
    { version: 1, plant: p },
    parseFlags([
      '--branches',
      '17',
      '--bloomsize',
      '145',
      '--accent',
      '#de4b8c',
      '--leafwidth',
      '133',
      '--rootreach',
      '60',
      '--espalier',
      '69',
      '--stembow',
      '13',
      '--spiral',
      '-70',
      '--droop',
      '20',
    ]),
  )
  assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  const tree = grow(job.plant)
  const original = grow({ ...job.plant, bloomsize: 100, leafwidth: 100, accent: null })
  assert.equal(tree.blades.length, 17)
  assert(tree.roots.paths > 10)
  for (const [i, b] of tree.blades.entries()) {
    assert(tree.limbs.some((l) => l.points.at(-1) === b.base))
    assert.deepEqual(b.side, original.blades[i].side.clone().multiplyScalar(1.33))
  }
  for (const [i, h] of tree.ornaments.entries()) {
    assert.equal(h.tint, '#de4b8c')
    assert(tree.limbs.some((l) => l.points.includes(h.center)))
    assert.deepEqual(h.radii, original.ornaments[i].radii.clone().multiplyScalar(1.45))
  }
  const sparse = grow({ ...job.plant, bloom: 0 })
  assert.equal(sparse.ornaments.length, 0)
  assert.deepEqual(sparse.blades, tree.blades)
  const sick = grow({ ...p, health: 'Sick' })
  assert(sick.blades.length < sp.branches && sick.ornaments.length < 8)
  assert.deepEqual(sick.limbs, grow(p).limbs)
  const bare = grow({ ...p, fullness: 0 })
  assert.equal(bare.blades.length + bare.ornaments.length, 0)
})

function validateSurface(rank, pivot, build) {
  const vertices = []
  const faces = []
  const a = new Vector3(),
    b = new Vector3()
  build({
    get n() {
      return vertices.length
    },
    point(pt, u, v, c, origin, r) {
      assert(pt.y >= 0 && Number.isFinite(pt.lengthSq()))
      assert(u >= 0 && u <= 1 && v >= 0 && v <= 1)
      assert(Number.isFinite(c.r + c.g + c.b))
      assert.deepEqual(origin, pivot)
      assert.equal(r, rank)
      vertices.push(pt)
    },
    face(i, j, k) {
      faces.push([i, j, k])
    },
  })
  // Each ring references the first point of its next segment.
  for (const [i, j, k] of faces) {
    assert(vertices[i] && vertices[j] && vertices[k])
    a.subVectors(vertices[j], vertices[i])
    b.subVectors(vertices[k], vertices[i])
    assert(a.cross(b).lengthSq() > 0)
  }
  return faces.length
}

test('split paddles and bracts each share one shedding pivot across SVG and mesh detail levels', () => {
  for (const season of seasons) {
    const p = { ...preset(season), variegation: 72, bloomsize: 155 }
    const { blades, ornaments } = grow(p)
    const leaf = blades[0]
    const head = ornaments[0]
    const mid = leaf.base.clone().lerp(leaf.tip, 0.5)
    mid.y += leaf.bow
    const { pivot } = drawTraveler(p, head)
    const levels = [
      [true, false],
      [false, false],
      [false, true],
    ]
    const counts = levels.map(([poly, detailed]) => [
      validateSurface(leaf.rank, mid, (buf) =>
        paddleMesh(buf, p, leaf, new Color(p.color), 0.7, poly, detailed),
      ),
      validateSurface(head.rank, pivot, (buf) => travelerMesh(buf, p, head, poly, detailed)),
    ])
    for (const k of [0, 1])
      assert(counts[0][k] > 0 && counts[0][k] < counts[1][k] && counts[1][k] < counts[2][k])
    for (const style of vectorStyles) {
      const svg = illustration({ ...p, mode: '2D', style })
      assert.doesNotMatch(svg, /undefined|NaN|Infinity/)
      assert.equal(svg.match(/data-r=/g).length, blades.length + ornaments.length)
      for (const [rank, pt] of [
        [leaf.rank, mid],
        [head.rank, pivot],
      ]) {
        assert(
          svg.includes(
            'data-r="' +
              rank.toFixed(5) +
              '" data-x="' +
              Math.round(1000 * pt.x) +
              '" data-y="' +
              Math.round(-1000 * pt.y) +
              '"',
          ),
        )
      }
    }
  }
})

test('the SVG viewBox fits the extended outline of oversized paddles', () => {
  const p = { ...preset('Summer'), mode: '2D', style: 'Illustration', size: 175, leafwidth: 175 }
  const svg = illustration(p)
  const [x, y, w, h] = svg
    .match(/viewBox="([^"]+)"/)[1]
    .split(' ')
    .map(Number)
  for (const [, u, v] of svg.matchAll(/[ML](-?\d+),(-?\d+)/g)) {
    assert(Number(u) >= x && Number(u) <= x + w)
    assert(Number(v) >= y && Number(v) <= y + h)
  }
})

test('fan and bracts animate on export, including winter shedding', () => {
  for (const [season, clip] of [
    ['Summer', 'wind'],
    ['Autumn', 'shake'],
    ['Winter', 'die'],
  ]) {
    const p = { ...preset(season), style: 'Low poly', branches: 5, shed: 100, litter: true }
    const { group, animations } = exportScene(p, false, clip)
    try {
      assert.equal(group.userData.groveform.id, sp.id)
      assert(animations[0].validate())
      const morphs = group.getObjectByName('Foliage').geometry.morphAttributes.position
      assert(morphs.some((m) => m.array.some((v) => Math.abs(v) > 0.01)))
      assert(morphs.every((m) => m.array.every(Number.isFinite)))
    } finally {
      disposePlant(group)
    }
  }
})
