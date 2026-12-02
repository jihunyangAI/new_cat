// 소풍 풀밭의 나비와 반딧불 (new_plan.md 5.2). 진주 위에 직접 그린다.
// 해가 있을 때는 나비 두 마리, 어두울 때는 반딧불이 날아다닌다. 진주가 나비 쫓기를 하면 한 마리가 머리 위로 온다.

import type { Rect } from './renderer'
import type { LightSlot } from './time'

interface Flyer {
  x: number
  y: number
  tx: number
  ty: number
  /** 다음 목적지를 고를 화면 시각 */
  next: number
  phase: number
  color: string
  edge: string
}

const COLORS: [string, string][] = [
  ['#f6a5c0', '#b8446f'],
  ['#ffe08a', '#c98a1f'],
]

export function createButterflies(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')
  let w = 1
  let h = 1
  let dpr = 1
  let lastTs = 0
  const flyers: Flyer[] = COLORS.map(([color, edge], i) => ({ x: 0.3 + i * 0.4, y: 0.45, tx: 0.5, ty: 0.5, next: 0, phase: i * 2, color, edge }))
  const glow = Array.from({ length: 14 }, (_, i) => ({ x: ((i * 37) % 100) / 100, y: 0.45 + (((i * 53) % 45) / 100), phase: i * 1.7 }))

  function resize(cssW: number, cssH: number) {
    w = cssW
    h = cssH
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }

  function butterfly(f: Flyer, ts: number) {
    if (!g) return
    const s = Math.max(9, Math.min(w, h) * 0.02)
    const flap = 0.25 + 0.75 * Math.abs(Math.sin(ts / 75 + f.phase))
    g.save()
    g.translate(f.x * w, f.y * h)
    g.rotate(Math.max(-0.5, Math.min(0.5, (f.tx - f.x) * 2)))
    for (const side of [-1, 1]) {
      g.save()
      g.scale(side * flap, 1)
      g.beginPath()
      g.ellipse(s * 0.62, -s * 0.3, s * 0.62, s * 0.48, -0.5, 0, 6.28)
      g.ellipse(s * 0.48, s * 0.42, s * 0.42, s * 0.36, 0.5, 0, 6.28)
      g.fillStyle = f.color
      g.fill()
      g.lineWidth = 1.2
      g.strokeStyle = f.edge
      g.stroke()
      g.restore()
    }
    g.beginPath()
    g.ellipse(0, 0, s * 0.09, s * 0.5, 0, 0, 6.28)
    g.fillStyle = '#4a3328'
    g.fill()
    g.restore()
  }

  /** 매 프레임 부른다. body: 진주 몸 영역 (이 화면 기준 CSS px), chasing: 진주가 나비를 쫓는 중 */
  function draw(ts: number, slot: LightSlot, body: Rect | null, chasing: boolean) {
    if (!g) return
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0
    lastTs = ts
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, w, h)
    if (slot === 'night' || slot === 'late') {
      for (const p of glow) {
        const a = 0.15 + 0.85 * Math.max(0, Math.sin(ts / 900 + p.phase)) ** 2
        const x = (p.x + Math.sin(ts / 4000 + p.phase) * 0.04) * w
        const y = (p.y + Math.cos(ts / 3300 + p.phase * 2) * 0.03) * h
        const r = g.createRadialGradient(x, y, 0, x, y, 9)
        r.addColorStop(0, `rgba(240, 255, 170, ${a})`)
        r.addColorStop(1, 'rgba(220, 255, 120, 0)')
        g.fillStyle = r
        g.fillRect(x - 9, y - 9, 18, 18)
      }
      return
    }
    flyers.forEach((f, i) => {
      if (i === 0 && chasing && body) {
        // 진주 머리 위에서 좌우로 맴돈다
        f.tx = (body.x + body.w / 2 + Math.sin(ts / 700) * body.w * 0.4) / w
        f.ty = (body.y + body.h * 0.08 + Math.cos(ts / 450) * body.h * 0.06) / h
        f.next = ts + 500
      } else if (ts > f.next) {
        f.next = ts + 1800 + Math.random() * 2600
        f.tx = 0.12 + Math.random() * 0.76
        f.ty = 0.36 + Math.random() * 0.4
      }
      const k = Math.min(1, dt * (i === 0 && chasing ? 2.4 : 0.8))
      f.x += (f.tx - f.x) * k
      f.y += (f.ty - f.y) * k + Math.sin(ts / 180 + f.phase) * 0.0011
      butterfly(f, ts)
    })
  }

  return { resize, draw }
}
