import { chromium } from 'playwright-core'
import { mkdir, readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { styles } from '../src/catalog.js'
import { healthStates, slug } from '../src/parameters.js'
const dir = '.checks/controls'
await mkdir(dir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(-800))
  })
  const click = (selector) => page.locator(selector).click({ timeout: 5000 })
  const step = async () =>
    page.evaluate(
      () =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    )
  const num = async (key, value) => {
    const field = page.locator('#n-' + key)
    await field.fill(String(value))
    await field.press('Enter')
  }
  const state = async () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('groveform.project')).plant)
  const snap = async (name, full = false) => {
    await step()
    const data = await (full ? page : page.locator('#viewport')).screenshot({
      path: dir + '/' + name + '.png',
    })
    assert(data.length > 5500, name + ' rendered no geometry')
    return createHash('sha256').update(data).digest('hex')
  }
  await page.goto('http://127.0.0.1:' + (process.env.GROVEFORM_PORT || 4692) + '/')
  await page.waitForSelector('#loading', { state: 'hidden', timeout: 15000 })
  await page.evaluate(() => document.fonts.ready)
  await snap('plant', true)
  const samples = new Set()
  for (const style of styles) {
    await page.selectOption('#style', style)
    samples.add(await snap(slug(style)))
    assert.equal((await state()).style, style)
    if (style === 'Watercolor') {
      for (const format of ['svg', 'png']) {
        await click('#export')
        await page.selectOption('#format', format)
        if (format === 'png') await page.selectOption('#resolution', '512')
        const saved = page.waitForEvent('download', { timeout: 10000 })
        await click('#download')
        const file = dir + '/watercolor-export.' + format
        await (await saved).saveAs(file)
        const bytes = await readFile(file)
        if (format === 'svg') assert.match(bytes.toString(), /filter="url\(#watercolor\)"/)
        else {
          assert.equal(bytes.readUInt32BE(16), 512)
          assert(bytes.length > 5000, 'Expected a painted PNG')
        }
      }
    }
    console.log(style)
  }
  assert.equal(samples.size, styles.length)
  await page.selectOption('#style', 'Natural')
  await click('[data-id="poppy"]')
  await click('#bloomGroup summary')
  const flowers = await snap('poppy-original')
  await num('bloom', 0)
  assert.notEqual(await snap('poppy-bare'), flowers)
  await num('bloom', 100)
  await num('bloomsize', 130)
  await page.locator('#accent').fill('#9d53c0')
  assert.equal((await state()).accent, '#9d53c0')
  await snap('violet-poppy', true)
  await click('#restoreAccent')
  assert.equal((await state()).accent, null)
  await click('[data-id="apple"]')
  assert.equal(await page.locator('#bloomTitle').innerText(), 'Fruit')
  await num('bloomsize', 148)
  await num('maturity', 66)
  await num('lift', 18)
  await snap('apple-young', true)
  assert.equal((await state()).maturity, 66)
  assert.equal((await state()).lift, 18)
  await click('[data-id="ginkgo"]')
  assert(await page.locator('#bloomGroup').isHidden())
  const healthFrames = new Set()
  for (const health of healthStates) {
    await click('[data-health="' + health + '"]')
    healthFrames.add(await snap(slug(health)))
  }
  assert.equal(healthFrames.size, 3)
  const originalCrown = await snap('original-crown')
  await num('taper', -82)
  assert.notEqual(await snap('tapered-crown'), originalCrown)
  await num('lean', 12)
  await num('droop', 44)
  await num('variation', 38)
  const plain = await snap('before-variegation')
  await num('variegation', 88)
  assert.notEqual(await snap('variegated', false), plain)
  await click('#physicsTab')
  await click('[data-weather="Gusts"]')
  await num('shear', 85)
  await snap('weather', true)
  await page.locator('#compass').click({ position: { x: 3, y: 34 } })
  assert(Math.abs((await state()).direction - 180) < 5)
  await num('gravity', 1.4)
  await num('drag', 73)
  await num('force', 124)
  await num('damping', 28)
  await num('shed', 51)
  assert(await page.locator('#groundFields').isHidden())
  await click('#litter')
  await num('slide', 92)
  const unshaken = await state()
  await click('#bendTest')
  await step()
  assert.deepEqual(await state(), unshaken)
  await snap('fall', true)
  const before = await state()
  assert.equal(before.health, 'Sick')
  assert.equal(before.windOn, true)
  assert.equal(before.shear, 85)
  assert.equal(before.lean, 12)
  assert.equal(before.taper, -82)
  assert.equal(before.droop, 44)
  assert.equal(before.variation, 38)
  assert.equal(before.variegation, 88)
  assert.equal(before.gravity, 1.4)
  assert.equal(before.litter, true)
  assert.equal(before.slide, 92)
  const save = page.waitForEvent('download')
  await click('#save')
  const path = dir + '/tuned.grove.json'
  await (await save).saveAs(path)
  assert.deepEqual(JSON.parse(await readFile(path, 'utf8')).plant, before)
  await click('#reset')
  await page.setInputFiles('#inputFile', path)
  await page.waitForFunction(() => document.querySelector('#litter').checked)
  assert.deepEqual(await state(), before)
  assert.equal(await page.locator('#n-taper').inputValue(), '-82')
  await click('#physicsWind')
  await click('#plantTab')
  await click('[data-health="Healthy"]')
  await click('#undo')
  assert.equal((await state()).health, 'Sick')
  await click('#redo')
  assert.equal((await state()).health, 'Healthy')
  await click('#motion')
  await page.fill('#quick-n-wind', '45')
  await page.press('#quick-n-wind', 'Enter')
  assert.equal((await state()).wind, 45)
  await click('#motionMenu button')
  assert(await page.locator('#physicsSettings').isVisible())
  await click('#shake')
  await page.waitForTimeout(3900)
  assert.equal((await state()).loss, 0.51)
  const withLitter = await snap('litter')
  await num('slide', 0)
  assert.notEqual(await snap('no-slide'), withLitter)
  await click('#litter')
  const without = await snap('cleared')
  assert.notEqual(withLitter, without)
  await click('#regrow')
  assert.equal((await state()).loss, 0)
  await page.setViewportSize({ width: 390, height: 844 })
  await step()
  await click('#showRight')
  await snap('mobile', true)
  assert.deepEqual(errors, [])
  console.log('Appearance, health, physics controls, history, save/load and mobile passed')
} finally {
  await browser.close()
}
