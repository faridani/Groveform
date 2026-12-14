import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean, library } from '../src/catalog.js'
import { embroidery } from '../src/embroidery.js'
import { illustration } from '../src/illustration.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const stitched = (id) => ({ ...defaults(id), mode: '2D', style: 'Embroidery' })

test('embroidery round-trips through projects and can be requested alongside a different mesh style', () => {
  const project = clean(stitched('lotus'))
  assert.equal(project.style, 'Embroidery')
  assert.equal(plan({ version: 1, plant: project }).vector, 'embroidery')
  assert(schema.properties.vector.enum.includes('embroidery'))
  const job = plan({}, parseFlags(['--species', 'pine', '--style', 'snowcap', '--vector', 'embroidery']))
  assert.equal(job.vector, 'embroidery')
  assert.equal(job.plant.style, 'Snowcap')
})

test('thread colors repeat in six directions and are defined locally for every species', () => {
  const threads = embroidery()
  assert.equal(threads.fill('#458753', -32), threads.fill('#458753', 149))
  assert.notEqual(threads.fill('#458753', 30), threads.fill('#458753', -30))
  for (const { id } of library) {
    const svg = illustration(stitched(id))
    assert.doesNotMatch(svg, /NaN|Infinity|undefined|<filter|<image|<script|href=/, id)
    const patterns = [...svg.matchAll(/<pattern id="(thread-\d+)"/g)].map((m) => m[1])
    const refs = [...svg.matchAll(/fill="url\(#(thread-\d+)\)"/g)].map((m) => m[1])
    assert(patterns.length > 0, id)
    assert.equal(patterns.length, new Set(patterns).size, id)
    assert.deepEqual(new Set(patterns), new Set(refs), id)
    assert.doesNotMatch(svg.split('</defs>')[1], /fill="#[a-f\d]{6}"/i, id)
  }
  const petals = illustration(stitched('sunflower'))
  assert.equal(
    new Set([...petals.matchAll(/patternTransform="rotate\((\d+)\)"/g)].map((m) => m[1])).size,
    6,
  )
})

test('stitched panels stay with their moving layers and retain a single set of bendable stem paths', () => {
  for (const id of ['oak', 'fir', 'lotus', 'willow', 'bottlebrush', 'poppy']) {
    const p = stitched(id)
    const rig = {},
      ref = {}
    const art = illustration(p, rig)
    const plain = illustration({ ...p, style: 'Illustration' }, ref)
    const stems = (svg) =>
      svg
        .split('<g id="stems">')[1]
        .split('</g>')[0]
        .match(/<path /g).length
    assert.equal(stems(art), stems(plain), id)
    assert.equal(rig.layers.length, ref.layers.length, id)
    assert.equal(art.match(/data-j=/g).length, rig.layers.length)
    assert.doesNotMatch(plain, /thread-/)
  }
  const maple = stitched('maple')
  const svg = illustration(maple)
  assert(svg === illustration(maple))
  const layers = [...svg.matchAll(/<g data-r="[^"]+"[^>]*>(.*?)<\/g>/g)]
  assert(layers.length > 0 && layers.every((m) => m[1].includes('stroke-dasharray="8 8"')))
  assert.doesNotMatch(illustration({ ...maple, season: 'Winter' }), /data-r=/)
  assert(svg !== illustration({ ...maple, health: 'Sick' }))
  assert(svg !== illustration({ ...maple, color: '#0a8762' }))
})
