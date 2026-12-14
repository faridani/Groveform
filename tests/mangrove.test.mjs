import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byID, defaults } from '../src/catalog.js'
import { grow } from '../src/grow.js'
import { decoration } from '../src/parameters.js'

const summer = defaults('mangrove')
const species = byID('mangrove')

function checkRoots(plant) {
  const joints = new Map()
  const feet = []
  const parents = new Set()
  for (const { role, points } of plant.limbs) {
    if (role === 'root') {
      assert(joints.has(points[0]), 'Stilt roots must connect to a supporting limb')
      parents.add(joints.get(points[0]))
      assert(points[0].y > 0)
      assert.equal(points.at(-1).y, 0)
      feet.push(points.at(-1))
    }
    for (const point of points) if (!joints.has(point)) joints.set(point, role)
  }
  assert.deepEqual(parents, new Set(['trunk', 'branch', 'root']))
  return feet
}

test('mangrove prop roots fork from elevated wood and keep their footing as the crown changes', () => {
  const original = grow(summer, 0)
  assert(original.limbs.find((l) => l.role === 'trunk').points[0].y > 0.15)
  const feet = checkRoots(original)
  assert(feet.length > summer.branches)
  for (const taper of [-100, 100]) {
    const shaped = grow({ ...summer, taper, lean: 13, droop: 25, lift: 30 }, 0)
    assert.deepEqual(checkRoots(shaped), feet)
  }
})

test('mangrove flowers give way to elongating propagules and evergreen winter foliage', () => {
  const spring = grow(defaults('mangrove', 'Spring'), 0)
  const green = grow(summer, 0)
  const ripe = grow(defaults('mangrove', 'Autumn'), 0)
  const winter = grow(defaults('mangrove', 'Winter'), 0)
  for (const plant of [spring, ripe, winter]) assert.deepEqual(plant.limbs, green.limbs)
  assert.equal(decoration(species, 'Spring').label, 'Flowers')
  assert(spring.ornaments.length > 0)
  assert.equal(spring.blades.length, 4 * spring.ornaments.length)
  assert(spring.blades.every((b) => b.part === species.form.petal))
  assert.equal(decoration(species, 'Autumn').label, 'Propagules')
  assert(green.ornaments.length > 0)
  assert.equal(green.blades.length, ripe.blades.length)
  for (const [i, blade] of green.blades.entries()) {
    const older = ripe.blades[i]
    assert.equal(blade.part, species.form.young)
    assert.equal(older.part, species.form.ripe)
    assert.equal(blade.rank, older.rank)
    assert.deepEqual(blade.base, older.base)
    assert(older.tip.y < blade.tip.y && blade.tip.y < blade.base.y)
  }
  assert.equal(winter.ornaments.length, 0)
  assert.equal(winter.blades.length, 0)
  assert(grow(defaults('mangrove', 'Winter'), 1).blades.some((b) => b.part === 'leaf'))
})

test('mangrove propagule caps and both crossed faces stay together under health and bloom changes', () => {
  const full = grow(summer, 0)
  const sick = grow({ ...summer, health: 'Sick', bloomsize: 145, accent: '#a65e13' }, 0)
  assert(sick.ornaments.length > 0 && sick.ornaments.length < full.ornaments.length)
  assert.equal(sick.blades.length, 2 * sick.ornaments.length)
  for (const cap of sick.ornaments) {
    const pair = sick.blades.filter((b) => b.rank === cap.rank)
    assert.equal(pair.length, 2)
    assert(Math.abs(pair[0].side.dot(pair[1].side)) < 1e-10)
    const original = full.blades.find((b) => b.rank === cap.rank)
    for (const b of pair) {
      assert.equal(b.part, '#a65e13')
      assert.deepEqual(b.base, cap.center)
      assert(Math.abs(b.tip.distanceTo(b.base) / original.tip.distanceTo(original.base) - 1.45) < 1e-8)
    }
  }
  const empty = grow({ ...summer, bloom: 0 }, 0)
  assert.equal(empty.ornaments.length + empty.blades.length, 0)
  assert.deepEqual(empty.limbs, full.limbs)
})
