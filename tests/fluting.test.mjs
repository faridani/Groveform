import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { defaults, clean, library } from '../src/catalog.js'
import { modelStyles, vectorStyles } from '../src/parameters.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { illustration, animateSVG } from '../src/illustration.js'
import { motionSettings } from '../src/physics.js'
import { motionUniforms } from '../src/materials.js'
import { exportScene } from '../src/export.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

test('fluting defaults to the existing profile and round-trips as a whole percentage', () => {
  const old = defaults('baobab')
  delete old.fluting
  assert.equal(clean(old).fluting, 0)
  assert.equal(illustration(old), illustration(clean(old)))
  assert.equal(schema.properties.fluting.default, 0)
  for (const value of [0, 1, 64, 100]) {
    const job = plan({}, parseFlags(['--species', 'baobab', '--fluting', String(value)]))
    assert.equal(job.plant.fluting, value)
    assert.deepEqual(plan({ version: 1, plant: job.plant }).plant, job.plant)
  }
  for (const fluting of [-1, 75.3, 101])
    assert.throws(() => plan({ species: 'oak', fluting }), /fluting/)
})

// A straight trunk isolates the profile from the roots and canopy. Compare
// matching samples across the two levels of relief, including the UV seam.
// Traveler's Tree has a green stem and needs no browser-loaded bark textures.
function trunk(style, fluting, detailed = false, id = 'traveler') {
  const points = Array.from({ length: 17 }, (_, i) => new Vector3(0, i / 16, 0))
  const model = {
    blades: [],
    sprays: [],
    ornaments: [],
    limbs: [{ role: 'trunk', points, radius: 0.082, end: 0.01 }],
  }
  const group = createPlant({ ...defaults(id), style, fluting }, null, { model, detailed })
  const { position, color } = group.getObjectByName('Wood').geometry.attributes
  disposePlant(group)
  return { position, color }
}

test('the natural trunk gains five brighter ridges that meet at the original tip', () => {
  for (const detailed of [false, true]) {
    const a = trunk('Natural', 50, detailed)
    const b = trunk('Natural', 100, detailed)
    const pitch = b.position.count / 17
    const sides = pitch - 1
    const radius = (g, i) => Math.hypot(g.position.getX(i), g.position.getZ(i))
    const delta = (i) => radius(b, i) - radius(a, i)
    let crests = 0
    for (let j = 0; j < sides; j++) {
      if (delta(j) > delta((j + 1) % sides) && delta(j) > delta((j + sides - 1) % sides)) crests++
      assert.equal(delta(16 * pitch + j), 0)
    }
    assert(delta(0) > 0.05)
    assert(delta(0) > delta(8 * pitch))
    assert(b.color.getX(0) > a.color.getX(0))
    assert.equal(crests, 5)
    assert(Math.abs(radius(b, 0) - radius(b, sides)) < 1e-7)
  }
})

test('all solid and natural styles change the wood geometry only for trees', () => {
  for (const style of modelStyles) {
    const base = trunk(style, 0).position,
      fluted = trunk(style, 100).position
    assert(fluted.count > 0 && fluted.array.every(Number.isFinite), style)
    assert(fluted.count !== base.count || fluted.array.some((x, i) => x !== base.array[i]), style)
  }
  assert.deepEqual(
    trunk('Low poly', 0, false, 'shrub').position.array,
    trunk('Low poly', 100, false, 'shrub').position.array,
  )
})

test('every tree has a fluted SVG profile and non-tree stems keep their exact drawing', () => {
  for (const { id, group } of library) {
    const p = {
      ...defaults(id),
      branches: 4,
      twist: 57,
      stembow: 12,
      health: 'Sick',
      maturity: 12,
      girth: 25,
      style: 'Illustration',
    }
    const svg = illustration({ ...p, fluting: 100 })
    assert.equal(svg !== illustration(p), group === 'Trees', id)
    assert.doesNotMatch(svg, /NaN|Infinity|undefined/)
  }
})

test('projected ridge paths move with the bent stem and reset after wind in every vector style', () => {
  for (const style of vectorStyles) {
    const p = {
      ...defaults('baobab'),
      style,
      mode: '2D',
      fluting: 100,
      wind: 94,
      windOn: true,
      branches: 4,
      crowntilt: 88,
      windtravel: 940,
      stembow: 11,
    }
    const rig = {}
    const svg = illustration(p, rig)
    const stems = svg.split('<g id="stems">')[1].split('</g>')[0]
    const original = [...stems.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1])
    const paths = original.map((d) => ({
      d,
      setAttribute(key, value) {
        this[key] = value
      },
    }))
    const crown = { style: {}, setAttribute() {} }
    const element = {
      querySelector: (k) => (k === '#stems' ? { children: paths } : crown),
      querySelectorAll: () => [],
    }
    const m = motionUniforms(),
      s = motionSettings(p)
    m.clock.value = 1.45
    m.breeze.value = 1
    animateSVG(element, m, s, rig)
    const start = rig.limbs
      .slice(
        0,
        rig.limbs.findIndex((l) => l.role === 'trunk'),
      )
      .reduce((n, l) => n + (l.radius > 0.006 ? 2 : 1), 0)
    for (let j = start; j < start + 7; j++) assert(paths[j].d !== original[j], style)
    m.breeze.value = 0
    animateSVG(element, m, s, rig)
    assert.deepEqual(
      paths.map((x) => x.d),
      original,
      style,
    )
  }
})

test('wind exports preserve the foliage, requested height and trunk motion', () => {
  const p = {
    ...defaults('baobab'),
    style: 'Low poly',
    mode: '2.5D',
    branches: 4,
    height: 6.3,
    rootreach: 33,
    windOn: true,
  }
  const plain = exportScene(p, false, 'wind')
  const tree = exportScene({ ...p, fluting: 100 }, false, 'wind')
  try {
    assert.equal(tree.group.userData.groveform.fluting, 100)
    const geometry = (scene, key) => scene.group.getObjectByName(key).geometry
    assert.deepEqual(
      geometry(tree, 'Foliage').attributes.position.array,
      geometry(plain, 'Foliage').attributes.position.array,
    )
    const wood = geometry(tree, 'Wood')
    assert(wood.attributes.position.count > geometry(plain, 'Wood').attributes.position.count)
    assert(wood.morphAttributes.position.length > 0)
    for (const target of wood.morphAttributes.position)
      assert.equal(target.count, wood.attributes.position.count)
    const box = new Box3()
    for (const mesh of tree.group.children)
      box.union(new Box3().setFromBufferAttribute(mesh.geometry.attributes.position))
    assert(Math.abs(box.max.y - p.height) < 1e-5)
    assert(tree.animations[0].validate())
  } finally {
    disposePlant(tree.group)
    disposePlant(plain.group)
  }
})
