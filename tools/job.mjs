import { library, limits, defaults, clean, seasons, hasClusters } from '../src/catalog.js'
import { hasShedParts } from '../src/grow.js'
import {
  defaultGradientColor,
  modelStyles,
  vectorStyles,
  decoration,
  healthStates,
  slug,
  tuning,
} from '../src/parameters.js'
const choices = (...values) => ({ type: 'string', enum: values })
export const properties = {
  species: choices(...library.map((sp) => sp.id)),
  ...Object.fromEntries(
    Object.entries(limits).map(([key, [minimum, maximum, multipleOf]]) => [
      key,
      {
        type: multipleOf === 1 ? 'integer' : 'number',
        minimum,
        maximum,
        multipleOf,
        ...(tuning[key] ? { default: tuning[key][3], description: tuning[key][6] } : {}),
      },
    ]),
  ),
  season: choices(...seasons.map((s) => s.toLowerCase())),
  color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
  gradientcolor: {
    type: 'string',
    pattern: '^#[0-9a-fA-F]{6}$',
    default: defaultGradientColor,
    description: 'Second leaf color for a nonzero gradient. Positive gradients tint the upper foliage.',
  },
  bark: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
  accent: {
    type: 'string',
    pattern: '^#[0-9a-fA-F]{6}$',
    description: 'Override blossom, fruit or seed head color where available.',
  },
  dead: { type: 'boolean' },
  loss: { type: 'number', minimum: 0, maximum: 1 },
  style: choices(...modelStyles.map(slug)),
  vector: choices('none', ...vectorStyles.map(slug)),
  sprites: choices('none', 'isometric', 'pixel-art'),
  framesize: {
    type: 'integer',
    minimum: 64,
    maximum: 1024,
    multipleOf: 64,
    description: 'Width and height of one sprite in pixels.',
  },
  health: choices(...healthStates.map(slug)),
  litter: { type: 'boolean', description: 'Keep settled foliage on the ground until regrow.' },
  detail: choices('viewport', 'high'),
  target: choices('both', 'unity', 'unreal'),
  animation: choices('static', 'wind', 'shake', 'die'),
  windon: {
    type: 'boolean',
    description:
      'Enable steady wind load and horizontal drift for shed foliage. Wind loops always enable wind.',
  },
  count: { type: 'integer', minimum: 1, maximum: limits.seed[1] },
  out: { type: 'string', minLength: 1 },
}
const fallback = {
  target: 'both',
  animation: 'static',
  count: 1,
  detail: 'viewport',
  style: 'natural',
  health: 'healthy',
  litter: false,
  vector: 'none',
  sprites: 'none',
  framesize: 256,
  season: 'summer',
  out: 'generated',
}
export const schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Groveform generation job',
  type: 'object',
  required: ['species'],
  additionalProperties: false,
  allOf: [
    {
      if: { required: ['style'], properties: { style: { not: { const: 'natural' } } } },
      then: { properties: { detail: { const: 'viewport' } } },
    },
    {
      if: { required: ['animation'], properties: { animation: { const: 'wind' } } },
      then: { properties: { wind: { minimum: 1 } } },
    },
    {
      if: { required: ['animation'], properties: { animation: { enum: ['shake', 'die'] } } },
      then: {
        properties: { dead: { const: false }, fullness: { minimum: 1 }, loss: { exclusiveMaximum: 1 } },
      },
    },
  ],
  properties: Object.fromEntries(
    Object.entries(properties).map(([k, prop]) => [
      k,
      k in fallback ? { ...prop, default: fallback[k] } : prop,
    ]),
  ),
  description:
    'One specimen per seed. Height is in metres, width is a fraction of height, girth and size are percentages of preset defaults. Fullness, twist, wind and shed are percentages. Loss ranges from 0 to 1. Count advances the seed by one. High detail requires natural style. Each seed writes to a new directory.',
}
export function catalog() {
  return library.map((sp, i) => ({
    number: i + 1,
    species: sp.id,
    name: sp.name,
    latin: sp.latin,
    group: sp.group,
    evergreen: sp.evergreen,
    clustered: hasClusters(sp),
    accents: decoration(sp, 'Summer')?.label ?? null,
    defaults: Object.fromEntries(
      [...Object.keys(limits), 'color', 'gradientcolor', 'bark', 'health', 'style', 'litter'].map(
        (k) => [k, ['health', 'style'].includes(k) ? slug(defaults(sp.id)[k]) : defaults(sp.id)[k]],
      ),
    ),
  }))
}
function validate(key, value, source) {
  const spec = Object.hasOwn(properties, key) ? properties[key] : null
  if (!spec) throw Error('Unknown parameter ' + key + '. Use schema for valid parameters.')
  if (spec.enum) {
    if (typeof value !== 'string' || !spec.enum.includes(value.toLowerCase()))
      throw Error(key + ' must be one of ' + spec.enum.join(', '))
    return value.toLowerCase()
  }
  if (spec.type === 'boolean') {
    if (source === 'flag' && ['true', 'false'].includes(value)) return value === 'true'
    if (typeof value !== 'boolean') throw Error(key + ' must be true or false')
    return value
  }
  if (spec.type === 'string') {
    if (typeof value !== 'string' || !value.trim() || value.includes('\0')) throw Error('Invalid ' + key)
    if (spec.pattern && !new RegExp(spec.pattern).test(value))
      throw Error(key + ' must be a hex color such as #669955')
    return value
  }
  const n = source === 'flag' && String(value).trim() ? Number(value) : value
  if (
    !Number.isFinite(n) ||
    (spec.type === 'integer' && !Number.isInteger(n)) ||
    n < spec.minimum ||
    n > spec.maximum
  )
    throw Error(
      key +
        ' must be ' +
        (spec.type === 'integer' ? 'an integer' : 'a number') +
        ' between ' +
        spec.minimum +
        ' and ' +
        spec.maximum,
    )
  if (spec.multipleOf && Math.abs(n / spec.multipleOf - Math.round(n / spec.multipleOf)) > 1e-7)
    throw Error(key + ' must be a multiple of ' + spec.multipleOf)
  return n
}
export function parseFlags(argv) {
  const values = Object.create(null)
  for (let i = 0; i < argv.length; i++) {
    const m = /^--([a-z]+)(?:=(.*))?$/.exec(argv[i])
    if (!m) throw Error('Expected --parameter value, found ' + argv[i])
    const key = m[1]
    if (Object.hasOwn(values, key)) throw Error('Duplicate flag --' + key)
    const raw = m[2] ?? argv[++i]
    if (raw === undefined || raw.startsWith('--')) throw Error('Missing value for --' + key)
    if (key === 'input' && !raw.trim()) throw Error('Specify an input file or - for stdin')
    values[key] = key === 'input' ? raw : validate(key, raw, 'flag')
  }
  return values
}
export function plan(input = {}, flags = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw Error('Expected one JSON object')
  const opts = { ...fallback }
  if ('plant' in input) {
    if (input.version !== 1 || !input.plant?.id) throw Error('Invalid Groveform project')
    const p = input.plant
    if ('windOn' in p) opts.windon = validate('windon', p.windOn)
    opts.species = validate('species', p.id)
    for (const key of [
      ...Object.keys(limits),
      'color',
      'gradientcolor',
      'bark',
      'dead',
      'loss',
      'season',
      'health',
      'litter',
    ]) {
      if (key in p) opts[key] = validate(key, p[key])
    }
    opts.style = modelStyles.includes(p.style) ? slug(p.style) : 'natural'
    if (vectorStyles.includes(p.style)) opts.vector = slug(p.style)
    if (p.mode === '2.5D' || p.style === 'Pixel art')
      opts.sprites = p.style === 'Pixel art' ? 'pixel-art' : 'isometric'
    if (p.accent != null) opts.accent = validate('accent', p.accent)
    if (flags.season && flags.season !== opts.season) {
      delete opts.color
      delete opts.seasontint
      opts.dead = false
      opts.loss = 0
    }
  } else for (const [key, value] of Object.entries(input)) opts[key] = validate(key, value)
  for (const [k, v] of Object.entries(flags)) if (k !== 'input') opts[k] = v
  if (!opts.species) throw Error('Specify --species or an input file. Run list for species IDs.')
  if (opts.style !== 'natural' && opts.detail === 'high')
    throw Error('Use natural style for high detail')
  const {
    species,
    target,
    count,
    style,
    animation,
    season,
    out,
    detail,
    vector,
    sprites,
    framesize,
    windon,
    ...params
  } = opts
  const base = defaults(
    species,
    seasons.find((s) => s.toLowerCase() === season),
  )
  const p = clean({
    ...base,
    ...params,
    style: modelStyles.find((name) => slug(name) === style),
    health: healthStates.find((name) => slug(name) === params.health),
    windOn: animation === 'wind' || windon === true,
  })
  if (p.dead) p.loss = 1
  if (p.seed + count - 1 > limits.seed[1]) throw Error('The last seed would be above ' + limits.seed[1])
  if (['die', 'shake'].includes(animation) && (!hasShedParts(p) || p.loss === 1))
    throw Error('Shedding clips require a live plant with foliage')
  if (
    animation === 'wind' &&
    !p.flexibility &&
    !p.rootsway &&
    (!p.flutter || !hasShedParts(p) || p.loss === 1)
  )
    throw Error('Wind needs flexible branches, root sway or live leaves with flutter')
  if (animation === 'wind' && p.wind === 0)
    throw Error('Select a nonzero wind strength to export a wind loop')
  return { target, count, out, animation, detail, vector, sprites, framesize, plant: p }
}
