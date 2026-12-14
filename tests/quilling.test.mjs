import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Vector3 } from 'three'
import { defaults, clean, library } from '../src/catalog.js'
import { illustration, animateSVG } from '../src/illustration.js'
import { quilling } from '../src/quilling.js'
import { motionUniforms } from '../src/materials.js'
import { motionSettings, windBend } from '../src/physics.js'
import { parseFlags, plan, schema } from '../tools/job.mjs'

const plant = (id, coilspacing = 100) => ({
  ...defaults(id),
  mode: '2D',
  style: 'Quilling',
  coilspacing,
})

test('Quilling is an optional vector pass in jobs and a saved 2D style in the editor', async () => {
  const project = clean(plant('willow', 135))
  assert.equal(project.style, 'Quilling')
  const job = plan({ version: 1, plant: project })
  assert.equal(job.vector, 'quilling')
  assert.equal(job.plant.coilspacing, 135)
  assert.equal(clean({ id: 'willow' }).coilspacing, 100)
  assert.equal(schema.properties.coilspacing.default, 100)
  assert(schema.properties.vector.enum.includes('quilling'))
  assert(!schema.properties.style.enum.includes('quilling'))
  const sample = JSON.parse(
    await readFile(new URL('../Examples/quilling.json', import.meta.url), 'utf8'),
  )
  const paired = plan(sample)
  const override = plan(sample, parseFlags(['--coilspacing', '65']))
  assert.equal(paired.vector, 'quilling')
  assert.equal(paired.plant.style, 'Origami')
  assert.equal(paired.animation, 'wind')
  assert.equal(override.plant.coilspacing, 65)
  assert.deepEqual({ ...paired.plant, coilspacing: 65 }, override.plant)
  for (const value of ['49', '200.1', '51.5', '201'])
    assert.throws(() => parseFlags(['--coilspacing', value]), /coilspacing/)
})

test('across the library every paper cutout has self-contained shading and editable paths', () => {
  for (const { id } of library) {
    const svg = illustration(plant(id))
    assert.match(svg, /<g id="quilling"/, id)
    assert.doesNotMatch(svg, /undefined|NaN|Infinity|<image|<script|href=|<filter/, id)
    const ids = [...svg.matchAll(/\bid="(coil-light|scroll-\d+)"/g)].map((m) => m[1])
    assert.equal(ids.length, new Set(ids).size, id)
    assert.deepEqual(new Set([...svg.matchAll(/url\(#([^)]*)\)/g)].map((m) => m[1])), new Set(ids), id)
    assert(svg.length < 3000000, id)
  }
})

test('a tighter roll adds tangent half-turns, with the same outline and center', () => {
  function coil(coilspacing) {
    const q = quilling({ coilspacing })
    const group = q.canopy(22, -500, 170, 150, 0.21, '#74cb85', '#588a4d', false, false)
    const d = [...group.matchAll(/<path d="([^"]+)" stroke="#211535"/g)].at(-1)[1]
    const [rim, ...arcs] = d.split('A')
    let x = Number(rim.match(/ZM(-?\d+) 0/)[1])
    for (const arc of arcs) {
      const [rx, ry, , large, sweep, end, y] = arc.split(' ').map(Number)
      assert(rx > 0 && ry > 0)
      assert.equal(large, 0)
      assert.equal(sweep, 1)
      assert.equal(y, 0)
      assert.equal(2 * rx, Math.abs(end - x))
      assert(Math.abs(end) < Math.abs(x))
      x = end
    }
    assert.equal(x, 0)
    return { rim, count: arcs.length }
  }
  const tight = coil(50),
    open = coil(200)
  assert.equal(tight.rim, open.rim)
  assert(tight.count > open.count)
})

test('the strip folds back along the bowed midrib and ends halfway up the leaf', () => {
  const base = new Vector3(0, 0, 0),
    tip = new Vector3(0, 1, 0)
  const mid = new Vector3(0.22, 0.4, 0),
    left = new Vector3(0.35, 0.4, 0)
  function folded(spacing) {
    const piece = quilling({ coilspacing: spacing }).blade(base, mid, tip, left, 0.61, '#2b7d45', 0.7)
    return piece.match(/<path d="([^"]+)" stroke="#211535"/)[1]
  }
  const fine = folded(50),
    loose = folded(200)
  assert.equal(fine.split('Z')[0], loose.split('Z')[0])
  assert(fine.split('Q').length > loose.split('Q').length)
  for (const d of [fine, loose]) {
    const turns = [...d.split('Z')[1].matchAll(/Q[^ ]+ (-?\d+),(-?\d+)/g)]
    for (const [i, [, x, y]] of turns.entries()) {
      const t = 0.5 + 0.5 * (i % 2 ? -1 : 1) * (1 - (i + 1) / turns.length)
      // Coordinates are rounded to the nearest SVG unit. At a half-unit
      // boundary, algebraically equivalent forms can round opposite ways.
      assert(Math.abs(+x - 2 * t * (1 - t) * 220) <= 0.5000001)
      assert(Math.abs(+y + 2 * t * (1 - t) * 400 + 1000 * t * t) <= 0.5000001)
    }
    assert(d.endsWith('110,-450'))
  }
})

test('spacing preserves the growth rig, seasonal color changes and natural shedding groups', () => {
  const groups = (svg) => svg.match(/data-r="[^"]+" data-x="[^"]+" data-y="[^"]+" data-j="\d+"/g)
  for (const id of ['willow', 'spruce', 'maple', 'agave', 'poppy', 'rose']) {
    const a = {},
      b = {}
    const p = plant(id)
    const tight = illustration({ ...p, coilspacing: 50 }, a)
    const open = illustration({ ...p, coilspacing: 200 }, b)
    assert.deepEqual(groups(tight), groups(open), id)
    assert.equal(groups(tight).length, a.layers.length, id)
    assert.deepEqual(a, b, id)
    assert(tight !== open, id)
    const plain = { ...p, style: 'Illustration' }
    assert(illustration(plain) === illustration({ ...plain, coilspacing: 60 }), id)
  }
  const p = plant('maple')
  const art = illustration(p)
  assert(art === illustration(p))
  for (const change of [{ health: 'Sick' }, { variegation: 98 }, { color: '#9870ad' }, { seed: 31 }])
    assert(art !== illustration({ ...p, ...change }))
  const winter = illustration({ ...p, season: 'Winter' })
  assert.doesNotMatch(winter, /data-r=/)
  assert.match(winter, /url\(#scroll-/)
})

test('rolled willow clusters travel as one piece with the stem and settle together after Shake', () => {
  const p = {
    ...plant('willow'),
    windOn: true,
    wind: 80,
    windload: 90,
    flutter: 0,
    direction: 0,
    litter: true,
    rebounds: 3,
    bounce: 95,
  }
  const rig = {}
  const svg = illustration(p, rig)
  const node = () => ({
    setAttribute(k, v) {
      this[k] = v
    },
    removeAttribute(k) {
      delete this[k]
    },
  })
  const stems = svg
    .split('<g id="stems">')[1]
    .split('</g>')[0]
    .match(/<path /g)
    .map(node)
  const curls = [
    ...svg.matchAll(/data-r="([^"]+)" data-x="([^"]+)" data-y="([^"]+)" data-j="(\d+)"/g),
  ].map(([, r, x, y, j]) => ({ ...node(), dataset: { r, x, y, j } }))
  const element = {
    querySelector: (selector) =>
      selector === '#stems' ? { children: stems } : { ...node(), style: {} },
    querySelectorAll: () => curls,
  }
  const m = motionUniforms(),
    s = motionSettings(p, p.height, 'shake')
  m.breeze.value = s.wind
  animateSVG(element, m, s, rig)
  assert(stems.every((stem) => stem.d && !stem.d.includes('NaN')))
  // Each willow spray has a single pivot. Only blades with a separate
  // tip use a shear matrix.
  assert.equal(curls.length, rig.layers.length)
  for (const curl of curls) {
    const { base } = rig.layers[+curl.dataset.j]
    const offset = 1000 * windBend(s, base.y).x
    assert.equal(curl.transform, 'translate(' + offset + ',0)')
  }
  m.loss.value = 1
  m.lifetime.value = 100
  animateSVG(element, m, s, rig)
  assert(curls.every((c) => c.transform.includes('scale(0.5 ') && !c.display))
})
