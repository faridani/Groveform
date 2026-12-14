// Shared motion model. Positions use normalized growth units. Vertical travel
// is evaluated in metres, then converted back to the mesh's coordinate space.
import { stress } from './parameters.js'

export const tau = Math.PI * 2
export const clamp = (x) => Math.min(1, Math.max(0, x))
export const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
// Keep loop boundaries on 30 fps frames for FBX resampling.
export const secondsPerLoop = (p) => Math.round(120 / p.speed) / 30
const retainedSpeed = (p) => (p.litter ? (p.slide ?? 0) / 100 : 0)

// Steady-state response of a spring and mass to one wind harmonic.
// With damping ratio 1/sqrt(2), the transfer function is
// 1 / (1 - r² + i sqrt(2) r), where r is the forcing frequency
// divided by the natural frequency. No start-up transient at the loop seam.
function branchResponse(r) {
  return { gain: 1 / Math.sqrt(1 + r ** 4), lag: Math.atan2(Math.SQRT2 * r, 1 - r * r) }
}

// The disturbance moves up the stem at a constant speed. Wind, death
// and existing ground litter have no travelling impulse.
function travelTime(p, event) {
  return (event === 'shake' || event === 'bend') && p.force && p.flexibility
    ? (p.shaketravel ?? 0) / 1000
    : 0
}

export function motionSettings(p, meters = p.height, event) {
  const theta = (p.direction * Math.PI) / 180
  // Stiffer, thicker stems deflect less. Height is normalized so the same
  // species responds consistently at different presentation scales.
  const flex = (p.flexibility / 100) * Math.sqrt(100 / Math.max(35, p.girth)) * (1 + 0.17 * stress(p))
  const period = secondsPerLoop(p)
  // At full inertia and unit flexibility the natural period is four seconds.
  const ratio = (4 * Math.sqrt(((p.inertia ?? 0) / 100) * flex)) / period
  return {
    dx: Math.cos(theta),
    dz: Math.sin(theta),
    meters,
    flex,
    wind: p.wind / 100,
    gusts: p.gusts / 100,
    shear: (p.shear ?? 0) / 100,
    direction: theta,
    veer: ((p.veer ?? 0) * Math.PI) / 180,
    // Saturate the small-angle response even for thin, heavily flexing stems.
    torsion: (0.2 * ((p.torsion ?? 0) / 100) * flex) / (0.7 + flex),
    inverseHeight: meters / p.height,
    flutter: p.flutter / 100,
    period,
    sway: branchResponse(ratio),
    gust: branchResponse(2 * ratio),
    decay: 1.3 + 0.071 * p.damping,
    omega: 24 / Math.sqrt(0.45 + 0.55 * flex),
    force: ((0.081 * p.force) / 100) * flex,
    travel: travelTime(p, event),
    gravity: p.gravity * 9.81,
    drag: p.drag / 100,
    updraft: p.updraft ?? 0,
    drift: p.windOn ? p.wind / 100 : 0,
    litter: p.litter,
    slide: retainedSpeed(p),
    bounce: restitution(p),
  }
}
// Wind speed follows a power profile relative to the measured canopy top.
// Zero shear keeps existing projects and their motion clips unchanged.
export function windExposure(s, height) {
  return s.shear ? clamp(height * s.inverseHeight) ** s.shear : 1
}

// Turn per metre is proportional to the local wind speed. Integrating the
// power profile gives level^(1+shear), reaching the full turn at the top.
export function windHeading(s, height, exposure = windExposure(s, height)) {
  return s.direction + s.veer * clamp(height * s.inverseHeight) * exposure
}

// Integrate wind exposure along the descent. Sampling only the current
// height would pull a drifting leaf back toward its stem as it reached soil.
function driftTravel(s, height, fraction) {
  if (!s.shear) return fraction
  const power = 1 + s.shear
  return (windExposure(s, height) * (1 - (1 - fraction) ** power)) / power
}

export function arrival(s, height) {
  return s.travel * clamp(height * s.inverseHeight)
}
export function releaseTime(s, rank, height) {
  return 0.66 * rank + arrival(s, height)
}
export function kick(s, t, height = 0) {
  if (s.travel) t -= arrival(s, height)
  if (t <= 0) return 0
  return s.force * Math.sin(s.omega * t) * Math.exp(-s.decay * t)
}

// Quadratic drag in rising air, positive downwards. For dv/dt = g - k(v+w)²,
// scale time by sqrt(gk), and express updraft w as a fraction r of the
// still-air terminal speed. The slider keeps r below one even at 0.4 g.
function distanceInAir(u, r) {
  return (1 - r) * u + Math.log1p(0.5 * (1 - r) * Math.expm1(-2 * u))
}
function speedInAir(u, r) {
  const change = -Math.expm1(-2 * u)
  return ((1 - r * r) * change) / (2 - (1 - r) * change)
}
export function fallDistance(g, k, t, updraft = 0) {
  if (k === 0) return 0.5 * g * t * t
  const u = t * Math.sqrt(g * k)
  if (updraft) return distanceInAir(u, updraft * Math.sqrt(k / g)) / k
  return (u + Math.log((1 + Math.exp(-2 * u)) * 0.5)) / k
}
export function dropTime(height, g, k, updraft = 0) {
  const h = Math.max(0, height)
  if (!k || !h) return Math.sqrt((2 * h) / g)
  if (!updraft) return Math.acosh(Math.exp(k * h)) / Math.sqrt(g * k)
  const r = updraft * Math.sqrt(k / g)
  const d = k * h
  // Start above the contact time using the initial acceleration and
  // terminal speed, then solve for contact using the exact derivative.
  let u = Math.sqrt((2 * d) / (1 - r * r)) + d / (1 - r)
  for (let i = 0; i < 4; i++) u -= (distanceInAir(u, r) - d) / speedInAir(u, r)
  return u / Math.sqrt(g * k)
}
// Still-air impact speed follows v² = g(1-exp(-2kh))/k.
// After contact, integrate a single short ballistic rebound. Even at the
// highest setting, at least three quarters of the normal energy is lost.
const restitution = (p) => (p.litter ? (p.bounce ?? 0) / 200 : 0)
function hopDuration(height, gravity, k, coefficient, updraft = 0, contact = 0) {
  if (!coefficient) return 0
  if (updraft && k) {
    const rate = Math.sqrt(gravity * k)
    return (2 * coefficient * speedInAir(contact * rate, updraft * Math.sqrt(k / gravity))) / rate
  }
  const distance = k ? -Math.expm1(-2 * k * height) / k : 2 * height
  return 2 * coefficient * Math.sqrt(distance / gravity)
}

export function clipDuration(p, clip) {
  if (clip === 'wind') return secondsPerLoop(p)
  if (!['shake', 'die'].includes(clip)) return 0
  const fall = dropTime(p.height, 9.81 * p.gravity, p.drag / 100, p.updraft)
  // Maximum drag bounds the fall. Light drag in still air bounds the rebound.
  const hop = hopDuration(p.height, 9.81 * p.gravity, (0.52 * p.drag) / 100, restitution(p))
  const tail = Math.max(3.4, fall + hop + 0.97 + retainedSpeed(p))
  return Math.ceil((tail + travelTime(p, clip)) * 30) / 30
}

// Retained lateral speed carries the leaf through the hop. Ground
// friction starts at the second contact and brakes the remaining slide.
function groundMotion(s, elapsed, height, drag, offsetX, offsetZ) {
  const contact = dropTime(height, s.gravity, drag, s.updraft)
  const since = Math.max(0, elapsed - contact)
  const duration = hopDuration(height, s.gravity, drag, s.bounce, s.updraft, contact)
  const airTime = Math.min(duration, since)
  const hop = (0.5 * s.gravity * airTime * (duration - airTime)) / s.meters
  const speed = (s.slide * Math.hypot(offsetX, offsetZ) * s.meters) / contact
  const stop = Math.min(s.slide, contact, speed / (0.08 * s.gravity))
  const time = Math.min(stop, since - airTime)
  const glide = stop ? time * (1 - (0.5 * time) / stop) : 0
  const travel = 1 + (s.slide * (airTime + glide)) / contact
  return { hop, travel }
}
export function flight(s, rank, cy, t) {
  const elapsed = Math.max(0, t - releaseTime(s, rank, cy))
  const distance = Math.max(0.0001, cy * s.meters)
  const k = s.drag * (0.52 + 0.48 * rank)
  const fraction = clamp(fallDistance(s.gravity, k, elapsed, s.updraft) / distance)
  const f = fraction
  const air = 0.4 + 1.2 * s.drag
  const travelInAir = driftTravel(s, cy, f)
  let gust = s.drift * air * travelInAir * (0.1 + 0.15 * rank)
  let dx = s.dx,
    dz = s.dz
  if (s.veer && gust) {
    // Integrate the rotating wind vector from release to the present height.
    // Over a swept angle of 2a the mean vector points at the middle of
    // the arc and has length sin(a)/a. This also handles a full reversal.
    const halfTurn = 0.5 * s.veer * clamp(cy * s.inverseHeight) * (1 + s.shear) * travelInAir
    const mid = windHeading(s, cy) - halfTurn
    if (halfTurn) gust *= Math.sin(halfTurn) / halfTurn
    dx = Math.cos(mid)
    dz = Math.sin(mid)
  }
  const swirl = 0.028 * air * Math.sin(15 * f) * Math.sin(Math.PI * f)
  const offsetX = f * 0.13 * Math.sin(29 * rank) * air + gust * dx + swirl
  const offsetZ = f * 0.12 * Math.cos(88 * rank) * air + gust * dz - swirl * 0.72
  const spin = f * (4 + 9 * s.drag + rank * 11)
  let hop = 0,
    travel = 1
  if (f === 1 && (s.bounce || s.slide)) {
    const ground = groundMotion(s, elapsed, distance, k, offsetX, offsetZ)
    hop = ground.hop
    travel = ground.travel
  }
  // Flatten at each contact and open slightly during the rebound.
  const settle = smooth((f - 0.83) / 0.17) * (1 - clamp((hop * s.meters) / distance))
  return { fraction, offsetX: offsetX * travel, offsetZ: offsetZ * travel, spin, settle, hop }
}

// Write either a position or a morph offset. All vertices of a single leaf
// tumble around the same attachment center, then flatten above the soil.
export function writeFallPose(out, i, s, fall, j, x, y, z, t, delta = true) {
  const rank = fall.getW(j),
    cx = fall.getX(j),
    cy = fall.getY(j),
    cz = fall.getZ(j)
  const { fraction: f, offsetX, offsetZ, spin, settle, hop } = flight(s, rank, cy, t)
  // Follow the parent until release, then carry its release position
  // into the fall. Already detached leaves receive no further impulses.
  const h = Math.max(0, y)
  const shake = s.travel ? h * h * kick(s, Math.min(t, releaseTime(s, rank, cy)), h) * (1 - f) : 0
  const a = Math.cos(spin),
    b = Math.sin(spin)
  const u = (x - cx) * a - (y - cy) * b
  const v = (x - cx) * b + (y - cy) * a
  const w = z - cz
  const tilt = 0.76 * Math.sin(spin * 1.3)
  const ct = Math.cos(tilt),
    st = Math.sin(tilt)
  const scale = s.litter ? 1 - 0.34 * settle : 1 - settle
  const restY = (0.0007 + rank * 0.0017) * settle
  out[i] = cx + offsetX + s.dx * shake + u * scale - (delta ? x : 0)
  out[i + 1] = Math.max(restY, cy * (1 - f) + hop + (v * ct - w * st) * (1 - settle)) - (delta ? y : 0)
  out[i + 2] =
    cz +
    offsetZ +
    s.dz * shake +
    ((v * st + w * ct) * (1 - settle) + (w + 0.42 * v) * settle) * scale -
    (delta ? z : 0)
}

// Torsion grows with distance up the stem. A travelling wave reaches the
// upper limbs later, with twice the phase lag for the faster gust harmonic.
function twistMode(s, level, heading, gust, wave) {
  const lag = 1.1 * level
  return gust ? 0.35 * s.gusts * wave(heading - 2 * lag - 0.3) : wave(heading - lag)
}
export function windTwist(s, height, breeze, clock) {
  if (!breeze || !s.torsion) return 0
  const level = clamp(height * s.inverseHeight)
  const exposure = windExposure(s, height)
  const heading = windHeading(s, height, exposure)
  const load = s.torsion * breeze * level * exposure ** 2
  return (
    load *
    (twistMode(s, level, heading, false, (phase) => s.sway.gain * Math.sin(clock + phase - s.sway.lag)) +
      twistMode(
        s,
        level,
        heading,
        true,
        (phase) => s.gust.gain * Math.sin(2 * clock + phase - s.gust.lag),
      ))
  )
}

// Coefficients of three pairs of harmonics, also evaluated by the viewport
// shader. A full cycle is represented by at most six morph targets.
export function windMode(out, i, s, mode, x, y, z, tip, rank) {
  const h = Math.max(y, 0)
  const exposure = windExposure(s, h)
  const heading = windHeading(s, h, exposure)
  const dx = s.veer ? Math.cos(heading) : s.dx
  const dz = s.veer ? Math.sin(heading) : s.dz
  // Branch load follows dynamic pressure, flutter follows local air speed.
  const h2 = h * h * s.wind * exposure * exposure
  const cos = mode % 2 === 1
  const response = mode < 2 ? s.sway : mode < 4 ? s.gust : null
  const harmonic = cos ? Math.sin : Math.cos
  const wave = (phase) => (response ? response.gain * harmonic(phase - response.lag) : harmonic(phase))
  let along = 0,
    cross = 0,
    up = 0
  if (mode < 2) {
    along = 0.055 * h2 * s.flex * wave(z * 2 - 0.62 * h)
    cross = 0.016 * h2 * s.flex * wave(-x * 4 - 0.85 * h)
  } else if (mode < 4) {
    along = 0.04 * h2 * s.flex * s.gusts * wave(-x * 4 - 0.85 * h)
  } else {
    up = 0.011 * s.flutter * s.wind * exposure * tip * wave(rank * 81)
    cross = 0.65 * up
  }
  // Tangential displacement is proportional to each vertex's lever arm.
  // Fold the twist into existing sway modes to avoid extra morph targets.
  let twist = 0
  if (s.torsion && mode < 4) {
    const level = clamp(h * s.inverseHeight)
    twist = s.torsion * s.wind * level * exposure ** 2 * twistMode(s, level, heading, mode >= 2, wave)
  }
  out[i] = dx * along - dz * cross + z * twist
  out[i + 1] = up
  out[i + 2] = dz * along + dx * cross - x * twist
}
export function windWeight(s, mode, t) {
  const phase = ((t * tau) / s.period) * (mode < 2 ? 1 : mode < 4 ? 2 : 6)
  return mode % 2 ? Math.cos(phase) : Math.sin(phase)
}
