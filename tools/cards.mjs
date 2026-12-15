import { mkdir, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { library, defaults, clean } from '../src/catalog.js'
import { openRenderer, root } from './headless.mjs'

const selected = process.argv.slice(2)
for (const id of selected)
  assert(
    library.some((sp) => sp.id === id),
    'Unknown card ' + id,
  )
const folder = join(root, 'assets/presets')
const work = join(root, '.checks', 'library')
await mkdir(work, { recursive: true })
await mkdir(folder, { recursive: true })
assert.ok(library.length > 0)
assert.equal(new Set(library.map((s) => s.id)).size, library.length)
const renderer = await openRenderer()
try {
  for (const [index, sp] of library.entries()) {
    if (selected.length && !selected.includes(sp.id)) continue
    const p = defaults(sp.id, sp.form?.cardSeason)
    assert.deepEqual(clean(p), p)
    const preview = await renderer.render(p, true)
    const path = join(work, sp.id + '.glb')
    const report = await renderer.model(p, path, { atlas: false })
    assert(report.materials === 2 && report.triangles > 0, 'Incomplete mesh for ' + sp.id)
    // Publish this card only after the vector, isometric, raster and model checks.
    await writeFile(join(folder, sp.id + '.png'), preview)
    await writeFile(join(work, sp.id + '.json'), JSON.stringify({ id: sp.id, ...report }))
    await rm(path)
    console.log(
      String(index + 1).padStart(2, '0') + '/' + library.length,
      sp.id,
      report.triangles,
      report.warnings + ' warnings',
    )
  }
} finally {
  await renderer.close()
}
