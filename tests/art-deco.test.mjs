import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Vector3 } from 'three'
import { defaults, clean, library } from '../src/catalog.js'
import { illustration, animateSVG } from '../src/illustration.js'
import { artDeco } from '../src/art-deco.js'
import { motionUniforms } from '../src/materials.js'
import { motionSettings } from '../src/physics.js'
import { parseFlags, plan, schema } from '../tools/job.mjs'

const plant = (id, fanrays = 7) => ({ ...defaults(id), mode: '2D', style: 'Art Deco', fanrays })
const paths = (svg) => Array.from(svg.matchAll(/<path d="([^"]+)"/g), (match) => match[1])

test('Art Deco survives project loading and pairs with an independent CLI model style', () => {
  assert.equal(clean({ id: 'ginkgo' }).fanrays, 7)
  const saved = clean(plant('maple', 11))
  assert.equal(saved.style, 'Art Deco')
  const job = plan({ version: 1, plant: saved })
  assert.equal(job.vector, 'art-deco')
  assert.equal(job.plant.fanrays, 11)
  assert.equal(schema.properties.fanrays.default, 7)
  assert(schema.properties.vector.enum.includes('art-deco'))
  assert(!schema.properties.style.enum.includes('art-deco'))
  const sample = JSON.parse(readFileSync(new URL('../Examples/art-deco.json', import.meta.url), 'utf8'))
  const example = plan(sample)
  assert.equal(example.plant.style, 'Stained glass')
  assert.equal(example.animation, 'wind')
  assert.equal(example.plant.fanrays, 8)
  const override = plan(sample, parseFlags(['--vector', 'art-deco', '--fanrays', '3']))
  assert.deepEqual(override.plant, { ...example.plant, fanrays: 3 })
  for (const value of ['2', '13.1', '4.5', '14'])
    assert.throws(() => parseFlags(['--fanrays', value]), /fanrays/)
})

test('every species exports independent SVG paths and resolved local colors at maximum detail', () => {
  for (const { id } of library) {
    const svg = illustration(plant(id, 13))
    assert.match(svg, /<g id="art-deco" data-rays="13"/, id)
    assert.doesNotMatch(svg, /NaN|Infinity|undefined|<image|href=|<script|<filter/, id)
    const defs = Array.from(svg.matchAll(/<(?:linearGradient|pattern) id="([^"]+)"/g), (m) => m[1])
    assert.equal(defs.length, new Set(defs).size, id)
    assert.deepEqual(new Set(Array.from(svg.matchAll(/url\(#(.*?)\)/g), (m) => m[1])), new Set(defs), id)
    assert(svg.length < 3000000, id)
  }
})

test('each ray gets its own scallop, divider and gold lozenge in a shared fan frame', () => {
  for (const fanrays of [3, 6, 7, 13]) {
    const deco = artDeco({ fanrays })
    const fan = (willow, needles) =>
      deco.canopy(17, -420, 170, 135, 0, '#cc8833', '#986215', willow, needles)
    const a = fan(false, false)
    const [edge, , outline, border, foil, spokes, band, gems] = paths(a)
    assert.equal(edge, outline)
    assert.equal(border, foil)
    for (const d of [edge, border, band]) assert.equal(d.split('Q').length - 1, fanrays)
    assert.equal(spokes.split('M0,0L').length - 1, fanrays - 1)
    assert.equal(gems.split('Z').length - 1, fanrays)
    assert.match(a, /translate\(17 -420\) rotate\(0\)/)
    assert.match(fan(true, false), /translate\(17 -420\) rotate\(180\)/)
    const tier = paths(fan(false, true))[0]
    assert(!tier.includes('Q'))
    assert.equal(tier.split('L').length - 1, fanrays * 2 + 1)
  }
})

test('leaf chevrons span the curved midrib and stop at the inset, independent of ray count', () => {
  const base = new Vector3(),
    mid = new Vector3(0.2, 0.5, 0),
    tip = new Vector3(0, 1, 0)
  const left = new Vector3(0.3, 0.5, 0)
  const leaf = (fanrays) => paths(artDeco({ fanrays }).blade(base, mid, tip, left, 0.82, '#45be70', 0))
  const [outline, , rim, inset, stripes, vein] = leaf(7)
  assert.equal(outline, rim)
  assert.equal(inset, 'M0,0Q284,-500 0,-1000Q116,-500 0,0Z')
  assert.equal(vein, 'M0,0Q200,-500 0,-1000')
  for (const n of [3, 7, 12]) {
    const d = leaf(n)
    assert.equal(d[0], outline)
    assert.equal(d[5], vein)
    const bars = d[4].slice(1).split('M')
    assert.equal(bars.length, n)
    for (const bar of bars) {
      const [a, b, c] = bar.split('L').map((p) => p.split(',').map(Number))
      assert.equal(a[1], c[1])
      assert(a[1] < b[1] && a[0] > c[0])
      const t = -b[1] / 1000
      assert(Math.abs(b[0] - 400 * t * (1 - t)) < 1)
    }
  }
  assert.equal(stripes, leaf(7)[4])
})

test('fine leaflets get paired gold ticks without adding extra animation layers', () => {
  for (const id of ['palm', 'grass', 'lavender', 'bamboo']) {
    const coarse = illustration(plant(id, 3))
    const fine = illustration(plant(id, 13))
    const marks = (svg) => [
      ...svg.matchAll(/<path d="([^"]+)" pathLength="(\d+)"[^>]*stroke-dasharray=/g),
    ]
    const a = marks(coarse),
      b = marks(fine)
    assert(a.length > 0, id)
    assert.deepEqual(
      a.map((m) => m[1]),
      b.map((m) => m[1]),
      id,
    )
    assert(a.every((m) => m[2] === '6') && b.every((m) => m[2] === '26'), id)
  }
})

test('changing rays leaves joints and fall ranks intact through gusts and shedding', () => {
  const groups = (s) => s.match(/data-r="[^"]+" data-x="[^"]+" data-y="[^"]+" data-j="\d+"/g)
  for (const id of ['spruce', 'willow', 'echeveria', 'maple', 'lotus', 'poppy', 'rose']) {
    const p = {
      ...plant(id),
      windOn: true,
      wind: 80,
      crowntilt: 72,
      windtravel: 530,
      windcarry: 1.4,
      litter: true,
    }
    const a = {},
      b = {}
    const art = illustration(p, a)
    const fine = illustration({ ...p, fanrays: 13 }, b)
    assert.deepEqual(groups(fine), groups(art), id)
    assert.deepEqual(a, b, id)
    const plain = { ...p, style: 'Illustration' }
    assert(illustration(plain) === illustration({ ...plain, fanrays: 3 }), id)
    const m = motionUniforms(),
      s = motionSettings(p, p.height, 'shake')
    const node = () => ({
      style: {},
      setAttribute(k, v) {
        this[k] = v
      },
      removeAttribute(k) {
        delete this[k]
      },
    })
    const stems = paths(art.split('<g id="stems">')[1].split('</g>')[0]).map(node)
    const leaves = groups(art).map((str) => ({
      ...node(),
      dataset: Object.fromEntries(Array.from(str.matchAll(/data-(\w)="([^"]+)"/g), (z) => [z[1], z[2]])),
    }))
    const svg = {
      querySelector: (k) => (k === '#stems' ? { children: stems } : node()),
      querySelectorAll: () => leaves,
    }
    m.breeze.value = s.wind
    animateSVG(svg, m, s, a)
    assert.equal(leaves.length, a.layers.length, id)
    assert(
      stems.every((path) => path.d && !path.d.includes('NaN')),
      id,
    )
    assert(
      leaves.every((l) => l.transform && !l.transform.includes('NaN')),
      id,
    )
    m.lifetime.value = 150
    m.loss.value = 1
    animateSVG(svg, m, s, a)
    assert(
      leaves.every((l) => l.transform.includes('scale(0.5 ') && !l.display),
      id,
    )
  }
})

test('season, health and leaf markings remain visible on the Art Deco plant', () => {
  const p = plant('ginkgo')
  const svg = illustration(p)
  assert(svg === illustration(p))
  for (const patch of [{ color: '#842baf' }, { variegation: 94 }, { health: 'Sick' }, { seed: 786 }])
    assert(svg !== illustration({ ...p, ...patch }))
  const bare = illustration({ ...p, season: 'Winter' })
  assert.doesNotMatch(bare, /data-r=/)
  assert.match(bare, /url\(#inlay-/)
  assert.doesNotMatch(bare, /deco-gold/)
})
