// Direct foliage uses bent, folded leaf surfaces. Segmented culms, curved
// petioles and inflorescences are connected to their supporting stems.
export function growHerb(ctx) {
  const generators = {
    tropical: tropics,
    culms: bamboo,
    rosette: succulent,
    flowers: blooms,
    meadow: grass,
    calla: callaLilies,
    lotus,
    hearts: bleedingHeart,
  }
  const fn = generators[ctx.sp.kind]
  if (!fn) throw new Error('Unknown plant architecture ' + ctx.sp.kind)
  fn(ctx)
}

function bleedingHeart({
  p,
  form,
  w,
  kink,
  limb,
  trunk,
  rand,
  offset,
  phi,
  radial,
  mix,
  leaf,
  leafSize,
  cluster,
  bud,
  decoration: d,
}) {
  // Fan the racemes out in opposing pairs, with shorter rows below.
  for (let i = 0; i < p.branches; i++) {
    const side = i % 2 ? Math.PI : 0
    const a = side + 0.24 * Math.sin(offset) + (i < 2 ? 0 : 0.88 * Math.sin(phi * i + offset))
    const height = i ? rand(0.96, 1) - (i % 5) * 0.084 : 0.98
    const reach = w * rand(0.36, 0.44)
    const root = radial(offset + i * phi, rand(0.009, 0.077) * w)
    const bend = radial(a + 1.3, rand(-0.085, 0.085) * kink, height * 0.42)
    const shoulder = radial(a, reach * 0.18, height * 0.87)
    const stem = limb([root, bend, shoulder], trunk, trunk * 0.65, 'branch', 16)
    // Compound leaves on small lateral stalks, each with a paired set
    // of side leaflets and a longer divided tip.
    for (let j = 0; j < 6; j++) {
      const angle = offset + phi * (j + i * 6)
      const start = stem[2 + j]
      const tip = start.clone().add(radial(angle, w * rand(0.092, 0.172), rand(0.014, 0.092)))
      const axis = limb(
        [start, mix(start, tip, 0.53).add(radial(angle, 0, 0.036)), tip],
        trunk * 0.52,
        trunk * 0.21,
      )
      for (let k = -1; k <= 1; k++) {
        const dir = angle + k * 0.92
        const base = k ? axis[1] : tip
        const span = leafSize * rand(0.78, 1.23)
        const group = cluster()
        const shade = d(0.69, 1.26)
        for (let l = -1; l <= 1; l++) {
          leaf(
            base,
            dir + 0.47 * l,
            span * (l ? 0.7 : 1),
            span * (l ? -0.27 : -0.08),
            span * 0.29,
            0.28 * span,
            shade,
            'leaf',
            group,
          )
        }
      }
    }

    const arc = Array.from({ length: 25 }, (_, j) => {
      const t = j / 24
      const joint = radial(a, reach * (0.18 + 0.82 * t), height * (1 - 0.65 * (t - 0.46) ** 2))
      return j ? joint : stem[16]
    })
    limb(arc, trunk * 0.65, trunk * 0.21)
    for (let j = 0; j < 6; j++) {
      const joint = arc[3 + 4 * j]
      const at = joint.clone().add(radial(a + 1.57, rand(-0.019, 0.019), -rand(0.049, 0.076)))
      limb([joint, at], trunk * 0.27, trunk * 0.16)
      const group = cluster()
      const scale = d(0.84, 1.08) * (1 - 0.048 * j) * Math.sqrt(p.size / 100)
      const shade = d(0.85, 1.13)
      if (p.season === 'Winter') continue
      if (p.season === 'Autumn') {
        bud(at, 0.012 * scale, 0.039 * scale, form.pod, group, shade)
      } else {
        group.density *= p.season === 'Spring' ? 0.65 : 0.94
        const radius = scale * (p.season === 'Spring' ? 0.048 : 0.044)
        bud(at, radius, radius, form.petal, group, shade)
      }
    }
  }
}

// The spathe and pollen share a rank. A ring of control points keeps the
// rim continuous after wilting, scaling or thinning the flower heads.
export function spatheRims(blades) {
  const rims = new Map()
  for (const blade of blades) {
    if (blade.part === 'leaf') continue
    if (!rims.has(blade.rank)) rims.set(blade.rank, [])
    rims.get(blade.rank).push(blade)
  }
  return rims
}

// One petiole carries a single round leaf. Its radial control points share
// a rank so changes in fullness or a shake remove the entire pad.
export function lotusPads(blades) {
  const pads = new Map()
  for (const blade of blades) {
    if (blade.part !== 'leaf') continue
    if (!pads.has(blade.rank)) pads.set(blade.rank, [])
    pads.get(blade.rank).push(blade)
  }
  return pads
}

function lotus({
  p,
  form,
  w,
  kink,
  limb,
  trunk,
  rand,
  offset,
  phi,
  tau,
  radial,
  mix,
  leaf,
  leafSize,
  cluster,
  bud,
  decoration: d,
}) {
  const n = Math.min(32, 5 + p.branches * 2)
  function stalk(angle, end, radius) {
    const root = radial(angle, rand(0.024, 0.114) * w)
    const knee = mix(root, end, 0.46).add(radial(angle + 0.35, -kink * 0.037, 0.035))
    limb([root, knee, end], radius, radius * 0.67, 'branch', 12)
  }
  for (let j = 0; j < n; j++) {
    const a = offset + j * phi
    const t = j / (n - 1)
    const base = radial(a, w * (0.34 - 0.195 * t), 0.09 + 0.45 * t + rand(-0.04, 0.04))
    stalk(a, base, trunk * 0.75)
    const group = cluster()
    const radius = leafSize * rand(0.78, 1.12) * (1 - 0.18 * t)
    const tilt = rand(0.16, 0.54)
    // Each pad has one downhill axis. Stretch its rim across that axis
    // so the blade can become oval while its slope and stalk stay fixed.
    const transverse = radial(a + tau / 4, (p.leafwidth ?? 100) / 100 - 1)
    const shade = rand(0.78, 1.12)
    for (let k = 0; k < 48; k++) {
      const angle = a + (tau * k) / 48
      const wave = 0.048 * Math.sin(5 * angle + a) + 0.024 * Math.sin(9 * angle)
      const reach = radius * (1 + wave)
      const rise = radius * (0.23 + wave * 1.32 - tilt * Math.cos(angle - a))
      const rim = leaf(
        base,
        angle,
        reach,
        Math.max(-base.y + 0.008, rise),
        radius * 0.06,
        -radius * 0.046,
        shade,
        'leaf',
        group,
      )
      rim.addScaledVector(transverse, reach * Math.sin(angle - a))
    }
  }

  const spring = p.season === 'Spring',
    pod = p.season === 'Autumn'
  for (let i = 0; i < p.branches; i++) {
    const a = offset + i * phi + 0.93
    const head = radial(a, w * (i ? rand(0.16, 0.318) : 0.054), i ? rand(0.52, 0.792) : 0.85)
    stalk(a, head, trunk)
    if (p.season === 'Winter') continue
    const group = cluster()
    group.density *= i ? 0.86 : 0.3
    const size = d(0.86, 1.05) * Math.sqrt(p.size / 100)
    // Two staggered whorls unfurl from the spring bud. Short sepals
    // remain under the autumn seed receptacle.
    for (let j = 0; j < (pod ? 6 : 20); j++) {
      const inner = j >= 12
      const angle = a + tau * (inner ? (j - 11.5) / 8 : j / (pod ? 6 : 12))
      const reach = pod ? 0.052 : spring ? (inner ? 0.031 : 0.057) : inner ? 0.093 : 0.159
      const rise = pod ? -0.012 : spring ? (inner ? 0.146 : 0.125) : inner ? 0.115 : 0.043
      const color = pod ? '#987240' : inner ? '#ffacc3' : form.petal
      leaf(
        head,
        angle,
        reach * size,
        rise * size * d(0.84, 1.12),
        size * (pod ? 0.018 : inner ? 0.042 : 0.055),
        size * (pod ? 0.004 : -0.016),
        d(0.85, 1.22),
        color,
        group,
      )
    }
    if (spring) continue
    const radius = size * (pod ? 0.057 : 0.042)
    const center = head.clone()
    center.y += 0.52 * radius
    bud(center, radius, radius * 0.65, pod ? p.accent || '#a47839' : '#ffb521', group)
    for (let j = 0; j < 13; j++) {
      const t = Math.sqrt(j / 14)
      const seed = center
        .clone()
        .add(radial(a + j * phi, radius * t * 0.84, radius * 0.65 * Math.sqrt(1 - 0.7 * t * t)))
      bud(seed, radius * 0.116, radius * 0.113, pod ? '#482c20' : '#ffdf61', group)
    }
  }
}

function callaLilies({
  p,
  form,
  w,
  kink,
  limb,
  trunk,
  rand,
  offset,
  phi,
  tau,
  radial,
  mix,
  leaf,
  leafSize,
  cluster,
  bud,
  decoration: d,
}) {
  const leaves = Math.min(26, 4 + 2 * p.branches)
  for (let i = 0; i < leaves; i++) {
    const a = offset + i * phi
    const t = (i + 0.5) / leaves
    const root = radial(a, rand(0.016, 0.058))
    const joint = radial(a, w * (0.182 - 0.103 * t), 0.18 + 0.21 * t + rand(-0.046, 0.047))
    const mid = mix(root, joint, 0.58).add(radial(a, -0.04 * kink, 0.019))
    limb([root, mid, joint], trunk * 0.86, trunk * 0.41, 'branch', 9)
    const span = leafSize * rand(0.79, 1.13)
    const group = cluster()
    const shade = d(0.78, 1.26)
    const angle = t * 1.29 - 0.47
    leaf(
      joint,
      a,
      w * span * Math.cos(angle),
      span * Math.sin(angle),
      span * 0.32,
      span * 0.24,
      shade,
      'leaf',
      group,
    )
    // Paired basal lobes give the leaf its arrow shape.
    for (const side of [-1, 1])
      leaf(
        joint,
        a + side * 1.49,
        span * 0.29,
        -span * 0.23,
        span * 0.135,
        span * 0.077,
        shade * 0.9,
        'leaf',
        group,
      )
  }
  for (let i = 0; i < p.branches; i++) {
    const a = offset + (i + 0.5) * phi
    const root = radial(a, 0.034)
    const head = radial(a, w * (i ? rand(0.16, 0.27) : 0.035), i ? rand(0.545, 0.748) : 0.794)
    const mid = mix(root, head, 0.48).add(radial(a, -0.046 * kink, 0.012))
    limb([root, mid, head], trunk * 1.26, trunk * 0.83, 'branch', 15)
    if (p.season === 'Winter') continue
    const group = cluster()
    group.density *= i ? 0.79 : 0.32
    const size = (i ? d(0.83, 1.04) : 1) * (p.season === 'Autumn' ? 0.72 : 1)
    const face = i ? a + d(-0.42, 0.42) : 1.15
    const edges = 24
    for (let j = 0; j < edges; j++) {
      const angle = tau * (j / edges - 0.5)
      const back = (1 - Math.cos(angle)) * 0.5
      const rise = 0.064 + 0.071 * back + 0.073 * back ** 5 + 0.018 * Math.sin(angle)
      const width = 0.053 + 0.022 * Math.sin(angle) ** 2
      leaf(
        head,
        face + angle,
        width * size,
        rise * size,
        0.025 * size,
        size * (0.022 - 0.033 * back),
        0.84 + 0.23 * back,
        form.petal,
        group,
      )
    }
    bud(
      head.clone().add(radial(face, 0.006 * size, 0.089 * size)),
      0.012 * size,
      0.069 * size,
      '#ffb21c',
      group,
      1.12,
    )
  }
}

function tropics({
  p,
  sp,
  form: f,
  w,
  kink,
  v,
  limb,
  trunk,
  rand,
  offset,
  phi,
  radial,
  mix,
  leaf,
  leafSize,
  cluster,
}) {
  const banana = sp.id === 'banana',
    split = sp.id === 'monstera'
  const base = v(-0.029 * kink, f.base, 0)
  limb([v(), v(0.018, f.base * 0.49, 0), base], trunk, trunk * 0.75, 'branch', 10)
  for (let i = 0; i < p.branches; i++) {
    const t = (i + 0.36) / p.branches,
      a = i * phi + offset
    const origin = banana ? base : radial(a, rand(0.014, 0.08))
    const start = radial(
      a,
      w * (banana ? 0.133 : 0.234) * (1 - 0.67 * t),
      f.base + (banana ? 0.031 : 0.201) + t * (banana ? 0.232 : 0.437),
    )
    const mid = mix(origin, start, 0.54).add(radial(a, -0.053 * kink, 0.017))
    limb([origin, mid, start], trunk * (banana ? 0.314 : 1), trunk * 0.36, 'branch', 8)
    const elevation = banana ? -0.64 + t * 1.58 : split ? -0.34 + t * 0.74 : 0.32 + t * 0.83
    const span = leafSize * rand(0.78, 1.05)
    const height = span * Math.sin(elevation)
    leaf(
      start,
      a,
      w * span * Math.cos(elevation) * 0.68,
      height,
      span * f.halfWidth,
      f.arch * rand(0.67, 1),
      rand(0.68, 1.34),
    )
  }
  if (sp.id === 'strelitzia' && p.season !== 'Winter') {
    for (let i = 0; i < Math.max(2, Math.floor(p.branches / 4)); i++) {
      const a = phi * i + offset
      const head = radial(a, 0.22 * w, rand(0.686, 0.883))
      limb([v(), head], trunk, 0.005)
      const group = cluster()
      leaf(head, a, 0.196, 0.023, 0.046, 0.015, 0.75, '#852d30', group)
      for (let j = 0; j < 7; j++) {
        const org = head.clone().add(radial(a, 0.016 * j, 0.021))
        leaf(
          org,
          a + j * 0.21,
          -0.079 + 0.024 * j,
          0.109 + rand(-0.031, 0.018),
          0.02,
          0.014,
          rand(0.79, 1.39),
          j > 4 ? '#5748be' : '#ff8615',
          group,
        )
      }
    }
  }
}

function bamboo({
  p,
  form: f,
  w,
  kink,
  trunk,
  v,
  limb,
  radial,
  mix,
  offset,
  phi,
  rand,
  leafSize,
  leaf,
}) {
  for (let i = 0; i < p.branches; i++) {
    const a = offset + i * phi,
      h = i ? rand(0.63, 0.987) : 0.984
    const base = radial(a, w * rand(0.036, 0.132))
    const tip = radial(a, w * rand(0.125, 0.313), h)
    const nodes = Array.from({ length: f.rings + 1 }, (_, k) => {
      const t = k / f.rings
      return mix(base, tip, t).add(radial(a, -0.032 * Math.sin(t * Math.PI) * kink))
    })
    for (let k = 1; k < nodes.length; k++) {
      const at = nodes[k],
        prev = nodes[k - 1],
        r = trunk * (1 - (0.51 * k) / f.rings)
      limb([prev, at], r, r * 0.95)
      limb([mix(prev, at, 0.92), at], r * 1.34, r * 1.16)
      if (k < 5) continue
      for (let j = 0; j < 2; j++) {
        const b = a + phi * k + j * Math.PI
        const end = at.clone().add(radial(b, w * rand(0.05, 0.139), rand(-0.02, 0.059)))
        const branch = limb(
          [at, mix(at, end, 0.59).add(v(0, 0.028, 0)), end],
          r * 0.36,
          0.0006,
          'branch',
          8,
        )
        for (let q = 2; q <= 8; q++) {
          leaf(
            branch[q],
            b + (q % 2 ? 1 : -1) * rand(0.42, 1.12),
            leafSize * rand(0.51, 1.07),
            rand(-0.068, 0.027),
            leafSize * 0.126,
            0.012,
            rand(0.63, 1.28),
          )
        }
      }
    }
  }
}

function succulent({
  p,
  sp,
  form: f,
  w,
  kink,
  trunk,
  v,
  rand,
  radial,
  limb,
  leaf,
  leafSize,
  offset,
  phi,
  cluster,
  bud,
}) {
  const pad = sp.id === 'echeveria'
  const n = p.branches * (pad ? 2 : sp.id === 'yucca' ? 4 : 1)
  for (let i = 0; i < n; i++) {
    const t = (i + 0.22) / n,
      a = phi * i + offset
    const source = radial(a, pad ? 0.034 : 0.015, pad ? t * 0.22 : 0.01)
    const reach = w * (0.483 - 0.423 * t) * rand(0.85, 1.03)
    const height = (pad ? 0.078 : 0.046) + t * f.rise * (pad ? 0.71 : 1) * rand(0.86, 1)
    const start = source.clone().add(radial(a, 0.031, 0.02))
    limb([radial(a, 0.013), start], trunk * 0.95, 0.004)
    leaf(
      start,
      a,
      reach,
      height,
      leafSize * f.halfWidth * (1 - t * 0.43),
      f.bow * kink,
      rand(0.71, 1.21),
    )
  }
  if (!f.spike || p.season === 'Winter') return
  const yucca = f.spike === 'cream'
  for (let i = 0; i < (yucca ? 1 : 2); i++) {
    const a = offset + i * phi
    const head = radial(a, i ? 0.164 : 0.074, i ? 0.864 : 0.98)
    const stalk = limb([v(), v(0, 0.55, 0), head], trunk, 0.004, 'branch', 36)
    for (let k = 0; k < 47; k++) {
      const s = k / 47,
        origin = stalk[Math.round(26 + 10 * s)]
      const reach = (yucca ? 0.127 : 0.044) * (1 - 0.78 * s)
      const base = origin.clone().add(radial(k * phi, reach, 0.023))
      limb([origin, base], 0.0022, 0.0008)
      const group = cluster()
      const hue = yucca ? '#fff7d1' : s > 0.69 ? '#e5380d' : '#ff8d11'
      bud(base, yucca ? 0.02 : 0.011, yucca ? 0.034 : 0.018, hue, group)
      for (let j = 0; j < 4; j++)
        leaf(
          base,
          phi * k + j * 1.57,
          yucca ? 0.033 : 0.012,
          -0.051,
          0.015,
          0.007,
          rand(0.69, 1.19),
          hue,
          group,
        )
    }
  }
}

function blooms({
  p,
  sp,
  form: f,
  w,
  kink,
  v,
  radial,
  mix,
  limb,
  trunk,
  rand,
  decoration: d,
  leafSize,
  leaf,
  blade,
  phi,
  tau,
  offset,
  cluster,
  bud,
}) {
  const spike = f.bloom === 'spike',
    bells = f.bloom === 'bells',
    lily = f.bloom === 'lily'
  const n = p.branches * f.stemCount
  for (let i = 0; i < n; i++) {
    const a = offset + i * phi
    const reach = i ? rand(0.08, 0.412) : 0.032
    const head = radial(a, reach * w, (i ? rand(0.665, 0.889) : 0.91) - (spike ? 0.46 * reach : 0))
    const start = radial(a, w * rand(0.02, 0.155))
    const mid = mix(start, head, 0.52).add(radial(a, -0.117 * kink, 0.023))
    const stalk = limb([start, mid, head], trunk, 0.49 * trunk, 'branch', 32)
    const count = spike ? 19 : lily ? 11 : bells ? 9 : sp.id === 'sunflower' ? 11 : 7
    for (let j = 0; j < count; j++) {
      const t = j / count,
        dir = a + j * phi
      const base = stalk[Math.round(1 + t * (lily ? 2 : bells ? 11 : spike ? 20 : 24))]
      const span = leafSize * rand(0.61, 1.19) * (1 - 0.31 * t)
      leaf(
        base,
        dir,
        span * (lily ? 0.72 : 1),
        span * (lily ? 1.19 : spike ? 0.85 : rand(-0.36, 0.56)),
        span * (spike || lily ? 0.073 : bells || sp.id === 'sunflower' ? 0.343 : 0.19),
        span * (lily ? 0.343 : 0.175),
        rand(0.73, 1.26),
      )
    }
    if (p.season === 'Winter') continue
    if (spike || bells) {
      const count = spike ? 18 : 27
      for (let j = 0; j < count; j++) {
        const t = j / count,
          dir = i + j * phi
        const origin = stalk[Math.round((spike ? 25 : 16) + (spike ? 7 : 16) * t)]
        const s = (spike ? 0.016 : 0.039) * (1 - 0.48 * t) * Math.sqrt(p.size / 100)
        const group = cluster(),
          end = origin.clone().add(radial(dir, s * (bells ? 1.37 : 0.62), s * 0.34))
        bud(end, s * 0.71, s * 0.91, f.petal, group, d(0.62, 1.27))
        for (let k = 0; k < 5; k++)
          leaf(
            end,
            dir + (k * tau) / 5,
            s * 0.97,
            -s * 0.98,
            s * 0.51,
            s * 0.126,
            d(0.94, 1.31),
            k === 2 ? '#e8baff' : f.petal,
            group,
          )
      }
      continue
    }
    // Tilt flower disks toward the light and distribute seeds along a spiral.
    const group = cluster(),
      r = f.radius * Math.sqrt(p.size / 100) * d(0.81, 1.06)
    const angle = sp.id === 'sunflower' ? d(0.85, 1.32) : d(0.12, 0.89)
    const normal = radial(((a * 0.14) % 1.64) + 0.37, Math.sin(angle), Math.cos(angle))
    const right = normal
      .clone()
      .cross(v(0, 1, 0))
      .normalize()
    const forward = right.clone().cross(normal).normalize()
    const at = (theta) =>
      right.clone().multiplyScalar(Math.cos(theta)).addScaledVector(forward, Math.sin(theta))
    for (let j = 0; j < f.petals; j++) {
      const theta = (tau * j) / f.petals
      const direction = at(theta)
      const tip = head
        .clone()
        .addScaledVector(direction, r * d(0.86, 1.16))
        .addScaledVector(normal, r * (f.bloom === 'cup' ? 0.638 : lily ? 0.394 : d(-0.175, 0.075)))
      const half = r * (lily ? 0.29 : f.bloom === 'cup' ? 0.68 : 4 / f.petals)
      blade(
        head,
        tip,
        at(theta + Math.PI * 0.5).multiplyScalar(half),
        r * (lily ? 0.27 : 0.087),
        d(0.81, 1.29),
        f.petal,
        group,
      )
    }
    const core = r * (sp.id === 'sunflower' ? 0.428 : lily ? 0.138 : 0.277)
    for (let j = 0; j < (lily ? 7 : 37); j++) {
      const t = Math.sqrt(j / 37),
        pt = head
          .clone()
          .addScaledVector(at(phi * j), t * core)
          .addScaledVector(normal, core * (lily ? 2.41 : 0.54 - 0.28 * t))
      if (lily) limb([head, pt], 0.0017, 0.001)
      bud(pt, core * 0.27, core * 0.27, f.center, group, d(0.63, 1.2))
    }
  }
}

function grass({
  p,
  form: f,
  w,
  kink,
  v,
  limb,
  radial,
  mix,
  rand,
  offset,
  phi,
  trunk,
  leafSize,
  leaf,
  cluster,
  bud,
}) {
  const plume = f.seed === 'plume',
    fine = f.seed === 'fine'
  for (let i = 0; i < p.branches; i++) {
    const a = i * phi + offset
    const root = radial(a, w * rand(0.015, 0.134))
    for (let j = 0; j < f.blades; j++) {
      const dir = a + phi * j,
        t = rand(0.03, 1)
      const reach = w * (0.415 - 0.369 * t) * rand(0.79, 1.06)
      const bow = (plume ? 0.254 : fine ? 0.088 : 0.119) * kink
      const rise = (0.118 + t * (plume ? 0.44 : fine ? 0.675 : 0.734)) * rand(0.79, 1)
      const start = root.clone().add(radial(dir, 0.011, 0.032))
      limb([root, start], trunk, 0.0012)
      leaf(
        start,
        dir,
        reach,
        rise,
        leafSize * (plume ? 0.041 : fine ? 0.034 : 0.054),
        bow,
        rand(0.65, 1.24),
      )
    }
    const height = rand(0.55, 0.79),
      tip = radial(a, w * rand(0.094, 0.329), height)
    const head = tip.clone().add(radial(a, plume ? 0.103 : 0.038, plume ? 0.226 : 0.182))
    limb(
      [root, mix(root, tip, 0.69).add(radial(a, -0.038 * kink)), tip, head],
      trunk,
      0.001,
      'branch',
      16,
    )
    if (p.season === 'Winter' && !plume) continue
    const group = cluster()
    if (f.seed === 'cylinder') {
      for (let j = 0; j < 16; j++)
        bud(mix(tip, head, j / 19), 0.019, 0.021, '#663818', group, rand(0.78, 1.15))
    } else {
      for (let j = 0; j < (fine ? 16 : 93); j++) {
        const t = j / (fine ? 16 : 93),
          at = mix(tip, head, t)
        const s = (fine ? 0.021 : 0.051) * (1 - 0.71 * t)
        leaf(
          at,
          phi * j,
          s,
          s * 1.27,
          s * 0.358,
          0.006,
          rand(0.85, 1.26),
          fine ? '#c9ad73' : i % 2 ? '#f5daa6' : '#f7e7ce',
          group,
        )
      }
    }
  }
}
