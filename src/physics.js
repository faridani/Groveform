// Shared motion model. Positions use normalized growth units. Vertical travel
// is evaluated in metres, then converted back to the mesh's coordinate space.
import { defaultFriction, stress } from './parameters.js'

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
  const settings = {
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
    // Radians of delay per growth unit. The period is rounded to the
    // exported frame grid, so a delay in milliseconds survives speed edits.
    waveNumber: (tau * (p.windtravel ?? 0) * meters) / (1000 * period * p.height),
    // Sway grows as h² times exposure². At a fixed wave phase its
    // slope is (2 + 2 * shear) times the horizontal motion divided by h.
    tilt: 2 * (1 + (p.shear ?? 0) / 100) * ((p.crowntilt ?? 0) / 100),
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
    glide: ((p.glide ?? 0) * p.drag) / 10000,
    updraft: p.updraft ?? 0,
    drift: p.windOn ? p.wind / 100 : 0,
    carry: p.windOn && p.drag ? ((p.windcarry ?? 0) * p.wind) / 100 : 0,
    litter: p.litter,
    slide: retainedSpeed(p),
    friction: retainedSpeed(p) ? (p.friction ?? defaultFriction) : defaultFriction,
    bounce: restitution(p),
    rebounds: reboundCount(p),
  }
  // A single bound for both harmonics keeps even very wide, flexible
  // crowns above ground without clipping individual animation frames.
  const peak = Math.hypot(0.055, 0.016) * settings.sway.gain + 0.04 * settings.gusts * settings.gust.gain
  settings.tiltBound = 2 * settings.tilt * settings.wind * flex * peak
  settings.pressure = windPressure(settings, p.windOn || event === 'wind' ? p.windload : 0)
  settings.root = rootResponse(settings, p.rootsway)
  return settings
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

// Sample a travelling wave on the resting plant. Upwind points lead
// the center, and the wavefront turns with the local wind at each level.
export function windPhaseLag(s, x, z, dx = s.dx, dz = s.dz) {
  return s.waveNumber ? s.waveNumber * (x * dx + z * dz) : 0
}

// Six-point Gauss–Legendre quadrature on [0, 1]. Sample air speed and
// direction once per settings change, including wind above each joint.
const stations = [
  [0.0337652429, 0.0856622462],
  [0.1693953068, 0.1803807865],
  [0.380690407, 0.2339569673],
  [0.619309593, 0.2339569673],
  [0.8306046932, 0.1803807865],
  [0.9662347571, 0.0856622462],
]
export const windStations = stations.length

// Model the anchorage as a rotational spring. Integrate the turning
// moment of wind pressure over a uniform stem, weighting each force by
// its height above the soil. A uniform full wind gives unit moment.
function rootResponse(s, percent) {
  if (!percent || !s.wind) return null
  let x = 0,
    z = 0
  for (const [level, weight] of stations) {
    const y = level / s.inverseHeight
    const exposure = windExposure(s, y)
    const angle = windHeading(s, y, exposure)
    const moment = 2 * weight * level * (s.wind * exposure) ** 2
    x += moment * Math.cos(angle)
    z += moment * Math.sin(angle)
  }
  // At full compliance the natural period is 1.6 s. Resolve both
  // damped harmonics at the shared pivot, independent of branch flex.
  const compliance = percent / 100
  const ratio = (1.6 * Math.sqrt(compliance)) / s.period
  const sway = branchResponse(ratio)
  const gust = branchResponse(2 * ratio)
  const a = 0.16 * compliance * sway.gain
  const b = 0.064 * compliance * s.gusts * gust.gain
  return {
    x,
    z,
    bound: Math.hypot(x, z) * (a + b),
    modes: [
      a * Math.cos(sway.lag),
      -a * Math.sin(sway.lag),
      b * Math.cos(gust.lag),
      -b * Math.sin(gust.lag),
    ],
  }
}

// All joints use one angle. The two components are slopes along X and Z.
export function rootRotation(root, clock) {
  const [a, b, c, d] = root.modes
  const angle =
    a * Math.sin(clock) + b * Math.cos(clock) + c * Math.sin(2 * clock) + d * Math.cos(2 * clock)
  return { x: angle * root.x, z: angle * root.z }
}

function rootLever(bound, x, h, z) {
  return h > 0 ? h / Math.sqrt(h * h + 4 * bound * bound * (x * x + z * z)) : 0
}

// During a live shake, the plant keeps rocking. Sample its angle at
// release so a falling leaf starts in place and never follows later gusts.
// Fade the offset into the same resting litter that a saved project loads.
export function releaseSway(s, clock, elapsed, f, x, y, z) {
  const { x: rx, z: rz } = rootRotation(s.root, clock - (tau * Math.max(0, elapsed)) / s.period)
  const h = Math.max(0, y)
  const fade = 1 - smooth(f)
  return {
    x: rx * h * fade,
    z: rz * h * fade,
    y: -rootLever(s.root.bound, x, h, z) * (rx * x + rz * z) * (1 - f),
  }
}

function windPressure(s, percent) {
  if (!percent || !s.wind || !s.flex) return null
  // A uniformly loaded stem at unit flexibility reaches 15% of its
  // height at full wind. Limit the deflection of very thin stems.
  const scale = (0.3 * s.flex * (percent / 100)) / ((1 + s.flex) * s.inverseHeight)
  return stations.flatMap(([level, weight]) => {
    const y = level / s.inverseHeight
    const exposure = windExposure(s, y)
    const angle = windHeading(s, y, exposure)
    const load = (4 / 3) * scale * weight * (s.wind * exposure) ** 2
    return [level, Math.cos(angle) * load, Math.sin(angle) * load]
  })
}

// Sum cantilever point loads. Below each force the stem curves, above
// it the tangent continues in a straight line. The derivative also lets
// the exporter turn the rest normals without losing hard edges.
export function windBend(s, height, out = {}) {
  const h = clamp(height * s.inverseHeight)
  out.x = out.z = out.slopeX = out.slopeZ = 0
  const loads = s.pressure
  if (!loads || !h) return out
  for (let i = 0; i < loads.length; i += 3) {
    const level = loads[i]
    const low = Math.min(h, level)
    const bend = low * low * (3 * Math.max(h, level) - low)
    const slope = 3 * low * (2 * level - low) * s.inverseHeight
    out.x += bend * loads[i + 1]
    out.z += bend * loads[i + 2]
    out.slopeX += slope * loads[i + 1]
    out.slopeZ += slope * loads[i + 2]
  }
  return out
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
// Each successive ballistic arc starts with the previous landing speed
// scaled by restitution. At most a quarter of the normal energy survives.
const restitution = (p) => (p.litter ? (p.bounce ?? 0) / 200 : 0)
const reboundCount = (p) => (restitution(p) ? (p.rebounds ?? 1) : 1)
function impactSpeed(height, gravity, k, updraft = 0, contact = 0) {
  if (updraft && k) {
    const rate = Math.sqrt(gravity * k)
    return Math.sqrt(gravity / k) * speedInAir(contact * rate, updraft * Math.sqrt(k / gravity))
  }
  const distance = k ? -Math.expm1(-2 * k * height) / k : 2 * height
  return Math.sqrt(distance * gravity)
}

export function clipDuration(p, clip) {
  if (clip === 'wind') return secondsPerLoop(p)
  if (!['shake', 'die'].includes(clip)) return 0
  // Maximum drag bounds the fall. Light drag in still air bounds the rebound.
  const g = 9.81 * p.gravity
  const fall = dropTime(p.height, g, p.drag / 100, p.updraft)
  const e = restitution(p)
  const firstHop = (2 * e * impactSpeed(p.height, g, (0.52 * p.drag) / 100)) / g
  let hop = firstHop
  for (let n = 1; n < reboundCount(p); n++) hop += firstHop * e ** n
  const tail = Math.max(3.4, fall + hop + 0.97 + retainedSpeed(p))
  return Math.ceil((tail + travelTime(p, clip)) * 30) / 30
}

// Additional horizontal drag in the stream sampled at release. Starting
// from rest, du/dt = k (speed - u)^2. Integrate in metres until contact,
// then pass the terminal horizontal velocity to the ground response.
export function windCarry(speed, k, seconds) {
  const u = k * speed * seconds
  if (!u) return { distance: 0, velocity: 0 }
  const fraction = u < 0.001 ? u * (0.5 - u * (1 / 3 - u * (0.25 - u / 5))) : 1 - Math.log1p(u) / u
  return { distance: speed * seconds * fraction, velocity: (speed * u) / (1 + u) }
}

// At each takeoff, only a fraction of the previous horizontal speed
// survives. Accumulate time weighted by that fraction, then apply friction
// to the residual speed once the last arc ends.
function groundMotion(s, elapsed, height, drag, contact, offsetX, offsetZ, exitX, exitZ) {
  let remaining = Math.max(0, elapsed - contact)
  const impact = impactSpeed(height, s.gravity, drag, s.updraft, contact)
  let duration = (2 * s.bounce * impact) / s.gravity
  let airTime = 0,
    retention = 1,
    hop = 0
  for (let n = 1; n <= s.rebounds; n++) {
    const dt = Math.min(duration, remaining)
    hop = (0.5 * s.gravity * dt * (duration - dt)) / s.meters
    airTime += dt * retention
    remaining -= dt
    if (!remaining || n === s.rebounds) break
    duration *= s.bounce
    retention *= s.slide
  }
  // Carry the tangent velocity of the glide through contact.
  const carry = s.glide ? (s.glide * impact * contact) / s.meters : 0
  const speed =
    (s.slide * retention * Math.hypot(offsetX + exitX * carry, offsetZ + exitZ * carry) * s.meters) /
    contact
  // Kinetic friction opposes motion at μg. Preserve the time limits of
  // existing clips even on slick ground or after a very short fall.
  const brakingTime = speed / (s.friction * s.gravity)
  const stop = Math.min(s.slide, contact, brakingTime)
  const time = Math.min(stop, remaining)
  const skid = stop ? time * (1 - (0.5 * time) / stop) : 0
  const travel = 1 + (s.slide * (airTime + retention * skid)) / contact
  return { hop, travel, runout: carry * (travel - 1), speed, stop, capped: stop < brakingTime }
}
// Run the actual descent of a mid-ranked leaf from the canopy. Report
// only the final skid, excluding horizontal motion during rebounds.
export function skidPreview(p) {
  const sample = { distance: 0, seconds: 0, capped: false }
  if (retainedSpeed(p)) flight(motionSettings(p), 0.5, 1, Infinity, sample)
  return sample
}

export function flight(s, rank, cy, t, sample) {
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
  // A rotating glide direction adds horizontal path length proportional
  // to height lost. Integrating the tangent gives the chord at its middle
  // heading, including the straight-line limit for a leaf with zero bank.
  let glideX = 0,
    glideZ = 0,
    exitX = 0,
    exitZ = 0
  if (s.glide && f) {
    const half = 0.5 * Math.PI * Math.sin(37 * rank) * f
    const mid = 83 * rank + half
    const chord = s.glide * Math.max(0, cy) * f * (half ? Math.sin(half) / half : 1)
    glideX = Math.cos(mid) * chord
    glideZ = Math.sin(mid) * chord
    if (f === 1 && s.slide) {
      exitX = Math.cos(mid + half)
      exitZ = Math.sin(mid + half)
    }
  }
  let hop = 0,
    travel = 1
  const contact =
    f === 1 && (s.bounce || s.slide || s.carry) ? dropTime(distance, s.gravity, k, s.updraft) : 0
  let carryX = 0,
    carryZ = 0,
    momentumX = 0,
    momentumZ = 0
  if (s.carry && f) {
    const local = s.carry * windExposure(s, cy)
    const heading = windHeading(s, cy)
    const flow = windCarry(local, k, contact || elapsed)
    const x = Math.cos(heading) / s.meters,
      z = Math.sin(heading) / s.meters
    carryX = x * flow.distance
    carryZ = z * flow.distance
    // Ground travel is expressed in multiples of the airborne duration.
    // Use the velocity at contact, not the average speed during the fall.
    momentumX = x * flow.velocity * contact
    momentumZ = z * flow.velocity * contact
  }
  if (f === 1 && (s.bounce || s.slide)) {
    const ground = groundMotion(
      s,
      elapsed,
      distance,
      k,
      contact,
      offsetX + momentumX,
      offsetZ + momentumZ,
      exitX,
      exitZ,
    )
    hop = ground.hop
    travel = ground.travel
    glideX += exitX * ground.runout
    glideZ += exitZ * ground.runout
    if (sample) {
      sample.distance = 0.5 * ground.speed * ground.stop
      sample.seconds = ground.stop
      sample.capped = ground.capped
    }
  }
  // Flatten at each contact and open slightly during the rebound.
  const settle = smooth((f - 0.83) / 0.17) * (1 - clamp((hop * s.meters) / distance))
  return {
    fraction,
    offsetX: offsetX * travel + glideX + carryX + momentumX * (travel - 1),
    offsetZ: offsetZ * travel + glideZ + carryZ + momentumZ * (travel - 1),
    spin,
    settle,
    hop,
  }
}

// Write either a position or a morph offset. All vertices of a single leaf
// tumble around the same attachment center, then flatten above the soil.
export function writeFallPose(out, i, s, fall, j, x, y, z, t, delta = true, windClock) {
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
  if (s.root && windClock !== undefined && f < 1) {
    const offset = releaseSway(s, windClock, t - releaseTime(s, rank, cy), f, x, y, z)
    out[i] += offset.x
    out[i + 1] = Math.max(restY - (delta ? y : 0), out[i + 1] + offset.y)
    out[i + 2] += offset.z
  }
  if (s.pressure) {
    // At release a leaf inherits the bend along its surface. As it
    // turns, carry only the offset of its pivot. Morph targets are
    // relative to the already bent base mesh.
    const base = windBend(s, y)
    const pivot = windBend(s, cy)
    out[i] += (delta ? -f : 1 - f) * base.x + f * pivot.x
    out[i + 2] += (delta ? -f : 1 - f) * base.z + f * pivot.z
  }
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

const windHarmonic = (mode) => (mode < 2 ? 1 : mode < 4 ? 2 : 6)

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
  // Apply the same time shift to all three frequencies. Folding it into
  // each sine/cosine pair keeps the original loop length and target count.
  const lag = windHarmonic(mode) * windPhaseLag(s, x, z, dx, dz)
  const wave = (phase) =>
    response ? response.gain * harmonic(phase - response.lag - lag) : harmonic(phase - lag)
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
  const moveX = dx * along - dz * cross
  const moveZ = dz * along + dx * cross
  if (s.tilt && mode < 4 && h > 0) {
    // Small-angle rotation of a stem section, projected onto the branch's
    // lever arm. Exclude twist and leaf flutter. Soften the slope as its
    // maximum travel approaches half the distance to the soil.
    const limit = s.tiltBound * exposure * exposure
    const slope = s.tilt / (h * Math.sqrt(1 + (x * x + z * z) * limit * limit))
    up = -slope * (x * moveX + z * moveZ)
  }
  out[i] = moveX + z * twist
  out[i + 1] = up
  out[i + 2] = moveZ - x * twist
  if (s.root && mode < 4 && h > 0) {
    // Small-angle rotation around the soil contact. Ease the vertical
    // lever arm near the ground, reserving half the height for crown tilt.
    const { x: rx, z: rz, modes, bound } = s.root
    const scale = rootLever(bound, x, h, z)
    out[i] += h * rx * modes[mode]
    out[i + 1] -= scale * (x * rx + z * rz) * modes[mode]
    out[i + 2] += h * rz * modes[mode]
  }
}
export function windWeight(s, mode, t) {
  const phase = ((t * tau) / s.period) * windHarmonic(mode)
  return mode % 2 ? Math.cos(phase) : Math.sin(phase)
}

// Evaluate the same harmonic pairs for SVG joints and sprite bounds.
// The fixed phase lets all joints in a frame share the six weights.
export function windFrame(s, clock) {
  const weights = Array.from({ length: 6 }, (_, k) => windWeight(s, k, (clock * s.period) / tau))
  const delta = [0, 0, 0]
  return (x, y, z, tip = 0, rank = 0, out = {}) => {
    out.x = out.y = out.z = 0
    const count = tip && s.flutter ? 6 : s.gusts ? 4 : 2
    for (let k = 0; k < count; k++) {
      windMode(delta, 0, s, k, x, y, z, tip, rank)
      out.x += delta[0] * weights[k]
      out.y += delta[1] * weights[k]
      out.z += delta[2] * weights[k]
    }
    return out
  }
}
