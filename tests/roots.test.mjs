import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three'
import { defaults, clean, library } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const roots = (tree) => tree.limbs.filter((l) => l.role === 'root')
const above = (tree) => tree.limbs.filter((l) => l.role !== 'root')
const reach = (pt) => Math.hypot(pt.x, pt.z)
const radius = (tree) => Math.max(...roots(tree).flatMap((l) => l.points.map(reach)))
const near = (x, y, eps = 1e-8) => assert(Math.abs(x - y) < eps, x + ' differs from ' + y)

test('Root reach is opt-in, preserved on import, and accepts only whole percentages', () => {
  const old = defaults('oak')
  delete old.rootreach
  assert.equal(clean(old).rootreach, 0)
  assert.deepEqual(grow(old, 0), grow(clean(old), 0))
  assert.equal(schema.properties.rootreach.default, 0)
  for (const value of [0, 1, 55, 100]) {
    const job = plan({}, parseFlags(['--species', 'oak', '--rootreach', String(value)]))
    assert.equal(job.plant.rootreach, value)
    assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  }
  for (const rootreach of [-1, 15.75, 101])
    assert.throws(() => plan({ species: 'oak', rootreach }), /rootreach/)
})

test('only trees extend roots and the canopy, fruit and flower coordinates stay fixed', () => {
  for (const { id, group } of library) {
    const p = defaults(id)
    const before = grow(p, 0)
    const after = grow({ ...p, rootreach: 100 }, 0)
    if (group !== 'Trees') {
      assert.equal(after.roots, undefined, id)
      assert.equal(roots(after).length, 0, id)
      assert.deepEqual(after, before, id)
      continue
    }
    assert.deepEqual(above(before), above(after), id)
    for (const key of ['sprays', 'blades', 'ornaments']) assert.deepEqual(after[key], before[key], id)
    const half = grow({ ...p, rootreach: 50 }, 0)
    assert(radius(after) > radius(half) && radius(half) > radius(before), id)
    assert.equal(after.roots.paths, 2 * roots(before).length, id)
    near(after.roots.radius, radius(after))
    const paths = roots(after)
    for (const [i, l] of paths.entries()) {
      assert(l.radius > l.end && l.end > 0, id)
      for (const point of l.points) assert(Number.isFinite(point.length()) && point.y >= 0, id)
      assert.equal(l.points.at(-1).y, 0, id)
      if (i >= paths.length / 2) {
        const parent = paths[i - paths.length / 2]
        assert.equal(l.points[0], parent.points.at(id === 'mangrove' ? -1 : 18), id)
      }
    }
  }
})

test('ground roots keep their trunk collars and headings, with identical paths across detail levels', () => {
  for (const id of ['oak', 'baobab', 'birch', 'palm', 'lemon']) {
    const p = {
      ...defaults(id),
      lean: 12,
      stembow: 23,
      taper: 80,
      espalier: 60,
      health: 'Sick',
      branches: 4,
    }
    const normal = roots(grow(p, 0))
    const extended = { ...p, rootreach: 75 }
    const paths = roots(grow(extended, 0))
    for (const [i, l] of normal.entries()) {
      for (const j of [0, 1, 2]) assert.deepEqual(l.points[j], paths[i].points[j * 3])
      const a = l.points.at(-1),
        b = paths[i].points.at(-1)
      near(a.x * b.z - b.x * a.z, 0)
      assert(reach(b) > reach(a))
    }
    for (const detail of [1, 2]) assert.deepEqual(roots(grow(extended, detail)), paths, id)
  }
})

test('mangrove runners share the exact feet of the elevated prop roots without moving the arches', () => {
  const p = {
    ...defaults('mangrove', 'Autumn'),
    espalier: 70,
    spiral: 90,
    lean: -18,
    stembow: 24,
    branches: 6,
  }
  const props = roots(grow(p, 0))
  const paths = roots(grow({ ...p, rootreach: 92 }, 0))
  assert.deepEqual(paths.slice(0, props.length), props)
  for (const [i, l] of paths.slice(props.length).entries()) {
    assert.equal(l.points[0], paths[i].points.at(-1))
    assert.equal(l.points[0].y, 0)
    assert(l.points.some((point) => point.y > 0))
    assert(reach(l.points.at(-1)) > reach(l.points[0]))
  }
})

test('the vector rig adds rooted paths without changing shedding groups or clipping narrow trees', () => {
  for (const id of ['cypress', 'oak', 'mangrove']) {
    const p = { ...defaults(id), style: 'Illustration', mode: '2D', width: 0.24 }
    const standard = illustration(p, {})
    const rig = {}
    const extended = illustration({ ...p, rootreach: 100 }, rig)
    assert(extended !== standard)
    assert.doesNotMatch(extended, /undefined|Infinity|NaN/)
    const width = Number(extended.match(/width="(\d+)"/)[1])
    const paths = roots(rig)
    assert.equal(rig.roots.paths, paths.length)
    assert(paths.every((l) => l.points.every((pt) => Math.abs(pt.x) * 1000 < width / 2)))
    const groups = (svg) => svg.match(/data-r="[^"]+" data-x="[^"]+" data-y="[^"]+" data-j="\d+"/g)
    assert.deepEqual(groups(extended), groups(standard))
  }
})

test('animated game meshes include the roots and report their radius at the chosen height', () => {
  for (const [style, clip] of [
    ['Low poly', 'shake'],
    ['Cubism', 'die'],
    ['Origami', 'wind'],
  ]) {
    const p = { ...defaults('oak'), style, mode: '2.5D', branches: 4, height: 5.75, rootreach: 100 }
    const extended = exportScene(p, false, clip)
    const plain = exportScene({ ...p, rootreach: 0 }, false, 'static')
    try {
      const data = extended.group.userData
      assert.equal(data.roots.paths, 20)
      near(data.roots.radiusMeters, (radius(grow(p, 0)) * p.height) / data.heightUnit)
      assert.equal(plain.group.userData.roots, undefined)
      assert.equal(data.groveform.rootreach, 100)
      const positions = (scene, name) => scene.group.getObjectByName(name).geometry.attributes.position
      assert(positions(extended, 'Wood').count > positions(plain, 'Wood').count)
      assert.deepEqual(positions(extended, 'Foliage').array, positions(plain, 'Foliage').array)
      const bounds = new Box3()
      for (const mesh of extended.group.children)
        bounds.union(new Box3().setFromBufferAttribute(mesh.geometry.attributes.position))
      near(bounds.max.y, p.height, 1e-5)
      assert(extended.animations[0].validate())
    } finally {
      disposePlant(extended.group)
      disposePlant(plain.group)
    }
  }
})
