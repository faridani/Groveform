import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { clean, defaults, library } from '../src/catalog.js'
import { illustration } from '../src/illustration.js'
import { parseFlags, plan, schema } from '../tools/job.mjs'

const sign = (id, options = {}) => ({ ...defaults(id), mode: '2D', style: 'Neon', ...options })

test('Neon projects retain their controls independently of the CLI model surface', () => {
  const old = clean({ id: 'maple' })
  assert.equal(old.tubewidth, 100)
  assert.equal(old.neonglow, 65)
  assert.equal(old.neonpanel, 100)
  const p = clean(sign('lotus', { tubewidth: 145, neonglow: 70, neonpanel: 0 }))
  assert.equal(p.style, 'Neon')
  const saved = plan({ version: 1, plant: p })
  assert.equal(saved.vector, 'neon')
  assert(schema.properties.vector.enum.includes('neon'))
  assert(!schema.properties.style.enum.includes('neon'))
  const job = JSON.parse(readFileSync(new URL('../Examples/neon.json', import.meta.url)))
  const options = parseFlags([
    '--vector',
    'neon',
    '--tubewidth',
    '145',
    '--neonglow',
    '70',
    '--neonpanel',
    '0',
  ])
  const sample = plan(job, options)
  assert.equal(sample.plant.style, 'Porcelain')
  assert.equal(sample.animation, 'wind')
  for (const key of ['tubewidth', 'neonglow', 'neonpanel']) {
    assert.equal(sample.plant[key], p[key])
    assert.equal(saved.plant[key], p[key])
  }
  for (const flag of [
    ['--tubewidth', '51'],
    ['--neonglow', '101'],
    ['--neonpanel', '-1'],
  ])
    assert.throws(() => parseFlags(flag))
})

test('all species use self-contained tubes and one halo with the panel outside the moving crown', () => {
  for (const { id } of library) {
    const svg = illustration(sign(id))
    assert.doesNotMatch(svg, /NaN|undefined|Infinity|<image|<script|href=/, id)
    assert.match(svg, /<rect id="neon-panel".*<g id="neon-frame"><g id="crown"[^>]*><g id="neon"/s, id)
    assert.equal(svg.match(/<feGaussianBlur/g)?.length, 1, id)
    assert(svg.includes('filter="url(#neon-glow)"'), id)
    assert(svg.includes('fill="url(#neon-sky)"'), id)
    assert(svg.length < 3000000, id)
  }
})

test('panel and glow can be removed separately without changing the tubes or rig', () => {
  for (const id of [
    'maple',
    'spruce',
    'willow',
    'lotus',
    'lily-of-the-valley',
    'echeveria',
    'prickly-pear',
  ]) {
    const a = {},
      b = {}
    const p = sign(id)
    const original = illustration(p, a)
    const clear = illustration({ ...p, neonpanel: 0 }, b)
    assert.doesNotMatch(clear, /neon-panel|neon-sky/)
    assert.equal(clear.split('<g id="neon-frame">')[1], original.split('<g id="neon-frame">')[1])
    assert.deepEqual(a, b)
    const lines = illustration({ ...p, neonglow: 0 })
    assert.doesNotMatch(lines, /neon-glow|<filter|filter=|<feBlend/)
    assert.match(lines, /neon-panel/)
    const bold = illustration({ ...p, tubewidth: 180 })
    assert(bold !== lines)
    assert(bold.includes('stroke-width="5.76"'))
    const geometry = (svg) => svg.match(/<path d="[^"]+"/g)
    assert.deepEqual(geometry(bold), geometry(lines), id)
    const other = { ...p, style: 'Illustration' }
    assert(
      illustration(other) === illustration({ ...other, tubewidth: 50, neonpanel: 0, neonglow: 0 }),
      id,
    )
  }
})

test('the same seed lights consistently and responds to season, health, and variegation', () => {
  const p = sign('maple')
  const svg = illustration(p)
  assert(svg === illustration(p))
  for (const change of [{ health: 'Sick' }, { color: '#216774' }, { seed: 851 }, { variegation: 100 }])
    assert(svg !== illustration({ ...p, ...change }))
  const bare = illustration({ ...p, season: 'Winter' })
  assert.doesNotMatch(bare, /data-r=/)
  assert.match(bare, /<path d="[^"]+" fill="rgb\(.+?stroke="rgb\(/)
})
