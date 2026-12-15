// Serve only the packaged files at a project subpath. The live check uses
// the deployed website unchanged and a fresh, disposable browser profile.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import validator from 'gltf-validator'
import { library } from '../src/catalog.js'

const live = process.argv.includes('--live')
const site = live ? 'https://faridani.github.io/Groveform/' : 'https://editor.invalid/Groveform/'
const dir = live ? '.checks/pages-live' : '.checks/pages'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (entry) => {
    if (entry.type() === 'error') errors.push(entry.text().slice(-350))
  })
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url())
  })
  page.on('request', (req) => {
    if (!['https:', 'http:'].includes(new URL(req.url()).protocol)) return
    if (req.method() !== 'GET' || !req.url().startsWith(site))
      errors.push(req.method() + ' ' + req.url())
  })
  if (!live)
    await page.route('**/*', async (route) => {
      const url = route.request().url()
      if (!url.startsWith(site)) return route.abort()
      const asset = new URL(url).pathname.slice('/Groveform/'.length) || 'index.html'
      if (!/^[a-z0-9_./-]+$/i.test(asset) || asset.includes('..')) return route.abort()
      return route.fulfill({ path: 'dist/' + asset })
    })
  const response = await page.goto(site)
  assert.equal(response.status(), 200)
  await page.locator('#loading').waitFor({ state: 'hidden' })
  await page.evaluate(() => document.fonts.ready)
  const cards = page.locator('.plant img')
  assert.equal(await cards.count(), library.length)
  await cards.evaluateAll((images) => Promise.all(images.map((img) => img.decode())))
  const file = async (button, name) => {
    const pending = page.waitForEvent('download')
    await page.click(button)
    const download = await pending
    const path = dir + '/' + name
    await download.saveAs(path)
    return readFile(path)
  }
  const pixels = async () =>
    page.locator('#viewport canvas:visible').evaluate(async (canvas) => {
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      return canvas.toDataURL()
    })
  const checkStarter = async () => {
    assert.equal(await page.textContent('#species'), 'Japanese Maple')
    assert.equal(await page.getAttribute('#windToggle', 'aria-pressed'), 'true')
    assert.equal(await page.getAttribute('#physicsWind', 'aria-pressed'), 'true')
    assert.equal(await page.inputValue('#n-wind'), '28')
    const first = await pixels()
    assert((await pixels()) !== first, 'Expected the Japanese Maple to move before any interaction')
  }
  await checkStarter()
  await page.screenshot({ path: dir + '/welcome.png' })
  // Turning wind off and changing species must survive a reload.
  await page.click('#windToggle')
  await page.click('[data-id="ginkgo"]')
  await page.reload()
  await page.locator('#loading').waitFor({ state: 'hidden' })
  assert.equal(await page.textContent('#species'), 'Ginkgo')
  assert.equal(await page.getAttribute('#windToggle', 'aria-pressed'), 'false')
  await page.click('#project')
  await page.click('#new')
  await checkStarter()
  await page.click('[data-season="Autumn"]')
  const project = JSON.parse(await file('#save', 'maple.grove.json'))
  assert.equal(project.plant.season, 'Autumn')
  await page.click('[data-id="ginkgo"]')
  await page.setInputFiles('#inputFile', dir + '/maple.grove.json')
  await page.waitForFunction(() => document.querySelector('#species').textContent === 'Japanese Maple')
  for (const [mode, formats] of [
    ['2D', ['svg', 'png']],
    ['2.5D', ['sheet', 'png', 'glb']],
    ['3D', ['glb', 'png', 'sheet']],
  ]) {
    await page.click('[data-mode="' + mode + '"]')
    await page.click('#export')
    assert.deepEqual(
      await page.locator('#format option').evaluateAll((opts) => opts.map((o) => o.value)),
      formats,
    )
    assert.equal(await page.isVisible('#localExports'), mode !== '2D')
    if (mode === '2D') {
      assert.match((await file('#download', 'maple.svg')).toString(), /<path /)
    } else if (mode === '2.5D') {
      await page.selectOption('#resolution', '128')
      const png = await file('#download', 'maple-sheet.png')
      assert.equal(png.readUInt32BE(16), 512)
      assert.equal(png.readUInt32BE(20), 256)
    } else {
      await page.selectOption('#clip', 'wind')
      const buffer = await file('#download', 'maple.glb')
      const glb = JSON.parse(buffer.toString('utf8', 20, 20 + buffer.readUInt32LE(12)))
      assert.equal(glb.animations[0].name, 'wind')
      const report = await validator.validateBytes(new Uint8Array(buffer), { maxIssues: 3 })
      assert.equal(report.issues.numErrors, 0)
      await page.screenshot({ path: dir + '/editor.png' })
    }
  }
  // Reopen a resting ground layer so that only the friction uniform
  // changes. Compare the WebGL pixels without controls or toast messages.
  Object.assign(project.plant, {
    mode: '3D',
    style: 'Low poly',
    loss: 0.9,
    windOn: false,
    litter: true,
    slide: 100,
    friction: 0.02,
  })
  await page.setInputFiles('#inputFile', {
    name: 'litter.grove.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(project)),
  })
  await page.waitForFunction(() => document.querySelector('#n-friction')?.value === '0.02')
  await page.click('#physicsTab')
  const slick = await pixels()
  await page.fill('#n-friction', '0.85')
  await page.press('#n-friction', 'Enter')
  assert((await pixels()) !== slick, 'Ground friction did not change the rendered litter')
  await page.click('#undo')
  assert((await pixels()) === slick, 'Undo did not restore the original skid distances')
  assert.deepEqual(errors, [])
  console.log(
    site,
    library.length,
    'cards, moving Japanese Maple, session restore, save and open, SVG, sprites, animated GLB and ground friction passed',
  )
} finally {
  await browser.close()
}
