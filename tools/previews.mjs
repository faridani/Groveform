// Generate transparent preset previews by rendering the actual parametric models.
import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { library } from '../src/catalog.js'
await mkdir('assets/presets', { recursive: true })
await mkdir('.checks', { recursive: true })
await build({
  stdin: {
    contents: `
    import {Viewport} from './src/viewport.js'
    import {defaults} from './src/catalog.js'
    window.preview=new Viewport(document.querySelector('main'),()=>{},()=>{})
    window.plant=async (id,options={})=>{
      await preview.ready
      preview.set({...defaults(id),...options})
      preview.draw()
      const blob=await preview.capture(384)
      return new Promise(ok=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.readAsDataURL(blob)})
    }
  `,
    resolveDir: process.cwd(),
  },
  bundle: true,
  outfile: '.checks/preview.js',
})
await writeFile(
  '.checks/preview.html',
  `<!doctype html><base href="../"><style>
  body{margin:0;background:radial-gradient(ellipse at 50% 30%,#f7f7f1,#e3e6df)}
  main{width:100vw;height:100vh}
</style><main></main><script src=".checks/preview.js"></script>`,
)
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--allow-file-access-from-files', '--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 880, height: 825 } })
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) console.log(m.text().slice(-1100))
  })
  page.on('pageerror', (e) => console.error(e))
  await page.goto(pathToFileURL(resolve('.checks/preview.html')).href)
  const only = process.argv.slice(2)
  for (const { id } of library) {
    if (only.length && !only.includes(id)) continue
    const data = await page.evaluate((id) => window.plant(id), id)
    await writeFile('assets/presets/' + id + '.png', Buffer.from(data.split(',')[1], 'base64'))
    await page.screenshot({ path: '.checks/' + id + '.png' })
    console.log(id, data.length)
  }
} finally {
  await browser.close()
}
