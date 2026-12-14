import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { blender } from '../tools/blender.mjs'

await mkdir('.checks', { recursive: true })
const out = await mkdtemp('.checks/cli-')
function generate(job, expected = 0) {
  const result = spawnSync(
    process.execPath,
    ['tools/cli.mjs', 'generate', '--input', '-', '--out', out],
    {
      input: JSON.stringify(job),
      encoding: 'utf8',
      windowsHide: true,
      timeout: 240000,
    },
  )
  assert.equal(result.status, expected, result.stderr || result.error?.message)
  const json = JSON.parse(expected ? result.stderr : result.stdout)
  assert.equal(json.ok, !expected)
  return json
}
try {
  const folders = []
  for (const [i, animation] of ['wind', 'shake', 'die'].entries()) {
    const job = { species: 'sunflower', seed: 77 + i, animation }
    const {
      models: [model],
    } = generate(job)
    const manifest = JSON.parse(await readFile(model.manifest, 'utf8'))
    assert.equal(manifest.animation, animation)
    assert.equal(manifest.mesh.animationCount, 1)
    assert.equal(manifest.mesh.warnings, 0)
    assert.deepEqual(manifest.files, model.files)
    const { preview, project, unity, unreal, textures } = manifest.files
    assert(textures.length >= 2)
    for (const filename of [preview, project, unity, unreal, ...textures])
      assert((await stat(join(model.folder, filename))).size > 0)
    folders.push(model.folder)
    const retry = generate(job, 1)
    assert.match(retry.error, /already exists/)
    assert.deepEqual(retry.completed, [])
  }
  const batch = generate({
    species: 'fanpalm',
    seed: 387,
    count: 2,
    style: 'low-poly',
    target: 'unreal',
  })
  assert.deepEqual(
    batch.models.map((x) => x.id),
    ['fanpalm-387', 'fanpalm-388'],
  )
  assert(batch.models.every((x) => x.files.unreal && !x.files.unity))
  const result = spawnSync(
    blender,
    [
      '--background',
      '--factory-startup',
      '--disable-autoexec',
      '--python-exit-code',
      '2',
      '--python',
      'tests/fbx-check.py',
      '--',
      ...folders,
    ],
    { encoding: 'utf8', windowsHide: true, timeout: 120000 },
  )
  assert.equal(result.status, 0, result.stderr || result.stdout || result.error?.message)
  console.log('Wind, shake, die, FBX motion, GLB, batch and duplicate checks passed')
} finally {
  await rm(out, { recursive: true, force: true, maxRetries: 3 })
}
