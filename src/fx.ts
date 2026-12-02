// 목욕 효과: 거품과 물줄기를 방 그림 위에 직접 그린다 (new_plan.md 5.1).
// 진주 클립은 흰 배경에서 떼어 낸 것이라 흰 거품을 클립에 넣을 수 없다. 그래서 화면에서 그린다.

import type { Rect } from './renderer'

interface Bubble {
  /** 진주 몸 영역 안에서의 위치 (0 ~ 1). 진주가 움직여도 몸에 붙어 있다 */
  rx: number
  ry: number
  /** 크기 (몸 폭 대비) */
  r: number
  /** 떨림의 시작 위치 */
  phase: number
}

interface Drop {
  x: number
  y: number
  vx: number
  vy: number
  /** 남은 시간 (초) */
  life: number
  /** 거품 조각이면 true (희고 둥글다), 물방울이면 false */
  foam: boolean
}

const MAX_BUBBLES = 90

export function createFx(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')
  let bubbles: Bubble[] = []
  let drops: Drop[] = []
  let dpr = 1
  let lastTs = 0

  function resize(w: number, h: number) {
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    const cw = Math.round(w * dpr)
    const ch = Math.round(h * dpr)
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw
      canvas.height = ch
    }
  }

  /** 문지른 자리에 거품을 낸다. rx, ry: 진주 몸 영역 안에서의 위치 (0 ~ 1) */
  function addFoam(rx: number, ry: number) {
    for (let i = 0; i < 3 && bubbles.length < MAX_BUBBLES; i++) {
      bubbles.push({
        rx: Math.min(0.95, Math.max(0.05, rx + (Math.random() - 0.5) * 0.22)),
        ry: Math.min(0.95, Math.max(0.05, ry + (Math.random() - 0.5) * 0.22)),
        r: 0.05 + Math.random() * 0.07,
        phase: Math.random() * 6.28,
      })
    }
  }

  /** 샤워기에서 물이 나온다. x, y: 샤워기 위치 (방 그림 기준 CSS px). 물이 닿은 곳의 거품은 씻겨 내려간다 */
  function spray(x: number, y: number, body: Rect | null) {
    for (let i = 0; i < 5; i++) {
      drops.push({ x: x + (Math.random() - 0.5) * 26, y: y + Math.random() * 10, vx: (Math.random() - 0.5) * 40, vy: 380 + Math.random() * 160, life: 0.9, foam: false })
    }
    if (!body) return
    const rx = (x - body.x) / body.w
    // 물줄기 아래의 거품을 조금씩 씻어 낸다
    let washed = 0
    bubbles = bubbles.filter((b) => {
      if (washed < 2 && Math.abs(b.rx - rx) < 0.2 && Math.random() < 0.5) {
        washed++
        drops.push({ x: body.x + b.rx * body.w, y: body.y + b.ry * body.h, vx: (Math.random() - 0.5) * 30, vy: 120, life: 0.7, foam: true })
        return false
      }
      return true
    })
  }

  /** 몸을 털 때: 남은 거품과 물이 사방으로 튄다 */
  function burst(body: Rect | null) {
    if (body) {
      const cx = body.x + body.w / 2
      const cy = body.y + body.h * 0.45
      for (const b of bubbles) {
        const x = body.x + b.rx * body.w
        const y = body.y + b.ry * body.h
        drops.push({ x, y, vx: (x - cx) * 5, vy: (y - cy) * 5 - 80, life: 0.8, foam: true })
      }
      for (let i = 0; i < 40; i++) {
        const a = Math.random() * 6.28
        const sp = 180 + Math.random() * 260
        drops.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0.5 + Math.random() * 0.4, foam: false })
      }
    }
    bubbles = []
  }

  function clear() {
    bubbles = []
    drops = []
  }

  /** 매 프레임 부른다. body: 진주 몸 영역 (방 그림 기준 CSS px) */
  function draw(body: Rect | null, ts: number) {
    const idle = !bubbles.length && !drops.length
    const broken = !!g && 'isContextLost' in g && g.isContextLost()
    canvas.hidden = idle || broken
    if (!g) return
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0
    lastTs = ts
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    g.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr)
    if (!bubbles.length && !drops.length) return

    if (body) {
      for (const b of bubbles) {
        const wob = Math.sin(ts / 600 + b.phase) * 0.006
        const x = body.x + (b.rx + wob) * body.w
        const y = body.y + (b.ry + wob) * body.h
        const r = b.r * body.w
        g.beginPath()
        g.arc(x, y, r, 0, 6.28)
        g.fillStyle = 'rgba(255, 255, 255, 0.86)'
        g.fill()
        g.lineWidth = 1
        g.strokeStyle = 'rgba(190, 215, 230, 0.7)'
        g.stroke()
        // 반짝이는 점
        g.beginPath()
        g.arc(x - r * 0.3, y - r * 0.35, r * 0.22, 0, 6.28)
        g.fillStyle = 'rgba(255, 255, 255, 1)'
        g.fill()
      }
    }

    drops = drops.filter((d) => (d.life -= dt) > 0)
    for (const d of drops) {
      d.x += d.vx * dt
      d.y += d.vy * dt
      d.vy += 500 * dt
      const alpha = Math.min(1, d.life * 2)
      if (d.foam) {
        g.beginPath()
        g.arc(d.x, d.y, 4, 0, 6.28)
        g.fillStyle = `rgba(255, 255, 255, ${0.8 * alpha})`
        g.fill()
      } else {
        g.beginPath()
        g.moveTo(d.x, d.y)
        g.lineTo(d.x - d.vx * 0.03, d.y - d.vy * 0.03)
        g.lineWidth = 2
        g.lineCap = 'round'
        g.strokeStyle = `rgba(170, 215, 245, ${0.75 * alpha})`
        g.stroke()
      }
    }
  }

  return { resize, addFoam, spray, burst, clear, draw, count: () => bubbles.length }
}
