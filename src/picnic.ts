// 소풍 풀밭의 나비와 반딧불 (new_plan.md 5.2). 진주 위에 직접 그린다.
// 해가 있을 때는 나비 두 마리(진짜 나비 사진), 어두울 때는 반딧불이 날아다닌다. 진주가 나비 쫓기를 하면 한 마리가 머리 위로 온다.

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
  /** 나비 그림의 몇 번째 칸 (0 호랑나비붙이, 1 노랑나비) */
  kind: number
}

// 진짜 나비 사진 두 장 (위에서 본 모습, 몸통이 가운데). 칸 하나가 200 x 144 (tools: assets-raw/ui/butterflies.png에서 잘라 냄)
const SHEET = new Image()
SHEET.src = '/assets/ui/butterflies.webp'
const CELL_W = 200
const CELL_H = 144
/** 몸통 폭 (칸 너비 대비). 날갯짓할 때 몸통은 줄이지 않는다 */
const BODY = 0.07

export function createButterflies(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')
  let w = 1
  let h = 1
  let dpr = 1
  let lastTs = 0
  const flyers: Flyer[] = [0, 1].map((i) => ({ x: 0.3 + i * 0.4, y: 0.45, tx: 0.5, ty: 0.5, next: 0, phase: i * 2, kind: i }))
  const glow = Array.from({ length: 14 }, (_, i) => ({ x: ((i * 37) % 100) / 100, y: 0.45 + (((i * 53) % 45) / 100), phase: i * 1.7 }))

  function resize(cssW: number, cssH: number) {
    w = cssW
    h = cssH
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
  }

  function butterfly(f: Flyer, ts: number) {
    if (!g || !SHEET.complete || !SHEET.naturalWidth) return
    const dw = Math.max(26, Math.min(w, h) * 0.05)
    const dh = (dw * CELL_H) / CELL_W
    // 날갯짓: 날개를 몸통 쪽으로 접었다 편다. 가끔은 날개를 편 채 미끄러지듯 난다
    const glide = Math.sin(ts / 1400 + f.phase * 3) > 0.7
    const flap = glide ? 0.9 + 0.1 * Math.sin(ts / 300) : 0.12 + 0.88 * Math.abs(Math.sin(ts / 60 + f.phase))
    const sy = f.kind * CELL_H
    const half = CELL_W / 2
    g.save()
    g.translate(f.x * w, f.y * h)
    g.rotate(Math.max(-0.5, Math.min(0.5, (f.tx - f.x) * 2)))
    // 접힌 날개는 빛을 덜 받아 조금 어둡다
    g.globalAlpha = 0.8 + 0.2 * flap
    for (const side of [-1, 1]) {
      g.save()
      g.scale(flap, 1)
      if (side < 0) g.drawImage(SHEET, 0, sy, half, CELL_H, -dw / 2, -dh / 2, dw / 2, dh)
      else g.drawImage(SHEET, half, sy, half, CELL_H, 0, -dh / 2, dw / 2, dh)
      g.restore()
    }
    g.globalAlpha = 1
    const bw = CELL_W * BODY
    g.drawImage(SHEET, half - bw / 2, sy, bw, CELL_H, (-dw * BODY) / 2, -dh / 2, dw * BODY, dh)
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
