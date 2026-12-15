import { collection } from './collection.js'
import {
  modelStyles,
  vectorStyles,
  isVector,
  healthStates,
  stress,
  defaultGradientColor,
  extraDefaults,
  extraLimits,
} from './parameters.js'

export const seasons = ['Spring', 'Summer', 'Autumn', 'Winter']
export const styles = [...modelStyles, ...vectorStyles, 'Pixel art']

// Diameters and crown widths are fractions of the specimen height.
function species(
  id,
  name,
  latin,
  kind,
  height,
  width,
  branches,
  radius,
  leaf,
  palette,
  bark,
  evergreen = false,
) {
  return {
    id,
    name,
    latin,
    kind,
    height,
    width,
    branches,
    radius,
    leaf,
    palette: palette.split(' ').map((c) => '#' + c),
    bark: '#' + bark,
    evergreen,
    surface: ['fern', 'agave', 'grass', 'flower'].includes(kind)
      ? 'green'
      : kind === 'birch'
        ? 'pale'
        : 'bark',
    texture: id,
    group: ['fern', 'agave', 'grass', 'flower', 'shrub'].includes(kind) ? 'Plants' : 'Trees',
  }
}

export const library = [
  species(
    'maple',
    'Japanese Maple',
    'Acer palmatum',
    'maple',
    4.8,
    1.26,
    13,
    0.036,
    0.028,
    'df5450 c02338 e05221 ab5531',
    '906952',
  ),
  species(
    'oak',
    'English Oak',
    'Quercus robur',
    'oak',
    12,
    1.24,
    15,
    0.051,
    0.022,
    '9fbe44 678732 b56a23 987146',
    '866848',
  ),
  species(
    'spruce',
    'Blue Spruce',
    'Picea pungens',
    'spruce',
    9,
    0.58,
    17,
    0.018,
    0.057,
    '7ca896 427467 526d54 769494',
    '6b503c',
    true,
  ),
  species(
    'birch',
    'Silver Birch',
    'Betula pendula',
    'birch',
    10,
    0.6,
    18,
    0.016,
    0.02,
    'aacd55 82a43e e7a82f 987445',
    'e2d8c8',
  ),
  species(
    'willow',
    'Weeping Willow',
    'Salix babylonica',
    'willow',
    8,
    1.16,
    13,
    0.039,
    0.039,
    'bad665 91a842 d6ac41 947145',
    '766047',
  ),
  species(
    'pine',
    'Stone Pine',
    'Pinus pinea',
    'pine',
    9.5,
    1.03,
    13,
    0.033,
    0.049,
    '81a452 466930 647636 436452',
    '884e32',
    true,
  ),
  species(
    'palm',
    'Coconut Palm',
    'Cocos nucifera',
    'palm',
    6.5,
    0.94,
    19,
    0.021,
    0.19,
    '89b641 548638 7a892b 567039',
    '907151',
    true,
  ),
  species(
    'ginkgo',
    'Ginkgo',
    'Ginkgo biloba',
    'ginkgo',
    8,
    0.76,
    16,
    0.038,
    0.037,
    'acce44 83a33b efb123 b67b30',
    '796042',
  ),
  species(
    'fern',
    'Sword Fern',
    'Nephrolepis exaltata',
    'fern',
    0.75,
    1.62,
    15,
    0.004,
    0.14,
    '98c947 529130 8d9227 4d722e',
    '6b8638',
    true,
  ),
  species(
    'agave',
    'Blue Agave',
    'Agave tequilana',
    'agave',
    1.2,
    1.48,
    26,
    0.008,
    0.45,
    '76aa87 57968c 799781 659394',
    '60856b',
    true,
  ),
  species(
    'flower',
    'Coneflower',
    'Echinacea purpurea',
    'flower',
    0.95,
    0.92,
    9,
    0.006,
    0.21,
    'b2ca4b 638331 8d7831 89743a',
    '789148',
  ),
  species(
    'grass',
    'Fountain Grass',
    'Cenchrus setaceus',
    'grass',
    1.1,
    1.35,
    22,
    0.003,
    0.54,
    'b7cc63 9ca349 b87e4d b89d73',
    '9a803e',
    true,
  ),
  species(
    'shrub',
    'Hydrangea',
    'Hydrangea macrophylla',
    'shrub',
    1.6,
    1.35,
    14,
    0.011,
    0.121,
    '87bc40 4d8638 9f813c 927b42',
    '74533d',
  ),
  ...collection,
]
export const byID = (id) => library.find((s) => s.id === id) || library[0]
// These growth forms produce sprays of leaves along the woody scaffold.
const clusteredKinds = new Set([
  'maple',
  'oak',
  'pine',
  'birch',
  'ginkgo',
  'willow',
  'shrub',
  'spruce',
  'crown',
  'street',
  'evergreen',
  'mangrove',
  'wisteria',
  'jade-vine',
])
export const hasClusters = (sp) => clusteredKinds.has(sp.kind)
export const limits = {
  height: [0.15, 40, 0.05],
  width: [0.22, 2.3, 0.01],
  girth: [25, 225, 1],
  fullness: [0, 100, 1],
  branches: [3, 28, 1],
  size: [45, 175, 1],
  twist: [0, 100, 1],
  wind: [0, 100, 1],
  shed: [5, 100, 1],
  seed: [1, 999999, 1],
  ...extraLimits,
}

export function defaults(id, season = 'Summer') {
  const sp = byID(id)
  return {
    id: sp.id,
    height: sp.height,
    width: sp.width,
    girth: 100,
    fullness: 82,
    branches: sp.branches,
    size: 100,
    twist: 46,
    seed: 4281,
    season,
    color: sp.palette[seasons.indexOf(season)],
    gradientcolor: defaultGradientColor,
    bark: sp.bark,
    wind: 28,
    windOn: false,
    shed: 28,
    ...extraDefaults,
    flutter: sp.form?.flutter ?? extraDefaults.flutter,
    health: 'Healthy',
    accent: null,
    litter: false,
    style: 'Natural',
    mode: '3D',
    dead: false,
    loss: 0,
  }
}
// The middle stop keeps any custom color from the project. Either
// neighbor uses the species palette, including across the year boundary.
export function tintStops(p) {
  const sp = byID(p.id)
  const index = seasons.indexOf(p.season)
  return [-1, 0, 1].map((step) => {
    const k = (index + step + seasons.length) % seasons.length
    return { season: seasons[k], color: step ? sp.palette[k] : p.color }
  })
}

export function clean(input) {
  if (!input || !library.some((s) => s.id === input.id)) throw Error('Choose a Groveform project file.')
  const p = defaults(input.id)
  for (const [key, [lo, hi, step]] of Object.entries(limits)) {
    if (Number.isFinite(input[key]))
      p[key] = Number((Math.round(Math.min(hi, Math.max(lo, input[key])) / step) * step).toFixed(3))
  }
  for (const [key, options] of Object.entries({
    season: seasons,
    style: styles,
    health: healthStates,
    mode: ['2D', '2.5D', '3D'],
  })) {
    if (options.includes(input[key])) p[key] = input[key]
  }
  if (p.mode === '2D' && !isVector(p.style)) p.style = 'Illustration'
  if (p.mode !== '2D' && isVector(p.style)) p.style = 'Natural'
  p.litter = input.litter === true
  if (typeof input.accent === 'string' && /^#[\da-f]{6}$/i.test(input.accent)) p.accent = input.accent
  for (const key of ['color', 'bark', 'gradientcolor'])
    if (typeof input[key] === 'string' && /^#[\da-f]{6}$/i.test(input[key])) p[key] = input[key]
  p.windOn = input.windOn === true
  p.dead = input.dead === true
  p.loss = Math.min(1, Math.max(0, Number(input.loss) || 0))
  return p
}
export function leafAmount(p) {
  const sp = byID(p.id)
  const canopy = (p.fullness / 100) * (1 - stress(p) * 0.48)
  if (p.season === 'Winter' && !sp.evergreen) {
    // Marcescent saplings keep dry leaves after older trees are bare.
    const juvenile = Math.max(0, 1 - (p.maturity ?? 100) / 80)
    return canopy * (sp.form?.juvenileRetention ?? 0) * juvenile
  }
  if (p.season === 'Winter') return canopy * (sp.form?.winterDensity ?? 1)
  if (p.season === 'Autumn' && !sp.evergreen) return canopy * 0.81
  if (p.season === 'Spring') return canopy * (sp.form?.springDensity ?? 0.87)
  return canopy
}
export function rng(seed) {
  let x = seed | 0
  return (lo = 0, hi = 1) => {
    x |= 0
    x = (x + 0x6d2b79f5) | 0
    let t = Math.imul(x ^ (x >>> 15), 1 | x)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return lo + (hi - lo) * (((t ^ (t >>> 14)) >>> 0) / 4294967296)
  }
}
