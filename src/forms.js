import { rng } from './catalog.js'
import { growHerb } from './herbs.js'

// Attachments sharing a cluster fall together. Independent RNG streams mean
// a blossom color/season change cannot rearrange its supporting branches.
export function growForm(ctx) {
  const { p, sp, fullness, v, ornaments, blade, radial, tau } = ctx
  const decoration = rng(p.seed + 496813)
  function cluster() {
    return { density: decoration(), rank: decoration() }
  }
  function bud(center, x, y, tint, group = cluster(), shade = 1, z = x) {
    if (group.density < fullness)
      ornaments.push({ center, radii: v(x, y, z), tint, rank: group.rank, shade })
  }
  function leaf(base, a, reach, rise, width, bow = 0, shade = 1, color = 'leaf', group) {
    const tip = base.clone().add(radial(a, reach, rise))
    blade(base, tip, radial(a + Math.PI / 2, width), bow, shade, color, group)
    return tip
  }
  function rosette(base, radius, color, n, lift = 0, group = cluster()) {
    for (let j = 0; j < n; j++) {
      const angle = (tau * j) / n
      leaf(
        base,
        angle,
        radius,
        lift,
        radius * Math.min(0.61, 4 / n),
        radius * 0.15,
        decoration(0.79, 1.25),
        color,
        group,
      )
    }
  }
  const kit = { ...ctx, form: sp.form, decoration, cluster, bud, leaf, rosette }
  switch (sp.kind) {
    case 'crown':
      return canopy(kit)
    case 'evergreen':
      return conifer(kit)
    case 'palmFan':
      return palm(kit)
    case 'branchFan':
      return dryTree(kit)
    default:
      return growHerb(kit)
  }
}

function canopy({
  sp,
  p,
  w,
  v,
  form: f,
  roots,
  fork,
  limb,
  crown,
  offset,
  rand,
  decoration: d,
  radial,
  mix,
  trunk,
  kink,
  phi,
  tau,
  leaf,
  bud,
  cluster,
  rosette,
}) {
  const shrub = sp.group === 'Plants'
  if (!shrub) roots()
  const axis = []
  const column = f.profile === 'column',
    ball = f.profile === 'ball',
    table = f.profile === 'table'
  const endY = f.barrel ? 0.69 : column ? 0.955 : shrub ? 0.68 : 0.809
  for (let j = 0; j <= 12; j++) {
    const t = j / 12
    const bend = t * f.lean * kink
    axis.push(v(bend * (Math.sin(6 * t) + 0.5 * Math.sin(t * 13)), endY * t, bend * Math.cos(t * 9)))
  }
  const stem = limb(axis, trunk, trunk * (f.barrel ? 0.42 : 0.095), 'trunk', 48)
  // A second strand gives the old olive its twisted, divided bole.
  if (sp.id === 'olive') {
    for (let i = 0; i < 3; i++) {
      const path = stem
        .slice(0, 29)
        .map((pt, j) =>
          pt.clone().add(radial(offset + (i * tau) / 3 + j * 0.118 * kink, trunk * (0.69 - j * 0.015))),
        )
      limb(path, trunk * 0.5, trunk * 0.052, 'branch')
    }
  }
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1),
      a = offset + phi * i + rand(-0.15, 0.15)
    const at = stem[Math.floor(48 * (f.base / endY + (1 - f.base / endY) * t * 0.846))]
    const factor = column
      ? 0.27 + 0.78 * (1 - t * t) ** 0.51
      : ball
        ? Math.sqrt(1 - (t * 1.76 - 0.8) ** 2)
        : table
          ? (1 - t) ** 0.45
          : (1 - t) ** 0.493
    const h = f.edge + (f.top - f.edge) * (column || ball ? t : 1 - (1 - t) ** 1.41)
    const bend = f.gnarled ? 0.088 : 0.036
    const center = radial(a, w * f.spread * factor * rand(0.89, 1.06), h + rand(-0.047, 0.044) * (1 - t))
    const elbow = mix(at, center, f.barrel ? 0.43 : 0.61).add(
      radial(a + Math.PI / 2, rand(-bend, bend) * w * kink, f.arc * (1 - t * 0.52)),
    )
    const mainR = trunk * (f.barrel ? 0.294 : shrub ? 0.437 : 0.519) * (1 - t * 0.62)
    const branch = fork(at, elbow, mainR, mainR * 0.54, f.barrel ? 0.055 : f.arc * 0.35, 5, bend)
    if (f.aerial && t < 0.77) {
      const origin = branch[8]
      const foot = v(origin.x + rand(-0.023, 0.023), 0, origin.z + rand(-0.016, 0.016))
      const mid = mix(foot, origin, 0.42)
      limb([foot, mid, origin], mainR * 0.42, mainR * 0.29, 'branch', 8)
      const anchor = branch[6]
      limb(
        [anchor, v(anchor.x, anchor.y * 0.48, anchor.z), v(anchor.x, 0.003, anchor.z)],
        0.0027,
        0.0011,
      )
    }
    for (let j = 0; j < f.split; j++) {
      const angle = a + phi * j,
        shift = j === 0 ? 0 : rand(0.035, 0.091) * w
      const c = center.clone().add(radial(angle, shift, j === 0 ? 0 : rand(-0.057, 0.044)))
      const rx = w * f.span * rand(0.78, 1.09) * (column ? 1 - t * 0.34 : 1)
      const ry = f.flat * rand(0.79, 1.15)
      c.y = Math.min(0.998 - ry, Math.max(ry + 0.05, c.y))
      const anchor = c.clone().add(radial(angle, -rx * 0.31, -ry * 0.39))
      fork(
        branch[j ? rand(5, 10) | 0 : 10],
        anchor,
        mainR * (j ? 0.31 : 0.56),
        0.0014,
        rand(-0.019, 0.036),
        4,
        bend,
      )
      crown(c, rx, ry, rx * rand(0.8, 1.05), angle, rand(0.76, 1.19), anchor)
      const mass = Math.sqrt(p.size / 100)
      for (let k = 0; k < 10; k++) {
        const dir = phi * k + angle
        const near = c.clone().add(radial(dir, rx * d(0.56, 0.91), ry * d(0.17, 0.72)))
        const group = cluster()
        if (f.fruit === 'apple' || f.fruit === 'olive') {
          if (p.season === 'Spring') {
            rosette(near, 0.028, '#fce4eb', 5, 0.009, group)
          } else if (p.season !== 'Winter' && k < (f.fruit === 'olive' ? 4 : 3)) {
            near.y = c.y - ry * 0.65
            if (f.fruit === 'olive')
              bud(near, 0.009 * mass, 0.014 * mass, p.season === 'Autumn' ? '#453042' : '#727533', group)
            else
              bud(near, 0.026 * mass, 0.025 * mass, k % 2 ? '#c81e19' : '#f13819', group, d(0.66, 1.3))
          }
        }
        if (f.flower === 'cherry' && p.season === 'Spring') {
          rosette(near, 0.042 * mass, '#ffc2d5', 7, 0.012, group)
          bud(near, 0.009, 0.01, '#f47194', group)
        }
        if (p.season === 'Summer' || p.season === 'Spring') {
          if (f.flower === 'feather') {
            for (let n = 0; n < 12; n++)
              leaf(
                near,
                n * phi,
                0.029 * mass,
                d(0.021, 0.044),
                0.006,
                0.009,
                d(0.71, 1.34),
                n % 3 ? '#ff7797' : '#ffd2c9',
                group,
              )
          } else if (f.flower === 'violet') {
            rosette(near, 0.025 * mass, k % 2 ? '#b098ec' : '#9152df', 6, 0.022, group)
          } else if (f.flower === 'azalea') {
            const pink = k % 3 ? '#f62c76' : '#ff77a7'
            rosette(near, 0.053 * mass, pink, 5, 0.022, group)
            bud(near, 0.009, 0.014, '#fff2a5', group)
          }
        }
      }
    }
  }
}

function conifer({
  sp,
  form: f,
  p,
  w,
  kink,
  v,
  rand,
  offset,
  phi,
  tau,
  radial,
  limb,
  fork,
  trunk,
  roots,
  crown,
}) {
  roots()
  const line = Array.from({ length: 16 }, (_, i) =>
    v(kink * (Math.sin(i * 0.39) * 0.009 - (f.sag ? 0.038 * (i / 15) ** 9 : 0)), i / 15, 0),
  )
  const stem = limb(line, trunk, 0.00085, 'trunk', 80)
  for (let i = 0; i < p.branches; i++) {
    const t = i / p.branches
    const h = f.base + (0.98 - f.base) * t
    const width =
      Math.pow(1 - t, f.taper) * (sp.id === 'cypress' ? 0.8 + 0.37 * Math.sin(t * Math.PI) : 1)
    for (let j = 0; j < f.layers; j++) {
      const a = offset + i * phi + (tau * j) / f.layers + rand(-0.21, 0.21)
      const length = w * f.reach * width * rand(0.78, 1.13)
      const at = stem[Math.round(80 * h)]
      const end = at.clone().add(radial(a, length, length * (f.rise + rand(-0.076, 0.076))))
      const line = fork(at, end, trunk * (0.24 - 0.145 * t), 0.00068, length * f.curve, 4, 0.021)
      const count = f.open ? 2 : 3
      for (let k = 0; k < count; k++) {
        const idx = Math.round(3 + (5 * k) / (count - 1)),
          pt = line[idx]
        const size = (0.092 + length * 0.12) * (1 - 0.66 * t)
        const rx = size * Math.min(w, 0.84) * (1 - 0.15 * k)
        const c = pt.clone()
        c.y += f.sag ? -0.17 * size : 0.154 * size
        crown(
          c,
          rx,
          size * (sp.id === 'cypress' ? 0.93 : 0.411),
          rx * 1.21,
          a,
          rand(0.73, 1.18),
          line[idx - 2],
        )
        if (f.sag && k > 0) {
          const tip = c.clone().add(radial(a, 0.024, -size * 0.87))
          limb([pt, tip], 0.0012, 0.0005)
          crown(tip, rx * 0.45, size * 0.43, rx * 0.42, a, 0.71, pt)
        }
      }
    }
  }
}

function palm({
  p,
  w,
  kink,
  v,
  form: f,
  rand,
  offset,
  phi,
  tau,
  radial,
  mix,
  limb,
  trunk,
  roots,
  leafSize,
  blade,
  cluster,
  bud,
}) {
  roots()
  const head = v(f.tilt * kink, f.head, 0.025)
  limb(
    [v(), v(-0.026 * kink, 0.26, 0), v(0.021 * kink, 0.5, 0.018), head],
    trunk,
    trunk * 0.73,
    'trunk',
    52,
  )
  for (let j = 0; j < p.branches; j++) {
    const t = (j + 0.5) / p.branches,
      a = j * phi + offset
    const reach = w * (f.fan ? 0.253 : 0.458) * (1 - 0.8 * t) * rand(0.9, 1.04)
    const y = (f.fan ? -0.113 : -0.165) + t * (f.fan ? 0.227 : 0.427)
    const tip = head.clone().add(radial(a, reach, y))
    const path = Array.from({ length: 25 }, (_, k) => {
      const r = k / 24
      return mix(head, tip, r).add(
        v(0, Math.sin(Math.PI * r) * (f.fan ? 0.037 : 0.177) * (1 - t * 0.59), 0),
      )
    })
    limb(path, trunk * (f.fan ? 0.17 : 0.235), 0.00082)
    const lateral = radial(a + Math.PI / 2, 1)
    if (f.fan) {
      const dir = tip.clone().sub(head).normalize()
      for (let i = -13; i <= 13; i++) {
        const theta = i * 0.088
        const span = dir
          .clone()
          .multiplyScalar(Math.cos(theta))
          .addScaledVector(lateral, Math.sin(theta))
        const side = lateral
          .clone()
          .multiplyScalar(Math.cos(theta))
          .addScaledVector(dir, -Math.sin(theta))
        const end = tip.clone().addScaledVector(span, leafSize * rand(0.83, 1))
        end.y -= 0.057
        blade(tip, end, side.multiplyScalar(leafSize * 0.079), 0.039, rand(0.7, 1.16))
      }
    } else {
      for (let k = 4; k < 25; k++)
        for (const sign of [-1, 1]) {
          const end = mix(path[k], tip, 0.19)
          end.addScaledVector(lateral, sign * leafSize * Math.sin((Math.PI * k) / 25) ** 0.55)
          end.y += rand(-0.079, 0.019)
          blade(path[k], end, radial(a, 0.01), 0.025, rand(0.73, 1.27))
        }
    }
  }
  if (!f.fan && p.season === 'Autumn')
    for (let i = 0; i < 7; i++) {
      const a = (i * tau) / 7
      const tip = head.clone().add(radial(a, 0.103, -0.126))
      limb([head, tip], 0.004, 0.001)
      for (let j = 0; j < 22; j++)
        bud(tip.clone().add(radial(j * phi, 0.025, -j * 0.0023)), 0.011, 0.016, '#b16a27', cluster())
    }
}

function dryTree({
  p,
  sp,
  w,
  kink,
  v,
  form: f,
  rand,
  offset,
  phi,
  radial,
  mix,
  limb,
  trunk,
  roots,
  leafSize,
  leaf,
}) {
  roots()
  const dragon = sp.id === 'dragon'
  const main = v(0.043 * kink, f.joint, -0.013)
  limb([v(), v(-0.012, 0.12, 0), main], trunk, 0.63 * trunk, 'trunk', 14)
  for (let i = 0; i < p.branches; i++) {
    const t = i / (p.branches - 1),
      a = offset + i * phi
    const end = radial(
      a,
      w * (dragon ? 0.352 : 0.382) * Math.sqrt(1 - t),
      dragon ? 0.577 + 0.212 * t : rand(0.404, 0.753) + t * 0.105,
    )
    const joint = mix(main, end, dragon ? 0.51 : 0.72)
    joint.y = main.y + (end.y - main.y) * (dragon ? 0.58 : 0.24)
    joint.x += rand(-0.057, 0.057) * kink
    limb([main, joint, end], trunk * (dragon ? 0.43 : 0.606), 0.018, 'branch', dragon ? 10 : 0)
    for (let j = 0; j < f.tiers; j++) {
      const a2 = a + j * phi,
        head = end.clone().add(radial(a2, rand(0.031, 0.085) * w, rand(0.012, 0.098)))
      limb([end, head], 0.017, 0.011)
      for (let k = 0; k < f.rays; k++) {
        const q = k / f.rays
        leaf(
          head,
          k * phi + a2,
          leafSize * (1 - q * 0.91) * rand(0.71, 1),
          leafSize * (-0.39 + 1.39 * q),
          leafSize * (dragon ? 0.078 : 0.059),
          dragon ? 0.031 : 0.003,
          rand(0.7, 1.19),
        )
      }
    }
  }
}
