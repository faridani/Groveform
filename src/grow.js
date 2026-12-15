import { Vector3, CatmullRomCurve3 } from 'three'
import { byID, rng, leafAmount } from './catalog.js'
import { growForm } from './forms.js'
import { shapeGrowth, shapeCrown, growthStage } from './condition.js'
import { bowStems } from './stem-bow.js'
import { extendRoots } from './roots.js'
import { trainEspalier, supportClusters } from './espalier.js'

export const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const radial = (a, r, y = 0) => v(Math.cos(a) * r, y, Math.sin(a) * r)
const tau = Math.PI * 2,
  phi = 2.39996322973
const up = v(0, 1, 0)
const mix = (a, b, t) => a.clone().lerp(b, t)

// Check actual survivors when flowers precede the leaves or a crop
// stays on bare winter shoots. A thinned tree may have nothing to drop.
export function hasShedParts(p) {
  if (
    (p.id === 'almond' && p.season === 'Spring') ||
    (['lantern', 'rose', 'london-plane', 'black-locust', 'dahurian-larch', 'narra'].includes(p.id) &&
      p.season === 'Winter')
  )
    return grow(p, 0).ornaments.some((h) => Math.fround(h.rank) >= (p.loss ?? 0))
  return leafAmount(p) > 0
}

// All lengths below are relative to mature height. Independent streams keep the
// trunk fixed when adjusting foliage or changing the tessellation for export.
export function grow(p, detail = 1) {
  p = growthStage(p)
  const sp = byID(p.id),
    type = sp.kind,
    rand = rng(p.seed),
    leafRnd = rng(p.seed + 45019)
  const w = p.width,
    trunk = (sp.radius * p.girth) / 100,
    bush = type === 'shrub'
  // Some broad juvenile leaves narrow as the tree matures.
  const leafWidth = sp.form?.juvenileWidth
    ? sp.form.leafWidth + (sp.form.juvenileWidth - sp.form.leafWidth) * (1 - p.maturity / 100)
    : sp.form?.leafWidth
  const leafSize = (sp.leaf * p.size) / 100,
    fullness = leafAmount(p),
    kink = p.twist / 46
  const sprays = [],
    limbs = [],
    blades = []
  const ornaments = []
  const specimen = { limbs, sprays, blades, ornaments }
  const clusters = p.espalier ? new Map() : null
  const spread = (p.clusterspread ?? 100) / 100
  const offset = rand(0, tau)
  function limb(points, radius, end, role = 'branch', divisions = 0) {
    if (divisions) points = new CatmullRomCurve3(points).getPoints(divisions)
    limbs.push({ points, radius, end, role })
    return points
  }
  function fork(start, end, radius, tip, arc, bends = 6, noise = 0.04, role = 'branch') {
    const d = end.distanceTo(start) * noise * kink
    const path = [start]
    for (let i = 1; i < bends; i++) {
      let t = i / bends
      path.push(
        mix(start, end, t).add(v(rand(-d, d), Math.sin(Math.PI * t) * arc + rand(-d, d), rand(-d, d))),
      )
    }
    path.push(end)
    return limb(path, radius, tip, role, bends < 4 ? 0 : bends * 2)
  }
  const blade = (base, tip, side, bow, shade, part = 'leaf', cluster) => {
    if (cluster) {
      if (cluster.density < fullness)
        blades.push({ base, tip, side, bow, shade, part, rank: cluster.rank })
      return
    }
    const rank = leafRnd()
    if (rank > fullness && part !== 'stem') return
    blades.push({ base, tip, side, bow, shade, part, rank: leafRnd() })
  }
  function roots() {
    for (let i = 0; i < 10; i++) {
      const a = i * phi + offset,
        len = rand(0.084, 0.161) * (type === 'birch' ? 0.63 : 1)
      const r = trunk * rand(0.39, 0.81)
      limb(
        [
          v(0, r * 2.9),
          radial(a, trunk * 0.85, r * 0.94),
          radial(a + 0.14, len * 0.58, r * 0.24),
          radial(a + 0.08, len * 0.91, r * 0.025),
          radial(a + 0.2, len, 0.0003),
        ],
        r,
        0.0004,
        'root',
        10,
      )
    }
  }
  function crown(c, rx, ry, rz, angle, shade, anchor) {
    // The same envelope controls twig destinations and simplified crowns.
    // Keep the branch scaffold, random streams and individual leaf size intact.
    const spray = {
      c,
      rx: rx * spread,
      ry: ry * spread,
      rz: rz * spread,
      angle,
      shade,
      anchor,
      index: sprays.length,
    }
    sprays.push(spray)
    return spray
  }
  function broadleaf() {
    const maple = type === 'maple',
      willow = type === 'willow',
      birch = type === 'birch',
      pine = type === 'pine',
      gingko = type === 'ginkgo'
    const base = bush
      ? 0.03
      : pine
        ? 0.49
        : maple
          ? 0.235
          : willow
            ? 0.26
            : birch
              ? 0.32
              : gingko
                ? 0.25
                : 0.255
    const lean = (maple ? 0.052 : pine ? 0.05 : birch ? 0.014 : gingko ? 0.012 : 0.038) * kink
    const axis = []
    for (let i = 0; i <= 14; i++) {
      const t = i / 14
      const x =
        (Math.sin(t * (type === 'oak' ? 14 : 8.3)) * -0.85 +
          Math.sin(t * 17) * 0.24 +
          Math.sin(t * 4) * 0.6) *
        lean
      axis.push(v(x + rand(-0.009, 0.009) * t * kink, t * 0.903, Math.sin(t * 12) * lean * 0.63))
    }
    axis[0] = v()
    if (!bush) roots()
    const stem = limb(axis, trunk, bush ? 0.003 : 0.002, 'trunk', 42)
    for (let i = 0; i < p.branches; i++) {
      const t = i / (p.branches - 1),
        a = offset + i * phi + rand(-0.19, 0.19)
      const f = base + (0.83 - base) * Math.pow(t, 1.25) * 0.88
      const start = stem[Math.round((f / 0.903) * 42)]
      const reach = (maple ? 0.39 : pine ? 0.38 : willow ? 0.37 : gingko ? 0.31 : 0.34) * w
      const profile = gingko ? 1 - 0.8 * t : birch ? 1 - 0.68 * t : Math.pow(1 - t, pine ? 0.48 : 0.52)
      const r = reach * profile * rand(0.87, 1.08)
      const y0 = bush
        ? 0.46
        : willow
          ? 0.64
          : pine
            ? 0.745
            : birch
              ? 0.495
              : gingko
                ? 0.44
                : maple
                  ? 0.505
                  : 0.52
      const h = y0 + (0.899 - y0) * (1 - Math.pow(1 - t, 1.22)) + rand(-0.058, 0.054) * (1 - t)
      const center = radial(a, r, h)
      center.x += axis[12].x * 0.42
      const rad = trunk * rand(0.421, 0.59) * (1 - t * 0.67)
      const elbow = mix(start, center, 0.54).add(
        radial(
          a + Math.PI / 2,
          rand(-0.081, 0.081) * w * kink,
          maple ? rand(0.012, 0.076) : willow ? 0.105 : pine ? 0.033 : rand(-0.04, 0.05),
        ),
      )
      const mid = fork(start, elbow, rad, rad * 0.64, rand(-0.045, 0.025), 5, 0.047)
      const subCount = bush ? 3 : willow ? 6 : 4
      for (let j = 0; j < subCount; j++) {
        const theta = a + j * phi + rand(-0.3, 0.3),
          k = j === 0 ? 0 : rand(0.057, 0.139)
        const clusterW =
          (bush ? 0.14 : birch ? 0.145 : willow ? 0.114 : pine ? 0.139 : 0.128) * w * rand(0.79, 1.19)
        const clusterY =
          (bush ? 0.125 : maple ? 0.083 : pine ? 0.079 : willow ? 0.095 : birch ? 0.121 : 0.119) *
          rand(0.79, 1.14)
        const c = center.clone().add(radial(theta, k * w, j === 0 ? 0.01 : rand(-0.067, 0.061)))
        c.y = Math.min(0.999 - clusterY, c.y)
        // Small side shoots start further down the bough.
        const at = j === 0 ? elbow : mid[10 - Math.floor(rand(0, 5))]
        const root = c.clone().add(radial(theta, -clusterW * 0.31, -clusterY * 0.52))
        const twigR = rad * (j === 0 ? 0.663 : 0.402)
        fork(at, root, twigR, twigR * 0.26, rand(-0.025, 0.045), 5, 0.051)
        crown(c, clusterW, clusterY, clusterW * rand(0.71, 1.13), theta, rand(0.8, 1.12), root)
      }
    }
  }
  function spruce() {
    const axis = Array.from({ length: 13 }, (_, i) =>
      v(Math.sin(i * 0.31) * 0.012 * kink, i / 12 - 0.007, 0),
    )
    const stem = limb(axis, trunk, 0.001, 'trunk', 60)
    roots()
    for (let i = 0; i < p.branches; i++) {
      const t = i / p.branches,
        h = 0.11 + 0.873 * t
      for (let j = 0; j < 6; j++) {
        const a = phi * i + (j * tau) / 6 + rand(-0.13, 0.13),
          len = w * (0.405 * (1 - t) + 0.024) * rand(0.83, 1.08)
        const base = stem[Math.round(h * 60)]
        const tip = base.clone().add(radial(a, len, rand(-0.14, 0.12) * len + 0.006))
        const b = fork(base, tip, trunk * (0.24 - 0.19 * t), 0.0008, -0.14 * len, 4, 0.022)
        for (let k = 0; k < 3; k++) {
          const c = b[3 + 2 * k].clone()
          const s = (0.08 + 0.04 * k) * (1 - 0.68 * t)
          crown(c, s * w * 1.2, s * 0.58, s * w, a, rand(0.77, 1.07), b[1 + k * 2])
        }
      }
    }
  }
  function fan() {
    const palm = type === 'palm',
      agave = type === 'agave',
      grass = type === 'grass'
    if (palm) {
      roots()
      limb(
        [v(0, -0.014, 0), v(0.042 * kink, 0.23, -0.025), v(0.034 * kink, 0.52, 0), v(0, 0.748, 0)],
        trunk,
        trunk * 0.73,
        'trunk',
        50,
      )
    }
    for (let i = 0; i < p.branches * (grass ? 7 : 1); i++) {
      const t = (i + 0.32) / (p.branches * (grass ? 7 : 1)),
        a = phi * i + offset
      const length = w * (0.478 - t * 0.39) * rand(0.84, 1.11)
      const start = palm ? v(0, 0.74, 0) : radial(a, rand(0.005, grass ? 0.122 : 0.043), 0.006)
      const height = palm
        ? 0.51 + 0.471 * t
        : agave
          ? 0.19 + 0.79 * t
          : grass
            ? 0.18 + 0.79 * t
            : 0.18 + 0.61 * t
      const end = radial(a, length, height * rand(0.88, 1.04))
      const arc = agave ? 0.09 : grass ? 0.18 : palm ? 0.177 : 0.32
      const side = radial(a + Math.PI / 2, 1)
      if (agave || grass) {
        const bow = arc * rand(0.32, 1.24)
        limb([start, mix(start, end, 0.12).add(v(0, bow * 0.41, 0))], trunk * 0.68, 0.001)
        blade(start, end, side.multiplyScalar(leafSize * (grass ? 0.012 : 0.108)), bow, rand(0.71, 1.23))
      } else {
        const line = Array.from({ length: 22 }, (_, k) => {
          const f = k / 21
          return mix(start, end, f).add(v(0, Math.sin(f * Math.PI) * arc * (1 - t * 0.36), 0))
        })
        limb(line, trunk * (palm ? 0.26 : 1), 0.0006)
        for (let k = 3; k < 22; k++) {
          for (const sign of [-1, 1]) {
            const tip = mix(line[k], end, 0.24)
            tip.addScaledVector(
              side,
              sign * leafSize * (palm ? 0.78 : 0.53) * Math.pow(Math.sin((k / 22) * Math.PI), 0.62),
            )
            tip.y -= palm ? rand(0.039, 0.104) : rand(0.006, 0.032)
            blade(line[k], tip, radial(a, palm ? 0.01 : 0.014), palm ? 0.026 : 0.012, rand(0.65, 1.19))
          }
        }
      }
    }
  }
  function flowers() {
    for (let i = 0; i < p.branches; i++) {
      const a = i * phi + offset,
        end = radial(a, w * rand(0.07, 0.39), i === 0 ? 0.933 : rand(0.46, 0.88))
      const line = fork(radial(a, 0.086), end, trunk, 0.003, 0.043, 6, 0.017)
      for (let j = 2; j < 11; j += 2) {
        const dir = i + phi * j * 0.5
        blade(
          line[j],
          line[j].clone().add(radial(dir, leafSize * rand(0.5, 1), 0.048)),
          radial(dir + Math.PI / 2, leafSize * 0.185),
          0.045,
          rand(0.68, 1.13),
        )
      }
      if (p.season !== 'Spring') blossom(end, 0.097, 14)
    }
  }
  function blossom(c, scale, n) {
    for (let i = 0; i < n; i++) {
      const angle = (i * tau) / n
      blade(
        c,
        c.clone().add(radial(angle, scale, -scale * rand(0.18, 0.47))),
        radial(angle + Math.PI / 2, scale * 0.24),
        scale * 0.15,
        rand(0.68, 1.26),
        'petal',
      )
      blade(
        c,
        c.clone().add(radial(angle, scale * 0.27, scale * 0.19)),
        radial(angle + Math.PI / 2, scale * 0.23),
        scale * 0.17,
        1,
        'pollen',
      )
    }
  }

  if (sp.botanical)
    growForm({
      p,
      sp,
      detail,
      w,
      trunk,
      leafSize,
      kink,
      fullness,
      offset,
      rand,
      limb,
      roots,
      fork,
      crown,
      blade,
      ornaments,
      clusters,
      radial,
      mix,
      v,
      phi,
      tau,
    })
  else if (type === 'spruce') spruce()
  else if (['fern', 'agave', 'palm', 'grass'].includes(type)) fan()
  else if (type === 'flower') flowers()
  else broadleaf()
  shapeCrown(specimen, p)
  if (clusters) specimen.guides = trainEspalier(specimen, p, clusters)
  if (p.stembow) bowStems(specimen, p)
  const conifer = type === 'spruce' || type === 'evergreen'
  if (clusters) supportClusters(specimen, p.girth)
  // Conifer branches already pass through their sprays. Elsewhere a compact
  // cluster may need a short spur to bridge the gap to the branch tip.
  else if (spread < 1 && !conifer) supportClusters(specimen, p.girth, 1 - spread)
  function finish() {
    shapeGrowth(specimen, p)
    if (p.rootreach) extendRoots(specimen, p)
    return specimen
  }
  // Trees with explicit spur foliage already have needles on their twig nodes.
  if (detail === 0 || sp.form?.spurLeaves) return finish()

  // Each shoot carries its own connected whorl of leaves. Use more, smaller
  // leaves on the high-detail mesh, with the same crown and main branches.
  const willow = type === 'willow'
  for (const { c, rx, ry, rz, angle, shade, anchor, index, pendant } of sprays) {
    const r = rng(p.seed + index * 173)
    const n = sp.botanical
      ? conifer
        ? sp.form.open
          ? 5
          : 8
        : sp.form.fruit === 'olive'
          ? 31
          : sp.group === 'Plants'
            ? 14
            : sp.form.pendant
              ? 23
              : 28
      : conifer
        ? 8
        : bush
          ? 11
          : willow
            ? 15
            : type === 'birch'
              ? 34
              : type === 'oak'
                ? 46
                : type === 'maple'
                  ? 42
                  : 32
    const shoots = Math.round(n * (detail === 2 ? 1.65 : 1))
    // Fork into secondary and tertiary shoots. Neighbouring tips share the
    // same branch instead of radiating out of a single point in winter.
    const forks = []
    const forkCount = conifer ? 2 : 5
    for (let j = 0; j < forkCount; j++) {
      const a = (j * tau) / forkCount + angle
      const end = c
        .clone()
        .add(v(rx * Math.cos(a) * 0.48, ry * Math.sin(j * 53.2) * 0.38, rz * Math.sin(a) * 0.48))
      const mid = mix(anchor, end, 0.46).add(radial(a + 0.91, 0.014, 0.008))
      limb([anchor, mid, end], 0.00235 * Math.sqrt(p.girth / 100), 0.00058, 'twig')
      forks.push([mid, end])
    }
    for (let j = 0; j < shoots; j++) {
      const a = j * phi + angle,
        dist = Math.sqrt(r(0.018, 1))
      const h = r(-0.86, 1) * Math.sqrt(1 - dist * dist)
      const dest = c.clone().add(v(rx * Math.cos(a) * dist, ry * h, rz * Math.sin(a) * dist))
      const fork = forks[Math.round(((j * phi) / tau) * forkCount) % forkCount]
      const joint = mix(fork[0], fork[1], Math.min(1, dist * (1.08 + 0.23 * Math.sin(j * 21))))
      const mid = mix(joint, dest, 0.42).add(radial(a + 0.6, 0.012, 0.009))
      const r0 = (conifer ? 0.00074 : 0.0013) * Math.sqrt(p.girth / 100)
      limb([joint, mid, dest], r0, 0.00028, 'twig')
      let start = mid,
        finish = dest
      if (willow) {
        start = dest
        finish = start.clone().add(radial(a, 0.025, -r(0.156, 0.483)))
        limb([start, finish], 0.0008, 0.00025, 'twig')
      }
      const opposite = sp.form?.opposite
      const count = (opposite ? 10 : conifer ? 7 : willow ? 19 : bush ? 5 : 11) + (detail === 2 ? 6 : 0)
      // Estimate shade from overlapping sprays above this shoot.
      let cover = 0
      if (!conifer)
        for (const other of sprays) {
          const dy = other.c.y - dest.y
          if (dy < -other.ry || dy > 0.45) continue
          const x = (other.c.x - dest.x + dy * 0.26) / other.rx,
            z = (other.c.z - dest.z - dy * 0.17) / other.rz
          cover += Math.max(0, 1 - x * x - z * z) * Math.min(1, 1 + dy / other.ry)
        }
      const ambient = 0.35 + 0.84 * Math.exp(-cover * fullness * 0.81)
      let along, ang
      for (let k = 0; k < count; k++) {
        // Opposite pairs share a node, with the next pair rotated 90 degrees.
        const mate = opposite && k % 2 === 1
        if (!mate) along = opposite ? (k + r(0.6, 1.95)) / count : (k + r(0.3, 1)) / count
        const origin = mix(start, finish, along)
        const length = leafSize * (detail === 2 ? 0.715 : 1) * r(0.7, 1.35)
        if (mate) ang += Math.PI
        else ang = opposite ? a + (k * Math.PI) / 4 : phi * k + a + r(-0.34, 0.34)
        const pitch =
          willow || pendant || sp.form?.pendant
            ? r(-1.41, -0.88)
            : conifer
              ? r(0.28, 1.2)
              : r(-0.94, 0.77)
        const dir = radial(ang, Math.cos(pitch), Math.sin(pitch))
        const side = dir.clone().cross(up).normalize().applyAxisAngle(dir, r(-1.28, 1.28))
        side.multiplyScalar(
          length *
            (leafWidth ??
              (type === 'maple'
                ? 0.565
                : conifer || type === 'pine'
                  ? 0.38
                  : willow
                    ? 0.15
                    : bush
                      ? 0.4
                      : 0.339)),
        )
        const light =
          (0.91 + 0.43 * h + 0.14 * (c.y - 0.6) + 0.13 * along) * shade * r(0.72, 1.34) * ambient
        blade(origin, origin.clone().addScaledVector(dir, length), side, r(-0.13, 0.18) * length, light)
      }
    }
    if (bush && p.season === 'Summer') {
      for (let i = 0; i < 19; i++) {
        const t = Math.acos(1 - i / 19)
        blossom(c.clone().add(radial(i * phi, 0.063 * Math.sin(t), ry + 0.061 * Math.cos(t))), 0.032, 5)
      }
    }
  }
  return finish()
}
