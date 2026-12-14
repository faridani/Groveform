import { Viewport } from '../src/viewport.js'
import { encodeGLB } from '../src/export.js'

const view = new Viewport(
  document.querySelector('main'),
  () => {},
  () => {},
)
let url
window.engine = {
  ready: view.ready,
  vector(p) {
    view.set(p)
    view.m.clock.value = 0
    view.draw()
    return view.svg()
  },
  async render(p, verify, size, turns = 1) {
    if (verify) {
      view.set({ ...p, style: 'Illustration', mode: '2D' })
      view.draw()
      const svg = view.svg()
      if (!svg.includes('<path') || /NaN|Infinity|undefined/.test(svg))
        throw Error('Invalid illustration')
      view.set({ ...p, style: 'Low poly', mode: '2.5D' })
      view.draw()
      if (view.tree.children.length !== 2) throw Error('Incomplete isometric model')
      view.set({ ...p, style: 'Pixel art', mode: '2.5D' })
      view.draw()
    }
    view.set(p)
    view.m.clock.value = 0
    view.draw()
    if (verify && view.tree.children.length !== 2) throw Error('Incomplete natural model')
    const png = await view.capture(size, turns)
    if (verify) {
      const img = await createImageBitmap(png)
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0)
      img.close()
      const data = ctx.getImageData(0, 0, size, size).data
      let visible = 0,
        edge = 0
      for (let j = 3; j < data.length; j += 4) {
        if (data[j] < 128) continue
        const i = (j - 3) / 4
        visible++
        if (i < size || i >= size * (size - 1) || i % size === 0 || i % size === size - 1) edge++
      }
      if (visible < size * size * 0.007 || edge > 4)
        throw Error(
          'Check framing for ' + p.id + ' (' + visible + ' visible pixels, ' + edge + ' on edge)',
        )
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(png)
    })
  },
  async prepare(p, high, animation, atlas) {
    if (url) URL.revokeObjectURL(url)
    const buffer = await encodeGLB(p, high, animation, atlas)
    url = URL.createObjectURL(new Blob([buffer], { type: 'model/gltf-binary' }))
  },
  download() {
    const link = document.createElement('a')
    link.href = url
    link.download = 'plant.glb'
    link.click()
  },
}
