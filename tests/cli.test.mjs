import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { catalog, parseFlags, plan, schema } from '../tools/job.mjs'
import { defaults, library, clean } from '../src/catalog.js'
import { exportScene } from '../src/export.js'
import { disposePlant } from '../src/mesh.js'

const parse = (...args) => plan({}, parseFlags(args))
test('library, CLI, artwork and parameter defaults agree on all cards', () => {
  const ids = catalog().map((s) => s.species)
  assert.ok(ids.length >= 101)
  assert.equal(ids.length, library.length)
  assert.equal(new Set(ids).size, library.length)
  assert.deepEqual(ids, schema.properties.species.enum)
  assert.equal(new Set(library.map((s) => s.latin)).size, library.length)
  for (const id of ids) {
    assert.deepEqual(defaults(id), clean(defaults(id)), id)
    const file = 'assets/presets/' + id + '.png'
    assert(existsSync(file), id)
    const bytes = readFileSync(file)
    assert.equal(bytes.readUInt32BE(16), 384)
    assert.equal(bytes.readUInt32BE(20), 384)
  }
})

test('each card has a valid animated low-poly mesh and a static bare state', () => {
  for (const sp of library) {
    const p = { ...defaults(sp.id), style: 'Low poly', seed: 314, branches: 7 }
    const { group, animations } = exportScene(p, false, 'shake')
    assert.equal(group.children.length, 2, sp.id)
    assert(animations[0].validate(), sp.id)
    for (const m of group.children) {
      assert(m.geometry.attributes.position.array.every(Number.isFinite), sp.id)
      assert(m.geometry.index.count > 0, sp.id)
    }
    disposePlant(group)
    const { group: bare } = exportScene({ ...p, dead: true, loss: 1 }, false, 'static')
    assert.deepEqual(
      bare.children.map((m) => m.name),
      ['Wood'],
      sp.id,
    )
    disposePlant(bare)
  }
})

test('AI flags and JSON use the same generator defaults and preserve projects', () => {
  const job = {
    species: 'lavender',
    style: 'low-poly',
    count: 2,
    season: 'autumn',
    height: 0.8,
    seed: 99,
    target: 'unity',
  }
  const flags = Object.entries(job).flatMap(([k, v]) => ['--' + k, String(v)])
  assert.deepEqual(parse(...flags), plan(job))
  const project = { version: 1, plant: { ...defaults('cherry'), color: '#112233' } }
  assert.deepEqual(plan(project).plant, project.plant)
  const spring = plan(project, parseFlags(['--season=spring', '--seed', '119'])).plant
  assert.equal(spring.seed, 119)
  assert.equal(spring.color, defaults('cherry', 'Spring').color)
  assert.equal(parse('--species', 'fir', '--target', 'unreal').plant.id, 'fir')
})

test('CLI reports invalid requests without silently substituting a maple or clamping values', () => {
  for (const job of [
    {},
    { species: 'unknown' },
    { species: 'cypress', height: 1000 },
    { species: 'apple', count: 0 },
    { species: 'cherry', season: 'winter', animation: 'die' },
    { species: 'oak', count: 2, seed: 999999 },
    { species: 'oak', fulnes: 55 },
    { species: 'oak', style: 'low-poly', detail: 'high' },
    { species: 'oak', height: 1.007 },
    { species: 'oak', color: 'red' },
  ])
    assert.throws(() => plan(job))
  assert.throws(() => parse('--species', 'fir', '--target', 'abc'))
  assert.throws(() => parse('--species', 'fir', '--seed', '100', '--seed', '101'))
  const result = spawnSync(process.execPath, ['tools/cli.mjs', 'generate', '--input', '-'], {
    encoding: 'utf8',
    input: '{"species":"no-such-plant"}',
  })
  assert.equal(result.status, 1)
  assert.equal(result.stdout, '')
  assert.equal(JSON.parse(result.stderr).ok, false)
})
