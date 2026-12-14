import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Color, Vector3 } from 'three'
import { byID, defaults, seasons } from '../src/catalog.js'
import { decoration, vectorStyles } from '../src/parameters.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { drawHollyCrop, drawHollyLeaf, hollyCropMesh, hollyLeafMesh } from '../src/holly.js'
import { parseFlags, plan } from '../tools/job.mjs'

const sp = byID('holly')
const preset = (season) => ({ ...defaults(sp.id, season), fullness: 100 })
const winter = preset('Winter')

test('holly keeps its tapered boughs and ripens fruit on the spring flower sites', () => {
  const tree = grow(winter)
  const trunk = tree.limbs.find((l) => l.role === 'trunk')
  const boughs = tree.limbs.filter((l) => l.role === 'branch' && trunk.points.includes(l.points[0]))
  assert.equal(boughs.length, winter.branches)
  assert.equal(tree.limbs.filter((l) => l.role === 'root').length, 10)
  const reach = ({ points }) => points[0].distanceTo(points.at(-1))
  assert(reach(boughs[0]) > 2 * reach(boughs.at(-1)))
  assert.equal(tree.blades.length, winter.branches * 4 * 8 + 7)
  assert.equal(tree.ornaments.length, winter.branches * 4 * 3)
  assert.equal(new Set(tree.ornaments.map((bud) => bud.center)).size, winter.branches * 4)
  assert.deepEqual(grow(winter, 0), grow(winter, 2))
  assert.notDeepEqual(grow({ ...winter, seed: 1 }).limbs, tree.limbs)
  const sites = new Map(tree.ornaments.map((bud) => [bud.rank, bud]))
  assert.equal(sites.size, tree.ornaments.length)
  assert.deepEqual(
    seasons.map((s) => decoration(sp, s).label),
    ['Flowers', 'Berries', 'Berries', 'Berries'],
  )
  assert.equal(new Set(seasons.map((s) => decoration(sp, s).color)).size, 4)
  for (const season of seasons) {
    const model = grow(preset(season))
    assert.deepEqual(model.limbs, tree.limbs)
    if (season !== 'Spring') assert.deepEqual(model.blades, tree.blades)
    assert(model.ornaments.length > 100)
    for (const bud of model.ornaments) {
      assert.equal(bud.tint, decoration(sp, season).color)
      assert.deepEqual(bud.center, sites.get(bud.rank).center)
      assert.deepEqual(bud.axis, sites.get(bud.rank).axis)
      assert(Math.abs(bud.axis.length() - 1) < 1e-8)
      assert(bud.rank < 0.4)
    }
    assert(model.blades.every((b) => b.rank > 0.4))
  }
})

test('CLI holly projects keep fruit and foliage attached after training, thinning and stress', () => {
  const { plant } = plan(
    { version: 1, plant: winter },
    parseFlags([
      '--branches',
      '11',
      '--bloomsize',
      '135',
      '--accent',
      '#fe8181',
      '--bloom',
      '76',
      '--leafwidth',
      '120',
      '--espalier',
      '70',
      '--stembow',
      '9',
      '--spiral',
      '48',
      '--lean',
      '14',
    ]),
  )
  assert.deepEqual(plan({ version: 1, plant }).plant, plant)
  const model = grow(plant)
  const original = grow({ ...plant, leafwidth: 100, bloomsize: 100, accent: null })
  assert(model.ornaments.length > 0 && model.ornaments.length < 11 * 12)
  const nodes = new Set(model.limbs.flatMap((l) => l.points))
  for (const [i, b] of model.blades.entries()) {
    assert(nodes.has(b.base))
    assert.deepEqual(b.side, original.blades[i].side.clone().multiplyScalar(1.2))
  }
  for (const [i, bud] of model.ornaments.entries()) {
    assert(nodes.has(bud.center))
    assert.equal(bud.tint, plant.accent)
    assert.deepEqual(bud.radii, original.ornaments[i].radii.clone().multiplyScalar(1.35))
  }
  const bare = grow({ ...plant, bloom: 0 })
  assert.equal(bare.ornaments.length, 0)
  assert.deepEqual(bare.blades, model.blades)
  const sick = grow({ ...plant, health: 'Sick' })
  assert(sick.blades.length < model.blades.length && sick.ornaments.length < model.ornaments.length)
  assert.deepEqual(sick.limbs, model.limbs)
  assert(grow({ ...plant, maturity: 30 }).limbs.length < model.limbs.length)
})

function checkMesh(rank, pivot, build) {
  const points = [],
    faces = []
  build({
    get n() {
      return points.length
    },
    point(pt, u, v, c, origin, release) {
      assert(Number.isFinite(pt.lengthSq() + c.r + c.b + c.g))
      assert(0 <= u && u <= 1 && 0 <= v && v <= 1)
      assert.equal(release, rank)
      assert.deepEqual(origin, pivot)
      points.push(pt)
    },
    face(...indices) {
      faces.push(indices)
    },
  })
  for (const [i, j, k] of faces) {
    const a = new Vector3().subVectors(points[j], points[i])
    const b = new Vector3().subVectors(points[k], points[i])
    assert(a.cross(b).lengthSq() > 0)
  }
  return faces.length
}

test('spines, blossom lobes and stalked fruit retain one pivot each in SVG and 3D', () => {
  for (const season of ['Spring', 'Winter']) {
    const p = { ...preset(season), branches: 3, variegation: 81 }
    const { blades, ornaments } = grow(p)
    const leaf = blades[0],
      bud = ornaments[0]
    const mid = leaf.base.clone().lerp(leaf.tip, 0.5)
    mid.y += leaf.bow
    const { pivot, art } = drawHollyCrop(p, bud)
    assert.equal(art.match(/<circle/g).length, season === 'Spring' ? 5 : 4)
    const green = drawHollyLeaf(leaf, p.color, 0)
    assert.notEqual(drawHollyLeaf(leaf, p.color, 0.8), green)
    assert(green.match(/L/g).length > 34)
    const counts = [
      [true, false],
      [false, false],
      [false, true],
    ].map(([poly, detail]) => [
      checkMesh(leaf.rank, mid, (buf) => hollyLeafMesh(buf, leaf, new Color(p.color), 0, poly, detail)),
      checkMesh(bud.rank, pivot, (buf) => hollyCropMesh(buf, p, bud, poly, detail)),
    ])
    for (const k of [0, 1])
      assert(counts[0][k] > 0 && counts[0][k] < counts[1][k] && counts[1][k] < counts[2][k])
    for (const style of vectorStyles) {
      const svg = illustration({ ...p, mode: '2D', style })
      assert.doesNotMatch(svg, /undefined|NaN|Infinity/)
      assert.equal(svg.match(/data-r=/g).length, blades.length + ornaments.length)
      assert(
        svg.includes(
          'data-r="' +
            bud.rank.toFixed(5) +
            '" data-x="' +
            Math.round(1000 * pivot.x) +
            '" data-y="' +
            Math.round(-1000 * pivot.y) +
            '"',
        ),
      )
    }
  }
})

test('oversized holly leaves and berries stay in the illustration frame', () => {
  const svg = illustration({
    ...winter,
    size: 175,
    leafwidth: 175,
    bloomsize: 175,
    width: 1.2,
    mode: '2D',
    style: 'Illustration',
  })
  const [x, y, w, h] = svg
    .match(/viewBox="([^"]+)"/)[1]
    .split(' ')
    .map(Number)
  function inside(u, v, r = 0) {
    assert(u - r >= x && u + r <= x + w)
    assert(v - r >= y && v + r <= y + h)
  }
  for (const [, u, v] of svg.matchAll(/[ML](-?\d+),(-?\d+)/g)) inside(+u, +v)
  for (const [, u, v, r] of svg.matchAll(/<circle cx="(-?\d+)" cy="(-?\d+)" r="(\d+)"/g))
    inside(+u, +v, +r)
})

test('winter Shake at 40 percent drops every berry and preserves all leaves in the exported clip', () => {
  const p = { ...winter, style: 'Low poly', branches: 3, litter: true, shed: 40, bounce: 38 }
  const plant = createPlant(p)
  const fall = plant.getObjectByName('Foliage').geometry.attributes.fall
  try {
    for (const clip of ['shake', 'die', 'wind']) {
      const { group, animations } = exportScene(p, false, clip)
      try {
        assert(animations[0].validate())
        const mesh = group.getObjectByName('Foliage')
        const poses = mesh.geometry.morphAttributes.position
        assert(poses.every((pose) => pose.array.every(Number.isFinite)))
        assert(poses.some((pose) => pose.array.some((v) => Math.abs(v) > 0.01)))
        if (clip === 'wind') continue
        const final = poses.at(-1)
        assert.equal(final.count, fall.count)
        for (let i = 0; i < fall.count; i++) {
          if (clip === 'die' || fall.getW(i) < 0.4) assert(final.getY(i) < -0.01)
          else assert.equal(final.getY(i), 0)
        }
      } finally {
        disposePlant(group)
      }
    }
  } finally {
    disposePlant(plant)
  }
})
