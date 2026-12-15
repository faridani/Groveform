// Rebuild the README motion studies with Chrome and FFmpeg. An optional
// argument supplies the original screen recording for the Corn Poppy GIF.
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile, stat, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { root } from './headless.mjs'
import { isVector } from '../src/parameters.js'

const output = join(root, 'docs/gallery')
const checks = join(root, '.checks')
await mkdir(output, { recursive: true })
await mkdir(checks, { recursive: true })
const frames = await mkdtemp(join(checks, 'gallery-'))
const palette =
  'setsar=1,split[a][b];[a]palettegen=max_colors=192:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle'
const filter = 'fps=25/2,scale=312:432:flags=lanczos,' + palette
function encode(name, input, graph = filter) {
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      ...input,
      '-an',
      '-filter_complex',
      graph,
      '-loop',
      '0',
      '-y',
      join(output, name + '.gif'),
    ],
    { windowsHide: true },
  )
}
if (process.argv[2]) encode('corn-poppy', ['-i', process.argv[2]])
const { outputFiles } = await build({
  entryPoints: [join(root, 'tools/gallery-frame.js')],
  bundle: true,
  write: false,
  minify: true,
})
const browser = await chromium.launch({
  ...(process.env.GROVEFORM_BROWSER
    ? { executablePath: process.env.GROVEFORM_BROWSER }
    : { channel: 'chrome' }),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 468, height: 648 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/*', async (route) => {
    const { origin, pathname } = new URL(route.request().url())
    if (origin !== 'http://groveform.invalid') return route.abort()
    if (pathname === '/')
      return route.fulfill({
        contentType: 'text/html',
        body: `<!doctype html>
    <style>
    @font-face{font-family:dm;src:url(/font.woff2)}
    body{margin:0;height:100vh;background:radial-gradient(ellipse at 45% 34%, #f8f8f4, #edf0e9 65%, #e2e7df)}
    #viewport{position:absolute;inset:0;display:grid;place-items:center;overflow:hidden}
    canvas,.vector{position:absolute}
    canvas{inset:0;width:100%;height:100%}
    nav{display:flex;white-space:nowrap;width:max-content;position:absolute;top:18px;left:50%;transform:translateX(-50%);font:600 18px dm, sans-serif;padding:4px;background:#ffffffca;color:#486456;border-radius:15px}
    nav span{padding:6px 14px;border-radius:11px}
    nav .active{color:white;background:#1c6047}
    [hidden]{display:none!important}
    </style><div id="viewport"></div><nav hidden></nav>`,
      })
    if (pathname === '/font.woff2')
      return route.fulfill({ path: join(root, 'dist/dm-sans.woff2'), contentType: 'font/woff2' })
    if (/^\/assets\/bark_brown_02_(diff|nor_gl|rough)_2k\.jpg$/.test(pathname))
      return route.fulfill({ path: join(root, pathname), contentType: 'image/jpeg' })
    return route.abort()
  })
  await page.goto('http://groveform.invalid/')
  await page.addScriptTag({ content: outputFiles[0].text })
  await page.evaluate(() => window.gallery.ready)

  let number = 0
  const plant = (params) => page.evaluate((p) => window.gallery.plant(p), params)
  const advance = (orbit) => page.evaluate((a) => window.gallery.advance(a), orbit)
  async function capture(repeat = 1) {
    const data = await page.screenshot()
    if (errors.length) throw Error(errors.join('\n'))
    for (let i = 0; i < repeat; i++) await writeFile(join(frames, number++ + '.png'), data)
  }
  async function finish(name) {
    encode(name, ['-framerate', '25/2', '-i', join(frames, '%d.png'), '-frames:v', String(number)])
    console.log(
      name,
      number,
      'frames',
      Math.round((await stat(join(output, name + '.gif'))).size / 1024),
      'KiB',
    )
    number = 0
  }

  // Label set changes and growth differences use a fixed seed and camera.
  const surfaces = [
    'Natural',
    'Cartoon',
    'Cubism',
    'Voxel',
    'Snowcap',
    'Layered wood',
    'Clay',
    'Porcelain',
    'Stained glass',
    'Wirework',
    'Origami',
    'Beadwork',
    'Crystal',
    'Low poly',
    'Pixel art',
    'Ink',
    'Cut paper',
    'Watercolor',
    'Screen print',
    'Embroidery',
    'Cyanotype',
    'Mosaic',
    'Quilling',
    'Art Deco',
    'Neon',
    'Illustration',
  ]
  for (const style of surfaces) {
    const flat = isVector(style)
    await plant({
      id: 'maple',
      mode: flat ? '2D' : '3D',
      style,
      options: { width: 0.96 },
      zoom: style === 'Cyanotype' || style === 'Neon' ? 1 : flat ? 1.18 : 0.96,
      labels: [style],
      active: style,
    })
    await capture(14)
  }
  await finish('maple-styles')

  // Follow three sculptures through a camera arc and a full wind cycle.
  async function sculpture(style, key, unit, poses) {
    for (const [id, name, amount, zoom, tilt] of poses) {
      const title = name + ' · ' + amount + unit
      await plant({
        id,
        style,
        options: { seed: 4281, [key]: amount, windOn: true, wind: 38, torsion: 42 },
        zoom,
        labels: [title],
        active: title,
      })
      for (let i = 0; i < 50; i++) {
        const phase = (i * 2 * Math.PI) / 50
        await advance([0.38 + 0.95 * Math.sin(phase), tilt + 0.18 * (1 - Math.cos(phase))])
        await capture()
      }
    }
    finishWindStudy(style.toLowerCase(), 568)
  }
  function finishWindStudy(name, height) {
    encode(
      name,
      [0, 50, 100].flatMap((start) => [
        '-framerate',
        '25/2',
        '-start_number',
        String(start),
        '-i',
        join(frames, '%d.png'),
      ]),
      `[0:v][1:v][2:v]hstack=inputs=3,trim=end_frame=50,fps=10,crop=1404:${height}:0:0,scale=702:${height / 2}:flags=lanczos,` +
        palette.replace('max_colors=192', 'max_colors=128'),
    )
    number = 0
  }
  await sculpture('Wirework', 'wirewidth', '%', [
    ['apple', 'Apple tree', 70, 0.92, 0.15],
    ['lotus', 'Sacred lotus', 110, 1.03, 0.41],
    ['monstera', 'Monstera', 160, 0.96, 0.18],
  ])
  await sculpture('Origami', 'foldangle', '°', [
    ['maple', 'Japanese maple', 30, 0.92, 0.16],
    ['lotus', 'Sacred lotus', 45, 1.04, 0.3],
    ['poppy', 'Corn poppy', 56, 1.04, 0.31],
  ])

  await sculpture('Beadwork', 'beadsize', '%', [
    ['maple', 'Japanese maple', 80, 0.96, 0.15],
    ['sunflower', 'Sunflower', 105, 0.83, 0.18],
    ['traveler', 'Traveler’s tree', 135, 0.94, 0.19],
  ])

  await sculpture('Crystal', 'crystaltip', '%', [
    ['ginkgo', 'Ginkgo', 20, 0.91, 0.18],
    ['lotus', 'Sacred lotus', 42, 1.17, 0.32],
    ['traveler', 'Traveler’s tree', 62, 0.98, 0.16],
  ])

  // Compare silhouettes at the same scale, with a fixed seed.
  for (const taper of [-80, 0, 80]) {
    const title = 'Crown taper ' + (taper > 0 ? '+' : '') + taper + '%'
    await plant({
      id: 'maple',
      season: 'Spring',
      style: 'Natural',
      options: { taper },
      zoom: 0.99,
      labels: [title],
      active: title,
    })
    await capture()
  }
  function comparison(name, height = 536) {
    execFileSync(
      'ffmpeg',
      [
        '-hide_banner',
        '-loglevel',
        'error',
        ...[0, 1, 2].flatMap((i) => ['-i', join(frames, i + '.png')]),
        '-filter_complex',
        `hstack=inputs=3,crop=1404:${height}:0:0,scale=1053:-2:flags=lanczos`,
        '-frames:v',
        '1',
        '-y',
        join(output, name + '.png'),
      ],
      { windowsHide: true },
    )
    number = 0
  }
  comparison('maple-taper')

  for (const fluting of [0, 50, 100]) {
    const title = 'Trunk fluting · ' + fluting + '%'
    await plant({
      id: 'baobab',
      style: 'Natural',
      options: { seed: 4281, fluting, width: 0.88, twist: 22, branches: 9 },
      zoom: 1.02,
      labels: [title],
      active: title,
    })
    await advance([0.35, 0.095])
    await capture()
  }
  comparison('baobab-fluting', 626)

  for (const [id, name] of [
    ['fern', 'Sword fern'],
    ['sunflower', 'Sunflower'],
    ['lemon', 'Lemon tree'],
  ]) {
    const options = id === 'fern' ? { branches: 12, fullness: 92 } : {}
    await plant({
      id,
      mode: '2D',
      style: 'Cyanotype',
      options: { ...options, width: 1.02 },
      zoom: 1.07,
      labels: [name],
      active: name,
    })
    await capture()
  }
  comparison('cyanotype', 594)

  for (const [id, label, tilesize] of [
    ['maple', 'Japanese maple', 130],
    ['lotus', 'Sacred lotus', 105],
    ['agave', 'Blue agave', 85],
  ]) {
    const title = label + ' · ' + tilesize + '%'
    await plant({
      id,
      mode: '2D',
      season: id === 'maple' ? 'Autumn' : 'Summer',
      style: 'Mosaic',
      options: { tilesize, width: 1.02, seed: id === 'maple' ? 7216 : 4281 },
      labels: [title],
      active: title,
      zoom: 1.19,
    })
    await capture()
  }
  comparison('mosaic', 599)

  for (const [id, label, coilspacing] of [
    ['spruce', 'Blue spruce', 85],
    ['willow', 'Weeping willow', 130],
    ['poppy', 'Corn poppy', 75],
  ]) {
    const title = label + ' · ' + coilspacing + '%'
    const options =
      id === 'willow'
        ? { gradient: 66, gradientcolor: '#239f94' }
        : id === 'poppy'
          ? { bloomsize: 136, branches: 7, seed: 989 }
          : {}
    await plant({
      id,
      mode: '2D',
      style: 'Quilling',
      options: {
        coilspacing,
        width: 1.02,
        seed: 4281,
        windOn: true,
        wind: 68,
        windtravel: 570,
        windload: 28,
        ...options,
      },
      labels: [title],
      active: title,
      zoom: id === 'spruce' ? 1.07 : 1.14,
    })
    for (let i = 0; i < 50; i++) {
      await advance()
      await capture()
    }
  }
  finishWindStudy('quilling', 600)

  for (const [id, label, fanrays, zoom] of [
    ['maple', 'Japanese maple', 5, 1.14],
    ['echeveria', 'Echeveria', 8, 1.24],
    ['ginkgo', 'Ginkgo', 11, 1.17],
  ]) {
    const title = label + ' · ' + fanrays + ' rays'
    await plant({
      id,
      mode: '2D',
      season: id === 'ginkgo' ? 'Autumn' : 'Summer',
      style: 'Art Deco',
      options: {
        fanrays,
        width: 1.02,
        seed: 4281,
        windOn: true,
        wind: 72,
        windtravel: 540,
        crowntilt: 50,
      },
      labels: [title],
      active: title,
      zoom,
    })
    for (let i = 0; i < 50; i++) {
      await advance()
      await capture()
    }
  }
  finishWindStudy('art-deco', 600)

  // The backing stays fixed while the lit paths follow the plant.
  for (const [id, label, tubewidth] of [
    ['spruce', 'Blue spruce', 75],
    ['lotus', 'Sacred lotus', 105],
    ['willow', 'Weeping willow', 130],
  ]) {
    const title = label + ' · ' + tubewidth + '%'
    await plant({
      id,
      mode: '2D',
      style: 'Neon',
      options: {
        tubewidth,
        neonglow: 72,
        neonpanel: 100,
        width: 1.02,
        seed: id === 'lotus' ? 7319 : 4281,
        windOn: true,
        wind: 68,
        windtravel: 540,
        crowntilt: 40,
      },
      labels: [title],
      active: title,
      zoom: 1.04,
    })
    for (let i = 0; i < 50; i++) {
      await advance()
      await capture()
    }
  }
  finishWindStudy('neon', 610)

  for (const balance of [-95, 0, 95]) {
    const title = 'Crown balance ' + (balance > 0 ? '+' : '') + balance + '%'
    await plant({
      id: 'oak',
      mode: '2D',
      style: 'Screen print',
      options: { balance, width: 1.1 },
      zoom: 1.18,
      labels: [title],
      active: title,
    })
    await capture()
  }
  comparison('oak-balance')

  for (const spiral of [-210, 0, 210]) {
    const title = 'Growth spiral ' + (spiral > 0 ? '+' : '') + spiral + '°'
    await plant({
      id: 'calla',
      style: 'Natural',
      options: { spiral, seed: 872, branches: 7 },
      zoom: 0.98,
      labels: [title],
      active: title,
    })
    await capture()
  }
  comparison('calla-spiral', 606)

  // Three synchronized studies of the same control, 40 frames per plant.
  function triptych(name) {
    encode(
      name,
      [0, 40, 80].flatMap((start) => [
        '-framerate',
        '10',
        '-start_number',
        String(start),
        '-i',
        join(frames, '%d.png'),
      ]),
      '[0:v][1:v][2:v]hstack=inputs=3,trim=end_frame=40,scale=810:-2:flags=lanczos,' + palette,
    )
    number = 0
  }

  // Keep the world scale fixed while sweeping Stem bow in three views.
  for (const [id, mode, style, width, name] of [
    ['poppy', '2D', 'Screen print', 1.02, 'Poppy'],
    ['palm', '3D', 'Natural', 0.81, 'Palm'],
    ['cypress', '2.5D', 'Low poly', 0.24, 'Cypress'],
  ]) {
    for (let i = 0; i < 40; i++) {
      const stembow = Math.round(24 * Math.sin((i * Math.PI) / 20))
      const title = name + ' · ' + (stembow > 0 ? '+' : '') + stembow + '%'
      const padding = Math.abs(stembow) / 50
      const zoom =
        mode === '2D'
          ? ((width * 1.38 + padding) * 0.88) / 1.04
          : mode === '3D'
            ? Math.max((1.41 * 468) / 648, width * 1.15 + 0.05 + padding) / 1.24
            : 1.05
      await plant({
        id,
        mode,
        style,
        zoom,
        options: {
          width,
          seed: 4281,
          stembow,
          ...(id === 'poppy' ? { fullness: 100, girth: 155 } : {}),
        },
        labels: [title],
        active: title,
      })
      await capture()
    }
  }
  triptych('stem-bow')

  for (const [id, mode, style, zoom, name] of [
    ['banana', '2D', 'Mosaic', 1.25, 'Banana'],
    ['agave', '3D', 'Natural', 1.13, 'Agave'],
    ['lotus', '2.5D', 'Low poly', 1.03, 'Lotus'],
  ]) {
    for (let i = 0; i < 40; i++) {
      const leafwidth = Math.round(120 - 80 * Math.cos((i * Math.PI) / 20))
      const title = name + ' · ' + leafwidth + '%'
      await plant({
        id,
        mode,
        style,
        zoom,
        options: { seed: 5241, leafwidth },
        labels: [title],
        active: title,
      })
      await capture()
    }
  }
  triptych('leaf-width')

  // Keep leaf size, count and seed fixed as the clusters close the gaps.
  for (const [id, mode, style, season, zoom, name, options] of [
    ['maple', '2D', 'Illustration', 'Summer', 1.12, 'Maple', { width: 1.02, branches: 9 }],
    ['pine', '3D', 'Natural', 'Summer', 1, 'Stone pine', { branches: 9 }],
    ['ginkgo', '2.5D', 'Cartoon', 'Autumn', 0.98, 'Ginkgo', { branches: 10 }],
  ]) {
    for (let i = 0; i < 40; i++) {
      const clusterspread = Math.round(100 - 70 * Math.cos((i * Math.PI) / 20))
      const title = name + ' · ' + clusterspread + '%'
      await plant({
        id,
        mode,
        style,
        season,
        zoom,
        frameHeight: mode === '3D' ? 1.84 : mode === '2.5D' ? 1.5 : undefined,
        options: { seed: 4281, ...options, clusterspread },
        labels: [title],
        active: title,
      })
      await capture()
    }
  }
  triptych('cluster-spread')

  // Keep the summer flowers and geometry fixed while leaf colors advance.
  for (const [id, mode, style, zoom, label, options] of [
    ['cherry', '2D', 'Illustration', 1.18, 'Cherry', { width: 1.08 }],
    ['ginkgo', '3D', 'Natural', 1.12, 'Ginkgo', { branches: 10, width: 0.86 }],
    ['lotus', '2.5D', 'Low poly', 1.03, 'Lotus', {}],
  ]) {
    for (let i = 0; i < 40; i++) {
      const seasontint = 100 - Math.abs(i - 20) * 10
      const title =
        label +
        ' · ' +
        (seasontint < 0 ? 'Spring ' : seasontint > 0 ? 'Autumn ' : 'Summer') +
        (seasontint ? Math.abs(seasontint) + '%' : '')
      await plant({
        id,
        mode,
        style,
        zoom,
        labels: [title],
        active: title,
        options: { seed: 4281, ...options, seasontint },
      })
      await capture()
    }
  }
  triptych('seasonal-tint')

  // Show the same apple tree face on, at an angle and nearly edge on.
  for (const [mode, style, name] of [
    ['2D', 'Illustration', 'Front'],
    ['2.5D', 'Cartoon', 'Isometric'],
    ['3D', 'Natural', 'Side'],
  ]) {
    for (let i = 0; i < 40; i++) {
      const espalier = Math.round(50 - 50 * Math.cos((i * Math.PI) / 20))
      const title = name + ' · ' + espalier + '%'
      // Compensate for the extra width reserved for trained branches.
      const zoom = mode === '2D' ? 1.22 : (1.292 + (0.2484 * espalier) / 100) / 1.25
      await plant({
        id: 'apple',
        mode,
        style,
        zoom,
        options: { seed: 4281, espalier },
        labels: [title],
        active: title,
      })
      if (mode === '3D') await advance([1.46, 0.16])
      await capture()
    }
  }
  triptych('espalier')

  // Hold the crown and camera steady while the ground roots spread.
  for (const [id, name, style, mode] of [
    ['oak', 'Oak', 'Natural', '3D'],
    ['maple', 'Maple', 'Cartoon', '2.5D'],
    ['mangrove', 'Mangrove', 'Natural', '3D'],
  ]) {
    for (let i = 0; i < 40; i++) {
      const rootreach = Math.round(50 - 50 * Math.cos((i * Math.PI) / 20))
      const title = name + ' · ' + rootreach + '%'
      await plant({
        id,
        mode,
        style,
        options: { seed: 4281, girth: 135, rootreach },
        labels: [title],
        active: title,
        zoom: mode === '2.5D' ? 0.98 : 1.06,
      })
      if (mode === '3D') await advance([0.42, 0.29])
      await capture()
    }
  }
  triptych('root-reach')

  for (const gradient of [-100, 0, 100]) {
    const title = 'Leaf gradient ' + (gradient > 0 ? '+' : '') + gradient + '%'
    await plant({
      id: 'birch',
      style: 'Natural',
      options: { gradient, gradientcolor: '#ff961a', seed: 872 },
      zoom: 1.1,
      labels: [title],
      active: title,
    })
    await capture()
  }
  comparison('birch-gradient', 648)

  for (const blocksize of [50, 100, 200]) {
    const title = 'Block size ' + blocksize + '%'
    await plant({
      id: 'lotus',
      mode: '2.5D',
      style: 'Voxel',
      options: { blocksize, seed: 712 },
      zoom: 1.01,
      labels: [title],
      active: title,
    })
    await capture()
  }
  comparison('lotus-blocks')

  for (const snow of [0, 50, 100]) {
    const title = 'Snow buildup ' + snow + '%'
    await plant({
      id: 'fir',
      season: 'Winter',
      style: 'Snowcap',
      options: { snow, seed: 872 },
      zoom: 0.96,
      labels: [title],
      active: title,
    })
    await capture()
  }
  comparison('fir-snow', 606)

  for (const layerthickness of [50, 100, 210]) {
    const title = 'Layer thickness ' + layerthickness + '%'
    await plant({
      id: 'baobab',
      style: 'Layered wood',
      options: { layerthickness, seed: 1398, width: 1.09 },
      zoom: 0.98,
      labels: [title],
      active: title,
    })
    await capture()
  }
  comparison('baobab-layers', 606)

  for (const updraft of [0, 0.75, 1.5]) {
    const title = 'Updraft ' + updraft + ' m/s'
    await plant({
      id: 'ginkgo',
      season: 'Autumn',
      options: {
        seed: 813,
        branches: 8,
        fullness: 36,
        shed: 100,
        litter: true,
        gravity: 0.85,
        drag: 100,
        updraft,
        bounce: 80,
      },
      zoom: 0.82,
      labels: [title],
      active: title,
    })
    await page.evaluate(() => window.gallery.effect('shake'))
    for (let i = 0; i < 30; i++) await advance()
    await capture()
  }
  comparison('ginkgo-updraft', 648)

  // Hold release times and the wind field constant in both panels.
  for (const windcarry of [0, 2.5]) {
    const title = 'Wind carry · ' + windcarry + ' m/s'
    await plant({
      id: 'cherry',
      season: 'Spring',
      options: {
        seed: 429,
        height: 5,
        width: 0.91,
        branches: 7,
        fullness: 55,
        bloomsize: 132,
        windOn: true,
        wind: 80,
        direction: 0,
        shear: 55,
        windcarry,
        drag: 95,
        gravity: 0.8,
        updraft: 0.55,
        shed: 79,
        litter: true,
        slide: 25,
      },
      zoom: 0.655,
      pan: [-67, -100],
      labels: [title],
      active: title,
    })
    await advance([0.09, 0.29])
    await capture(5)
    await page.evaluate(() => window.gallery.effect('shake'))
    for (let i = 0; i < 43; i++) {
      await advance()
      await capture(i === 42 ? 7 : 1)
    }
  }
  encode(
    'cherry-wind-carry',
    [0, 54].flatMap((start) => [
      '-framerate',
      '25/2',
      '-start_number',
      String(start),
      '-i',
      join(frames, '%d.png'),
    ]),
    '[0:v][1:v]hstack=inputs=2,trim=end_frame=54,crop=936:480:0:0,scale=702:360:flags=lanczos,' +
      palette,
  )
  number = 0

  // Track the same leaves at each time step, changing only their glide ratio.
  for (const glide of [0, 68]) {
    const title = 'Leaf glide ' + glide + '%'
    await plant({
      id: 'maple',
      season: 'Autumn',
      options: {
        seed: 813,
        height: 5,
        width: 0.92,
        branches: 6,
        size: 145,
        fullness: 40,
        gradient: 72,
        gradientcolor: '#ffba22',
        shed: 85,
        gravity: 0.85,
        drag: 95,
        updraft: 0.5,
        litter: true,
        glide,
      },
      zoom: 0.55,
      labels: [title],
      active: title,
    })
    await advance([0.35, 0.46])
    await capture(4)
    await page.evaluate(() => window.gallery.effect('shake'))
    for (let i = 0; i < 45; i++) {
      await advance()
      await capture(i === 44 ? 6 : 1)
    }
  }
  encode(
    'maple-glide',
    [0, 54].flatMap((start) => [
      '-framerate',
      '25/2',
      '-start_number',
      String(start),
      '-i',
      join(frames, '%d.png'),
    ]),
    '[0:v][1:v]hstack=inputs=2,trim=end_frame=54,scale=624:432:flags=lanczos,' + palette,
  )
  number = 0

  // Sample the same ginkgo twice. Only the number of rebounds changes.
  for (const rebounds of [1, 4]) {
    const title = rebounds === 1 ? '1 rebound' : '4 rebounds'
    await plant({
      id: 'ginkgo',
      season: 'Autumn',
      options: {
        seed: 4281,
        height: 5,
        width: 0.68,
        branches: 6,
        size: 170,
        fullness: 26,
        shed: 90,
        gravity: 0.7,
        drag: 0,
        litter: true,
        bounce: 100,
        slide: 85,
        rebounds,
      },
      zoom: 0.92,
      labels: [title],
      active: title,
    })
    await advance([0.2, 0.16])
    await capture(4)
    await page.evaluate(() => window.gallery.effect('shake'))
    for (let i = 0; i < 55; i++) {
      await advance()
      await capture(i === 54 ? 6 : 1)
    }
  }
  encode(
    'ginkgo-rebounds',
    [0, 64].flatMap((start) => [
      '-framerate',
      '25/2',
      '-start_number',
      String(start),
      '-i',
      join(frames, '%d.png'),
    ]),
    // Keep the leaf litter visible in a magnified strip below each tree.
    '[0:v][1:v]hstack=inputs=2,trim=end_frame=64,split[top][base];' +
      '[top]crop=936:576:0:0,scale=624:384:flags=lanczos,setsar=1,pad=624:388:0:0:white[t];' +
      '[base]crop=936:126:0:444,split[a1][a2];[a1]crop=234:126:117:0[l];[a2]crop=234:126:585:0[r];' +
      '[l][r]hstack=inputs=2,scale=624:168:flags=lanczos,setsar=1[b1];' +
      '[t][b1]vstack=inputs=2,drawbox=x=311:y=0:w=2:h=ih:c=white:t=fill,' +
      palette,
  )
  number = 0

  // Compare the same shake over two surfaces, keeping the release and impact speeds fixed.
  for (const friction of [0.02, 0.85]) {
    const title = 'Friction ' + friction.toFixed(2)
    await plant({
      id: 'apple',
      season: 'Autumn',
      options: {
        seed: 4281,
        height: 4,
        width: 0.74,
        branches: 6,
        size: 155,
        fullness: 33,
        shed: 92,
        gravity: 0.8,
        drag: 70,
        litter: true,
        slide: 100,
        friction,
      },
      zoom: 0.76,
      labels: [title],
      active: title,
    })
    await advance([0.25, 0.64])
    await capture(4)
    await page.evaluate(() => window.gallery.effect('shake'))
    for (let i = 0; i < 44; i++) {
      await advance()
      await capture(i === 43 ? 8 : 1)
    }
  }
  encode(
    'apple-friction',
    [0, 55].flatMap((start) => [
      '-framerate',
      '25/2',
      '-start_number',
      String(start),
      '-i',
      join(frames, '%d.png'),
    ]),
    '[0:v][1:v]hstack=inputs=2,trim=end_frame=55,scale=702:486:flags=lanczos,' +
      'drawbox=x=350:y=0:w=2:h=ih:c=white:t=fill,' +
      palette,
  )
  number = 0

  // Replay Test bend at half speed, with the same plant and push on both sides.
  for (const shaketravel of [0, 260]) {
    const title = 'Shake travel ' + shaketravel + ' ms'
    await plant({
      id: 'foxglove',
      options: { shaketravel, seed: 4281, force: 170, damping: 26, flexibility: 145, branches: 5 },
      zoom: 1.06,
      labels: [title],
      active: title,
    })
    await page.evaluate(() => window.gallery.effect('bend'))
    await capture(5)
    for (let i = 0; i < 55; i++) {
      await page.evaluate(() => window.gallery.advance(null, 1000 / 30))
      await capture()
    }
  }
  encode(
    'foxglove-shake',
    [0, 60].flatMap((start) => [
      '-framerate',
      '15',
      '-start_number',
      String(start),
      '-i',
      join(frames, '%d.png'),
    ]),
    '[0:v][1:v]hstack=inputs=2,trim=end_frame=60,scale=624:432:flags=lanczos,' + palette,
  )
  number = 0

  // Render two synchronized four-second loops, varying only one control.
  async function windComparison(id, key, label, unit, value, options) {
    for (const amount of [0, value]) {
      const title = label + ' ' + amount + unit
      await plant({
        id,
        options: { windOn: true, wind: 100, ...options, [key]: amount },
        zoom: 1.06,
        labels: [title],
        active: title,
      })
      for (let i = 0; i < 50; i++) {
        await capture()
        await advance()
      }
    }
    encode(
      id + '-' + key,
      [0, 50].flatMap((start) => [
        '-framerate',
        '25/2',
        '-start_number',
        String(start),
        '-i',
        join(frames, '%d.png'),
      ]),
      '[0:v][1:v]hstack=inputs=2,trim=end_frame=50,scale=624:432:flags=lanczos,' + palette,
    )
    number = 0
  }
  await windComparison('spruce', 'rootsway', 'Root sway', '%', 100, {
    seed: 4281,
    direction: 340,
    gusts: 48,
    flexibility: 52,
    flutter: 38,
    veer: 30,
  })
  await windComparison('acacia', 'crowntilt', 'Crown tilt', '%', 100, {
    seed: 4281,
    width: 1.64,
    flexibility: 158,
    gusts: 24,
    inertia: 16,
    flutter: 25,
  })
  await windComparison('pampas', 'windtravel', 'Wind travel', ' ms', 1440, {
    seed: 4281,
    direction: 0,
    width: 1.26,
    fullness: 95,
    flexibility: 175,
    gusts: 30,
    flutter: 38,
  })
  await windComparison('birch', 'windload', 'Steady wind load', '%', 100, {
    seed: 4281,
    direction: 340,
    gusts: 32,
    flexibility: 140,
    inertia: 36,
    flutter: 58,
  })
  await windComparison('bottlebrush', 'inertia', 'Branch inertia', '%', 85, {
    seed: 4281,
    gusts: 90,
    torsion: 42,
    flutter: 47,
    flexibility: 168,
  })
  await windComparison('bamboo', 'veer', 'Wind veer', '°', 165, {
    seed: 872,
    branches: 6,
    gusts: 24,
    flutter: 60,
    flexibility: 188,
  })

  const healthLabels = ['Healthy', 'Semi-healthy', 'Sick']
  for (const health of healthLabels) {
    await plant({ id: 'birch', options: { health }, zoom: 1.1, labels: healthLabels, active: health })
    await capture(20)
  }
  await finish('birch-health')

  for (const [bloom, bloomsize, accent] of [
    [26, 80, '#fa6827'],
    [64, 90, '#ff7f3b'],
    [100, 110, '#e5252d'],
    [100, 126, '#9242b6'],
    [70, 114, '#ed789c'],
  ]) {
    const title = bloom + '% density · ' + bloomsize + '% size'
    await plant({
      id: 'poppy',
      style: 'Natural',
      options: { bloom, bloomsize, accent, width: 0.86 },
      zoom: 1.06,
      labels: [title],
      active: title,
    })
    await capture(16)
  }
  await finish('poppy-blooms')

  const modes = ['2D', '2.5D', '3D']
  await plant({
    id: 'sunflower',
    mode: '2D',
    style: 'Illustration',
    zoom: 1.18,
    labels: modes,
    active: '2D',
  })
  await capture(17)
  await plant({
    id: 'sunflower',
    mode: '2.5D',
    style: 'Low poly',
    zoom: 1.08,
    labels: modes,
    active: '2.5D',
  })
  for (let i = 0; i < 28; i++) {
    await advance([0.42 + i * 0.037, Math.PI / 6])
    await capture()
  }
  await plant({ id: 'sunflower', zoom: 1.05, labels: modes, active: '3D' })
  for (let i = 0; i < 40; i++) {
    const t = i / 39
    await advance([1.42 - 1.85 * t, 0.12 + 0.39 * (1 - t) ** 2])
    await capture()
  }
  await finish('sunflower-views')

  const seasons = ['Spring', 'Summer', 'Autumn', 'Winter']
  for (const [id, zoom] of [
    ['ginkgo', 1.09],
    ['london-plane', 0.93],
    ['pohutukawa', 1.03],
    ['brisbane-box', 1.08],
    ['magnolia', 1.03],
    ['scots-pine', 1.05],
    ['eurasian-aspen', 1.04],
    ['douglas-fir', 1.05],
    ['mango', 1.02],
    ['monterey-pine', 0.91],
    ['black-locust', 0.98],
    ['sweet-orange', 1.08],
    ['oil-palm', 1.21],
    ['quaking-aspen', 1.05],
    ['norway-spruce', 1.08],
    ['red-maple', 1.03],
    ['cacao', 1.18],
    ['ponderosa-pine', 1.04],
    ['rubber-tree', 1.04],
    ['river-red-gum', 1.01],
    ['black-spruce', 1.04],
    ['arabica-coffee', 1.04],
    ['almond', 1.04],
    ['european-beech', 0.93],
    ['dahurian-larch', 1.04],
    ['avocado', 0.974],
    ['lodgepole-pine', 1.08],
    ['white-mulberry', 0.944],
    ['neem', 0.97],
    ['european-pear', 1.047],
    ['koa', 0.98],
    ['hapuu', 1.02],
    ['ohia-lehua', 1.02],
    ['jade-vine', 0.94],
    ['waling-waling', 1.12],
    ['narra', 0.882],
  ]) {
    for (const season of seasons) {
      await plant({ id, season, labels: seasons, active: season, zoom })
      await capture(16)
    }
    await finish(id + '-seasons')
  }

  await plant({
    id: 'dandelion',
    season: 'Autumn',
    mode: '2D',
    style: 'Illustration',
    options: {
      fullness: 100,
      bloomsize: 115,
      windOn: true,
      wind: 70,
      shed: 46,
      gravity: 0.55,
      drag: 86,
      glide: 72,
    },
    labels: ['Shake · 46%'],
    active: 'Shake · 46%',
    zoom: 1.11,
  })
  await capture(10)
  await page.evaluate(() => window.gallery.effect('shake'))
  for (let i = 0; i < 25; i++) {
    await advance(null, 48)
    await capture(i === 24 ? 10 : 1)
  }
  await finish('dandelion-shake')

  for (const [id, zoom] of [
    ['fuchsia', 1.26],
    ['frangipani', 1.18],
    ['lantern', 1.16],
    ['rose', 1.12],
    ['traveler', 1.01],
    ['dandelion', 1.08],
    ['holly', 1.08],
    ['lily-of-the-valley', 0.98],
  ]) {
    for (const [index, season] of seasons.entries()) {
      await plant({
        id,
        season,
        labels: seasons,
        active: season,
        options: { windOn: true, wind: 58, inertia: 43, veer: 26 },
        zoom,
      })
      for (let i = 0; i < 20; i++) {
        const t = (index * 20 + i) / 80
        await advance([0.56 + 0.68 * Math.sin(2 * Math.PI * t), 0.13])
        await capture()
      }
    }
    await finish(id + '-seasons')
  }

  await plant({ id: 'lavender', options: { windOn: true, wind: 100, width: 0.93 }, zoom: 1.1 })
  for (let i = 0; i < 50; i++) {
    await capture()
    await advance()
  }
  await finish('lavender-wind')
  for (const [id, event, width] of [
    ['apple', 'shake', 0.78],
    ['jacaranda', 'die', 0.92],
  ]) {
    await plant({
      id,
      options: { width, shed: 58, litter: event === 'shake', gravity: 0.78, drag: 75 },
      zoom: event === 'shake' ? 0.94 : 1.01,
    })
    await capture(9)
    await page.evaluate((action) => window.gallery.effect(action), event)
    for (let i = 0; i < 41; i++) {
      await advance()
      await capture(i === 40 ? 10 : 1)
    }
    await finish(id + '-' + event)
  }
} finally {
  await browser.close()
  await rm(frames, { recursive: true, force: true, maxRetries: 3 })
}
