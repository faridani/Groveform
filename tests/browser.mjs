import { chromium } from 'playwright-core'
import { mkdir, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import validator from 'gltf-validator'
import { unzipSync } from 'fflate'
import { library } from '../src/catalog.js'
await mkdir('.checks', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.error(msg.text().slice(-1200))
      errors.push(msg.text())
    } else if (msg.type() === 'warning') console.log(msg.text().slice(0, 240))
  })
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  const snap = async (name) => page.screenshot({ path: '.checks/' + name + '.png' })
  const click = (selector) => page.locator(selector).click({ timeout: 7500 })
  const ready = async () => {
    await page.waitForSelector('#loading', { state: 'hidden', timeout: 20000 })
    await page.evaluate(() => document.fonts.ready)
  }
  const file = async (name, selector = '#download') => {
    const promise = page.waitForEvent('download', { timeout: 140000 })
    await click(selector)
    const dl = await Promise.race([
      promise,
      page
        .locator('#exportError:not(:empty)')
        .waitFor({ timeout: 140000 })
        .then(async () => {
          throw Error(await page.locator('#exportError').innerText())
        }),
    ])
    await dl.saveAs('.checks/' + name)
    const buffer = await readFile('.checks/' + name)
    console.log(name, buffer.length)
    return buffer
  }
  await page.goto('http://127.0.0.1:' + (process.env.GROVEFORM_PORT || 4692) + '/')
  await ready()
  await snap('editor')
  console.log('Editor loaded')
  if (process.argv.includes('library')) {
    const count = async () => Number(await page.locator('#plantCount').innerText())
    assert.equal(await count(), library.length)
    await page
      .locator('.plant img')
      .evaluateAll((images) => Promise.all(images.map((img) => img.decode())))
    for (const group of ['Trees', 'Plants', 'All']) {
      await click('[data-group="' + group + '"]')
      const expected = library.filter((sp) => group === 'All' || sp.group === group).length
      assert.equal(await count(), expected)
      assert.equal(await page.locator('.plant:visible').count(), expected)
      console.log(group, expected)
    }
    for (const [i, sp] of library.entries()) {
      const card = page.locator('[data-id="' + sp.id + '"]')
      await card.click()
      assert.equal(await page.locator('#species').textContent(), sp.name)
      assert.equal(await page.locator('#latin').textContent(), sp.latin)
      assert.equal(Number(await page.locator('#n-height').inputValue()), sp.height)
      if ((i + 1) % 10 === 0) console.log(i + 1, sp.name)
    }
    await snap(library.at(-1).id)
    await click('[data-id="eurasian-aspen"]')
    assert.equal(await page.inputValue('#n-flutter'), '165')
    await click('[data-id="maple"]')
    assert.equal(await page.inputValue('#n-flutter'), '100')
    for (const [term, id] of [
      ['Pōhutukawa', 'pohutukawa'],
      ['New Zealand Christmas Tree', 'pohutukawa'],
      ['Brush box', 'brisbane-box'],
      ['London plane tree', 'london-plane'],
      ['magnolia', 'magnolia'],
    ]) {
      await page.fill('#search', term)
      assert.equal(await count(), 1, term)
      assert.equal(await page.getAttribute('.plant:visible', 'data-id'), id)
    }
    await page.fill('#search', '')
    await page.locator('[data-id="azalea"]').hover()
    await click('[data-fav="azalea"]')
    await click('[data-group="Favorites"]')
    assert.equal(await count(), 1)
    await click('[data-group="All"]')
    await page.fill('#search', library.find((s) => s.id === 'cherry').latin)
    assert.equal(await count(), 1)
    await click('[data-id="cherry"]')
    await click('[data-season="Spring"]')
    const project = JSON.parse(await file('cherry.grove.json', '#save'))
    assert.equal(project.plant.id, 'cherry')
    assert.equal(project.plant.season, 'Spring')
    await page.fill('#search', '')
    await page.locator('#preset-cherry').scrollIntoViewIfNeeded()
    await snap('cherry')
  } else if (process.argv.includes('quick')) {
    await page.setViewportSize({ width: 1280, height: 768 })
    await snap('laptop')
    await page.setViewportSize({ width: 390, height: 844 })
    await page.reload()
    await ready()
    await snap('phone')
  } else if (process.argv.includes('exports')) {
    for (const clip of ['shake', 'die']) {
      await click('#export')
      await page.selectOption('#clip', clip)
      const glb = await file(clip + '.glb')
      const result = await validator.validateBytes(new Uint8Array(glb), { maxIssues: 3 })
      console.log(clip, JSON.stringify(result.issues))
      assert.equal(result.issues.numErrors, 0)
    }
    await click('#export')
    await page.selectOption('#format', 'portrait')
    await page.selectOption('#quality', 'high')
    const png = await file('portrait.png')
    assert.equal(png.readUInt32BE(16), 1024)
    await page.selectOption('#style', 'Low poly')
    await click('#export')
    await page.selectOption('#format', 'studio')
    await file('poly.zip')
    await click('[data-season="Winter"]')
    await click('#export')
    await page.selectOption('#format', 'studio')
    await file('bare.zip')
  } else if (process.argv.includes('studio')) {
    await click('#export')
    await page.selectOption('#format', 'studio')
    if (process.argv.includes('high')) await page.selectOption('#quality', 'high')
    const data = await file('Groveform.zip')
    const scene = unzipSync(data)['Groveform.glb']
    const result = await validator.validateBytes(scene, { maxIssues: 3 })
    console.log('Studio mesh', JSON.stringify(result.issues))
    assert.equal(result.issues.numErrors, 0)
    console.log(Object.keys(unzipSync(data)))
  } else {
    const json = JSON.parse(await file('plant.grove.json', '#save'))
    assert.equal(json.plant.id, 'maple')
    assert.equal(json.plant.windOn, true)
    assert.equal(json.plant.wind, 28)
    await click('[data-mode="2D"]')
    await snap('2d')
    await click('#export')
    const svg = await file('tree.svg')
    assert.match(svg.toString(), /<path /)
    await click('[data-mode="2.5D"]')
    await snap('iso')
    await page.selectOption('#style', 'Pixel art')
    await snap('pixel')
    await click('#export')
    await page.selectOption('#resolution', '256')
    const png = await file('sheet.png')
    assert.equal(png.readUInt32BE(16), 1024)
    assert.equal(png.readUInt32BE(20), 512)
    await click('[data-mode="3D"]')
    await page.selectOption('#style', 'Natural')
    await click('[data-season="Winter"]')
    await snap('winter')
    assert(await page.isDisabled('#shake'))
    await click('[data-season="Autumn"]')
    await click('#shake')
    await page.waitForTimeout(750)
    await snap('shake')
    await click('#die')
    await page.waitForTimeout(4000)
    await snap('dead')
    await click('#regrow')
    await click('#random')
    await click('#undo')
    await page.fill('#n-height', '7.25')
    await page.press('#n-height', 'Enter')
    await click('[data-group="Plants"]')
    await click('[data-id="agave"]')
    await snap('agave-ui')
    await page.setInputFiles('#inputFile', '.checks/plant.grove.json')
    await page.waitForFunction(() => document.querySelector('#species').textContent === 'Japanese Maple')
    assert.equal(await page.getAttribute('#windToggle', 'aria-pressed'), 'true')
    await click('#export')
    const glb = await file('maple.glb')
    const result = await validator.validateBytes(new Uint8Array(glb), { maxIssues: 10 })
    console.log(JSON.stringify(result.issues))
    assert.equal(result.issues.numErrors, 0)
    const doc = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)))
    assert.equal(doc.animations[0].name, 'wind')
    assert(doc.images.length >= 5)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
