// Shared by the editor, project loader, procedural generators and JSON CLI.
export const healthStates = ['Healthy', 'Semi-healthy', 'Sick']
export const defaultGradientColor = '#f6aa29'
export const stress = (p) => (p.health === 'Sick' ? 1 : p.health === 'Semi-healthy' ? 0.47 : 0)
export const modelStyles = [
  'Natural',
  'Low poly',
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
]
export const vectorStyles = [
  'Illustration',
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
]
export const isVector = (style) => vectorStyles.includes(style)
export const isSolid = (style) => modelStyles.includes(style) && style !== 'Natural'
export const slug = (style) => style.toLowerCase().replaceAll(' ', '-')

// Values are [minimum, maximum, step, default, label, unit, tooltip].
export const shapeParameters = {
  seasontint: [
    -100,
    100,
    1,
    0,
    'Seasonal tint',
    '%',
    'Shift leaf colors in patches toward the previous season (negative) or the next (positive). Keeps the current flower stage and leaf count.',
  ],
  fluting: [
    0,
    100,
    1,
    0,
    'Trunk fluting',
    '%',
    'Sculpt five vertical ridges around the trunk. Relief is deepest at the base and fades toward the crown.',
  ],
  rootreach: [
    0,
    100,
    1,
    0,
    'Root reach',
    '%',
    'Extend and fork exposed tree roots along the soil. On mangroves each stilt grows a runner from its foot. Zero keeps the original roots.',
  ],
  maturity: [
    0,
    100,
    1,
    100,
    'Maturity',
    '%',
    'Younger plants have thinner stems and fewer branches at the same height.',
  ],
  lift: [
    -60,
    60,
    1,
    0,
    'Crown lift',
    '%',
    'Raise or lower branch attachments while holding the root and growing tip in place.',
  ],
  taper: [
    -100,
    100,
    1,
    0,
    'Crown taper',
    '%',
    'Positive values narrow the top. Negative values draw in the lower branches. Zero keeps the species profile.',
  ],
  espalier: [
    0,
    100,
    1,
    0,
    'Espalier',
    '%',
    'Train stems into a flat fan. On trees, guide the crown into horizontal tiers. Orbit to see the change in depth.',
  ],
  spiral: [
    -270,
    270,
    1,
    0,
    'Growth spiral',
    '°',
    'Turn the branches progressively around the vertical axis as they grow. Reverse the sign to wind the other way.',
  ],
  balance: [
    -100,
    100,
    1,
    0,
    'Crown balance',
    '%',
    'Favor the left with negative values or the right with positive values. Shortens the opposite side while keeping the base planted.',
  ],
  bloom: [
    0,
    100,
    1,
    100,
    'Flower density',
    '%',
    'Thin blossoms, fruit or seed heads separately from the leaves.',
  ],
  bloomsize: [
    40,
    180,
    1,
    100,
    'Flower size',
    '%',
    'Scale heads and fruit around their attachment points.',
  ],
  lean: [-25, 25, 1, 0, 'Lean', '°', 'Bend the growth axis left or right, keeping the roots fixed.'],
  stembow: [
    -30,
    30,
    1,
    0,
    'Stem bow',
    '%',
    'Bend stems left or right halfway up, keeping the base and top joint in place. Measured as a percentage of the stem height.',
  ],
  clusterspread: [
    30,
    170,
    1,
    100,
    'Cluster spread',
    '%',
    'Tighten leafy shoots into separate clumps or spread them to close gaps. Keeps leaf count and blade size. Applies to species with clustered foliage.',
  ],
  leafwidth: [
    40,
    200,
    1,
    100,
    'Leaf width',
    '%',
    'Widen or narrow leaf blades while keeping their length and attachment. Stylized crowns change width more gently.',
  ],
  droop: [0, 100, 1, 0, 'Droop', '%', 'Bow outer branches and curl leaf tips downward.'],
  variation: [
    0,
    100,
    1,
    0,
    'Color variation',
    '%',
    'Vary color across individual leaves and flower heads.',
  ],
  gradient: [
    -100,
    100,
    1,
    0,
    'Leaf gradient',
    '%',
    'Blend in a second color near the top with positive values or near the ground with negative values. Set zero for a single base color.',
  ],
  variegation: [
    0,
    100,
    1,
    0,
    'Variegation',
    '%',
    'Add cream margins to leaves and pale patches to crowns. The seed sets the pattern.',
  ],
}
export const windParameters = {
  direction: [
    0,
    360,
    1,
    0,
    'Wind direction',
    '°',
    '0° blows along +X. Turn toward +Z at 90° and reverse at 180°.',
  ],
  veer: [
    -180,
    180,
    1,
    0,
    'Wind veer',
    '°',
    'Turn the wind from the ground heading to a different heading at the canopy. Positive angles turn from +X toward +Z. Wind shear concentrates the turn near the top.',
  ],
  windtravel: [
    0,
    1500,
    10,
    0,
    'Wind travel',
    'ms',
    'Time for a gust to move horizontally by one plant height. Delays sway, twist and flutter farther downwind.',
  ],
  windload: [
    0,
    100,
    1,
    0,
    'Steady wind load',
    '%',
    'Bend the plant downwind between gusts. The steady push grows with the square of wind strength. Turn on Wind to preview it.',
  ],
  gusts: [0, 100, 1, 36, 'Gust strength', '%', 'Layer faster gusts over the main sway.'],
  shear: [
    0,
    100,
    1,
    0,
    'Wind shear',
    '%',
    'Shelter lower foliage while keeping the top exposed. At 100%, wind strength increases linearly with height.',
  ],
  torsion: [
    0,
    100,
    1,
    0,
    'Wind torsion',
    '%',
    'Twist the canopy around the stem. Outer branches travel further and the upper crown follows with a delay.',
  ],
  crowntilt: [
    0,
    100,
    1,
    0,
    'Crown tilt',
    '%',
    'Let branches rise and dip as the stem sways. Tips farther from the center move more. Turn on Wind to preview.',
  ],
  rootsway: [
    0,
    100,
    1,
    0,
    'Root sway',
    '%',
    'Rock the whole plant about its base in wind. Softer anchorage lets the trunk move even at zero branch flexibility. Wind shear and veer change the turning force.',
  ],
  inertia: [
    0,
    100,
    1,
    0,
    'Branch inertia',
    '%',
    'Delay branch motion and soften fast gusts. Flexible stems respond more slowly. Leaf flutter stays independent.',
  ],
  flexibility: [
    0,
    200,
    1,
    100,
    'Flexibility',
    '%',
    'Increase stem movement, or stiffen branches against wind and shocks.',
  ],
  flutter: [0, 200, 1, 100, 'Leaf flutter', '%', 'Adjust the faster motion at leaf tips.'],
  speed: [0.5, 2, 0.05, 1, 'Wind speed', '×', 'Controls the playback speed of the wind cycle.'],
}
export const fallParameters = {
  force: [
    0,
    200,
    1,
    100,
    'Shake force',
    '%',
    'Set the initial push without changing the fraction of foliage released.',
  ],
  damping: [0, 100, 1, 50, 'Damping', '%', 'Higher damping makes shaking settle faster.'],
  shaketravel: [
    0,
    300,
    10,
    0,
    'Shake travel',
    'ms',
    'Time for a shake to travel from the base to the top. Higher foliage starts moving and detaches later. Try Test bend.',
  ],
  gravity: [0.4, 2, 0.05, 1, 'Gravity', 'g', 'Scale the downward acceleration of detached leaves.'],
  drag: [
    0,
    100,
    1,
    50,
    'Air resistance',
    '%',
    'Slow the descent, increase drift and let leaves tumble.',
  ],
  windcarry: [
    0,
    5,
    0.05,
    0,
    'Wind carry',
    'm/s',
    'Extra horizontal airflow at full wind strength. Air resistance pulls released leaves and seeds along the wind at their release height. Turn on Wind and try Shake.',
  ],
  glide: [
    0,
    100,
    1,
    0,
    'Leaf glide',
    '%',
    'Let falling leaves bank along different curved paths. At full air resistance, 100% adds one metre of horizontal travel per metre of descent.',
  ],
  updraft: [
    0,
    1.5,
    0.05,
    0,
    'Updraft',
    'm/s',
    'Slow falling foliage with rising air. Needs air resistance and works independently of horizontal wind.',
  ],
}
export const defaultFriction = 0.08
export const groundParameters = {
  bounce: [
    0,
    100,
    1,
    0,
    'Ground bounce',
    '%',
    'Set the upward speed after each impact. At 100% leaves retain half their downward speed.',
  ],
  rebounds: [
    1,
    4,
    1,
    1,
    'Rebounds',
    '',
    'Number of hops before leaves slide to rest. Each hop is lower and shorter. Requires fallen leaves and ground bounce.',
  ],
  slide: [
    0,
    100,
    1,
    0,
    'Ground slide',
    '%',
    'Keep a share of sideways speed on landing. Friction slows fallen leaves to a stop.',
  ],
  friction: [
    0.01,
    1,
    0.01,
    defaultFriction,
    'Ground friction',
    '',
    'Coefficient of sliding friction after the last hop. Use a low value for slick ground and a high value for rough soil. Requires Ground slide.',
  ],
}
export const dynamics = { ...windParameters, ...fallParameters, ...groundParameters }
const styleParameters = {
  tubewidth: [
    50,
    180,
    5,
    100,
    'Tube width',
    '%',
    'Neon only. Set the thickness of the luminous glass around foliage, stems and flowers.',
  ],
  neonglow: [
    0,
    100,
    1,
    65,
    'Glow',
    '%',
    'Neon only. Adjust the halo around the tubes. Set to zero to remove the SVG glow filter.',
  ],
  neonpanel: [
    0,
    100,
    1,
    100,
    'Night panel',
    '%',
    'Neon only. Set the opacity of the background. Zero leaves a transparent PNG or SVG.',
  ],
  fanrays: [
    3,
    13,
    1,
    7,
    'Fan rays',
    '',
    'Art Deco only. Set the number of rays in a fan and the chevrons on broad leaves.',
  ],
  coilspacing: [
    50,
    200,
    1,
    100,
    'Coil spacing',
    '%',
    'Quilling only. Lower values wind the strips of paper more tightly. Higher values open up the curls.',
  ],
  tilesize: [
    50,
    200,
    1,
    100,
    'Tile size',
    '%',
    'Mosaic only. Use small tiles for fine detail or larger tiles for broader bands of color.',
  ],
  crystalsides: [
    4,
    10,
    1,
    6,
    'Crystal sides',
    '',
    'Crystal only. Use four sides for broad flat faces or ten for a finer cut. Also changes the stem cross section.',
  ],
  crystaltip: [
    10,
    70,
    1,
    32,
    'Point length',
    '%',
    'Crystal only. Set the share of each crystal that tapers to a point. The base and tip stay in place.',
  ],
  beadsize: [
    60,
    180,
    1,
    100,
    'Bead size',
    '%',
    'Beadwork only. Control how many beads fit along each stem and across each leaf. Smaller beads give finer detail.',
  ],
  foldangle: [
    0,
    65,
    1,
    35,
    'Fold angle',
    '°',
    'Origami only. Steeper creases narrow each leaf and deepen the pleats in stems and crowns.',
  ],
  wirewidth: [
    50,
    200,
    1,
    100,
    'Wire thickness',
    '%',
    'Wirework only. Change the diameter of every strand without shifting its path. Wider wires fill more of the openings.',
  ],
  layerthickness: [
    50,
    250,
    1,
    100,
    'Layer thickness',
    '%',
    'Layered wood only. Thin sheets follow fine details. Thicker sheets make wider steps with fewer triangles.',
  ],
  snow: [
    0,
    100,
    1,
    50,
    'Snow buildup',
    '%',
    'Snowcap only. Raise the snow layer, spread it down the foliage and frost exposed branches.',
  ],
  blocksize: [
    50,
    250,
    1,
    100,
    'Block size',
    '%',
    'Voxel only. Smaller blocks capture more detail. Larger blocks reduce the triangle count.',
  ],
}
export const tuning = { ...shapeParameters, ...styleParameters, ...dynamics }
export const extraDefaults = Object.fromEntries(Object.entries(tuning).map(([k, s]) => [k, s[3]]))
export const extraLimits = Object.fromEntries(Object.entries(tuning).map(([k, s]) => [k, s.slice(0, 3)]))
const bloomColors = {
  flower: '#ed669a',
  shrub: '#997ee5',
  strelitzia: '#ff8615',
  yucca: '#fff7d1',
  aloe: '#e5380d',
  silk: '#ff7797',
  azalea: '#f62c76',
  cherry: '#ffc2d5',
  jacaranda: '#9152df',
  apple: '#f13819',
  olive: '#727533',
  date: '#b16a27',
  pampas: '#f5daa6',
  cattail: '#663818',
  fescue: '#c9ad73',
}
export function decoration(sp, season) {
  if (sp.form?.stages) {
    const stage = sp.form.stages[season]
    if (!stage) return null
    const { label, noun, color } = stage
    return { label, noun, color, seasonText: season }
  }
  const color = sp.form?.petal ?? bloomColors[sp.id]
  if (!color) return null
  if (sp.kind === 'convallaria') {
    if (season === 'Winter') return null
    if (season === 'Autumn')
      return { label: 'Berries', noun: 'Berry', color: sp.form.ripe, seasonText: season }
    return {
      label: season === 'Spring' ? 'Bells & buds' : 'Bells & fruit',
      noun: season === 'Spring' ? 'Bell' : 'Bloom',
      color,
      seasonText: season,
    }
  }
  if (sp.kind === 'holly') {
    if (season === 'Spring') return { label: 'Flowers', noun: 'Flower', color, seasonText: season }
    return { label: 'Berries', noun: 'Berry', color: sp.form.berries[season], seasonText: season }
  }
  if (sp.kind === 'dandelion') {
    if (season === 'Winter') return null
    if (season === 'Autumn')
      return { label: 'Seed heads', noun: 'Seed head', color: sp.form.silk, seasonText: season }
    return {
      label: season === 'Spring' ? 'Buds & flowers' : 'Flowers & seeds',
      noun: 'Head',
      color,
      seasonText: season,
    }
  }
  if (sp.kind === 'traveler') {
    const [label, noun, color] = {
      Spring: ['Buds', 'Bud', sp.form.bud],
      Summer: ['Flower spikes', 'Spike', sp.form.petal],
      Autumn: ['Blue seeds', 'Cluster', sp.form.seed],
      Winter: ['Dry bracts', 'Bract', sp.form.dry],
    }[season]
    return { label, noun, color, seasonText: season }
  }
  if (sp.kind === 'rose') {
    if (season === 'Spring') return { label: 'Buds', noun: 'Bud', color, seasonText: season }
    if (season === 'Summer') return { label: 'Flowers', noun: 'Flower', color, seasonText: season }
    const winter = season === 'Winter'
    return {
      label: winter ? 'Dry hips' : 'Rose hips',
      noun: 'Hip',
      color: winter ? sp.form.dry : sp.form.hip,
      seasonText: season,
    }
  }
  if (sp.kind === 'lantern') {
    if (season === 'Spring')
      return { label: 'Buds', noun: 'Bud', color: sp.form.bud, seasonText: season }
    if (season === 'Winter')
      return { label: 'Dry husks', noun: 'Husk', color: sp.form.ribs, seasonText: season }
    return {
      label: season === 'Summer' ? 'Flowers & husks' : 'Lanterns',
      noun: season === 'Summer' ? 'Cluster' : 'Lantern',
      color: sp.form.husk,
      seasonText: season,
    }
  }
  if (sp.kind === 'jade-vine') {
    if (season === 'Spring')
      return { label: 'Claw flowers', noun: 'Cluster', color, seasonText: 'Spring' }
    if (season === 'Summer')
      return { label: 'Flowers & pods', noun: 'Cluster', color, seasonText: 'Summer' }
    if (season === 'Autumn')
      return { label: 'Pods & buds', noun: 'Cluster', color: sp.form.pod, seasonText: 'Autumn' }
    return { label: 'Buds', noun: 'Cluster', color: '#9fe8c9', seasonText: 'Winter' }
  }
  if (sp.kind === 'frangipani' || sp.kind === 'fuchsia') {
    if (season === 'Winter') return null
    if (season === 'Autumn' && sp.kind === 'frangipani')
      return { label: 'Seed pods', noun: 'Pod', color: sp.form.pod, seasonText: 'Autumn' }
    if (season === 'Autumn')
      return { label: 'Berries', noun: 'Berry', color: sp.form.berry, seasonText: 'Autumn' }
    if (season === 'Spring') return { label: 'Buds', noun: 'Bud', color, seasonText: 'Spring' }
    return { label: 'Flowers', noun: 'Flower', color, seasonText: 'Summer' }
  }
  if (sp.kind === 'waling-waling') {
    if (season === 'Spring')
      return { label: 'Buds', noun: 'Bud', color, seasonText: 'Spring' }
    return {
      label: 'Flowers',
      noun: 'Flower',
      color,
      seasonText: season === 'Winter' ? 'Summer through winter' : 'Summer and autumn',
    }
  }
  if (sp.kind === 'opuntia') {
    if (season === 'Winter') return null
    if (season === 'Spring') return { label: 'Flowers', noun: 'Flower', color, seasonText: 'Spring' }
    return {
      label: 'Fruit',
      noun: 'Fruit',
      color: sp.form.rind[season],
      seasonText: 'Summer and autumn',
    }
  }
  if (sp.kind === 'lemon') {
    if (season === 'Spring') return { label: 'Blossoms', noun: 'Blossom', color, seasonText: 'Spring' }
    return {
      label: 'Fruit',
      noun: 'Fruit',
      color: sp.form.rind[season],
      seasonText: 'Summer through winter',
    }
  }
  if (sp.kind === 'mangrove') {
    if (season === 'Summer' || season === 'Autumn')
      return {
        label: 'Propagules',
        noun: 'Propagule',
        color: season === 'Autumn' ? sp.form.ripe : sp.form.young,
        seasonText: 'Summer and autumn',
      }
    return { label: 'Flowers', noun: 'Flower', color, seasonText: 'Spring' }
  }
  if (sp.kind === 'bottlebrush' && season === 'Autumn')
    return { label: 'Seed capsules', noun: 'Capsule', color: sp.form.pod, seasonText: 'Autumn' }
  if (sp.kind === 'hearts' && season === 'Autumn')
    return { label: 'Seed pods', noun: 'Seed pod', color: sp.form.pod, seasonText: 'Autumn' }
  if (sp.kind === 'lotus' && season === 'Autumn')
    return { label: 'Seed heads', noun: 'Seed head', color: '#a47839', seasonText: 'Autumn' }
  const springFruit = sp.form?.fruit && season === 'Spring'
  const fruit = sp.id === 'date' || (sp.form?.fruit && !springFruit)
  const seeds = sp.kind === 'meadow'
  const label = fruit ? 'Fruit' : seeds ? 'Seed heads' : 'Flowers'
  const noun = fruit ? 'Fruit' : seeds ? 'Seed head' : 'Flower'
  const hue = springFruit ? '#fce4eb' : sp.id === 'olive' && season === 'Autumn' ? '#453042' : color
  const seasonText =
    sp.id === 'date'
      ? 'Autumn'
      : sp.id === 'cherry'
        ? 'Spring'
        : sp.id === 'shrub'
          ? 'Summer'
          : sp.form?.flower
            ? 'Spring and summer'
            : null
  return { label, noun, color: hue, seasonText }
}
export const weatherKeys = ['windOn', 'wind', 'shed', 'litter', ...Object.keys(dynamics)]
export function weatherOf(p) {
  return Object.fromEntries(weatherKeys.map((key) => [key, p[key]]))
}
