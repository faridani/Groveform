import { chromium } from 'playwright-core'
import { readFile, mkdir } from 'node:fs/promises'
import { library } from '../src/catalog.js'
const base64 = async (file) => (await readFile(file)).toString('base64')
const cards = await Promise.all(
  library.map(
    async (s, i) =>
      `<article><small>${String(i + 1).padStart(2, '0')}</small><img src="data:image/png;base64,${await base64('assets/presets/' + s.id + '.png')}"><b class="${s.name.length > 22 ? 'long' : ''}">${s.name}</b><code>${s.id}</code></article>`,
  ),
)
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1150, height: 900 } })
  await page.setContent(`<!doctype html><style>
 @font-face{font-family:studio;src:url(data:font/woff2;base64,${await base64('dist/dm-sans.woff2')})}
 body{font-family:studio,sans-serif;margin:0;padding:34px 41px 42px;background:#f4f6f1;color:#1a3929}
 header{font-size:30px;font-weight:740;letter-spacing:-1.4px;display:flex;align-items:center;gap:11px;margin:0 0 26px}
 header img{width:39px}header span{font:normal 27px Georgia;margin-left:auto;letter-spacing:-1px}
 main{display:grid;grid-template-columns:repeat(5,1fr);gap:11px}
 article{position:relative;display:flex;align-items:center;flex-direction:column;border-radius:12px;background:#fff;border:1px solid #e0e7dc;padding:2px 0 11px}
 article img{object-fit:contain;width:183px;height:134px}
 b{font-size:16px;font-weight:650;line-height:21px;text-align:center;text-wrap:balance}
 b.long{font-size:14px;letter-spacing:-.35px}
 code{font:13px Consolas,monospace;color:#588068;margin-top:3px}
 small{position:absolute;top:8px;left:11px;color:#617868;font-weight:550;font-size:12px}
 </style><header><img src="data:image/svg+xml;base64,${await base64('assets/mark.svg')}">Groveform<span>Plant library · ${cards.length} presets</span></header><main>${cards.join('')}</main>`)
  await page.evaluate(() => document.fonts.ready)
  await mkdir('Examples', { recursive: true })
  await page.screenshot({ fullPage: true, path: 'Examples/Plant library.png' })
} finally {
  await browser.close()
}
