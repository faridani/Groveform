import {
  createIcons,
  Flower2,
  Box,
  Square,
  Layers2,
  ChevronDown,
  ChevronUp,
  Search,
  Undo2,
  Redo2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  PanelRightClose,
  Heart,
  Check,
  Maximize,
  Scan,
  Grid3x3,
  Camera,
  Wind,
  Vibrate,
  Sprout,
  RotateCcw,
  Cuboid,
  Sun,
  Leaf,
  Snowflake,
  GitFork,
  Shuffle,
  Save,
  Download,
  CircleHelp,
  FilePlus2,
  Pencil,
  FolderOpen,
  Minus,
  Plus,
  Triangle,
  X,
} from 'lucide'
import {
  defaults,
  library,
  byID,
  clean,
  limits,
  seasons,
  leafAmount,
  tintStops,
  hasClusters,
} from './catalog.js'
import { hasShedParts } from './grow.js'
import { Viewport } from './viewport.js'
import { exportModel } from './export.js'
import {
  clipDuration,
  dropTime,
  motionSettings,
  skidPreview,
  tau,
  windBend,
  windCarry,
} from './physics.js'
import {
  decoration,
  defaultGradientColor,
  isSolid,
  isVector,
  vectorStyles,
  modelStyles,
  weatherOf,
  weatherKeys,
  tuning,
  fallParameters,
  groundParameters,
} from './parameters.js'

const $ = (id) => document.getElementById(id)
const all = (selector) => Array.from(document.querySelectorAll(selector))
const on = (id, fn) => $(id).addEventListener('click', fn)
const pressed = (b, active) => b.setAttribute('aria-pressed', String(active))
const icon = (name) => '<i data-lucide="' + name + '"></i>'
function refreshIcons() {
  createIcons({
    icons: {
      Box,
      Square,
      Flower2,
      Layers2,
      ChevronDown,
      ChevronUp,
      Search,
      Undo2,
      Redo2,
      PanelLeftClose,
      PanelLeftOpen,
      PanelRightOpen,
      PanelRightClose,
      Heart,
      Check,
      Maximize,
      Scan,
      Grid3x3,
      Camera,
      Wind,
      Vibrate,
      Sprout,
      RotateCcw,
      Cuboid,
      Sun,
      Leaf,
      Snowflake,
      GitFork,
      Shuffle,
      Save,
      Download,
      CircleHelp,
      FilePlus2,
      Pencil,
      FolderOpen,
      Minus,
      Plus,
      Triangle,
      X,
    },
  })
}
function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}
function store(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* Private browsing may disallow storage. */
  }
}
// Only new editor projects start in motion. Saved projects and CLI jobs
// keep their own species and wind settings.
const starterPlant = () => ({ ...defaults('maple'), windOn: true })
const prior = read('groveform.project', {})
let p = starterPlant(),
  title = 'Untitled plant'
try {
  p = clean(prior.plant)
  title = prior.name || title
} catch {}
const history = [],
  future = [],
  favorites = new Set(read('groveform.favorites', []))
let group = 'All',
  toastTimer,
  selection,
  renderFrame,
  view
const controls = {
  height: ['Height', 'm'],
  width: ['Crown width', '%'],
  girth: ['Trunk thickness', '%'],
  branches: ['Branches', ''],
  twist: ['Twist', '%'],
  fullness: ['Fullness', '%'],
  size: ['Leaf size', '%'],
  wind: ['Wind strength', '%'],
  shed: ['Leaves per shake', '%'],
  ...Object.fromEntries(Object.entries(tuning).map(([k, spec]) => [k, spec.slice(4, 6)])),
}
const project = () => ({ version: 1, name: title, plant: p })
const stem = () => title.replace(/[^a-z0-9_-]+/gi, '-').slice(0, 56) + '-' + p.id + '-' + p.seed
const remember = () => store('groveform.project', project())
function toast(message) {
  $('toast').textContent = message
  $('toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('toast').hidden = true), 2650)
}
function download(blob, filename) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
function filter() {
  const term = $('search').value.trim().toLowerCase()
  let n = 0
  for (const sp of library) {
    const show =
      (group === 'All' || group === sp.group || (group === 'Favorites' && favorites.has(sp.id))) &&
      [sp.name, sp.latin, sp.id, sp.form?.aliases].join(' ').toLowerCase().includes(term)
    $('preset-' + sp.id).hidden = !show
    n += Number(show)
  }
  $('empty').textContent =
    group === 'Favorites' && !favorites.size
      ? 'Use the heart on a plant to keep it here.'
      : 'No matching plants.'
  $('empty').hidden = !!n
  $('plantCount').textContent = String(n)
  $('plantCount').title = n + ' of ' + library.length + ' plants'
  $('cards').parentElement.scrollTop = 0
  all('[data-group]').forEach((b) => pressed(b, b.dataset.group === group))
}
function setLibrary() {
  $('cards').innerHTML = library
    .map(
      (sp) => `<div class="preset" id="preset-${sp.id}">
    <button class="plant" data-id="${sp.id}" title="${sp.latin}"><img alt="" draggable="false" src="./assets/presets/${sp.id}.png"><span>${sp.name}</span><b class="check">${icon('check')}</b></button>
    <button class="heart icon" title="Favorite ${sp.name}" aria-pressed="${favorites.has(sp.id)}" data-fav="${sp.id}">${icon('heart')}</button>
  </div>`,
    )
    .join('')
  all('[data-fav]').forEach(
    (b) =>
      (b.onclick = () => {
        const id = b.dataset.fav
        if (favorites.has(id)) favorites.delete(id)
        else favorites.add(id)
        pressed(b, favorites.has(id))
        store('groveform.favorites', [...favorites])
        filter()
      }),
  )
  all('[data-group]').forEach(
    (b) =>
      (b.onclick = () => {
        group = b.dataset.group
        filter()
      }),
  )
  all('.plant').forEach(
    (b) =>
      (b.onclick = () => {
        if (b.dataset.id !== p.id) {
          const next = defaults(b.dataset.id, p.season)
          apply({
            ...next,
            style: p.style,
            seasontint: p.seasontint,
            blocksize: p.blocksize,
            snow: p.snow,
            layerthickness: p.layerthickness,
            wirewidth: p.wirewidth,
            foldangle: p.foldangle,
            beadsize: p.beadsize,
            crystalsides: p.crystalsides,
            crystaltip: p.crystaltip,
            tilesize: p.tilesize,
            coilspacing: p.coilspacing,
            fanrays: p.fanrays,
            tubewidth: p.tubewidth,
            neonglow: p.neonglow,
            neonpanel: p.neonpanel,
            mode: p.mode,
            health: p.health,
            ...weatherOf(p),
            // Follow species-specific leaf flutter until the user tunes it.
            flutter: p.flutter === defaults(p.id).flutter ? next.flutter : p.flutter,
          })
        }
        if (innerWidth <= 960) document.body.classList.add('leftClosed')
      }),
  )
  $('search').oninput = filter
  filter()
}
const winds = {
  Breeze: { wind: 25, gusts: 20, flutter: 72, speed: 0.8, flexibility: 95 },
  Gusts: { wind: 64, gusts: 80, flutter: 124, speed: 1.15, flexibility: 110 },
  Storm: { wind: 100, gusts: 97, flutter: 172, speed: 1.55, flexibility: 135 },
}
function setupProperties() {
  function panel(physics) {
    $('plantSettings').hidden = physics
    $('physicsSettings').hidden = !physics
    pressed($('physicsTab'), physics)
    pressed($('plantTab'), !physics)
    document.body.classList.remove('rightClosed')
  }
  on('plantTab', () => panel(false))
  on('physicsTab', () => panel(true))
  for (const style of [...modelStyles, 'Pixel art']) $('surfaceStyles').append(new Option(style, style))
  for (const style of vectorStyles) $('drawingStyles').append(new Option(style, style))
  for (const btn of all('[data-health]'))
    btn.onclick = () => {
      const restore = p.dead ? { dead: false, loss: 0 } : {}
      apply({ health: btn.dataset.health, ...restore })
    }
  for (const btn of all('[data-weather]'))
    btn.onclick = () => apply({ ...winds[btn.dataset.weather], windOn: true }, 'motion')
  on('physicsWind', () => $('windToggle').click())
  on('restoreAccent', () => apply({ accent: null }))
  on('restoreGradient', () => apply({ gradientcolor: defaultGradientColor }))
  on('bendTest', () => {
    if (!p.flexibility || !p.force) return toast('Raise flexibility and shake force to test bending.')
    view.set(p, 'bend')
  })
  $('litter').onchange = (e) => apply({ litter: e.target.checked }, 'motion')
  const compass = $('compass')
  const turn = (e) => {
    const box = compass.getBoundingClientRect()
    const angle = Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2)
    apply({ direction: Math.round((angle * 180) / Math.PI + 360) % 360 }, 'motion', true)
  }
  compass.onpointerdown = (e) => {
    compass.setPointerCapture(e.pointerId)
    turn(e)
  }
  compass.onpointermove = (e) => {
    if (compass.hasPointerCapture(e.pointerId)) turn(e)
  }
  compass.onlostpointercapture = () => {
    if (selection) addHistory(selection)
    selection = null
    sync()
  }
  // Keep the two frequently used sliders in the compact viewport menu as well.
  for (const key of ['wind', 'shed']) {
    const quick = $(key).parentElement.cloneNode(true)
    for (const field of quick.querySelectorAll('[id]')) {
      const source = $(field.id)
      field.id = 'quick-' + field.id
      if (field.tagName === 'LABEL') field.htmlFor = 'quick-' + key
      if (field.tagName === 'INPUT')
        for (const type of ['input', 'change']) {
          field.addEventListener(type, () => {
            source.value = field.value
            source.dispatchEvent(new Event(type))
          })
        }
    }
    $('motionMenu').append(quick)
  }
  const more = document.createElement('button')
  more.className = 'secondary'
  more.textContent = 'All physics settings'
  more.onclick = () => {
    $('motionMenu').hidden = true
    panel(true)
  }
  $('motionMenu').append(more)
}
function syncPhysics() {
  for (const key of ['wind', 'shed']) {
    $('quick-' + key).value = p[key]
    $('quick-' + key).style.cssText = $(key).style.cssText
    $('quick-n-' + key).value = p[key]
  }
  $('compass').style.setProperty('--heading', p.direction + 'deg')
  const canopy = (p.direction + p.veer + 360) % 360
  $('compass').style.setProperty('--canopy', canopy + 'deg')
  $('compass').classList.toggle('veering', !!p.veer)
  $('veerInfo').hidden = !p.veer
  $('baseHeading').textContent = 'Ground ' + (p.direction % 360) + '°'
  $('topHeading').textContent = 'Canopy ' + canopy + '°'
  pressed($('physicsWind'), p.windOn)
  $('windState').textContent = p.windOn ? 'On' : 'Off'
  const wave = $('windtravelInfo')
  wave.hidden = !p.windtravel
  if (p.windtravel) {
    const speed = Number(((1000 * p.height) / p.windtravel).toPrecision(3))
    wave.textContent = !p.windOn
      ? 'Turn on Wind to see gusts cross the plant.'
      : !p.wind || (!p.flexibility && !p.flutter)
        ? 'Raise wind strength and either flexibility or flutter.'
        : 'Gusts travel ' + p.height + ' m downwind at ' + speed + ' m/s.'
  }
  const load = $('windloadInfo')
  load.hidden = !p.windload
  if (p.windload) {
    const { x, z } = windBend(motionSettings(p), 1)
    const distance = (Math.hypot(x, z) * p.height).toFixed(2)
    const heading = (Math.round((Math.atan2(z, x) * 180) / Math.PI) + 360) % 360
    load.textContent = !p.windOn
      ? 'Turn on Wind to see the steady bend.'
      : !p.wind || !p.flexibility
        ? 'Raise wind strength and flexibility to bend the plant.'
        : 'Steady offset at top · ' + distance + ' m at ' + heading + '°'
  }
  const tilt = $('tiltInfo')
  tilt.hidden = !p.crowntilt
  if (p.crowntilt) {
    tilt.textContent = !p.windOn
      ? 'Turn on Wind to see the crown tilt.'
      : !p.wind || !p.flexibility
        ? 'Raise wind strength and flexibility to tilt the crown.'
        : 'Watch the outer tips. As one side dips, the other rises.'
  }
  const roots = $('rootSwayInfo')
  roots.hidden = !p.rootsway
  if (p.rootsway) {
    const { root } = motionSettings(p)
    if (!p.windOn || !root) roots.textContent = 'Turn on Wind and raise its strength to rock the plant.'
    else {
      const angle = ((Math.atan(root.bound) * 180) / Math.PI).toFixed(1)
      const heading = (Math.round((Math.atan2(root.z, root.x) * 180) / Math.PI) + 360) % 360
      roots.textContent = 'Base tilt up to ' + angle + '° toward ' + heading + '°'
    }
  }
  const info = $('inertiaInfo')
  info.hidden = !p.inertia
  if (p.inertia) {
    const { period, sway, flex } = motionSettings(p)
    const delay = ((period * sway.lag) / tau).toFixed(2)
    info.textContent = flex
      ? 'Sway delay ' + delay + ' s · Amplitude ' + Math.round(100 * sway.gain) + '%'
      : 'Raise flexibility to let branches sway.'
  }
  const travel = $('travelInfo')
  travel.hidden = !p.shaketravel
  if (p.shaketravel) {
    const speed = Number(((1000 * p.height) / p.shaketravel).toPrecision(3))
    travel.textContent =
      p.force && p.flexibility
        ? 'Wave speed ' + speed + ' m/s · Halfway at ' + p.shaketravel / 2 + ' ms'
        : 'Raise shake force and flexibility to send a wave.'
  }
  const carry = $('carryInfo')
  carry.hidden = !p.windcarry
  if (p.windcarry) {
    const settings = motionSettings(p)
    const k = settings.drag * 0.76
    const time = dropTime(p.height, settings.gravity, k, settings.updraft)
    const { distance } = windCarry(settings.carry, k, time)
    carry.textContent =
      !p.windOn || !p.wind
        ? 'Turn on Wind and raise its strength to carry leaves.'
        : !p.drag
          ? 'Raise air resistance to carry leaves downwind.'
          : 'From canopy top · About ' + distance.toFixed(2) + ' m of extra drift before landing'
  }
  const glide = $('glideInfo')
  glide.hidden = !p.glide
  if (p.glide) {
    const distance = (motionSettings(p).glide * p.height).toFixed(2)
    glide.textContent = p.drag
      ? 'Glide from canopy top · ' + distance + ' m along the arc'
      : 'Raise air resistance to let leaves glide.'
  }
  $('litter').checked = p.litter
  $('groundFields').hidden = !p.litter
  const hops = $('reboundInfo')
  hops.hidden = !p.litter || p.rebounds <= 1
  if (!hops.hidden) {
    const height = Number((100 * (p.bounce / 200) ** 2).toPrecision(3))
    hops.textContent = p.bounce
      ? 'Each hop reaches ' + height + '% of the previous hop’s height.'
      : 'Raise Ground bounce to see successive hops.'
  }
  const skid = $('frictionInfo')
  skid.hidden = !p.litter
  if (!skid.hidden) {
    const { distance, seconds, capped } = skidPreview(p)
    skid.textContent = p.slide
      ? 'Canopy leaf · ' +
        (distance * 100).toFixed(1) +
        ' cm skid in ' +
        seconds.toFixed(2) +
        ' s' +
        (capped ? ' (time limit)' : '')
      : 'Raise Ground slide to let leaves skid.'
  }
  for (const button of all('[data-weather]')) {
    const values = winds[button.dataset.weather]
    pressed(button, p.windOn && Object.keys(values).every((k) => p[k] === values[k]))
  }
}
function writeFields(keys, container) {
  for (const key of keys) {
    const [label, units] = controls[key],
      mult = key === 'width' ? 100 : 1
    let [min, max, step] = limits[key].map((v) => Math.round(v * mult * 100) / 100)
    $(container).insertAdjacentHTML(
      'beforeend',
      `<div class="param" title="${tuning[key]?.[6] || ''}">
      <label id="label-${key}" for="${key}">${label}</label>
      <span class="num"><input id="n-${key}" aria-label="${label} value" type="number" min="${min}" max="${max}" step="${step}">${units}</span>
      <input id="${key}" type="range" min="${min}" max="${max}" step="${step}">
    </div>`,
    )
  }
}
function syncTint() {
  $('tintControl').hidden = !leafAmount(p)
  const stops = tintStops(p)
  const slider = $('seasontint')
  all('[data-tint]').forEach((button, i) => {
    const { season, color } = stops[i]
    const label = i === 1 ? 'Base' : season
    button.textContent = label
    button.title =
      i === 1 ? 'Restore the base leaf color' : 'Use the ' + season.toLowerCase() + ' leaf color'
    button.setAttribute('aria-label', button.title)
    button.style.setProperty('--tone', color)
    pressed(button, p.seasontint === Number(button.dataset.tint))
    slider.style.setProperty(['--early', '--base', '--late'][i], color)
  })
  const text = p.seasontint
    ? Math.abs(p.seasontint) + '% toward ' + stops[p.seasontint > 0 ? 2 : 0].season
    : 'Base leaf color'
  slider.setAttribute('aria-valuetext', text)
}
function fieldValues() {
  for (const [k] of Object.entries(controls)) {
    const val = k === 'width' ? Math.round(p[k] * 100) : p[k]
    const slider = $(k)
    slider.value = val
    slider.style.setProperty('--prog', ((val - slider.min) / (slider.max - slider.min)) * 100 + '%')
    $('n-' + k).value = val
  }
  $('seed').value = p.seed
  $('color').value = p.color
  syncTint()
  $('gradientPalette').hidden = !p.gradient
  $('gradientLabel').textContent = p.gradient < 0 ? 'Lower color' : 'Upper color'
  $('gradientcolor').value = p.gradientcolor
  $('restoreGradient').disabled = p.gradientcolor === defaultGradientColor
  const ornament = decoration(byID(p.id), p.season)
  $('bloomGroup').hidden = !ornament
  if (ornament) {
    $('accent').value = p.accent || ornament.color
    $('bloomTitle').textContent = ornament.label
    $('accentText').textContent = ornament.noun + ' color'
    $('label-bloom').textContent = ornament.noun + ' density'
    $('label-bloomsize').textContent = ornament.noun + ' size'
    $('accent').setAttribute('aria-label', ornament.noun + ' color')
    $('restoreAccent').disabled = !p.accent
    $('bloomHint').hidden = !ornament.seasonText
    $('bloomHint').textContent = ornament.seasonText
      ? 'Show ' + ornament.label.toLowerCase() + ' in ' + ornament.seasonText.toLowerCase() + '.'
      : ''
  }
  $('bark').value = p.bark
  $('style').value = p.style
  $('voxelSettings').hidden = p.style !== 'Voxel'
  $('snowSettings').hidden = p.style !== 'Snowcap'
  $('veneerSettings').hidden = p.style !== 'Layered wood'
  $('wireSettings').hidden = p.style !== 'Wirework'
  $('origamiSettings').hidden = p.style !== 'Origami'
  $('beadSettings').hidden = p.style !== 'Beadwork'
  $('crystalSettings').hidden = p.style !== 'Crystal'
  $('mosaicSettings').hidden = p.style !== 'Mosaic'
  $('quillingSettings').hidden = p.style !== 'Quilling'
  $('decoSettings').hidden = p.style !== 'Art Deco'
  $('neonSettings').hidden = p.style !== 'Neon'
  syncPhysics()
}
function listenFields() {
  const colors = ['bark', 'color', 'gradientcolor', 'accent']
  for (const key of [...Object.keys(controls), ...colors, 'seed']) {
    const changed = (val, interim = false) => {
      const mode = weatherKeys.includes(key) ? 'motion' : undefined
      const normalized = colors.includes(key) ? val : Number(val) / (key === 'width' ? 100 : 1)
      if (val === '') {
        fieldValues()
        return
      }
      const fresh = ['seed', 'fullness'].includes(key) ? { loss: 0, dead: false } : {}
      apply({ [key]: normalized, ...fresh }, mode, interim)
    }
    if (controls[key]) $('n-' + key).onchange = (e) => changed(e.target.value)
    if (key !== 'seed') $(key).oninput = (e) => changed(e.target.value, true)
    $(key).onchange = (e) => {
      if (selection) {
        addHistory(selection)
        selection = null
        sync()
      } else changed(e.target.value)
    }
  }
}
function addHistory(s) {
  if (JSON.stringify(s) === JSON.stringify(p)) return
  history.push(s)
  if (history.length > 60) history.shift()
  future.length = 0
}
function apply(changes, action, interim = false) {
  const next = clean({ ...p, ...changes })
  const before = p
  p = next
  if (interim) selection ??= before
  else addHistory(before)
  sync()
  if (renderFrame) cancelAnimationFrame(renderFrame)
  const draw = () => {
    renderFrame = 0
    view.set(p, action)
  }
  if (interim) renderFrame = requestAnimationFrame(draw)
  else draw()
}
function travel(source, target) {
  if (!source.length) return
  cancelAnimationFrame(renderFrame)
  target.push(p)
  p = source.pop()
  view.set(p)
  sync()
}
function sync() {
  const sp = byID(p.id),
    plant = sp.group === 'Plants'
  $('name').textContent = title
  $('species').textContent = sp.name
  $('snapshot').title =
    p.style === 'Cyanotype'
      ? 'Save sun print as PNG'
      : p.style === 'Neon' && p.neonpanel
        ? 'Save neon sign as PNG'
        : 'Transparent PNG'
  $('latin').textContent = sp.latin
  $('label-girth').textContent = plant ? 'Stem thickness' : 'Trunk thickness'
  $('fluting').parentElement.hidden = plant
  $('rootreach').parentElement.hidden = plant
  $('label-width').textContent = plant ? 'Spread' : 'Crown width'
  $('label-size').textContent = sp.kind === 'opuntia' ? 'Pad width' : controls.size[0]
  $('clusterspread').parentElement.hidden = !hasClusters(sp)
  $('leafwidth').parentElement.hidden = sp.kind === 'opuntia'
  $('label-branches').textContent =
    sp.form?.unit || (plant ? 'Stems' : p.id === 'palm' ? 'Fronds' : 'Branches')
  $('twist').parentElement.hidden = ['agave', 'grass', 'fern'].includes(p.id)
  $('undo').disabled = !history.length
  $('redo').disabled = !future.length
  all('[data-mode]').forEach((b) => pressed(b, p.mode === b.dataset.mode))
  all('[data-season]').forEach((b) => pressed(b, p.season === b.dataset.season))
  all('[data-health]').forEach((b) => pressed(b, !p.dead && b.dataset.health === p.health))
  $('healthLabel').textContent = p.dead ? 'Plant health · Dead' : 'Plant health'
  all('.plant').forEach((b) => pressed(b, b.dataset.id === p.id))
  pressed($('windToggle'), p.windOn)
  $('shake').disabled = p.dead || p.loss >= 1 || !hasShedParts(p)
  $('die').hidden = p.dead
  $('regrow').hidden = !p.dead && p.loss === 0
  $('grid').disabled = p.mode === '2D'
  fieldValues()
  remember()
}
function mode(m) {
  const next =
    m === '2D'
      ? isVector(p.style)
        ? p.style
        : 'Illustration'
      : isVector(p.style)
        ? m === '2.5D'
          ? 'Low poly'
          : 'Natural'
        : p.style
  apply({ mode: m, style: next })
}
function setup() {
  setLibrary()
  writeFields(
    [
      'height',
      'width',
      'girth',
      'fluting',
      'rootreach',
      'branches',
      'maturity',
      'twist',
      'spiral',
      'lean',
      'stembow',
      'lift',
      'taper',
      'balance',
      'espalier',
    ],
    'structure',
  )
  $('rootreach').parentElement.insertAdjacentHTML(
    'afterend',
    '<p class="note" id="rootInfo" hidden title="Distance from the base to the farthest point on a root centerline at rest"></p>',
  )
  for (const id of ['rootreach', 'n-rootreach']) $(id).setAttribute('aria-describedby', 'rootInfo')
  for (const id of ['espalier', 'n-espalier']) $(id).setAttribute('aria-describedby', 'espalierInfo')
  writeFields(['blocksize'], 'voxelFields')
  $('blocksize').setAttribute('aria-describedby', 'voxelInfo')
  writeFields(['snow'], 'snowFields')
  for (const id of ['snow', 'n-snow']) $(id).setAttribute('aria-describedby', 'snowInfo')
  writeFields(['layerthickness'], 'veneerFields')
  for (const id of ['layerthickness', 'n-layerthickness'])
    $(id).setAttribute('aria-describedby', 'veneerInfo')
  writeFields(['wirewidth'], 'wireFields')
  for (const id of ['wirewidth', 'n-wirewidth']) $(id).setAttribute('aria-describedby', 'wireInfo')
  writeFields(['foldangle'], 'origamiFields')
  for (const id of ['foldangle', 'n-foldangle']) $(id).setAttribute('aria-describedby', 'origamiInfo')
  writeFields(['beadsize'], 'beadFields')
  for (const id of ['beadsize', 'n-beadsize']) $(id).setAttribute('aria-describedby', 'beadInfo')
  writeFields(['crystalsides', 'crystaltip'], 'crystalFields')
  for (const id of ['crystalsides', 'n-crystalsides', 'crystaltip', 'n-crystaltip'])
    $(id).setAttribute('aria-describedby', 'crystalInfo')
  writeFields(['tilesize'], 'mosaicFields')
  for (const id of ['tilesize', 'n-tilesize']) $(id).setAttribute('aria-describedby', 'mosaicInfo')
  writeFields(['coilspacing'], 'quillingFields')
  for (const id of ['coilspacing', 'n-coilspacing'])
    $(id).setAttribute('aria-describedby', 'quillingInfo')
  writeFields(['fanrays'], 'decoFields')
  for (const id of ['fanrays', 'n-fanrays']) $(id).setAttribute('aria-describedby', 'decoInfo')
  const neonFields = ['tubewidth', 'neonglow', 'neonpanel']
  writeFields(neonFields, 'neonFields')
  for (const field of neonFields)
    for (const id of [field, 'n-' + field]) $(id).setAttribute('aria-describedby', 'neonInfo')
  writeFields(['seasontint'], 'tintField')
  all('[data-tint]').forEach((b) => (b.onclick = () => apply({ seasontint: Number(b.dataset.tint) })))
  writeFields(['bloom', 'bloomsize'], 'blooms')
  writeFields(
    ['fullness', 'clusterspread', 'size', 'leafwidth', 'droop', 'variation', 'variegation', 'gradient'],
    'foliage',
  )
  writeFields(['direction'], 'heading')
  writeFields(
    [
      'veer',
      'wind',
      'windload',
      'speed',
      'windtravel',
      'gusts',
      'shear',
      'torsion',
      'crowntilt',
      'rootsway',
      'flexibility',
      'inertia',
      'flutter',
    ],
    'windFields',
  )
  for (const id of ['veer', 'n-veer', 'direction', 'n-direction'])
    $(id).setAttribute('aria-describedby', 'veerInfo')
  $('windtravel').parentElement.insertAdjacentHTML(
    'afterend',
    '<p class="note" id="windtravelInfo" hidden></p>',
  )
  for (const id of ['windtravel', 'n-windtravel'])
    $(id).setAttribute('aria-describedby', 'windtravelInfo')
  $('windload').parentElement.insertAdjacentHTML(
    'afterend',
    '<p class="note" id="windloadInfo" hidden></p>',
  )
  for (const id of ['windload', 'n-windload']) $(id).setAttribute('aria-describedby', 'windloadInfo')
  $('crowntilt').parentElement.insertAdjacentHTML(
    'afterend',
    '<p class="note" id="tiltInfo" hidden></p>',
  )
  for (const id of ['crowntilt', 'n-crowntilt']) $(id).setAttribute('aria-describedby', 'tiltInfo')
  $('rootsway').parentElement.insertAdjacentHTML(
    'afterend',
    '<p class="note" id="rootSwayInfo" hidden title="Upper bound on the angle from root sway alone. The net wind direction weights pressure by height above the ground."></p>',
  )
  for (const id of ['rootsway', 'n-rootsway']) $(id).setAttribute('aria-describedby', 'rootSwayInfo')
  $('inertia').parentElement.insertAdjacentHTML(
    'afterend',
    '<p class="note" id="inertiaInfo" hidden></p>',
  )
  for (const id of ['inertia', 'n-inertia']) $(id).setAttribute('aria-describedby', 'inertiaInfo')
  writeFields(['shed', ...Object.keys(fallParameters)], 'fallFields')
  $('shaketravel').parentElement.insertAdjacentHTML(
    'afterend',
    '<p class="note" id="travelInfo" hidden></p>',
  )
  for (const id of ['shaketravel', 'n-shaketravel']) $(id).setAttribute('aria-describedby', 'travelInfo')
  $('windcarry').parentElement.insertAdjacentHTML(
    'afterend',
    '<p class="note" id="carryInfo" hidden title="Extra travel for a leaf with typical drag, released at the top. Excludes the usual drift, glide and ground motion."></p>',
  )
  for (const id of ['windcarry', 'n-windcarry']) $(id).setAttribute('aria-describedby', 'carryInfo')
  $('glide').parentElement.insertAdjacentHTML('afterend', '<p class="note" id="glideInfo" hidden></p>')
  for (const id of ['glide', 'n-glide']) $(id).setAttribute('aria-describedby', 'glideInfo')
  writeFields(Object.keys(groundParameters), 'groundFields')
  $('rebounds').parentElement.insertAdjacentHTML(
    'afterend',
    '<p class="note" id="reboundInfo" hidden></p>',
  )
  for (const id of ['bounce', 'n-bounce', 'rebounds', 'n-rebounds'])
    $(id).setAttribute('aria-describedby', 'reboundInfo')
  $('friction').parentElement.insertAdjacentHTML(
    'afterend',
    '<p class="note" id="frictionInfo" hidden title="Estimated skid after the last hop for a sample leaf from the top. Ground slide and fall time limit how long a skid can last."></p>',
  )
  for (const id of ['slide', 'n-slide', 'friction', 'n-friction'])
    $(id).setAttribute('aria-describedby', 'frictionInfo')
  setupProperties()
  listenFields()
  refreshIcons()
  for (const el of all('button[title]'))
    if (!el.textContent.trim()) el.setAttribute('aria-label', el.title)
  const small = innerWidth <= 960
  document.body.classList.toggle('leftClosed', small)
  document.body.classList.toggle('rightClosed', small)
  matchMedia('(max-width:960px)').addEventListener('change', ({ matches }) => {
    document.body.classList.toggle('leftClosed', matches)
    document.body.classList.toggle('rightClosed', matches)
  })
  all('[data-mode]').forEach((b) => (b.onclick = () => mode(b.dataset.mode)))
  all('[data-season]').forEach(
    (b) =>
      (b.onclick = () => {
        const season = b.dataset.season
        apply({
          season,
          seasontint: 0,
          color: byID(p.id).palette[seasons.indexOf(season)],
          loss: 0,
          dead: false,
        })
      }),
  )
  $('style').onchange = (e) => {
    const style = e.target.value
    apply({ style, mode: isVector(style) ? '2D' : p.mode === '2D' ? '3D' : p.mode })
  }
  on('windToggle', () => apply({ windOn: !p.windOn, wind: p.wind || 28 }, 'motion'))
  on('shake', () => apply({ loss: Math.min(1, p.loss + p.shed / 100) }, 'shake'))
  on('die', () => apply({ dead: true, loss: 1 }, 'die'))
  on('regrow', () => apply({ dead: false, loss: 0 }))
  on('undo', () => travel(history, future))
  on('redo', () => travel(future, history))
  on('random', () => apply({ seed: Math.floor(Math.random() * 999999) + 1, dead: false, loss: 0 }))
  on('reset', () => {
    apply({ ...defaults(p.id), mode: p.mode, style: p.style })
    view.resetCamera()
  })
  on('fit', () => view.resetCamera())
  on('larger', () => view.zoomBy(1.2))
  on('smaller', () => view.zoomBy(1 / 1.2))
  on('level', () => view.zoomBy(1 / view.zoom))
  on('grid', () => {
    view.drawGrid = !view.drawGrid
    pressed($('grid'), view.drawGrid)
    view.dirty = true
  })
  let focusBefore
  on('focus', () => {
    if (focusBefore === undefined) {
      focusBefore = document.body.className
      document.body.classList.add('leftClosed', 'rightClosed')
    } else {
      document.body.className = focusBefore
      focusBefore = undefined
    }
    pressed($('focus'), focusBefore !== undefined)
  })
  for (const side of ['Left', 'Right']) {
    const cls = side.toLowerCase() + 'Closed'
    on('hide' + side, () => document.body.classList.add(cls))
    on('show' + side, () => {
      document.body.classList.remove(cls)
      focusBefore = undefined
      pressed($('focus'), false)
    })
  }
  for (const id of ['motion', 'project']) {
    const panel = $(id + 'Menu')
    on(id, () => {
      panel.hidden = !panel.hidden
    })
    document.addEventListener('click', (e) => {
      if (!$(id).contains(e.target) && (!panel.contains(e.target) || id === 'project'))
        panel.hidden = true
    })
  }
  on('help', () => $('guide').showModal())
  all('.close').forEach((b) => (b.onclick = () => b.closest('dialog').close()))
  on('rename', () => {
    $('newName').value = title
    $('renameDialog').showModal()
    $('newName').select()
  })
  $('naming').onsubmit = (e) => {
    e.preventDefault()
    title = $('newName').value.trim() || 'Untitled plant'
    sync()
    $('renameDialog').close()
  }
  on('new', () => {
    title = 'Untitled plant'
    apply(starterPlant())
    view.resetCamera()
  })
  on('save', () => {
    download(
      new Blob([JSON.stringify(project(), null, 2)], { type: 'application/json' }),
      stem() + '.grove.json',
    )
    toast('Project saved')
  })
  on('saveAs', () => $('save').click())
  on('open', () => $('inputFile').click())
  $('inputFile').onchange = async (e) => {
    const file = e.target.files[0]
    try {
      if (!file || file.size > 500000) throw Error()
      const data = JSON.parse(await file.text()),
        plant = clean(data.plant)
      title = String(data.name || 'Untitled plant').slice(0, 56)
      apply(plant)
      view.resetCamera()
    } catch {
      toast('Could not open this project. Choose a Groveform JSON file.')
    }
    e.target.value = ''
  }
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('dialog[open]') || ['INPUT', 'SELECT'].includes(e.target.tagName)) return
    const key = e.key.toLowerCase(),
      ctrl = e.ctrlKey || e.metaKey
    if (ctrl && ['s', 'o', 'z', 'y'].includes(key)) {
      e.preventDefault()
      $({ s: 'save', o: 'open', y: 'redo', z: e.shiftKey ? 'redo' : 'undo' }[key]).click()
    } else if (!ctrl && ['g', 'f', 'home'].includes(key))
      $({ g: 'grid', f: 'focus', home: 'fit' }[key]).click()
    else if (key === 'escape') {
      all('.popup').forEach((d) => (d.hidden = true))
      if (focusBefore !== undefined) $('focus').click()
    }
  })
  on('snapshot', async () => {
    try {
      download(await view.capture(2048), stem() + '.png')
    } catch (err) {
      toast(err.message)
    }
  })
  setExport()
}
function setExport() {
  // The Blender endpoints belong to the loopback studio. Hosted copies
  // generate every available download entirely in the visitor's browser.
  const local = location.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(location.hostname)
  const studioFormats = local ? ['studio', 'portrait'] : []
  const formats = {
    glb: 'GLB · 3D model',
    studio: 'Studio pack · Blender, Unreal & Houdini',
    portrait: 'PNG · Blender Cycles render',
    get png() {
      if (p.style === 'Neon' && p.neonpanel) return 'PNG · neon sign'
      return p.style === 'Cyanotype' ? 'PNG · sun print' : 'PNG · transparent image'
    },
    sheet: 'PNG · 8-direction sprite sheet',
    svg: 'SVG · vector illustration',
  }
  const info = {
    glb: 'A self-contained 3D model with embedded materials. Choose a motion clip to include morph targets.',
    studio:
      'Creates a ZIP with a Blender scene, a USD package, an FBX, textures and a GLB. Static pose. Requires local Blender.',
    portrait:
      'A transparent, ray-traced studio portrait using your current viewing angle. Local Blender will render a still pose. Large images can take a few minutes.',
    png: 'Transparent square image from the current viewing angle. The plant is centered automatically.',
    sheet:
      'Eight angles in two rows of four. Image size is per frame. The first view uses your current angle.',
    svg: 'An editable vector illustration of the plant with a transparent background.',
  }
  const update = () => {
    const format = $('format').value
    $('meshOptions').hidden = !['glb', 'studio', 'portrait'].includes(format)
    $('quality').disabled = isSolid(p.style)
    $('clipLine').hidden = format !== 'glb'
    $('resolutionLine').hidden = !['sheet', 'png', 'portrait'].includes(format)
    $('exportInfo').textContent =
      p.style === 'Cyanotype'
        ? format === 'svg'
          ? 'An editable sun print. The blue paper is a separate group in the SVG.'
          : 'A square sun print with blue paper and transparent margins.'
        : p.style === 'Neon' && p.neonpanel
          ? format === 'svg'
            ? 'An editable neon sign. The night panel is a separate rectangle in the SVG.'
            : 'A neon sign with a night panel. Set Night panel to 0% for a transparent background.'
          : info[format]
    $('exportError').textContent = ''
  }
  $('format').onchange = update
  on('export', () => {
    const choices =
      p.mode === '2D'
        ? ['svg', 'png']
        : p.mode === '2.5D'
          ? ['sheet', 'png', 'glb', ...studioFormats]
          : ['glb', ...studioFormats, 'png', 'sheet']
    $('localExports').hidden = local || p.mode === '2D'
    $('format').replaceChildren(...choices.map((k) => new Option(formats[k], k)))
    for (const [id, label] of [
      ['wind', 'Wind loop'],
      ['shake', 'Shake and shed'],
      ['die', 'Die and shed'],
    ]) {
      $('clip').querySelector('[value="' + id + '"]').textContent =
        label + ' · ' + Number(clipDuration(p, id).toFixed(2)) + ' seconds'
    }
    const canShed = !p.dead && p.loss < 1 && hasShedParts(p)
    const canBlow = p.wind > 0 && (p.flexibility || p.rootsway || (p.flutter && canShed))
    $('clip').value = p.windOn && canBlow ? 'wind' : 'static'
    for (const opt of $('clip').options)
      opt.disabled = opt.value === 'wind' ? !canBlow : ['shake', 'die'].includes(opt.value) && !canShed
    $('quality').value = isSolid(p.style) ? 'preview' : $('quality').value
    update()
    $('exportDialog').showModal()
  })
  on('download', async () => {
    const format = $('format').value
    $('download').disabled = true
    $('exportError').textContent = ''
    $('download').querySelector('span').textContent =
      format === 'portrait' ? 'Rendering in Blender…' : 'Preparing files…'
    const name = stem()
    const plant = { ...p },
      quality = $('quality').value,
      clip = $('clip').value
    try {
      await new Promise((r) => setTimeout(r, 50))
      if (format === 'svg') download(new Blob([view.svg()], { type: 'image/svg+xml' }), name + '.svg')
      else if (format === 'sheet' || format === 'png')
        download(
          await view.capture(+$('resolution').value, format === 'sheet' ? 8 : 1),
          name + (format === 'sheet' ? '-8way' : '') + '.png',
        )
      else {
        const pack = format === 'studio'
        const portrait =
          format === 'portrait'
            ? { size: +$('resolution').value, yaw: view.yaw, pitch: view.pitch }
            : null
        const blob = await exportModel(
          plant,
          quality === 'high',
          pack || portrait ? 'static' : clip,
          pack,
          portrait,
        )
        download(blob, name + (pack ? '-studio.zip' : portrait ? '-cycles.png' : '.glb'))
      }
      $('exportDialog').close()
      toast('Export ready')
    } catch (err) {
      console.error(err)
      $('exportError').textContent = err.message
    } finally {
      $('download').disabled = false
      $('download').querySelector('span').textContent = 'Export'
    }
  })
}

async function start() {
  setup()
  view = new Viewport(
    $('viewport'),
    (
      triangles,
      shapes,
      { voxel, snow, veneer, wire, origami, beadwork, crystal, espalier, roots } = {},
    ) => {
      $('rootInfo').hidden = !roots
      if (roots) {
        $('rootInfo').textContent =
          roots.paths +
          ' root paths' +
          (roots.radiusMeters ? ' · ' + roots.radiusMeters.toFixed(2) + ' m radius' : '')
      }
      $('espalierInfo').hidden = !espalier
      if (espalier) {
        const { guides, widthMeters, depthMeters } = espalier
        const label = guides ? guides + ' guides' : 'Fan'
        $('espalierInfo').textContent =
          label + ' · ' + widthMeters.toFixed(2) + ' m wide · ' + depthMeters.toFixed(2) + ' m deep'
      }
      if (crystal) {
        $('crystalInfo').textContent = crystal.prisms
          ? crystal.prisms + ' prisms · ' + crystal.facets + ' cut faces'
          : 'Bare stems · Adjust Crystal sides to change the cut.'
      }
      if (beadwork) {
        $('beadInfo').textContent =
          beadwork.stems + ' stem beads · ' + beadwork.foliage + ' foliage beads'
      }
      if (origami) {
        $('origamiInfo').textContent = origami.pieces + ' pieces · ' + origami.creases + ' creases'
      }
      if (wire) {
        const length = Number(wire.lengthMeters.toPrecision(4))
        $('wireInfo').textContent = wire.strands + ' strands · ' + length + ' m of wire'
      }
      if (veneer) {
        const cm = Number((100 * veneer.thicknessMeters).toPrecision(3))
        $('veneerInfo').textContent = veneer.layers + ' layers · ' + cm + ' cm per sheet'
      }
      if (snow) {
        const cm = Number((100 * snow.peakMeters).toPrecision(3))
        $('snowInfo').textContent = cm
          ? 'Peak depth on foliage · ' + cm + ' cm'
          : p.snow
            ? 'Branch frost only'
            : 'Snow and frost off'
      }
      if (voxel) {
        const cm = Number((100 * voxel.edgeMeters).toPrecision(3))
        $('voxelInfo').textContent = voxel.rows + ' blocks tall · ' + cm + ' cm per block'
      }
      $('stats').textContent = shapes
        ? shapes.toLocaleString('en-US') + ' shapes'
        : triangles.toLocaleString('en-US') + ' triangles'
    },
    (percent) => ($('level').textContent = percent + '%'),
  )
  await view.ready
  sync()
  view.set(p)
  view.draw()
  $('loading').hidden = true
}
start().catch((e) => {
  console.error(e)
  $('loading').textContent = 'Could not load the renderer. Start Groveform locally with WebGL 2 enabled.'
})
