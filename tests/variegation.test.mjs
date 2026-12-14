import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, clean } from '../src/catalog.js'
import { variegation } from '../src/condition.js'
import { vectorStyles } from '../src/parameters.js'
import { createPlant, disposePlant } from '../src/mesh.js'
import { illustration } from '../src/illustration.js'
import { grow } from '../src/grow.js'
import { parseFlags, plan, schema } from '../tools/job.mjs'

test('variegation is opt-in, repeatable and available in saved projects and CLI jobs', () => {
  const p = clean({ id: 'calla' })
  assert.equal(p.variegation, 0)
  assert.equal(schema.properties.variegation.default, 0)
  const input = plan({}, parseFlags(['--species', 'calla', '--variegation', '85'])).plant
  assert.equal(input.variegation, 85)
  assert.deepEqual(plan({ version: 1, plant: input }).plant, input)
  assert.throws(() => plan({ species: 'calla', variegation: 101 }))
  assert.throws(() => plan({ species: 'calla', variegation: -1 }))
  const patch = variegation(input, 0.422)
  assert.equal(patch, variegation({ ...input, height: 1.3 }, 0.422))
  assert(patch > 0 && patch < 1)
  assert.notEqual(patch, variegation({ ...input, seed: 654 }, 0.422))
  assert(patch > variegation({ ...input, health: 'Sick' }, 0.422))
})

test('markings affect leaf edges, preserving petal and pollen colors, stems and the midrib', () => {
  const base = { ...defaults('calla'), style: 'Low poly' }
  const marked = { ...base, variegation: 100 }
  const model = grow(base, 0)
  const plain = createPlant(base)
  const striped = createPlant(marked)
  try {
    assert.deepEqual(
      plain.getObjectByName('Wood').geometry.attributes.color.array,
      striped.getObjectByName('Wood').geometry.attributes.color.array,
    )
    const a = plain.getObjectByName('Foliage').geometry.attributes
    const b = striped.getObjectByName('Foliage').geometry.attributes
    assert(b.position.count > a.position.count)
    assert.deepEqual(grow(marked, 0), model)
    const flowers = new Set(model.ornaments.map((bud) => Math.fround(bud.rank)))
    let floral = 0,
      edges = 0,
      centers = 0
    let original = 0
    for (let i = 0; i < b.color.count; i++) {
      const flower = flowers.has(b.fall.getW(i))
      if (!flower && ![0, 0.5, 1].includes(b.uv.getX(i))) continue
      const center = b.uv.getX(i) === 0.5
      for (const key of ['position', 'uv', 'fall']) {
        for (let axis = 0; axis < a[key].itemSize; axis++)
          assert.equal(a[key].getComponent(original, axis), b[key].getComponent(i, axis))
      }
      if (flower || center) {
        if (flower) floral++
        else centers++
        for (let axis = 0; axis < 3; axis++)
          assert.equal(a.color.getComponent(original, axis), b.color.getComponent(i, axis))
      } else if (b.color.getX(i) > a.color.getX(original)) edges++
      original++
    }
    assert.equal(original, a.position.count)
    assert(floral && edges && centers)
  } finally {
    disposePlant(plain)
    disposePlant(striped)
  }
})

test('variegation changes both illustrated blades and stylized crown clusters', () => {
  for (const id of ['calla', 'oak']) {
    for (const style of vectorStyles) {
      const p = { ...defaults(id), style, mode: '2D' }
      const output = illustration({ ...p, variegation: 100 })
      assert.notEqual(output, illustration(p), id + ' ' + style)
      assert(!/NaN|undefined|Infinity/.test(output))
      const winter = { ...p, season: 'Winter' }
      assert.equal(illustration(winter), illustration({ ...winter, variegation: 100 }))
    }
    const p = { ...defaults(id), style: 'Cartoon' }
    const a = createPlant(p)
    const b = createPlant({ ...p, variegation: 100 })
    try {
      assert.notDeepEqual(
        a.children[1].geometry.attributes.color.array,
        b.children[1].geometry.attributes.color.array,
      )
    } finally {
      disposePlant(a)
      disposePlant(b)
    }
  }
})
