#!/usr/bin/env node
import { existsSync } from 'node:fs'
import { setTimeout as sleep } from 'node:timers/promises'
import { readFile, writeFile, mkdir, mkdtemp, rm, rename, readdir, stat } from 'node:fs/promises'
import { join, resolve, relative } from 'node:path'
import { catalog, parseFlags, plan, schema } from './job.mjs'
import { byID } from '../src/catalog.js'
import { clipDuration } from '../src/physics.js'
import { vectorStyles, slug } from '../src/parameters.js'

const help = {
  name: 'Groveform',
  version: 1,
  commands: {
    list: 'List the preset IDs, names and defaults.',
    schema: 'Print the generation job JSON Schema.',
    generate:
      'Use --species ID and optional flags, or --input PATH for a job or .grove.json project. Use --input - to read JSON from stdin. Flags override input.',
  },
  example:
    'node tools/cli.mjs generate --species cherry --season spring --target both --seed 42 --count 2 --out generated',
  targets: {
    unity: 'FBX and neighboring textures',
    unreal: 'Self-contained GLB',
    both: 'Both formats in separate subfolders',
  },
  outputs:
    'A preview PNG, editable project, manifest and engine assets per specimen. Each output directory must be new.',
}
const json = (x) => JSON.stringify(x, null, 2) + '\n'
async function readInput(path) {
  if (!path) return {}
  let source = ''
  if (path === '-') {
    process.stdin.setEncoding('utf8')
    for await (const part of process.stdin) source += part
  } else source = await readFile(path, 'utf8')
  return JSON.parse(source.replace(/^\uFEFF/, ''))
}
// Windows can briefly lock a just-created output during thumbnailing or
// scanning. Retry transient sharing errors without replacing existing work.
async function moveFresh(source, target) {
  for (let attempt = 0; ; attempt++) {
    if (existsSync(target)) throw Error('Destination already exists: ' + target)
    try {
      return await rename(source, target)
    } catch (error) {
      if (attempt >= 8 || !['EPERM', 'EACCES', 'EBUSY'].includes(error.code)) throw error
      await sleep(Math.min(500, 40 * 2 ** attempt))
    }
  }
}
const completed = []
async function generate(job) {
  const { out, count, target, detail, animation } = job
  const destination = resolve(out)
  const key = (i) => job.plant.id + '-' + (job.plant.seed + i)
  // Check the whole seed range before writing the first specimen.
  for (let i = 0; i < count; i++)
    if (existsSync(join(destination, key(i))))
      throw Error(
        'Output already exists: ' + join(destination, key(i)) + '. Choose another --out or --seed.',
      )
  const { openRenderer } = await import('./headless.mjs')
  const { convert } = await import('./blender.mjs')
  await mkdir(destination, { recursive: true })
  const renderer = await openRenderer()
  try {
    for (let i = 0; i < count; i++) {
      const plant = { ...job.plant, seed: job.plant.seed + i }
      const id = key(i),
        folder = join(destination, id)
      const tmp = await mkdtemp(join(destination, '.groveform-'))
      let published = false
      try {
        const project = { version: 1, name: byID(plant.id).name + ' ' + plant.seed, plant }
        const files = { project: id + '.grove.json', preview: 'preview.png' }
        await writeFile(join(tmp, files.project), json(project))
        await writeFile(join(tmp, files.preview), await renderer.render(plant, false, 768))
        const { vector, sprites, framesize } = job
        if (vector !== 'none') {
          const style = vectorStyles.find((s) => slug(s) === vector)
          files.vector = id + '-' + vector + '.svg'
          await writeFile(
            join(tmp, files.vector),
            await renderer.vector({ ...plant, style, mode: '2D' }),
          )
        }
        if (sprites !== 'none') {
          const style = sprites === 'pixel-art' ? 'Pixel art' : plant.style
          files.sprites = id + '-' + sprites + '.png'
          await writeFile(
            join(tmp, files.sprites),
            await renderer.render({ ...plant, style, mode: '2.5D' }, false, framesize, 8),
          )
        }
        const glb = join(tmp, id + '.glb')
        const mesh = await renderer.model(plant, glb, { high: detail === 'high', animation })
        if (target !== 'unreal') {
          const unity = join(tmp, 'Unity')
          await mkdir(unity)
          const source = join(unity, id + '.glb')
          await moveFresh(glb, source)
          try {
            await convert(source, '--unity')
          } catch (err) {
            if (err.code === 'ENOENT')
              throw Error('Blender unavailable. Set BLENDER_PATH to the Blender executable.')
            throw Error('Unity FBX conversion failed. ' + (err.stdout || err.message).slice(-900))
          }
          files.unity = 'Unity/' + id + '.fbx'
          if (!(await stat(join(tmp, files.unity))).size) throw Error('Empty FBX')
          files.textures = (await readdir(join(unity, 'textures')))
            .sort()
            .map((f) => 'Unity/textures/' + f)
          await moveFresh(source, glb)
        }
        if (target !== 'unity') {
          await mkdir(join(tmp, 'Unreal'))
          files.unreal = 'Unreal/' + id + '.glb'
          await moveFresh(glb, join(tmp, files.unreal))
        } else await rm(glb)
        const manifest = {
          version: 1,
          id,
          units: 'metres',
          target,
          detail,
          animation,
          durationSeconds: clipDuration(plant, animation),
          vector,
          sprites,
          ...(sprites !== 'none'
            ? { atlas: { frames: 8, columns: 4, rows: 2, framesize, stepDegrees: 45 } }
            : {}),
          parameters: plant,
          mesh,
          files,
        }
        await writeFile(join(tmp, 'manifest.json'), json(manifest))
        // Only promote a complete model, never replace an existing output.
        await moveFresh(tmp, folder)
        published = true
        completed.push({
          id,
          folder,
          manifest: join(folder, 'manifest.json'),
          files,
          mesh,
          durationSeconds: manifest.durationSeconds,
        })
      } finally {
        if (!published && relative(destination, tmp).startsWith('.groveform-'))
          await rm(tmp, { recursive: true, force: true, maxRetries: 3 })
      }
    }
  } finally {
    await renderer.close()
  }
  return { ok: true, target, count: completed.length, models: completed }
}
async function main() {
  const [command = 'help', ...args] = process.argv.slice(2)
  if (['help', '--help', '-h'].includes(command) || args.includes('--help')) return help
  if (command !== 'generate' && args.length) throw Error('Only generate accepts arguments')
  if (command === 'list') {
    const presets = catalog()
    return { version: 1, count: presets.length, presets }
  }
  if (command === 'schema') return schema
  if (command !== 'generate') throw Error('Expected help, list, schema or generate')
  const flags = parseFlags(args)
  return generate(plan(await readInput(flags.input), flags))
}
try {
  process.stdout.write(json(await main()))
} catch (e) {
  process.stderr.write(json({ ok: false, error: e.message, completed }))
  process.exitCode = 1
}
