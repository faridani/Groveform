import { createServer } from 'node:http'
import { existsSync } from 'node:fs'
import { readFile, writeFile, mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { convert } from './blender.mjs'
import { join, resolve, extname, relative } from 'node:path'
import { zipSync } from 'fflate'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const port = Number(process.env.GROVEFORM_PORT || 4692)
const url = 'http://127.0.0.1:' + port
const open = process.argv.includes('--open')
const types = {
  '.woff2': 'font/woff2',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
}
let busy = false
async function studio(req, res) {
  const parts = []
  let size = 0
  for await (const data of req) {
    size += data.length
    if (size > 210 * 1024 * 1024) {
      res.writeHead(413).end('Mesh exceeds 210 MB. Reduce branches or select viewport detail.')
      return
    }
    parts.push(data)
  }
  const model = Buffer.concat(parts)
  if (size < 24 || model.toString('ascii', 0, 4) !== 'glTF' || model.readUInt32LE(8) !== size)
    throw Error('Invalid GLB')
  const doc = JSON.parse(model.toString('utf8', 20, 20 + model.readUInt32LE(12)))
  if (
    !doc.meshes?.length ||
    doc.buffers?.length !== 1 ||
    doc.buffers[0].uri !== undefined ||
    doc.images?.some((im) => im.uri !== undefined || im.bufferView === undefined) ||
    doc.animations
  )
    throw Error('Expected a static self-contained plant')
  const tmp = await mkdtemp(join(tmpdir(), 'groveform-'))
  try {
    const file = join(tmp, 'Groveform.glb')
    await writeFile(file, model)
    const args = [file]
    if (req.url === '/portrait') {
      const { yaw, pitch, size } = JSON.parse(req.headers['x-portrait'] || '{}')
      if (![128, 256, 512, 1024, 2048].includes(size) || ![yaw, pitch].every(Number.isFinite))
        throw Error('Invalid camera')
      args.push(String(size), String(yaw), String(pitch))
    }
    await convert(...args)
    if (req.url === '/portrait') {
      const png = await readFile(join(tmp, 'Portrait.png'))
      res.writeHead(200, { 'Content-Type': 'image/png' }).end(png)
      return
    }
    const files = {
      'Project.grove.json': Buffer.from(
        JSON.stringify(
          {
            version: 1,
            name: 'Groveform',
            plant: doc.nodes.find((n) => n.extras?.groveform)?.extras.groveform,
          },
          null,
          2,
        ),
      ),
      'Import.txt': await readFile(join(root, 'tools', 'Import.txt')),
    }
    for (const file of await readdir(tmp, { recursive: true, withFileTypes: true })) {
      if (!file.isFile()) continue
      const path = join(file.parentPath, file.name)
      files[relative(tmp, path).replaceAll('\\', '/')] = await readFile(path)
    }
    const packed = zipSync(files, { level: 1 })
    res.writeHead(200, { 'Content-Type': 'application/zip' }).end(packed)
  } finally {
    await rm(tmp, { recursive: true, force: true, maxRetries: 3 })
  }
}
if (!open || !existsSync(join(dist, 'index.html'))) await import('./build.mjs')
const server = createServer(async (req, res) => {
  const host = req.headers.host
  if (!['127.0.0.1:' + port, 'localhost:' + port].includes(host)) {
    res.writeHead(403).end()
    return
  }
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  res.setHeader('Cache-Control', 'no-cache')
  if (req.method === 'POST' && ['/studio', '/portrait'].includes(req.url)) {
    if (
      req.headers.origin !== 'http://' + host ||
      req.headers['x-groveform'] !== '1' ||
      req.headers['content-type'] !== 'model/gltf-binary'
    ) {
      res.writeHead(403).end('Open the local Groveform studio to export.')
      return
    }
    if (busy) {
      res.writeHead(409).end('Blender is processing another plant. Try again shortly.')
      return
    }
    busy = true
    try {
      await studio(req, res)
    } catch (error) {
      console.error(error.stdout || error.message)
      res
        .writeHead(500)
        .end(
          error.code === 'ENOENT'
            ? 'Blender not found. Set BLENDER_PATH to the Blender executable.'
            : 'Studio export failed. Check the Groveform terminal for Blender details.',
        )
    } finally {
      busy = false
    }
    return
  }
  try {
    const path = decodeURIComponent(new URL(req.url, url).pathname)
    const file = resolve(dist, '.' + (path === '/' ? '/index.html' : path))
    const type = types[extname(file)]
    if (!['GET', 'HEAD'].includes(req.method) || relative(dist, file).startsWith('..') || !type)
      throw Error()
    const data = await readFile(file)
    res.writeHead(200, { 'Content-Type': type, 'X-Groveform': 'studio' }).end(data)
  } catch {
    res.writeHead(404).end('Not found')
  }
})
function show() {
  if (open)
    spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], {
      windowsHide: true,
      detached: true,
      stdio: 'ignore',
    }).unref()
}
server.on('error', async (err) => {
  if (
    open &&
    err.code === 'EADDRINUSE' &&
    (await fetch(url, { method: 'HEAD' }).catch(() => null))?.headers.get('X-Groveform') === 'studio'
  )
    show()
  else {
    console.error(err)
    process.exitCode = 1
  }
})
server.listen(port, '127.0.0.1', () => {
  console.log('Groveform running at ' + url + '  •  Ctrl+C to stop')
  show()
})
