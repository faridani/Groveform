import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { defaults, clean, library } from '../src/catalog.js'
import { illustration } from '../src/illustration.js'
import { plan, parseFlags, schema } from '../tools/job.mjs'

const print = (id) => ({ ...defaults(id), mode: '2D', style: 'Cyanotype' })

test('Cyanotype round-trips through project files and runs alongside the selected CLI model style', async () => {
  const project = clean(JSON.parse(JSON.stringify(print('fern'))))
  assert.equal(project.style, 'Cyanotype')
  assert.equal(plan({ version: 1, plant: project }).vector, 'cyanotype')
  assert(schema.properties.vector.enum.includes('cyanotype'))
  const job = plan({}, parseFlags(['--species', 'oak', '--style', 'cartoon', '--vector', 'cyanotype']))
  assert.equal(job.vector, 'cyanotype')
  assert.equal(job.plant.style, 'Cartoon')
  const example = plan(
    JSON.parse(await readFile(new URL('../Examples/cyanotype.json', import.meta.url), 'utf8')),
  )
  assert.equal(example.vector, 'cyanotype')
  assert.equal(example.plant.id, 'fern')
  assert.equal(example.animation, 'wind')
  assert.equal(example.target, 'both')
})

test('every species produces a self-contained two-layer print with valid local paint references', () => {
  for (const { id } of library) {
    const svg = illustration(print(id))
    assert.doesNotMatch(
      svg,
      /NaN|Infinity|undefined|<image|<script|href=|<filter|fill-opacity=[^>]*fill-opacity=/,
      id,
    )
    const [paper, plant] = svg.split('<g id="crown"')
    assert.match(paper, /<g id="cyanotype">[\s\S]*<\/g>$/, id)
    assert.doesNotMatch(paper, /data-r=/, id)
    assert.match(plant, /fill-opacity="0\.\d+"/, id)
    const refs = [...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1])
    assert.deepEqual(refs, ['indigo', 'grain'], id)
    for (const ref of refs) assert(paper.includes('id="' + ref + '"'), id)
  }
})

test('seeded paper stays fixed through seasons and health changes while the exposure follows the specimen', () => {
  const p = print('maple')
  const summer = illustration(p)
  const paper = (svg) => svg.split('<g id="crown"')[0]
  assert(summer === illustration(p))
  assert(paper(summer) !== paper(illustration({ ...p, seed: p.seed + 1 })))
  for (const change of [
    { health: 'Sick' },
    { season: 'Winter' },
    { color: '#ecc773' },
    { variegation: 95 },
  ]) {
    const other = illustration({ ...p, ...change })
    assert(paper(other) === paper(summer))
    assert(other !== summer)
  }
  assert.doesNotMatch(illustration({ ...p, season: 'Winter' }), /data-r=/)
  assert.match(summer, /stroke-width="2.6"/)
  assert.match(illustration(print('agave')), /stroke="#158"/)
})

test('fine shoots and veins move with the existing wind and shedding joints', () => {
  for (const id of ['maple', 'willow', 'spruce', 'agave', 'poppy', 'lotus', 'prickly-pear']) {
    const p = print(id),
      rig = {},
      original = {}
    const svg = illustration(p, rig)
    const plain = illustration({ ...p, style: 'Illustration' }, original)
    const paths = (s) =>
      s
        .split('<g id="stems">')[1]
        .split('</g>')[0]
        .match(/<path /g)?.length
    assert.equal(paths(svg), paths(plain), id)
    assert.equal(rig.layers.length, original.layers.length, id)
    assert.equal(svg.match(/data-j=/g)?.length, rig.layers.length, id)
    assert(
      rig.layers.every((joint) => joint.base && Number.isFinite(joint.base.y)),
      id,
    )
    assert.doesNotMatch(plain, /cyanotype|indigo|grain/)
  }
})
