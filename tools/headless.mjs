// Use the same canvas materials, shaders and exporter as the editor in a fresh,
// offline browser context. No editor server, user profile or remote CDN is used.
import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { readFile } from 'node:fs/promises'
import validator from 'gltf-validator'
import { byID } from '../src/catalog.js'

export const root = fileURLToPath(new URL('..', import.meta.url))
export async function openRenderer() {
  const bundle = await build({
    entryPoints: [join(root, 'tools/offscreen.js')],
    bundle: true,
    write: false,
    format: 'iife',
    minify: true,
  })
  const browser = await chromium.launch({
    ...(process.env.GROVEFORM_BROWSER
      ? { executablePath: process.env.GROVEFORM_BROWSER }
      : { channel: 'chrome' }),
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 800, height: 800 }, acceptDownloads: true })
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(-1100))
    })
    await page.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.origin !== 'http://groveform.invalid') return route.abort()
      if (url.pathname === '/')
        return route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><style>body{margin:0}main{width:800px;height:800px}canvas{position:absolute;inset:0}</style><main></main>',
        })
      if (/^\/assets\/bark_brown_02_(diff|nor_gl|rough)_2k\.jpg$/.test(url.pathname))
        return route.fulfill({ contentType: 'image/jpeg', path: join(root, url.pathname) })
      return route.abort()
    })
    await page.goto('http://groveform.invalid/')
    await page.addScriptTag({ content: bundle.outputFiles[0].text })
    await page.evaluate(() => window.engine.ready)
    function check() {
      if (errors.length) throw Error(errors.splice(0).join('\n'))
    }
    check()
    return {
      async vector(plant) {
        const svg = await page.evaluate((p) => window.engine.vector(p), plant)
        check()
        if (!svg.includes('<svg') || /NaN|Infinity|undefined/.test(svg))
          throw Error('Invalid vector rendering')
        return svg
      },
      async render(plant, verify = false, size = 384, turns = 1) {
        const data = await page.evaluate(
          (args) => window.engine.render(...args),
          [plant, verify, size, turns],
        )
        check()
        return Buffer.from(data.split(',')[1], 'base64')
      },
      async model(plant, filename, { high = false, animation = 'static', atlas = true } = {}) {
        await page.evaluate((args) => window.engine.prepare(...args), [plant, high, animation, atlas])
        const [download] = await Promise.all([
          page.waitForEvent('download'),
          page.evaluate(() => window.engine.download()),
        ])
        await download.saveAs(filename)
        await download.delete()
        check()
        const data = await readFile(filename)
        const result = await validator.validateBytes(data, { maxIssues: 6 })
        if (result.issues.numErrors)
          throw Error('GLB validation failed for ' + plant.id + ' ' + JSON.stringify(result.issues))
        if (animation !== 'static' && !result.info.animationCount)
          throw Error('No animation could be made with these settings')
        // Read the scale embedded in the exported model. The last sprite
        // preview can use a different style from the requested 3D asset.
        const measurements = {}
        const roots = plant.rootreach && byID(plant.id).group === 'Trees'
        if (
          roots ||
          plant.espalier ||
          ['Voxel', 'Snowcap', 'Layered wood', 'Wirework', 'Origami', 'Beadwork', 'Crystal'].includes(
            plant.style,
          )
        ) {
          const gltf = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
          const extras = gltf.nodes.find((node) => node.extras?.groveform)?.extras
          if (roots) {
            const data = extras?.roots
            if (!Number.isInteger(data?.paths) || data.paths <= 0 || !(data.radiusMeters > 0))
              throw Error('Missing surface root dimensions')
            measurements.roots = data
          }
          if (plant.espalier) {
            const data = extras?.espalier
            if (!Number.isInteger(data?.guides) || !(data.widthMeters > 0 && data.depthMeters > 0))
              throw Error('Missing espalier dimensions')
            measurements.espalier = data
          }
          if (plant.style === 'Voxel') {
            const voxel = extras?.voxel
            if (!voxel?.rows || !(voxel.edgeMeters > 0)) throw Error('Missing voxel dimensions')
            measurements.voxel = voxel
          } else if (plant.style === 'Layered wood') {
            const veneer = extras?.veneer
            if (!veneer?.layers || !(veneer.thicknessMeters > 0))
              throw Error('Missing wood layer dimensions')
            measurements.veneer = veneer
          } else if (plant.style === 'Crystal') {
            const cut = extras?.crystal
            if (
              !Number.isInteger(cut?.prisms) ||
              cut.prisms < 0 ||
              cut.facets !== 3 * plant.crystalsides * cut.prisms
            )
              throw Error('Missing crystal cut measurements')
            measurements.crystal = cut
          } else if (plant.style === 'Beadwork') {
            const beads = extras?.beadwork
            if (
              !Number.isInteger(beads?.stems) ||
              beads.stems < 1 ||
              !Number.isInteger(beads.foliage) ||
              beads.foliage < 0
            )
              throw Error('Missing bead counts')
            measurements.beadwork = beads
          } else if (plant.style === 'Origami') {
            const origami = extras?.origami
            if (!origami?.pieces || !origami.creases) throw Error('Missing paper fold measurements')
            measurements.origami = origami
          } else if (plant.style === 'Wirework') {
            const wire = extras?.wire
            if (!wire?.strands || !(wire.lengthMeters > 0)) throw Error('Missing wire measurements')
            measurements.wire = wire
          } else if (plant.style === 'Snowcap') {
            const snow = extras?.snow
            if (!Number.isFinite(snow?.peakMeters) || snow.peakMeters < 0)
              throw Error('Missing snow depth')
            measurements.snow = snow
          }
        }
        return {
          ...measurements,
          triangles: result.info.totalTriangleCount,
          vertices: result.info.totalVertexCount,
          materials: result.info.materialCount,
          animationCount: result.info.animationCount,
          warnings: result.issues.numWarnings,
        }
      },
      async close() {
        await browser.close()
      },
    }
  } catch (e) {
    await browser.close()
    throw e
  }
}
