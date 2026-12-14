import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean } from '../src/catalog.js'
import { illustration } from '../src/illustration.js'
import { plan, parseFlags } from '../tools/job.mjs'

test('watercolor projects reopen in 2D and can accompany a different CLI mesh style', () => {
  const p = clean({ ...defaults('maple'), mode: '2D', style: 'Watercolor' })
  assert.equal(p.style, 'Watercolor')
  assert.equal(plan({ version: 1, plant: p }).vector, 'watercolor')
  const job = plan(
    {},
    parseFlags(['--species', 'maple', '--vector', 'watercolor', '--style', 'cartoon']),
  )
  assert.equal(job.vector, 'watercolor')
  assert.equal(job.plant.style, 'Cartoon')
})

test('watercolor uses one seeded wash without losing per-part shake and fall groups', () => {
  for (const id of ['maple', 'spruce', 'willow', 'calla', 'wisteria', 'poppy']) {
    const p = { ...defaults(id), style: 'Watercolor', mode: '2D', season: 'Spring' }
    const svg = illustration(p)
    const plain = illustration({ ...p, style: 'Illustration' })
    assert.equal(svg, illustration(p))
    assert.equal(svg.match(/id="watercolor"/g)?.length, 1)
    assert.match(svg, /<feTurbulence.*seed="\d+"/)
    assert.match(svg, /<feDisplacementMap/)
    assert.match(svg, /<feGaussianBlur/)
    assert.match(svg, /<g id="crown".*filter="url\(#watercolor\)"/)
    assert.doesNotMatch(svg, /NaN|Infinity|undefined|<image|<script|href=/)
    assert.doesNotMatch(plain, /watercolor|feTurbulence/)
    const groups = (s) => s.match(/data-r=/g)?.length || 0
    assert.ok(groups(svg) > 0, id)
    assert.equal(groups(svg), groups(plain), id)
  }
})
