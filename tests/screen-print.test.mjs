import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean } from '../src/catalog.js'
import { illustration } from '../src/illustration.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const print = (id) => ({ ...defaults(id), mode: '2D', style: 'Screen print' })

test('screen print reopens as an SVG style and can accompany a separate CLI mesh', () => {
  const p = clean(print('lotus'))
  assert.equal(p.style, 'Screen print')
  assert.equal(plan({ version: 1, plant: p }).vector, 'screen-print')
  assert(schema.properties.vector.enum.includes('screen-print'))
  const job = plan(
    {},
    parseFlags(['--species', 'lotus', '--vector', 'screen-print', '--style', 'cartoon']),
  )
  assert.equal(job.vector, 'screen-print')
  assert.equal(job.plant.style, 'Cartoon')
})

test('screen print uses reusable, self-contained halftones and preserves shed layers', () => {
  for (const id of ['lotus', 'oak', 'spruce', 'willow', 'calla', 'poppy', 'sunflower', 'mangrove']) {
    const p = print(id)
    const svg = illustration(p)
    const plain = illustration({ ...p, style: 'Illustration' })
    assert(svg === illustration(p), id)
    assert.doesNotMatch(svg, /NaN|Infinity|undefined|<filter|<image|<script|href=/)
    const patterns = [...svg.matchAll(/<pattern id="([^"]+)"/g)].map((m) => m[1])
    const refs = [...svg.matchAll(/fill="url\(#([^)]+)\)"/g)].map((m) => m[1])
    assert(patterns.length > 0 && refs.length > patterns.length, id)
    assert.equal(new Set(patterns).size, patterns.length)
    assert.deepEqual(new Set(patterns), new Set(refs))
    assert.equal(svg.match(/data-r=/g).length, plain.match(/data-r=/g).length)
    assert.doesNotMatch(plain, /url\(#screen-/)
  }
})

test('the offset plate stays inside each moving crown and follows seasonal foliage', () => {
  const p = print('maple')
  const rig = {}
  const svg = illustration(p, rig)
  const layers = [...svg.matchAll(/<g data-r="[^"]+"[^>]*>(.*?)<\/g>/g)]
  assert(layers.length > 0 && layers.length === rig.layers.length)
  assert(layers.every((layer) => layer[1].includes('translate(-6 -5)')))
  assert.doesNotMatch(illustration({ ...p, season: 'Winter' }), /translate\(-6 -5\)/)
  assert(illustration(p) !== illustration({ ...p, color: '#287c58' }))
  assert(illustration(p) !== illustration({ ...p, health: 'Sick' }))
})
