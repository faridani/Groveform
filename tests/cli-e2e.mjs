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
    const job = {
      species: 'sunflower',
      seed: 77 + i,
      animation,
      speed: 1.15,
      health: 'semi-healthy',
      direction: 125,
      shear: 71,
      windload: 84,
      windtravel: 940,
      crowntilt: 91,
      rootsway: 73,
      shaketravel: 230,
      veer: -83,
      windon: true,
      spiral: -131,
      stembow: -19,
      leafwidth: 143,
      variegation: 64,
      gradient: -78,
      gradientcolor: '#fa7b35',
      drag: 80,
      windcarry: 2.45,
      glide: 71,
      litter: true,
      slide: 77,
      friction: 0.47,
      bounce: 94,
      rebounds: 3,
    }
    const {
      models: [model],
    } = generate(job)
    const manifest = JSON.parse(await readFile(model.manifest, 'utf8'))
    assert.equal(manifest.animation, animation)
    assert.equal(manifest.parameters.shear, 71)
    assert.equal(manifest.parameters.windload, 84)
    assert.equal(manifest.parameters.windtravel, 940)
    assert.equal(manifest.parameters.crowntilt, 91)
    assert.equal(manifest.parameters.rootsway, 73)
    assert.equal(manifest.parameters.shaketravel, 230)
    assert.equal(manifest.parameters.veer, -83)
    assert.equal(manifest.parameters.windOn, true)
    assert.equal(manifest.parameters.spiral, -131)
    assert.equal(manifest.parameters.stembow, -19)
    assert.equal(manifest.parameters.leafwidth, 143)
    assert.equal(manifest.parameters.variegation, 64)
    assert.equal(manifest.parameters.gradient, -78)
    assert.equal(manifest.parameters.gradientcolor, '#fa7b35')
    assert.equal(manifest.parameters.slide, 77)
    assert.equal(manifest.parameters.friction, 0.47)
    assert.equal(manifest.parameters.rebounds, 3)
    assert.equal(manifest.parameters.glide, 71)
    assert.equal(manifest.parameters.windcarry, 2.45)
    assert.equal(manifest.mesh.animationCount, 1)
    assert.equal(manifest.mesh.warnings, 0)
    assert.equal(manifest.mesh.voxel, undefined)
    assert.deepEqual(manifest.files, model.files)
    const { preview, project, unity, unreal, textures } = manifest.files
    const saved = JSON.parse(await readFile(join(model.folder, project), 'utf8'))
    assert.equal(saved.plant.rebounds, 3)
    assert.equal(saved.plant.friction, 0.47)
    assert.equal(saved.plant.crowntilt, 91)
    assert.equal(saved.plant.rootsway, 73)
    const data = await readFile(join(model.folder, unreal))
    const baked = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)))
    assert.equal(baked.nodes.find((n) => n.extras?.groveform).extras.groveform.rebounds, 3)
    assert.equal(baked.nodes.find((n) => n.extras?.groveform).extras.groveform.friction, 0.47)
    assert.equal(baked.nodes.find((n) => n.extras?.groveform).extras.groveform.crowntilt, 91)
    assert.equal(baked.nodes.find((n) => n.extras?.groveform).extras.groveform.rootsway, 73)
    const foliage = baked.nodes.find((n) => n.name === 'Foliage')
    const count = baked.meshes[foliage.mesh].primitives[0].targets.length
    assert(animation === 'wind' ? count <= 6 : count >= 30)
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
  // A separate pixel-art sprite pass must not replace the 3D asset's grid
  // measurements in the report or the saved manifest.
  const blocks = generate({
    species: 'lotus',
    style: 'voxel',
    blocksize: 190,
    target: 'unreal',
    seed: 712,
    sprites: 'pixel-art',
    framesize: 128,
  }).models[0]
  const meta = JSON.parse(await readFile(blocks.manifest, 'utf8'))
  assert.equal(meta.parameters.blocksize, 190)
  assert.deepEqual(blocks.mesh.voxel, meta.mesh.voxel)
  const { rows, edgeMeters } = blocks.mesh.voxel
  assert(rows > 0 && Math.abs(rows * edgeMeters - meta.parameters.height) < 0.002)
  const snowy = generate({
    species: 'pine',
    style: 'snowcap',
    snow: 85,
    sprites: 'isometric',
    framesize: 128,
    target: 'unreal',
  }).models[0]
  const winter = JSON.parse(await readFile(snowy.manifest, 'utf8'))
  assert.equal(winter.parameters.snow, 85)
  assert.deepEqual(winter.mesh.snow, snowy.mesh.snow)
  assert(winter.mesh.snow.peakMeters > 0)
  assert.equal(winter.mesh.voxel, undefined)
  assert.equal(meta.mesh.snow, undefined)
  assert.equal(winter.mesh.veneer, undefined)
  const layers = JSON.parse(await readFile('Examples/layered-wood.json', 'utf8'))
  const maple = generate(layers).models[0]
  const wood = JSON.parse(await readFile(maple.manifest, 'utf8'))
  assert.equal(wood.parameters.layerthickness, layers.layerthickness)
  assert.deepEqual(wood.mesh.veneer, maple.mesh.veneer)
  const { layers: sheets, thicknessMeters } = wood.mesh.veneer
  assert.equal(sheets, Math.ceil(wood.parameters.height / thicknessMeters))
  assert.equal(wood.mesh.animationCount, 1)
  assert.equal(wood.mesh.warnings, 0)
  folders.push(maple.folder)
  const wire = JSON.parse(await readFile('Examples/wirework.json', 'utf8'))
  const sculpture = generate(wire).models[0]
  const lotus = JSON.parse(await readFile(sculpture.manifest, 'utf8'))
  assert.equal(lotus.parameters.style, 'Wirework')
  assert.equal(lotus.parameters.wirewidth, wire.wirewidth)
  assert.deepEqual(lotus.mesh.wire, sculpture.mesh.wire)
  assert(lotus.mesh.wire.lengthMeters > lotus.parameters.height && lotus.mesh.wire.strands > 10)
  assert.equal(lotus.mesh.animationCount, 1)
  assert.equal(lotus.mesh.warnings, 0)
  assert.equal(wood.mesh.wire, undefined)
  const binary = await readFile(join(sculpture.folder, sculpture.files.unreal))
  const gltf = JSON.parse(binary.toString('utf8', 20, 20 + binary.readUInt32LE(12)))
  assert(gltf.materials.every((m) => m.pbrMetallicRoughness.metallicFactor > 0.5))
  assert.deepEqual(gltf.nodes.find((n) => n.extras?.wire).extras.wire, lotus.mesh.wire)
  folders.push(sculpture.folder)
  const origami = JSON.parse(await readFile('Examples/origami.json', 'utf8'))
  // Keep the wire and paper versions of the lotus in separate output folders.
  const folds = generate({ ...origami, seed: origami.seed + 1 }).models[0]
  const paper = JSON.parse(await readFile(folds.manifest, 'utf8'))
  assert.equal(paper.parameters.style, 'Origami')
  assert.equal(paper.parameters.foldangle, origami.foldangle)
  assert.equal(paper.mesh.animationCount, 1)
  assert.equal(paper.mesh.warnings, 0)
  assert.deepEqual(paper.mesh.origami, folds.mesh.origami)
  assert(paper.mesh.origami.creases > paper.mesh.origami.pieces && paper.mesh.origami.pieces > 10)
  assert.equal(lotus.mesh.origami, undefined)
  assert.equal(paper.mesh.wire, undefined)
  const glb = await readFile(join(folds.folder, folds.files.unreal))
  const scene = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12)))
  assert(scene.materials.every((m) => m.pbrMetallicRoughness.roughnessFactor === 0.96))
  assert.deepEqual(scene.nodes.find((n) => n.extras?.origami).extras.origami, paper.mesh.origami)
  folders.push(folds.folder)
  const beadwork = JSON.parse(await readFile('Examples/beadwork.json', 'utf8'))
  const beaded = generate(beadwork).models[0]
  const beads = JSON.parse(await readFile(beaded.manifest, 'utf8'))
  assert.equal(beads.parameters.style, 'Beadwork')
  assert.equal(beads.parameters.beadsize, beadwork.beadsize)
  assert.equal(beads.mesh.animationCount, 1)
  assert.equal(beads.mesh.warnings, 0)
  assert.deepEqual(beads.mesh.beadwork, beaded.mesh.beadwork)
  assert(beads.mesh.beadwork.stems > 0 && beads.mesh.beadwork.foliage > 0)
  assert.equal(paper.mesh.beadwork, undefined)
  const beadBytes = await readFile(join(beaded.folder, beaded.files.unreal))
  const beadScene = JSON.parse(beadBytes.toString('utf8', 20, 20 + beadBytes.readUInt32LE(12)))
  assert.deepEqual(beadScene.nodes.find((n) => n.extras?.beadwork).extras.beadwork, beaded.mesh.beadwork)
  assert(
    beadScene.materials.every(
      (m) =>
        m.pbrMetallicRoughness.roughnessFactor === 0.21 &&
        m.pbrMetallicRoughness.metallicFactor === 0.18,
    ),
  )
  assert(beaded.files.unity && beaded.files.unreal && beaded.files.sprites)
  folders.push(beaded.folder)
  const crystal = JSON.parse(await readFile('Examples/crystal.json', 'utf8'))
  const gem = generate({ ...crystal, seed: crystal.seed + 2, crystalsides: 8 }).models[0]
  const cut = JSON.parse(await readFile(gem.manifest, 'utf8'))
  assert.equal(cut.parameters.style, 'Crystal')
  assert.equal(cut.parameters.crystalsides, 8)
  assert.equal(cut.parameters.crystaltip, crystal.crystaltip)
  assert.equal(gem.mesh.animationCount, 1)
  assert.equal(gem.mesh.warnings, 0)
  assert.deepEqual(cut.mesh.crystal, gem.mesh.crystal)
  assert(cut.mesh.crystal.prisms > 0)
  assert.equal(cut.mesh.crystal.facets, 24 * cut.mesh.crystal.prisms)
  const crystalBytes = await readFile(join(gem.folder, gem.files.unreal))
  const crystalScene = JSON.parse(crystalBytes.toString('utf8', 20, 20 + crystalBytes.readUInt32LE(12)))
  assert.deepEqual(crystalScene.nodes.find((n) => n.extras?.crystal).extras.crystal, cut.mesh.crystal)
  assert(
    crystalScene.materials.every(
      ({ pbrMetallicRoughness: m }) => m.roughnessFactor === 0.16 && m.metallicFactor === 0.28,
    ),
  )
  assert(gem.files.unity && gem.files.unreal && gem.files.sprites)
  folders.push(gem.folder)
  const mosaic = JSON.parse(await readFile('Examples/mosaic.json', 'utf8'))
  const tiles = generate(mosaic).models[0]
  const artwork = await readFile(join(tiles.folder, tiles.files.vector), 'utf8')
  assert.match(artwork, /<g id="mosaic"/)
  assert.match(artwork, /<pattern id="stone-/)
  const tiled = JSON.parse(await readFile(tiles.manifest, 'utf8'))
  assert.equal(tiled.parameters.tilesize, mosaic.tilesize)
  assert.equal(tiled.parameters.style, 'Cartoon')
  assert.equal(tiled.mesh.animationCount, 1)
  assert.equal(tiled.mesh.warnings, 0)
  folders.push(tiles.folder)
  const quilling = JSON.parse(await readFile('Examples/quilling.json', 'utf8'))
  const willow = generate(quilling).models[0]
  const rolls = await readFile(join(willow.folder, willow.files.vector), 'utf8')
  assert.match(rolls, /<g id="quilling"/)
  assert.match(rolls, /<pattern id="scroll-/)
  assert.match(rolls, /url\(#coil-light\)/)
  assert.match(rolls, /scale\(1\.3\)/)
  const quilled = JSON.parse(await readFile(willow.manifest, 'utf8'))
  assert.equal(quilled.parameters.coilspacing, quilling.coilspacing)
  assert.equal(quilled.parameters.style, 'Origami')
  assert.equal(quilled.mesh.animationCount, 1)
  assert.equal(quilled.mesh.warnings, 0)
  assert(willow.files.unity && willow.files.unreal && willow.files.sprites)
  folders.push(willow.folder)
  const deco = JSON.parse(await readFile('Examples/art-deco.json', 'utf8'))
  const jade = generate(deco).models[0]
  const inlay = await readFile(join(jade.folder, jade.files.vector), 'utf8')
  assert.match(inlay, /<g id="art-deco" data-rays="8"/)
  assert.match(inlay, /url\(#deco-gold\)/)
  assert.doesNotMatch(inlay, /NaN|undefined|Infinity/)
  const engraved = JSON.parse(await readFile(jade.manifest, 'utf8'))
  assert.equal(engraved.parameters.fanrays, deco.fanrays)
  assert.equal(engraved.parameters.style, 'Stained glass')
  assert.equal(engraved.mesh.animationCount, 1)
  assert.equal(engraved.mesh.warnings, 0)
  assert(jade.files.unity && jade.files.unreal && jade.files.sprites)
  folders.push(jade.folder)
  const sign = JSON.parse(await readFile('Examples/neon.json', 'utf8'))
  const lights = generate(sign).models[0]
  const tubes = await readFile(join(lights.folder, lights.files.vector), 'utf8')
  assert.match(tubes, /<g id="neon"/)
  assert.match(tubes, /filter="url\(#neon-glow\)"/)
  assert.match(tubes, /<rect id="neon-panel"/)
  assert.doesNotMatch(tubes, /NaN|undefined|Infinity/)
  const signInfo = JSON.parse(await readFile(lights.manifest, 'utf8'))
  for (const key of ['tubewidth', 'neonglow', 'neonpanel'])
    assert.equal(signInfo.parameters[key], sign[key])
  assert.equal(signInfo.parameters.style, 'Porcelain')
  assert.equal(signInfo.mesh.animationCount, 1)
  assert.equal(signInfo.mesh.warnings, 0)
  assert(lights.files.unity && lights.files.unreal && lights.files.sprites)
  folders.push(lights.folder)
  const tintJob = JSON.parse(await readFile('Examples/seasonal-tint.json', 'utf8'))
  const tinted = generate(tintJob).models[0]
  const tintReport = JSON.parse(await readFile(tinted.manifest, 'utf8'))
  const tintProject = JSON.parse(await readFile(join(tinted.folder, tinted.files.project), 'utf8'))
  const tintBytes = await readFile(join(tinted.folder, tinted.files.unreal))
  const tintGLB = JSON.parse(tintBytes.toString('utf8', 20, 20 + tintBytes.readUInt32LE(12)))
  assert.equal(tintReport.parameters.seasontint, 50)
  assert.equal(tintProject.plant.seasontint, 50)
  assert.equal(tintProject.plant.season, 'Summer')
  assert.equal(tintGLB.nodes.find((n) => n.extras?.groveform).extras.groveform.seasontint, 50)
  assert.equal(tinted.mesh.animationCount, 1)
  assert.equal(tinted.mesh.warnings, 0)
  assert(tinted.files.unity && tinted.files.unreal && tinted.files.vector && tinted.files.sprites)
  folders.push(tinted.folder)
  const spread = JSON.parse(await readFile('Examples/cluster-spread.json', 'utf8'))
  const stonePine = generate({ ...spread, seed: 4917 }).models[0]
  const pineReport = JSON.parse(await readFile(stonePine.manifest, 'utf8'))
  const pineProject = JSON.parse(await readFile(join(stonePine.folder, stonePine.files.project), 'utf8'))
  const pineBytes = await readFile(join(stonePine.folder, stonePine.files.unreal))
  const pineGLB = JSON.parse(pineBytes.toString('utf8', 20, 20 + pineBytes.readUInt32LE(12)))
  assert.equal(pineReport.parameters.clusterspread, 45)
  assert.equal(pineProject.plant.clusterspread, 45)
  assert.equal(pineGLB.nodes.find((n) => n.extras?.groveform).extras.groveform.clusterspread, 45)
  assert.equal(stonePine.mesh.animationCount, 1)
  assert.equal(stonePine.mesh.warnings, 0)
  assert(
    stonePine.files.unity && stonePine.files.unreal && stonePine.files.vector && stonePine.files.sprites,
  )
  folders.push(stonePine.folder)
  const orchard = JSON.parse(await readFile('Examples/orchard.json', 'utf8'))
  const orchardModel = generate(orchard).models[0]
  const svg = await readFile(join(orchardModel.folder, orchardModel.files.vector), 'utf8')
  assert.match(svg, /<pattern id="etch0"/)
  const sprites = await readFile(join(orchardModel.folder, orchardModel.files.sprites))
  assert.equal(sprites.readUInt32BE(16), orchard.framesize * 4)
  assert.equal(sprites.readUInt32BE(20), orchard.framesize * 2)
  folders.push(orchardModel.folder)
  const training = JSON.parse(await readFile('Examples/espalier.json', 'utf8'))
  const trained = generate(training).models[0]
  const report = JSON.parse(await readFile(trained.manifest, 'utf8'))
  const savedTree = JSON.parse(await readFile(join(trained.folder, trained.files.project), 'utf8'))
  assert.equal(report.parameters.espalier, 100)
  assert.equal(savedTree.plant.espalier, 100)
  assert.deepEqual(report.mesh.espalier, trained.mesh.espalier)
  assert.equal(orchardModel.mesh.espalier, undefined)
  const { widthMeters, depthMeters, guides } = report.mesh.espalier
  assert.equal(guides, 3)
  assert(widthMeters > 3 * depthMeters && depthMeters > 0)
  assert.equal(report.mesh.animationCount, 1)
  assert.equal(report.mesh.warnings, 0)
  assert(trained.files.unity && trained.files.unreal && trained.files.vector && trained.files.sprites)
  folders.push(trained.folder)
  const roots = JSON.parse(await readFile('Examples/root-reach.json', 'utf8'))
  const oak = generate(roots).models[0]
  const oakReport = JSON.parse(await readFile(oak.manifest, 'utf8'))
  const oakProject = JSON.parse(await readFile(join(oak.folder, oak.files.project), 'utf8'))
  const oakBytes = await readFile(join(oak.folder, oak.files.unreal))
  const oakGLB = JSON.parse(oakBytes.toString('utf8', 20, 20 + oakBytes.readUInt32LE(12)))
  assert.equal(oakReport.parameters.rootreach, 100)
  assert.equal(oakProject.plant.rootreach, 100)
  assert.equal(oak.mesh.roots.paths, 20)
  assert(oak.mesh.roots.radiusMeters > 0.25 * oakReport.parameters.height)
  assert.deepEqual(oakReport.mesh.roots, oak.mesh.roots)
  assert.deepEqual(oakGLB.nodes.find((n) => n.extras?.groveform).extras.roots, oak.mesh.roots)
  assert.equal(trained.mesh.roots, undefined)
  assert.equal(oak.mesh.animationCount, 1)
  assert.equal(oak.mesh.warnings, 0)
  assert(oak.files.unity && oak.files.unreal && oak.files.vector && oak.files.sprites)
  folders.push(oak.folder)
  const fluting = JSON.parse(await readFile('Examples/fluting.json', 'utf8'))
  const baobab = generate(fluting).models[0]
  const fluted = JSON.parse(await readFile(baobab.manifest, 'utf8'))
  const baobabProject = JSON.parse(await readFile(join(baobab.folder, baobab.files.project), 'utf8'))
  const bytes = await readFile(join(baobab.folder, baobab.files.unreal))
  const baobabGLB = JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)))
  assert.equal(fluted.parameters.fluting, 100)
  assert.equal(baobabProject.plant.fluting, 100)
  assert.equal(baobabGLB.nodes.find((n) => n.extras?.groveform).extras.groveform.fluting, 100)
  assert.equal(baobab.mesh.animationCount, 1)
  assert.equal(baobab.mesh.warnings, 0)
  assert(baobab.files.unity && baobab.files.unreal && baobab.files.vector && baobab.files.sprites)
  folders.push(baobab.folder)
  const dandelion = JSON.parse(await readFile('Examples/dandelion.json', 'utf8'))
  const puff = generate(dandelion).models[0]
  const puffReport = JSON.parse(await readFile(puff.manifest, 'utf8'))
  const seedDrawing = await readFile(join(puff.folder, puff.files.vector), 'utf8')
  const tufts = [...seedDrawing.matchAll(/data-r="([\d.]+)"/g)].filter((m) => Number(m[1]) < 0.61)
  assert.equal(tufts.length, 64 * puffReport.parameters.branches)
  assert.equal(puffReport.animation, 'shake')
  assert.equal(puffReport.parameters.shed, dandelion.shed)
  assert.equal(puff.mesh.animationCount, 1)
  assert.equal(puff.mesh.warnings, 0)
  assert(puff.files.unity && puff.files.unreal && puff.files.sprites)
  folders.push(puff.folder)
  const holly = JSON.parse(await readFile('Examples/holly.json', 'utf8'))
  const evergreen = generate(holly).models[0]
  const berries = JSON.parse(await readFile(evergreen.manifest, 'utf8'))
  assert.equal(berries.parameters.season, 'Winter')
  assert.equal(berries.parameters.shed, 40)
  assert.equal(berries.animation, 'shake')
  assert.equal(evergreen.mesh.animationCount, 1)
  assert.equal(evergreen.mesh.warnings, 0)
  assert(evergreen.files.unity && evergreen.files.unreal && evergreen.files.sprites)
  const hollyArt = await readFile(join(evergreen.folder, evergreen.files.vector), 'utf8')
  const ranks = [...hollyArt.matchAll(/data-r="([\d.]+)"/g)].map((m) => Number(m[1]))
  assert(ranks.filter((r) => r < 0.4).length > 100)
  assert(ranks.filter((r) => r > 0.4).length > 300)
  folders.push(evergreen.folder)
  const valleyJob = JSON.parse(await readFile('Examples/lily-of-the-valley.json', 'utf8'))
  const valley = generate(valleyJob).models[0]
  const valleyReport = JSON.parse(await readFile(valley.manifest, 'utf8'))
  const bells = await readFile(join(valley.folder, valley.files.vector), 'utf8')
  assert.equal(valleyReport.parameters.id, 'lily-of-the-valley')
  assert.equal(valleyReport.parameters.season, 'Spring')
  assert.equal(valleyReport.animation, 'wind')
  assert((bells.match(/data-stage="bell"/g) || []).length >= 5 * valleyJob.branches)
  assert.equal((bells.match(/data-stage="bud"/g) || []).length, 2 * valleyJob.branches)
  assert.equal(valley.mesh.animationCount, 1)
  assert.equal(valley.mesh.warnings, 0)
  assert(valley.files.unity && valley.files.unreal && valley.files.sprites)
  folders.push(valley.folder)
  // A spreading carpet of leaves can exceed the original canopy's frame.
  const glide = JSON.parse(await readFile('Examples/glide.json', 'utf8'))
  const carpet = generate({
    ...glide,
    animation: 'static',
    target: 'unreal',
    loss: 0.85,
    glide: 100,
    slide: 78,
    bounce: 65,
    rebounds: 4,
  }).models[0]
  const drawing = await readFile(join(carpet.folder, carpet.files.vector), 'utf8')
  const [left, , width] = drawing
    .match(/viewBox="([^"]+)"/)[1]
    .split(' ')
    .map(Number)
  const litter = [...drawing.matchAll(/translate\(([^,()]+),0\) scale\(/g)].map((m) => Number(m[1]))
  assert(litter.length > 0 && Math.max(...litter) - Math.min(...litter) > 1500)
  assert(litter.every((x) => left < x && x < left + width))
  const cherry = JSON.parse(await readFile('Examples/wind-carry.json', 'utf8'))
  const gust = generate({ ...cherry, animation: 'static', target: 'unreal', loss: 0.79, windcarry: 4.5 })
    .models[0]
  const petals = await readFile(join(gust.folder, gust.files.vector), 'utf8')
  const bounds = petals
    .match(/viewBox="([^"]+)"/)[1]
    .split(' ')
    .map(Number)
  const drift = [...petals.matchAll(/translate\(([^,()]+),0\) scale\(/g)].map((m) => Number(m[1]))
  assert(drift.length > 0 && Math.max(...drift) > 1000)
  assert(drift.every((x) => x > bounds[0] && x < bounds[0] + bounds[2]))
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
