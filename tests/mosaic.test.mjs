import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { defaults, clean, library } from '../src/catalog.js'
import { illustration, animateSVG } from '../src/illustration.js'
import { motionUniforms } from '../src/materials.js'
import { motionSettings } from '../src/physics.js'
import { parseFlags, plan, schema } from '../tools/job.mjs'

const preset = (id) => ({ ...defaults(id), style: 'Mosaic', mode: '2D' })

test('tile size is preserved in projects and CLI jobs independently of the 3D style', async () => {
  const project = clean({ ...preset('agave'), tilesize: 65 })
  const restored = plan({ version: 1, plant: project })
  assert.equal(restored.vector, 'mosaic')
  assert.equal(restored.plant.tilesize, 65)
  assert.equal(clean({ id: 'agave' }).tilesize, 100)
  assert.equal(schema.properties.tilesize.default, 100)
  assert(schema.properties.vector.enum.includes('mosaic'))
  assert(!schema.properties.style.enum.includes('mosaic'))
  const job = plan(
    {},
    parseFlags(['--species', 'spruce', '--vector', 'mosaic', '--style', 'clay', '--tilesize', '150']),
  )
  assert.equal(job.vector, 'mosaic')
  assert.equal(job.plant.style, 'Clay')
  assert.equal(job.plant.tilesize, 150)
  for (const tilesize of [49, 201, 77.5])
    assert.throws(() => plan({ species: 'maple', tilesize }), /tilesize/)
  const sample = plan(
    JSON.parse(await readFile(new URL('../Examples/mosaic.json', import.meta.url), 'utf8')),
  )
  assert.equal(sample.vector, 'mosaic')
  assert.equal(sample.plant.style, 'Cartoon')
  assert.equal(sample.animation, 'wind')
  assert.equal(sample.plant.season, 'Autumn')
})

test('every Mosaic SVG resolves the colors of its bark, flowers and fruit locally', () => {
  for (const { id } of library) {
    const svg = illustration(preset(id))
    assert.match(svg, /<g id="mosaic"/, id)
    assert.doesNotMatch(svg, /undefined|NaN|Infinity|<image|<script|<filter|href=/, id)
    for (const [, r, g, b] of svg.matchAll(/rgb\((\d+),(\d+),(\d+)\)/g))
      assert(Math.max(r, g, b) <= 255, id)
    const patterns = [...svg.matchAll(/<pattern id="(stone-\d+)"/g)].map((m) => m[1])
    const refs = [...svg.matchAll(/url\(#([^)]*)\)/g)].map((m) => m[1])
    assert(patterns.length && patterns.length === new Set(patterns).size, id)
    assert.deepEqual(new Set(refs), new Set(patterns), id)
    assert(svg.length < 3000000, id)
  }
})

test('smaller tiles add fitted cuts without changing wind joints or shedding ranks', () => {
  const cuts = (svg) =>
    [...svg.matchAll(/<path d="([^"]+)" fill="rgb\(/g)].reduce(
      (n, m) => n + m[1].split('M').length - 1,
      0,
    )
  const joints = (svg) => svg.match(/data-r="[^"]+" data-x="[^"]+" data-y="[^"]+" data-j="\d+"/g)
  for (const id of ['maple', 'willow', 'spruce', 'agave', 'sunflower', 'frangipani']) {
    const p = { ...preset(id), stembow: -18, gradient: 57, spiral: 42 }
    const a = {},
      b = {}
    const fine = illustration({ ...p, tilesize: 50 }, a)
    const large = illustration({ ...p, tilesize: 200 }, b)
    assert(cuts(fine) > cuts(large), id)
    assert.equal(joints(fine).length, a.layers.length, id)
    assert.deepEqual(joints(fine), joints(large), id)
    assert.deepEqual(a, b, id)
    assert.match(fine, /scale\(0.5\)/)
    assert.match(large, /scale\(2\)/)
    const plain = illustration({ ...p, style: 'Illustration' })
    assert.equal(plain, illustration({ ...p, style: 'Illustration', tilesize: 60 }))
    assert.doesNotMatch(plain, /stone-|id="mosaic"/)
  }
})

test('glazes remain deterministic and follow health, season and variegation', () => {
  const p = preset('maple')
  const original = illustration(p)
  assert(original === illustration(p))
  for (const change of [{ seed: 110 }, { color: '#2255ee' }, { health: 'Sick' }, { variegation: 85 }]) {
    assert(original !== illustration({ ...p, ...change }))
  }
  const winter = illustration({ ...p, season: 'Winter' })
  assert.doesNotMatch(winter, /data-r=/)
  assert.match(winter, /url\(#stone-/)
})

test('wind moves the fitted leaf as one layer and die hides the complete piece', () => {
  const p = { ...preset('agave'), windOn: true, windload: 90, wind: 85, flutter: 0 }
  const rig = {}
  const svg = illustration(p, rig)
  const attr = function (key, value) {
    this[key] = value
  }
  const paths = svg
    .split('<g id="stems">')[1]
    .split('</g>')[0]
    .match(/<path /g)
  const stems = paths.map(() => ({ setAttribute: attr }))
  const leaves = [
    ...svg.matchAll(/data-r="([^"]+)" data-x="([^"]+)" data-y="([^"]+)" data-j="(\d+)"/g),
  ].map(([, r, x, y, j]) => ({
    dataset: { r, x, y, j },
    setAttribute: attr,
    removeAttribute(key) {
      delete this[key]
    },
  }))
  const element = {
    querySelector: (id) => (id === '#stems' ? { children: stems } : { style: {}, setAttribute: attr }),
    querySelectorAll: () => leaves,
  }
  const m = motionUniforms()
  const s = motionSettings(p)
  m.breeze.value = s.wind
  animateSVG(element, m, s, rig)
  assert(stems.every((stem) => stem.d && !stem.d.includes('NaN')))
  assert(leaves.some((l) => l.transform.startsWith('matrix(')))
  m.loss.value = 1
  m.lifetime.value = 100
  animateSVG(element, m, s, rig)
  assert(leaves.every((l) => l.display === 'none'))
})
