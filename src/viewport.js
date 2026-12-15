import * as T from 'three'
import { createPlant, disposePlant } from './mesh.js'
import { motionUniforms, loadBark } from './materials.js'
import { illustration, animateSVG } from './illustration.js'
import { byID, hasClusters } from './catalog.js'
import { voxelResolution } from './voxel.js'
import {
  clipDuration,
  motionSettings,
  kick,
  tau,
  windBend,
  windFrame,
  writeFallPose,
} from './physics.js'

// Limit sprites to a small set of tones. A one-pixel contour separates
// distant foliage from the ground and keeps tiny silhouettes readable.
function pixelPass(source, destination) {
  const w = source.width,
    h = source.height
  if (destination.width !== w || destination.height !== h) {
    destination.width = w
    destination.height = h
  }
  const ctx = destination.getContext('2d', { willReadFrequently: true })
  ctx.clearRect(0, 0, w, h)
  ctx.drawImage(source, 0, 0)
  const frame = ctx.getImageData(0, 0, w, h),
    data = frame.data
  const alpha = new Uint8Array(w * h)
  for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3]
  for (let i = w + 1; i < alpha.length - w - 1; i++) {
    const j = i * 4,
      near = Math.max(alpha[i - 1], alpha[i + 1], alpha[i - w], alpha[i + w])
    if (alpha[i] < 154) {
      if (near >= 220) {
        data[j] = 46
        data[j + 1] = 41
        data[j + 2] = 34
        data[j + 3] = 242
      }
      continue
    }
    const light = Math.max(data[j], data[j + 1], data[j + 2])
    const level = Math.max(1, Math.round(light / 42))
    const scale = (level * 42) / Math.max(1, light)
    for (let c = 0; c < 3; c++) data[j + c] = Math.round((data[j + c] * scale) / 17) * 17
    data[j + 3] = 255
  }
  ctx.putImageData(frame, 0, 0)
  return destination
}

function floorGrid() {
  return new T.Mesh(
    new T.PlaneGeometry(150, 150),
    new T.ShaderMaterial({
      vertexShader: `varying vec3 coordinates;
    void main() {
      coordinates=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(coordinates,1.);
    }`,
      fragmentShader: `varying vec3 coordinates;
    uniform float stepSize;
    void main(){
      vec2 pt=coordinates.xz/stepSize;
      vec2 line=abs(fract(pt-.5)-.5)/max(fwidth(pt),vec2(.0001));
      float fade=1.-smoothstep(.24,2.25,length(coordinates.xz));
      gl_FragColor=vec4(vec3(.26,.31,.27),.135*fade*(1.-min(1.,min(line.x,line.y))));
    }`,
      uniforms: { stepSize: { value: 0.15 } },
      transparent: true,
      depthWrite: false,
    }),
  )
}

function contact() {
  const disk = document.createElement('canvas')
  disk.width = disk.height = 256
  const ctx = disk.getContext('2d'),
    grad = ctx.createRadialGradient(128, 128, 2, 128, 128, 127)
  grad.addColorStop(0, '#211906a1')
  grad.addColorStop(0.27, '#2b260c55')
  grad.addColorStop(1, '#4f4c2600')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  const tex = new T.CanvasTexture(disk)
  return new T.Mesh(
    new T.PlaneGeometry(0.81, 0.81),
    new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    }),
  )
}

const restPitch = (iso) => (iso ? Math.PI / 6 : 0.168)
const focusHeight = (iso) => (iso ? 0.468 : 0.502)

// A wide cluster can project beyond the nominal plant width. Measure once
// when rebuilding the mesh so orbiting about the trunk keeps a stable zoom.
export function expandedCrownFrame(tree, iso) {
  const sin = Math.sin(restPitch(iso)),
    cos = Math.cos(restPitch(iso))
  const center = focusHeight(iso)
  let width = 0,
    height = 0
  for (const mesh of tree.children) {
    const pos = mesh.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const r = Math.sqrt(pos.getX(i) ** 2 + pos.getZ(i) ** 2)
      width = Math.max(width, r)
      height = Math.max(height, Math.abs(pos.getY(i) - center) * cos + r * sin)
    }
  }
  return { width: 2.12 * width, height: 2.12 * height }
}

function fitVector(svg, copy = false) {
  const neon = svg.querySelector('#neon-frame')
  const box = (neon || svg).getBBox()
  const pad = neon ? 62 : 10
  const frame = svg.viewBox.baseVal
  const x = Math.min(frame.x, Math.floor(box.x - pad))
  const y = Math.min(frame.y, Math.floor(box.y - pad))
  const w = Math.max(frame.x + frame.width, Math.ceil(box.x + box.width + pad)) - x
  const h = Math.max(frame.y + frame.height, Math.ceil(box.y + box.height + pad)) - y
  if (copy) svg = svg.cloneNode(true)
  svg.setAttribute('viewBox', [x, y, w, h].join(' '))
  svg.setAttribute('width', w)
  svg.setAttribute('height', h)
  const panel = neon && svg.querySelector('#neon-panel')
  if (panel) {
    panel.setAttribute('x', x)
    panel.setAttribute('y', y)
    panel.setAttribute('width', w)
    panel.setAttribute('height', h)
  }
  return svg
}

export class Viewport {
  constructor(host, onStats, onZoom) {
    this.host = host
    this.onStats = onStats
    this.onZoom = onZoom
    this.m = motionUniforms()
    this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    const renderer = this.renderer
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    host.appendChild(renderer.domElement)
    this.pixel = document.createElement('canvas')
    this.pixel.style.imageRendering = 'pixelated'
    this.pixel.hidden = true
    host.appendChild(this.pixel)
    this.flat = document.createElement('div')
    this.flat.className = 'vector'
    host.appendChild(this.flat)
    this.scene = new T.Scene()
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 50)
    this.sun = new T.DirectionalLight(0xfff4da, 3.05)
    const sun = this.sun
    sun.castShadow = true
    sun.position.set(-3.7, 6, 2.3)
    sun.target.position.set(0, 0.39, 0)
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, {
      top: 1.24,
      right: 1.44,
      left: -1.44,
      bottom: -1.24,
      near: 0.3,
      far: 15,
    })
    sun.shadow.normalBias = 0.002
    sun.shadow.bias = -0.00021
    sun.shadow.radius = 3
    const rim = new T.DirectionalLight(0xffefce, 1.55)
    rim.position.set(2, 2, -3)
    this.scene.add(sun, sun.target, new T.HemisphereLight(0xfffefa, 0xd5c9b7, 1.48), rim)
    this.floor = new T.Group()
    this.grid = floorGrid()
    const plane = new T.Mesh(
      new T.PlaneGeometry(25, 25),
      new T.ShadowMaterial({ opacity: 0.215, color: 0x45422a, depthWrite: false }),
    )
    plane.receiveShadow = true
    this.floor.add(plane, contact(), this.grid)
    this.floor.rotation.x = -Math.PI / 2
    this.scene.add(this.floor)
    this.drawGrid = true
    this.origin = new T.Vector3()
    this.yaw = 0.35
    this.pitch = 0.168
    this.zoom = 1
    this.pan = new T.Vector2()
    this.ready = loadBark()
    new ResizeObserver(() => this.resize()).observe(host)
    this.controls()
    this.last = performance.now()
    this.loop = this.loop.bind(this)
    requestAnimationFrame(this.loop)
  }
  controls() {
    let drag
    this.host.addEventListener('pointerdown', (e) => {
      if (!this.p) return
      this.host.setPointerCapture(e.pointerId)
      this.host.classList.add('drag')
      drag = { x: e.clientX, y: e.clientY, pan: e.button !== 0 || e.shiftKey || this.p.mode === '2D' }
    })
    this.host.addEventListener('pointermove', (e) => {
      if (!drag) return
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y
      if (drag.pan) this.pan.add(new T.Vector2(dx, dy))
      else {
        this.yaw -= dx * 0.008
        if (this.p.mode === '3D') this.pitch = T.MathUtils.clamp(this.pitch + dy * 0.006, -0.23, 1.55)
      }
      drag.x = e.clientX
      drag.y = e.clientY
      this.frame()
    })
    this.host.addEventListener('lostpointercapture', () => {
      drag = null
      this.host.classList.remove('drag')
    })
    this.host.addEventListener('contextmenu', (e) => e.preventDefault())
    this.host.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        this.zoomBy(Math.exp(-e.deltaY * 0.0011))
      },
      { passive: false },
    )
    this.host.addEventListener('dblclick', () => this.resetCamera())
  }
  zoomBy(factor) {
    this.zoom = T.MathUtils.clamp(this.zoom * factor, 0.31, 5)
    this.frame()
  }
  resetCamera() {
    this.zoom = 1
    this.pan.set(0, 0)
    this.yaw = this.p.mode === '2.5D' ? Math.PI / 4 : 0.35
    this.pitch = restPitch(this.p.mode === '2.5D')
    this.frame()
  }
  resize() {
    this.width = Math.max(1, this.host.clientWidth)
    this.height = Math.max(1, this.host.clientHeight)
    const bar = this.host.parentElement?.querySelector('.behaviors')
    this.bottomInset = bar?.offsetHeight
      ? T.MathUtils.clamp(1 - (bar.offsetTop - 14) / this.height, 0, 0.25)
      : 0
    const pixel = this.p?.style === 'Pixel art'
    const ratio = pixel ? Math.min(1, 168 / this.height) : Math.min(2, devicePixelRatio)
    this.renderer.domElement.style.imageRendering = pixel ? 'pixelated' : 'auto'
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(this.width, this.height, false)
    if (this.p) this.frame()
  }
  frame() {
    const { camera, pan, pitch, yaw, zoom, p } = this
    if (!p) return
    const aspect = this.width / this.height
    const iso = p.mode === '2.5D'
    const heightFactor = T.MathUtils.clamp(Math.pow(p.height / byID(p.id).height, 0.34), 0.58, 1.19)
    if (p.mode === '2D') {
      const svg = this.flat.querySelector('svg')
      const vector = Math.min(
        this.width / svg.width.baseVal.value,
        this.height / (this.expanded ? svg.height.baseVal.value : 1310),
      )
      this.flat.style.transform = `translate(${pan.x}px,${pan.y}px) scale(${vector * zoom * heightFactor * 0.88})`
    }
    // Coarse blocks can extend past the canopy on both sides in a diagonal view.
    const padding =
      (p.style === 'Voxel' && p.blocksize > 100
        ? (3 * (1 - 100 / p.blocksize)) / voxelResolution(p)
        : 0) +
      (2 * Math.abs(p.stembow ?? 0)) / 100 +
      (0.23 * p.width * (p.espalier ?? 0)) / 100
    const centerHeight = focusHeight(iso)
    const roots = p.mode !== '2D' && this.tree?.userData.roots
    const radius = roots ? (roots.radiusMeters / p.height) * this.tree.userData.heightUnit : 0
    const ground = radius ? centerHeight * Math.cos(pitch) + radius * Math.abs(Math.sin(pitch)) : 0
    const span = Math.max(
      1.41 * (iso ? 1.04 : 1),
      Math.max(p.width * 1.15 + 0.05 + padding, 2.24 * radius) / aspect,
      2.24 * ground,
    )
    // At reset zoom, keep the nearest root above the motion toolbar.
    // Leave subsequent zoom and pan relative to that framing.
    const framed = Math.max(
      span / heightFactor,
      (2 * ground) / (1 - this.bottomInset),
      this.crownFrame ? this.crownFrame.width / aspect : 0,
      this.crownFrame?.height ?? 0,
    )
    const lift = Math.max(0, ground - (0.5 - this.bottomInset) * framed)
    const size = framed / zoom
    const shiftX = (-pan.x * size) / this.height,
      shiftY = (pan.y * size) / this.height - lift
    camera.left = (-size * aspect) / 2 + shiftX
    camera.right = (size * aspect) / 2 + shiftX
    camera.top = size / 2 + shiftY
    camera.bottom = -size / 2 + shiftY
    camera.updateProjectionMatrix()
    this.origin.set(0, centerHeight, 0)
    camera.position.set(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    )
    camera.position.multiplyScalar(6).add(this.origin)
    camera.lookAt(this.origin)
    this.onZoom(Math.round(zoom * 100), camera)
    this.dirty = true
  }
  set(p, event) {
    const previous = this.p
    this.p = { ...p }
    const { m } = this
    m.breeze.value = p.windOn ? p.wind / 100 : 0
    if (event === 'shake' || event === 'die' || event === 'bend') {
      m.previousLoss.value = previous.loss
      m.loss.value = p.dead ? 1 : p.loss
      m.lifetime.value = 0
      this.effect = event
    } else if (event !== 'motion') {
      this.effect = null
      m.previousLoss.value = m.loss.value = p.dead ? 1 : p.loss
      m.lifetime.value = 100
      m.decay.value = p.dead ? 1 : 0
      m.impact.value = 0
      const flat = p.mode === '2D'
      this.expanded = p.style === 'Neon' || (p.clusterspread > 100 && hasClusters(byID(p.id)))
      this.crownFrame = null
      this.flat.hidden = !flat
      this.pixel.hidden = p.style !== 'Pixel art'
      this.renderer.domElement.hidden = flat || !this.pixel.hidden
      if (flat) {
        this.vectorRig = {}
        this.flat.innerHTML = illustration(p, this.vectorRig)
        if (this.expanded) fitVector(this.flat.querySelector('svg'))
        this.onStats(0, this.flat.querySelectorAll('path,ellipse,circle').length, this.vectorRig)
      } else {
        if (this.tree) {
          this.scene.remove(this.tree)
          disposePlant(this.tree)
        }
        this.tree = createPlant(p, m)
        // The outer lily bells can hang past the nominal leaf spread.
        if (this.expanded || byID(p.id).kind === 'convallaria')
          this.crownFrame = expandedCrownFrame(this.tree, p.mode === '2.5D')
        this.scene.add(this.tree)
        this.grid.material.uniforms.stepSize.value =
          Math.pow(2, Math.round(Math.log2(p.height / 7))) / p.height
        this.onStats(this.tree.userData.triangles, 0, this.tree.userData)
      }
      if (!previous || p.mode !== previous.mode || p.id !== previous.id) this.resetCamera()
      this.resize()
    }
    const unit = p.mode === '2D' ? 1 : this.tree.userData.heightUnit
    const settings = motionSettings(p, p.height / unit, this.effect)
    this.settings = settings
    m.windAxis.value.set(settings.dx, settings.dz, settings.flex, settings.gusts)
    m.windProfile.value.set(settings.shear, settings.inverseHeight, settings.torsion, settings.direction)
    m.windVeer.value = settings.veer
    m.waveNumber.value = settings.waveNumber
    m.crownTilt.value.set(settings.tilt, settings.tiltBound)
    const root = settings.root
    if (root && p.windOn) {
      m.rootSway.value.set(root.x, root.z, 2 * root.bound, tau / settings.period)
      m.rootModes.value.fromArray(root.modes)
    } else m.rootSway.value.set(0, 0, 0, 0)
    if (settings.pressure) m.windForces.value.set(settings.pressure)
    else m.windForces.value.fill(0)
    m.windResponse.value.set(
      settings.sway.gain,
      settings.sway.lag,
      settings.gust.gain,
      settings.gust.lag,
    )
    m.flightParams.value.set(settings.gravity, settings.drag, settings.meters, settings.flutter)
    m.keepLitter.value = p.litter ? 1 : 0
    m.updraft.value = settings.updraft
    m.leafGlide.value = settings.glide
    m.windCarry.value = settings.carry
    m.groundSlide.value = settings.slide
    m.groundFriction.value = settings.friction
    m.groundBounce.value = settings.bounce
    m.rebounds.value = settings.rebounds
    m.shakeWave.value.set(settings.travel, settings.force, settings.decay, settings.omega)
    this.duration = this.effect === 'bend' ? 3.4 + settings.travel : clipDuration(p, this.effect)
    this.dirty = true
  }
  loop(now) {
    requestAnimationFrame(this.loop)
    const dt = Math.min(0.09, (now - this.last) / 1000)
    this.last = now
    if (!this.p || document.hidden) return
    const { m } = this
    if (m.breeze.value || this.effect) this.dirty = true
    m.clock.value = (m.clock.value + (dt * tau) / this.settings.period) % tau
    if (this.effect) {
      const t = (m.lifetime.value += dt)
      m.impact.value =
        !this.settings.travel && (this.effect === 'shake' || this.effect === 'bend')
          ? kick(this.settings, t)
          : 0
      m.decay.value = this.effect === 'die' ? Math.min(1, t * 1.38) : this.p.dead ? 1 : 0
      if (t >= this.duration) {
        m.previousLoss.value = m.loss.value
        this.settings.travel = m.shakeWave.value.x = 0
        this.effect = null
        m.impact.value = 0
      }
    }
    if (this.dirty) {
      this.draw()
      this.dirty = false
    }
  }
  draw() {
    if (this.p.mode === '2D') animateSVG(this.flat, this.m, this.settings, this.vectorRig)
    else {
      this.grid.visible = this.drawGrid
      this.renderer.render(this.scene, this.camera)
      if (!this.pixel.hidden) pixelPass(this.renderer.domElement, this.pixel)
    }
  }
  svg() {
    let svg = this.flat.querySelector('svg')
    if (
      this.p.espalier ||
      this.expanded ||
      this.p.style === 'Quilling' ||
      this.p.style === 'Art Deco' ||
      this.vectorRig.roots ||
      this.settings.pressure ||
      ((this.settings.waveNumber || this.settings.tilt || this.settings.root) && this.m.breeze.value) ||
      ((this.settings.glide ||
        this.settings.carry ||
        this.settings.slide ||
        this.settings.rebounds > 1) &&
        this.m.loss.value)
    ) {
      // Fit bent stems and detached layers on a copy so an export
      // never changes the live camera.
      svg = fitVector(svg, true)
    }
    return new XMLSerializer().serializeToString(svg)
  }
  // Use the current viewing direction, with no editor grid or UI.
  async capture(size, turns = 1) {
    const sheet = document.createElement('canvas'),
      ctx = sheet.getContext('2d')
    sheet.width = size * (turns > 1 ? 4 : 1)
    sheet.height = size * (turns > 1 ? 2 : 1)
    ctx.imageSmoothingEnabled = this.p.style !== 'Pixel art'
    if (this.p.mode === '2D') {
      const img = new Image()
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(this.svg())
      await img.decode()
      const ratio = size / Math.max(img.width, img.height)
      ctx.drawImage(
        img,
        (size - img.width * ratio) / 2,
        (size - img.height * ratio) / 2,
        img.width * ratio,
        img.height * ratio,
      )
    } else {
      const { renderer, tree } = this
      const cam = this.camera.clone(),
        dim = this.p.style === 'Pixel art' ? Math.min(size, 128) : size
      const box = new T.Box3().setFromObject(tree),
        bounds = box.getSize(new T.Vector3())
      const center = box.getCenter(new T.Vector3())
      let span = Math.max(bounds.x, bounds.z, bounds.y) * 1.24
      const sample =
        (this.settings.tilt || this.settings.root) && this.m.breeze.value
          ? windFrame(this.settings, this.m.clock.value)
          : null
      if (turns > 1 || this.settings.pressure || sample) {
        // Keep the same root pixel throughout an atlas and include the
        // steady deflection applied by the shader in each direction.
        if (turns > 1) center.x = center.z = 0
        const bend = { x: 0, z: 0 }
        const swing = { x: 0, y: 0, z: 0 }
        let extent = 0
        for (const mesh of tree.children) {
          const { position: pos, fall, uv } = mesh.geometry.attributes
          for (let i = 0; i < pos.count; i++) {
            if (sample && fall && fall.getW(i) < this.m.loss.value) continue
            const x = pos.getX(i),
              y = pos.getY(i),
              z = pos.getZ(i)
            if (this.settings.pressure) windBend(this.settings, y, bend)
            if (sample) sample(x, y, z, fall ? uv.getY(i) : 0, fall?.getW(i) ?? 0, swing)
            const radius = Math.hypot(x + bend.x + swing.x - center.x, z + bend.z + swing.z - center.z)
            const projected =
              Math.abs(y + swing.y - center.y) * Math.cos(this.pitch) +
              radius * Math.abs(Math.sin(this.pitch))
            extent = Math.max(extent, radius, projected)
          }
        }
        span = extent * 2.24
      }
      // Geometry bounds only see the attached leaves. Project the current
      // falling and resting positions through every angle at one scale.
      if (
        (sample ||
          this.settings.glide ||
          this.settings.carry ||
          this.settings.slide ||
          this.settings.pressure ||
          this.settings.rebounds > 1) &&
        this.m.loss.value
      ) {
        const pose = []
        for (const mesh of tree.children) {
          const { position, fall } = mesh.geometry.attributes
          if (!fall) continue
          for (let i = 0; i < fall.count; i++) {
            if (fall.getW(i) >= this.m.loss.value) continue
            const old = fall.getW(i) < this.m.previousLoss.value
            if (old && !this.settings.litter) continue
            writeFallPose(
              pose,
              0,
              this.settings,
              fall,
              i,
              position.getX(i),
              position.getY(i),
              position.getZ(i),
              old ? Infinity : this.m.lifetime.value,
              false,
              this.m.breeze.value ? this.m.clock.value : undefined,
            )
            const radius = Math.hypot(pose[0] - center.x, pose[2] - center.z)
            const projected =
              Math.abs(pose[1] - center.y) * Math.cos(this.pitch) +
              radius * Math.abs(Math.sin(this.pitch))
            span = Math.max(span, 2.24 * Math.max(radius, projected))
          }
        }
      }
      Object.assign(cam, { top: span / 2, bottom: -span / 2, left: -span / 2, right: span / 2 })
      cam.updateProjectionMatrix()
      this.floor.visible = false
      try {
        renderer.setPixelRatio(1)
        renderer.setSize(dim, dim, false)
        for (let i = 0; i < turns; i++) {
          const a = this.yaw + (i * Math.PI * 2) / turns
          cam.position.set(
            Math.sin(a) * Math.cos(this.pitch),
            Math.sin(this.pitch),
            Math.cos(a) * Math.cos(this.pitch),
          )
          cam.position.multiplyScalar(6).add(center)
          cam.lookAt(center)
          renderer.render(this.scene, cam)
          const layer = this.pixel.hidden
            ? renderer.domElement
            : pixelPass(renderer.domElement, this.pixel)
          ctx.drawImage(layer, (i % 4) * size, Math.floor(i / 4) * size, size, size)
        }
      } finally {
        this.floor.visible = true
        this.resize()
        this.draw()
      }
    }
    return new Promise((resolve, reject) =>
      sheet.toBlob((b) => (b ? resolve(b) : reject(Error('Capture failed')))),
    )
  }
}
