import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { isDeepStrictEqual as equal } from 'node:util'
import { Color, Vector3 } from 'three'
import { clean, defaults, leafAmount, library, seasons, tintStops } from '../src/catalog.js'
import { foliagePalette } from '../src/condition.js'
import { grow } from '../src/grow.js'
import { illustration } from '../src/illustration.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { exportScene } from '../src/export.js'
import { catalog, plan, parseFlags, schema } from '../tools/job.mjs'

test('seasonal tint defaults to the selected leaf color and round-trips through CLI projects', () => {
  assert.equal(clean({ id: 'birch' }).seasontint, 0)
  assert.equal(schema.properties.seasontint.default, 0)
  assert(catalog().every((s) => s.defaults.seasontint === 0))
  const sample = JSON.parse(
    readFileSync(new URL('../Examples/seasonal-tint.json', import.meta.url), 'utf8'),
  )
  const job = plan(sample)
  assert.equal(job.plant.season, 'Summer')
  assert.equal(job.plant.seasontint, 50)
  const project = { version: 1, plant: job.plant }
  assert.deepEqual(plan(project).plant, job.plant)
  const spring = plan(project, parseFlags(['--season', 'spring'])).plant
  assert.equal(spring.seasontint, 0)
  assert.equal(spring.color, defaults('ginkgo', 'Spring').color)
  const next = plan(project, parseFlags(['--season', 'spring', '--seasontint', '-37'])).plant
  assert.equal(next.seasontint, -37)
  for (const bad of ['101', '-101', '0.2'])
    assert.throws(() => parseFlags(['--seasontint', bad]), /seasontint/)
})

const low = new Vector3(-0.2, 0.2, -0.06)
const high = new Vector3(0.25, 0.92, 0.172)
const model = { sprays: [{ c: low }, { c: high }], blades: [] }
const sample = new Vector3(0.15, 0.54, -0.26)

test('the year wraps in both directions, preserving the custom middle stop and gradient', () => {
  for (const { id, palette } of library)
    for (const [i, season] of seasons.entries()) {
      const p = { ...defaults(id, season), color: '#3377aa' }
      const stops = tintStops(p)
      assert.deepEqual(
        stops.map((s) => s.season),
        [seasons[(i + 3) % 4], season, seasons[(i + 1) % 4]],
      )
      assert.deepEqual(
        stops.map((s) => s.color),
        [palette[(i + 3) % 4], p.color, palette[(i + 1) % 4]],
      )
      for (const [k, seasontint] of [-100, 0, 100].entries()) {
        const color = foliagePalette({ ...p, seasontint }, model)
        for (const point of [low, sample, high])
          assert(color(point).equals(new Color(stops[k].color)), id)
      }
    }
  const p = { ...defaults('spruce', 'Winter'), seasontint: 100, gradient: 100 }
  const ramp = foliagePalette(p, model)
  assert(ramp(low).equals(new Color(defaults('spruce', 'Spring').color)))
  assert.equal(ramp(high).getHexString(), p.gradientcolor.slice(1))
})

test('leaf color moves monotonically in seeded spatial patches with reversible timing', () => {
  const summer = defaults('ginkgo')
  const autumn = defaults('ginkgo', 'Autumn')
  const progress = (color) =>
    (color.r - new Color(summer.color).r) / (new Color(autumn.color).r - new Color(summer.color).r)
  const colors = foliagePalette({ ...summer, seasontint: 50 }, model)
  const other = foliagePalette({ ...summer, seasontint: 50, seed: 51 }, model)
  assert(Math.abs(progress(colors(sample)) - progress(other(sample))) > 0.001)
  const row = Array.from({ length: 31 }, (_, i) => new Vector3((i - 15) * 0.025, 0.56, 0.04))
  const middle = row.map((pt) => progress(colors(pt)))
  assert(Math.max(...middle) - Math.min(...middle) > 0.5)
  const mean = (y) => row.reduce((sum, pt) => sum + progress(colors(pt.clone().setY(y))), 0) / row.length
  assert(mean(0.92) > mean(0.2) + 0.38)
  for (const pt of row) {
    let old = -1
    for (let value = 0; value <= 100; value += 5) {
      const a = foliagePalette({ ...summer, seasontint: value }, model)(pt)
      const b = foliagePalette({ ...autumn, seasontint: value - 100 }, model)(pt)
      for (const key of ['r', 'g', 'b']) assert(Math.abs(a[key] - b[key]) < 1e-9)
      assert(progress(a) > old)
      old = progress(a)
    }
  }
})

test('all summer presets keep their geometry and shedding groups while acquiring autumn pigments', () => {
  for (const { id } of library) {
    const p = { ...defaults(id), style: 'Low poly', branches: 6 }
    const changed = { ...p, seasontint: 100 }
    assert.equal(leafAmount(p), leafAmount(changed))
    const svg = (x) => illustration({ ...x, style: 'Illustration', mode: '2D' })
    const a = svg(p),
      b = svg(changed)
    assert(a !== b, id)
    const strip = (x) => x.replace(/#[\da-f]{6}/gi, '#')
    assert(strip(a) === strip(b), id)
    const first = createPlant(p),
      second = createPlant(changed)
    try {
      const attr = (group, name) => group.getObjectByName(name)?.geometry.attributes
      const start = attr(first, 'Foliage'),
        end = attr(second, 'Foliage')
      assert(!equal(start.color.array, end.color.array), id)
      assert(end.color.array.every(Number.isFinite), id)
      for (const key of ['position', 'uv', 'fall']) assert(equal(start[key].array, end[key].array), id)
      assert(equal(attr(first, 'Wood')?.color.array, attr(second, 'Wood')?.color.array), id)
    } finally {
      disposePlant(first)
      disposePlant(second)
    }
  }
})

test('tinted lotus pads keep a single color around the rim and leave all flower heads intact', () => {
  const p = { ...defaults('lotus'), branches: 5, style: 'Low poly' }
  const q = { ...p, seasontint: 55 }
  const plant = grow(q, 0)
  const palette = foliagePalette(q, plant)
  const flowers = new Set(plant.ornaments.map((bud) => Math.fround(bud.rank)))
  let rim = 0
  for (const blade of plant.blades.filter((b) => b.part === 'leaf')) {
    rim++
    assert(palette(blade.base, blade.tip).equals(palette(blade.base)))
  }
  assert(rim > 20)
  const a = createPlant(p),
    b = createPlant(q)
  try {
    const first = a.getObjectByName('Foliage').geometry.attributes
    const last = b.getObjectByName('Foliage').geometry.attributes
    let bloom = 0
    for (let i = 0; i < first.color.count; i++)
      if (flowers.has(first.fall.getW(i))) {
        bloom++
        for (let k = 0; k < 3; k++)
          assert.equal(first.color.getComponent(i, k), last.color.getComponent(i, k))
      }
    assert(bloom > 0)
  } finally {
    disposePlant(a)
    disposePlant(b)
  }
})

test('a tree uses the same spatial colors at matching joints at all levels of detail', () => {
  const p = { ...defaults('ginkgo'), branches: 5, seasontint: 48, seed: 8193, stembow: 14 }
  const sketch = grow(p, 0)
  const palette = foliagePalette(p, sketch)
  for (const detail of [1, 2]) {
    const model = grow(p, detail)
    const colorAt = foliagePalette(p, model)
    for (const [i, spray] of model.sprays.entries())
      assert(colorAt(spray.c).equals(palette(sketch.sprays[i].c)))
    const leaves = model.blades.filter((b) => b.part === 'leaf')
    const colors = leaves.map(({ base, tip }) => colorAt(base, tip).getHex())
    assert(new Set(colors).size > 100)
  }
})

test('tint affects game colors without altering wind or shake motion', () => {
  const p = {
    ...defaults('ginkgo'),
    style: 'Low poly',
    windOn: true,
    branches: 3,
    fullness: 35,
    health: 'Semi-healthy',
    litter: true,
  }
  for (const clip of ['wind', 'shake']) {
    const a = exportScene(p, false, clip),
      b = exportScene({ ...p, seasontint: -62 }, false, clip)
    try {
      assert.equal(b.group.userData.groveform.seasontint, -62)
      assert(b.animations[0].validate())
      const geom = (s) => s.group.getObjectByName('Foliage').geometry
      const before = geom(a),
        after = geom(b)
      assert(!equal(before.attributes.color.array, after.attributes.color.array))
      assert(equal(before.attributes.position.array, after.attributes.position.array))
      assert(before.morphAttributes.position.length > 0)
      for (const [i, target] of before.morphAttributes.position.entries())
        assert(equal(target.array, after.morphAttributes.position[i].array))
    } finally {
      disposePlant(a.group)
      disposePlant(b.group)
    }
  }
})
