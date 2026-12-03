// 그래픽 가속(WebGL)을 못 쓸 때의 진주 그리기: 같은 알파 패킹 영상을 2D 캔버스로 합친다.
// 브라우저는 그래픽 자원을 몇 번 잃은 페이지에 WebGL을 더 내주지 않기도 한다. 그때도 진주는 보여야 한다.
// 픽셀을 직접 계산하므로 WebGL보다 느리다. 그래서 영상을 조금 줄여서 다룬다.

import type { Layer, RoomRenderer } from './renderer'

const MAX_W = 360

interface Frame {
  canvas: HTMLCanvasElement
  g: CanvasRenderingContext2D
  lastTime: number
  ready: boolean
}

export class Canvas2DRenderer implements RoomRenderer {
  private g: CanvasRenderingContext2D
  private work = document.createElement('canvas')
  private wg: CanvasRenderingContext2D
  private frames = new Map<HTMLVideoElement, Frame>()
  private tint: [number, number, number] = [1, 1, 1]
  private dpr = 1

  /** plain: 털 가장자리를 어둡게 다듬지 않는다 (renderer.ts와 같다) */
  constructor(
    private canvas: HTMLCanvasElement,
    private plain = false,
  ) {
    const g = canvas.getContext('2d')
    const wg = this.work.getContext('2d', { willReadFrequently: true })
    if (!g || !wg) throw new Error('canvas not available')
    this.g = g
    this.wg = wg
  }

  lost(): boolean {
    return this.g.isContextLost?.() ?? false
  }

  setTint(t: [number, number, number]) {
    this.tint = t
    for (const f of this.frames.values()) f.lastTime = -1
  }

  resize(cssW: number, cssH: number) {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = Math.round(cssW * this.dpr)
    const h = Math.round(cssH * this.dpr)
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w
      this.canvas.height = h
    }
  }

  upload(video: HTMLVideoElement): boolean {
    let f = this.frames.get(video)
    if (!f) {
      const canvas = document.createElement('canvas')
      f = { canvas, g: canvas.getContext('2d')!, lastTime: -1, ready: false }
      this.frames.set(video, f)
    }
    if (video.readyState < 2 || video.videoWidth === 0) return f.ready
    if (f.ready && f.lastTime === video.currentTime) return true
    const k = Math.min(1, MAX_W / video.videoWidth)
    const w = Math.max(2, Math.round(video.videoWidth * k))
    const h = Math.max(2, Math.round((video.videoHeight / 2) * k))
    if (this.work.width !== w || this.work.height !== h * 2) {
      this.work.width = w
      this.work.height = h * 2
    }
    if (f.canvas.width !== w || f.canvas.height !== h) {
      f.canvas.width = w
      f.canvas.height = h
    }
    this.wg.drawImage(video, 0, 0, w, h * 2)
    const src = this.wg.getImageData(0, 0, w, h * 2).data
    const img = f.g.createImageData(w, h)
    this.combine(src, img.data, w, h)
    f.g.putImageData(img, 0, 0)
    f.lastTime = video.currentTime
    f.ready = true
    return true
  }

  /** 위 절반(색)과 아래 절반(투명도)을 합친다. 계산은 renderer.ts의 셰이더와 같다 */
  private combine(src: Uint8ClampedArray, out: Uint8ClampedArray, w: number, h: number) {
    const base = w * h * 4
    const [tr, tg, tb] = this.tint
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        const a = src[base + i]
        if (a < 4) continue
        let m = a
        if (x > 0) m = Math.min(m, src[base + i - 4])
        if (x < w - 1) m = Math.min(m, src[base + i + 4])
        if (y > 0) m = Math.min(m, src[base + i - w * 4])
        if (y < h - 1) m = Math.min(m, src[base + i + w * 4])
        const t = Math.min(1, Math.max(0, (a / 255 - 0.3) / 0.67))
        const cap = this.plain ? 255 : a * (0.28 + 0.72 * t * t * (3 - 2 * t))
        const k = 255 / a
        out[i] = Math.min(src[i], cap) * k * tr
        out[i + 1] = Math.min(src[i + 1], cap) * k * tg
        out[i + 2] = Math.min(src[i + 2], cap) * k * tb
        out[i + 3] = m
      }
    }
  }

  invalidate(video: HTMLVideoElement) {
    const f = this.frames.get(video)
    if (f) {
      f.ready = false
      f.lastTime = -1
    }
  }

  draw(layers: Layer[]) {
    const g = this.g
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, this.canvas.width, this.canvas.height)
    for (const l of layers) {
      const f = this.frames.get(l.video)
      if (!f?.ready || l.opacity <= 0.001) continue
      g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
      g.translate(l.pivot.x, l.pivot.y)
      g.rotate(l.tilt)
      if (l.flip) g.scale(-1, 1)
      const left = l.flip ? l.pivot.x - l.rect.x - l.rect.w : l.rect.x - l.pivot.x
      g.globalAlpha = Math.min(1, l.opacity)
      g.drawImage(f.canvas, left, l.rect.y - l.pivot.y, l.rect.w, l.rect.h)
    }
    g.globalAlpha = 1
  }
}
