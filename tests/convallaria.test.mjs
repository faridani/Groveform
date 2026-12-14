import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Color, Vector3 } from 'three'
import { byID, defaults, seasons } from '../src/catalog.js'
import { decoration, vectorStyles } from '../src/parameters.js'
import { grow, hasShedParts } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import {
  drawValleyBloom,
  drawValleyLeaf,
  valleyLeafPivot,
  valleyLeafMesh,
  valleyBloomMesh,
} from '../src/convallaria.js'
import { parseFlags, plan } from '../tools/job.mjs'

const id = 'lily-of-the-valley'
const preset = (season) => ({ ...defaults(id, season), fullness: 100 })
const spring = preset('Spring')
const summer = preset('Summer')
const stage = (model, type) => model.ornaments.filter((o) => o.stage === type)

test('each lily shoot supports a pair of leaves and one arch of separately attached flowers', () => {
  const model = grow(summer)
  const scapes = model.limbs.filter((l) => l.role === 'scape')
  assert.equal(scapes.length, summer.branches)
  assert.equal(model.blades.length, 2 * scapes.length)
  for (const { points } of scapes) {
    const stalks = model.limbs.filter((l) => l.role === 'pedicel' && points.includes(l.points[0]))
    assert(stalks.length >= 7 && stalks.length <= 10)
    assert(Math.max(...points.map((q) => q.y)) > points.at(-1).y)
    const leaves = model.limbs.filter((l) => l.role === 'branch' && l.points[0] === points[0])
    assert.equal(leaves.length, 2)
    for (const leaf of leaves) assert(model.blades.some((b) => b.base === leaf.points.at(-1)))
    let previous = 0
    for (const l of stalks) {
      const head = model.ornaments.find((h) => h.center === l.points.at(-1))
      assert(head.axis.y < 0)
      assert(Math.abs(head.axis.length() - 1) < 1e-8)
      assert(head.rank > previous && head.rank < 0.5)
      previous = head.rank
    }
  }
  assert.deepEqual(grow(summer, 0), grow(summer, 2))
  assert.notDeepEqual(grow({ ...summer, seed: 111 }).limbs, model.limbs)
})

test('buds open on the original stalks, fruit ripens and bare winter sheaths stay rooted', () => {
  const sp = byID(id)
  assert.equal(sp.latin, 'Convallaria majalis')
  assert.deepEqual(
    seasons.map((s) => decoration(sp, s)?.label),
    ['Bells & buds', 'Bells & fruit', 'Berries', undefined],
  )
  const [first, next, ripe, dry] = seasons.map((s) => grow(preset(s)))
  assert.deepEqual(first.limbs, next.limbs)
  assert.deepEqual(ripe.limbs, next.limbs)
  assert(stage(first, 'bell').length > 10)
  assert.equal(stage(first, 'bud').length, 8)
  assert.equal(stage(next, 'green').length, 8)
  assert(ripe.ornaments.length > 0 && ripe.ornaments.length < next.ornaments.length)
  assert(ripe.ornaments.every((o) => o.stage === 'ripe' && o.tint === sp.form.ripe))
  const sites = new Map(next.ornaments.map((o) => [o.rank, o]))
  for (const head of [...first.ornaments, ...ripe.ornaments]) {
    const site = sites.get(head.rank)
    assert.deepEqual(head.center, site.center)
    assert.deepEqual(head.axis, site.axis)
    if (head.stage === 'bud') assert.equal(site.stage, 'bell')
  }
  const roots = next.limbs.filter((l) => l.role === 'scape').map((l) => l.points[0])
  assert(dry.limbs.every((l) => l.role === 'stubble' && roots.some((r) => r.equals(l.points[0]))))
  assert.equal(dry.blades.length + dry.ornaments.length, 0)
  assert.equal(hasShedParts(preset('Winter')), false)
  assert.throws(() => plan({ species: id, season: 'winter', animation: 'shake' }), /foliage/)
})

test('lily CLI controls and health change the crop without separating stems or flower joints', () => {
  const flags = parseFlags([
    '--species',
    id,
    '--branches',
    '6',
    '--bloomsize',
    '150',
    '--bloom',
    '74',
    '--leafwidth',
    '138',
    '--accent',
    '#e786c6',
    '--espalier',
    '45',
    '--stembow',
    '11',
    '--lean',
    '8',
    '--spiral',
    '43',
    '--taper',
    '-27',
  ])
  const { plant } = plan({}, flags)
  assert.deepEqual(plan({ version: 1, plant }).plant, plant)
  const model = grow(plant)
  const old = grow({ ...plant, bloomsize: 100, leafwidth: 100, accent: null })
  const full = grow({ ...plant, bloom: 100 })
  assert(model.ornaments.length > 0 && model.ornaments.length < full.ornaments.length)
  const joints = new Set(model.limbs.flatMap((l) => l.points))
  for (const [i, o] of model.ornaments.entries()) {
    assert(joints.has(o.center))
    assert.equal(o.tint, plant.accent)
    assert.deepEqual(o.radii, old.ornaments[i].radii.clone().multiplyScalar(1.5))
  }
  for (const [i, b] of model.blades.entries()) {
    assert(joints.has(b.base))
    assert.deepEqual(b.side, old.blades[i].side.clone().multiplyScalar(1.38))
  }
  assert.equal(grow({ ...plant, bloom: 0 }).ornaments.length, 0)
  const healthy = grow(spring),
    sick = grow({ ...spring, health: 'Sick' })
  assert.deepEqual(healthy.limbs, sick.limbs)
  assert(sick.blades.length < healthy.blades.length && sick.ornaments.length < healthy.ornaments.length)
  assert(grow({ ...plant, maturity: 20 }).limbs.length < model.limbs.length)
})

// Check the geometry emitted for a single part, before packing it into
// the shared mesh or applying animation.
function collect(rank, pivot, emit) {
  const points = [],
    faces = []
  emit({
    get n() {
      return points.length
    },
    point(pt, u, v, c, origin, release) {
      assert.equal(release, rank)
      assert.deepEqual(origin, pivot)
      assert(Number.isFinite(pt.lengthSq() + c.r + c.g + c.b))
      assert(u >= 0 && u <= 1 && v >= 0 && v <= 1)
      points.push(pt)
    },
    face(...face) {
      faces.push(face)
    },
  })
  for (const [a, b, c] of faces) {
    const edge = points[b].clone().sub(points[a])
    assert(edge.cross(points[c].clone().sub(points[a])).lengthSq() > 0)
  }
  return { points, faces }
}

test('bell rims have six recurved lobes, one release pivot and increasing mesh resolution', () => {
  const model = grow(spring)
  const bell = stage(model, 'bell')[0]
  const { pivot } = drawValleyBloom(spring, bell)
  const leaf = model.blades[0]
  const counts = []
  for (const [poly, high] of [
    [true, false],
    [false, false],
    [false, true],
  ]) {
    const shell = collect(bell.rank, pivot, (buf) => valleyBloomMesh(buf, spring, bell, poly, high))
    const depths = shell.points.map((pt) => pt.clone().sub(bell.center).dot(bell.axis) / bell.radii.x)
    const max = Math.max(...depths)
    assert(max > 2)
    assert.equal(depths.filter((d) => Math.abs(d - max) < 1e-7).length, 6)
    const blade = collect(leaf.rank, valleyLeafPivot(leaf), (buf) =>
      valleyLeafMesh(buf, leaf, new Color(spring.color), 0.5, poly, high),
    )
    counts.push([shell.faces.length, blade.faces.length])
  }
  for (const k of [0, 1]) assert(counts[0][k] < counts[1][k] && counts[1][k] < counts[2][k])
  assert.notEqual(drawValleyLeaf(leaf, spring.color, 0), drawValleyLeaf(leaf, spring.color, 0.8))
  for (const ornament of [
    stage(model, 'bud')[0],
    stage(grow(summer), 'green')[0],
    grow(preset('Autumn')).ornaments[0],
  ]) {
    const { pivot, art } = drawValleyBloom(summer, ornament)
    assert(art.includes('data-stage="' + ornament.stage + '"'))
    collect(ornament.rank, pivot, (buf) => valleyBloomMesh(buf, summer, ornament, false, true))
  }
})

test('every vector style groups each bell or berry on the same joint as the 3D model', () => {
  for (const season of ['Spring', 'Summer', 'Autumn']) {
    const p = { ...preset(season), mode: '2D', variegation: 72 }
    const { blades, ornaments } = grow(p)
    for (const style of vectorStyles) {
      const svg = illustration({ ...p, style })
      assert.doesNotMatch(svg, /undefined|NaN|Infinity/)
      assert.equal(svg.match(/data-r=/g).length, blades.length + ornaments.length)
      assert.equal(svg.match(/data-stage=/g).length, ornaments.length)
      for (const o of ornaments) {
        const { pivot } = drawValleyBloom(p, o)
        assert(
          svg.includes(
            'data-r="' +
              o.rank.toFixed(5) +
              '" data-x="' +
              Math.round(pivot.x * 1000) +
              '" data-y="' +
              -Math.round(pivot.y * 1000) +
              '"',
          ),
        )
      }
    }
  }
})

test('a half shake drops the bells before the paired leaves in animated game exports', () => {
  const p = { ...spring, branches: 3, style: 'Low poly', litter: true, shed: 50, bounce: 38 }
  const plant = createPlant(p)
  try {
    const fall = plant.getObjectByName('Foliage').geometry.attributes.fall
    assert([...fall.array].some((r, i) => i % 4 === 3 && r > 0.5))
    for (const clip of ['wind', 'shake', 'die']) {
      const { group, animations } = exportScene(p, false, clip)
      try {
        assert(animations[0].validate())
        assert.equal(group.userData.groveform.id, id)
        const poses = group.getObjectByName('Foliage').geometry.morphAttributes.position
        assert(poses.every((pose) => pose.array.every(Number.isFinite)))
        assert(poses.some((pose) => pose.array.some((v) => Math.abs(v) > 0.001)))
        if (clip === 'wind') continue
        const last = poses.at(-1)
        assert.equal(last.count, fall.count)
        for (let i = 0; i < fall.count; i++) {
          if (clip === 'die' || fall.getW(i) < 0.5) assert(last.getY(i) < -0.001)
          else assert.equal(last.getY(i), 0)
        }
      } finally {
        disposePlant(group)
      }
    }
  } finally {
    disposePlant(plant)
  }
})
