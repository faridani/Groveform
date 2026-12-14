// Render the real editor viewport on a fixed time step so a slow GPU can't
// skip an impact or a falling leaf between screenshots.
import { Viewport } from '../src/viewport.js'
import { defaults } from '../src/catalog.js'

function withoutScheduler(fn) {
  const raf = window.requestAnimationFrame
  window.requestAnimationFrame = () => 0
  try {
    return fn()
  } finally {
    window.requestAnimationFrame = raf
  }
}
const view = withoutScheduler(
  () =>
    new Viewport(
      document.getElementById('viewport'),
      () => {},
      () => {},
    ),
)
const tabs = document.querySelector('nav')
function label(values, active) {
  tabs.hidden = !values.length
  tabs.replaceChildren(
    ...values.map((text) => {
      const span = document.createElement('span')
      span.textContent = text
      span.classList.toggle('active', active === text)
      return span
    }),
  )
}
let elapsed
window.gallery = {
  ready: view.ready,
  plant({
    id,
    season = 'Summer',
    mode = '3D',
    style = 'Natural',
    options = {},
    zoom = 1,
    frameHeight,
    pan = [0, 0],
    labels = [],
    active,
  }) {
    view.set({ ...defaults(id, season), mode, style, ...options })
    view.zoom = zoom
    view.pan.set(pan[0], pan[1] + (labels.length ? 18 : 0))
    view.frame()
    // Keep the same world scale across a parameter sweep even when the
    // editor widens its reset framing to accommodate a larger crown.
    if (frameHeight && mode !== '2D') {
      view.zoom *= (view.camera.top - view.camera.bottom) / frameHeight
      view.frame()
    }
    view.m.clock.value = 0
    view.last = elapsed = 0
    label(labels, active)
    view.draw()
  },
  effect(name) {
    const changes =
      name === 'bend' ? {} : name === 'die' ? { dead: true, loss: 1 } : { loss: view.p.shed / 100 }
    view.set({ ...view.p, ...changes }, name)
  },
  advance(orbit, step = 80) {
    if (orbit) {
      view.yaw = orbit[0]
      view.pitch = orbit[1]
      view.frame()
    }
    elapsed += step
    withoutScheduler(() => view.loop(elapsed))
  },
}
