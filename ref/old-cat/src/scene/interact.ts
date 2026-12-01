// 진주 직접 만지기와 놀이 (doc/screens.md 3.2, 3.4, 3.5, 4장 / doc/plan.md 7.2, 7.3)
// - 톡: 쳐다보기 / 귀 쫑긋 + 트릴
// - 문지르기: 쓰다듬기 (머리·턱·등 좋아함, 꼬리 싫어함, 배는 유대감이 높을 때만) → 샤이카의 손 + 골골송
// - 길게 누르기: 느린 눈 깜빡임
// - 빗질 모드, 낚싯대·레이저 놀이 모드

import {
  BOND_UNLOCK,
  brushStroke,
  petSecond,
  playPounce,
  slowBlink,
  type PearlState,
} from '../../shared/sim/pearl'
import { Loop, play } from '../audio/sound'
import { CLIP_META } from '../data/clips'
import type { Director } from '../player/director'

export type Mode = 'normal' | 'brush' | 'wand' | 'laser'
type Zone = 'head' | 'chin' | 'back' | 'tail' | 'belly'

/** 손이 이미 나오는 클립: 이때는 화면의 손을 숨긴다 */
const CLIPS_WITH_HAND = new Set(['a032-churu', 'a066-belly-pet'])
/** 누워 있는 자세 (배를 만질 수 있음) */
function isLying(clip: string | null): boolean {
  if (!clip) return false
  const m = CLIP_META[clip]
  const [x0, y0, x1, y1] = m.box
  return x1 - x0 > (y1 - y0) * 1.5
}

export interface InteractDeps {
  director: () => Director | null
  pearl: () => PearlState
  setPearl: (f: (p: PearlState) => PearlState) => void
  els: () => { room: HTMLElement; hand: HTMLElement; tool: HTMLElement; laser: HTMLElement; blink: HTMLElement } | null
  now: () => number
  /** 일기 재료 기록 */
  log: (type: string, data?: Record<string, unknown>) => void
}

const purr = new Loop('purr')

function vibrate(ms: number | number[]) {
  try {
    navigator.vibrate?.(ms)
  } catch {
    /* iPhone은 진동 없음 → 화면 떨림으로 대신 */
  }
}

export class Interact {
  mode: Mode = 'normal'
  private down: { x: number; y: number; t: number; onCat: boolean; moved: number; lastX: number; lastY: number } | null = null
  private longTimer = 0
  private petting = false
  private petZone: Zone | null = null
  private petStart = 0
  private petTick = 0
  private lastPetSim = 0
  private purring = false
  private vibTimer = 0
  // 놀이
  private lastMoveAt = 0
  private moveSpeed = 0
  private nextPounceAt = 0
  private idleTimer = 0

  constructor(private d: InteractDeps) {}

  setMode(m: Mode) {
    this.endPet()
    this.mode = m
    const els = this.d.els()
    const dir = this.d.director()
    if (els) {
      els.tool.className = `tool ${m === 'brush' ? 'tool-brush' : m === 'wand' ? 'tool-wand' : ''}`
      els.tool.style.display = 'none'
      els.laser.style.display = 'none'
    }
    if (m === 'normal') dir?.hold(null)
  }

  private bodyHit(x: number, y: number): boolean {
    const dir = this.d.director()
    const r = dir?.bodyRect()
    if (!dir?.present || !r) return false
    const pad = Math.max(12, r.w * 0.08)
    return x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad
  }

  private zoneAt(x: number, y: number): Zone {
    const dir = this.d.director()
    const r = dir?.bodyRect()
    if (!r) return 'back'
    const rx = (x - r.x) / r.w
    const ry = (y - r.y) / r.h
    if (isLying(dir!.currentClip)) return ry > 0.55 ? 'belly' : 'back'
    if (ry < 0.33) return 'head'
    if (ry < 0.48 && rx > 0.3 && rx < 0.7) return 'chin'
    if (ry > 0.8 && (rx < 0.2 || rx > 0.8)) return 'tail'
    return 'back'
  }

  // ── 포인터 ──

  /** 처리했으면 true (방 넘기기를 하지 않음) */
  pointerDown(x: number, y: number): boolean {
    const now = performance.now()
    if (this.mode !== 'normal') {
      this.down = { x, y, t: now, onCat: false, moved: 0, lastX: x, lastY: y }
      this.toolAt(x, y, true)
      return true
    }
    const onCat = this.bodyHit(x, y)
    if (!onCat) return false
    this.down = { x, y, t: now, onCat, moved: 0, lastX: x, lastY: y }
    clearTimeout(this.longTimer)
    this.longTimer = window.setTimeout(() => {
      if (this.down && this.down.moved < 12) {
        this.down = null
        this.doSlowBlink()
      }
    }, 650)
    return true
  }

  pointerMove(x: number, y: number) {
    const dn = this.down
    if (!dn) return
    const step = Math.hypot(x - dn.lastX, y - dn.lastY)
    dn.moved += step
    const now = performance.now()
    const dt = Math.max(1, now - this.lastMoveAt)
    this.moveSpeed = this.moveSpeed * 0.7 + (step / dt) * 0.3 * 1000
    this.lastMoveAt = now
    dn.lastX = x
    dn.lastY = y
    if (this.mode !== 'normal') {
      this.toolAt(x, y, true)
      if (this.mode === 'brush') this.brushAt(x, y)
      else this.playMove(x, y)
      return
    }
    if (!this.petting && dn.moved > 14) {
      clearTimeout(this.longTimer)
      this.startPet(x, y)
    }
    if (this.petting) this.petMove(x, y)
  }

  pointerUp() {
    const dn = this.down
    this.down = null
    clearTimeout(this.longTimer)
    if (!dn) return
    if (this.mode !== 'normal') {
      this.toolUp()
      return
    }
    if (this.petting) {
      this.endPet()
      return
    }
    if (performance.now() - dn.t < 400 && dn.moved < 12) this.doTap()
  }

  // ── 톡, 느린 눈 깜빡임 ──

  private doTap() {
    const p = this.d.pearl()
    this.d.log('tap', { sleeping: p.activity === 'sleep' })
    const dir = this.d.director()
    if (p.activity === 'sleep' || !dir) return // 자는 고양이는 톡 정도로는 안 깬다
    dir.perform([Math.random() < 0.5 ? 'a009-ear-radar' : 'a008-look-around'])
    void play(p.needs.affection > 0.5 ? 'trill' : 'meow-answer', { volume: 0.7 })
  }

  private doSlowBlink() {
    const els = this.d.els()
    if (els) {
      els.blink.classList.remove('on')
      void els.blink.offsetWidth
      els.blink.classList.add('on')
    }
    const before = this.d.pearl()
    this.d.log('slow_blink')
    this.d.setPearl((s) => slowBlink(s, this.d.now()))
    // 진주도 같은 신호로 답한다 (깨어 있고, 마음을 조금 열었으면)
    if (before.activity !== 'sleep' && (before.bond >= BOND_UNLOCK.slowBlinkReply || before.needs.affection > 0.6)) {
      window.setTimeout(() => this.d.director()?.perform(['a059-slow-blink']), 900)
    }
  }

  // ── 쓰다듬기 ──

  private startPet(x: number, y: number) {
    const dir = this.d.director()
    const p = this.d.pearl()
    if (!dir) return
    this.petting = true
    this.petStart = performance.now()
    this.petZone = this.zoneAt(x, y)
    const zone = this.petZone
    const sleeping = p.activity === 'sleep'
    if (zone === 'tail') {
      this.d.log('pet_tail')
      dir.perform(['a072-tail-thump'])
      void play('grumble', { volume: 0.6 })
      this.petting = false
      return
    }
    if (zone === 'belly') {
      if (p.bond >= BOND_UNLOCK.bellyPet) {
        dir.hold('a066-belly-pet')
        this.setPurr(true)
      } else {
        // 배 함정: 붙잡고 냥펀치 (아프지 않게, 장난처럼)
        this.d.log('belly_trap')
        dir.perform(['a065-belly-trap'])
        void play('grumble', { volume: 0.5 })
        this.petting = false
        return
      }
    } else if (!sleeping) {
      dir.hold('a063-purr-pet')
      this.setPurr(true)
    } else {
      // 자면서도 골골 (작게)
      this.setPurr(true, 0.3)
    }
    this.showHand(x, y)
  }

  private petMove(x: number, y: number) {
    const dir = this.d.director()
    this.showHand(x, y)
    const now = performance.now()
    if (now - this.lastPetSim > 1000) {
      this.lastPetSim = now
      this.d.setPearl((s) => petSecond(s, this.d.now()))
    }
    const held = now - this.petStart
    const p = this.d.pearl()
    // 너무 오래 쓰다듬으면 (애정이 가득 찬 뒤 30초) 꼬리 탁탁 → 그만
    if (held > 30_000 && p.needs.affection >= 0.99) {
      dir?.hold(null)
      dir?.perform(['a072-tail-thump'])
      void play('grumble', { volume: 0.5 })
      this.endPet()
      this.down = null
      return
    }
    // 오래 쓰다듬으면 꾹꾹이 (유대감이 쌓였을 때)
    if (held > 7000 && !this.petTick && p.bond >= BOND_UNLOCK.knead && this.petZone !== 'belly' && p.activity !== 'sleep') {
      this.petTick = 1
      dir?.hold('a062-knead')
    } else if (held > 4000 && !this.petTick && this.petZone === 'chin' && p.activity !== 'sleep') {
      this.petTick = 1
      dir?.perform(['a064-chin-up'])
    }
  }

  private endPet() {
    if (!this.petting) return
    const secs = Math.round((performance.now() - this.petStart) / 1000)
    if (secs >= 2) this.d.log(this.mode === 'brush' ? 'brush' : 'pet', { zone: this.petZone, secs })
    this.petting = false
    this.petTick = 0
    this.petZone = null
    this.d.director()?.hold(null, false)
    this.setPurr(false)
    this.hideHand()
  }

  private setPurr(on: boolean, vol = 0.55) {
    const els = this.d.els()
    if (on === this.purring) return
    this.purring = on
    void purr.setVolume(on ? vol : 0)
    els?.room.classList.toggle('purring', on)
    clearInterval(this.vibTimer)
    if (on) {
      vibrate([20, 60, 20, 60, 20])
      this.vibTimer = window.setInterval(() => vibrate([20, 60, 20, 60, 20]), 1200)
    }
  }

  private showHand(x: number, y: number) {
    const els = this.d.els()
    if (!els) return
    const dir = this.d.director()
    const r = dir?.bodyRect()
    const hide = CLIPS_WITH_HAND.has(dir?.currentClip ?? '')
    // 손 크기는 진주 크기에 맞춘다 (멀리 있으면 작게)
    const w = r ? Math.min(130, Math.max(34, r.w * 0.5)) : 80
    els.hand.style.display = hide ? 'none' : 'block'
    els.hand.style.width = `${w}px`
    // 손가락 가운데쯤이 손끝 위치에 오게
    els.hand.style.transform = `translate(${x - w * 0.5}px, ${y - w * 0.55}px)`
  }

  private hideHand() {
    const els = this.d.els()
    if (els) els.hand.style.display = 'none'
  }

  // ── 빗질, 놀이 도구 ──

  private toolAt(x: number, y: number, show: boolean) {
    const els = this.d.els()
    if (!els) return
    if (this.mode === 'laser') {
      els.laser.style.display = show ? 'block' : 'none'
      els.laser.style.transform = `translate(${x - 7}px, ${y - 7}px)`
      return
    }
    els.tool.style.display = show ? 'block' : 'none'
    if (this.mode === 'brush') els.tool.style.transform = `translate(${x - 30}px, ${y - 30}px) rotate(-20deg)`
    else els.tool.style.transform = `translate(${x - 45}px, ${y - 150}px)`
  }

  private brushAt(x: number, y: number) {
    if (!this.bodyHit(x, y)) return
    const now = performance.now()
    const dir = this.d.director()
    if (now - this.lastPetSim > 450) {
      this.lastPetSim = now
      this.d.setPearl((s) => brushStroke(s, this.d.now()))
      this.sparkle(x, y)
    }
    if (!this.purring) {
      this.setPurr(true, 0.45)
      if (this.d.pearl().activity !== 'sleep') dir?.hold('a063-purr-pet')
    }
  }

  private sparkle(x: number, y: number) {
    const els = this.d.els()
    if (!els) return
    const s = document.createElement('span')
    s.className = 'sparkle'
    s.textContent = '✦'
    s.style.left = `${x + (Math.random() - 0.5) * 30}px`
    s.style.top = `${y + (Math.random() - 0.5) * 30}px`
    els.room.appendChild(s)
    window.setTimeout(() => s.remove(), 900)
  }

  private playMove(_x: number, y: number) {
    const dir = this.d.director()
    if (!dir?.present) return
    const now = performance.now()
    clearTimeout(this.idleTimer)
    if (this.mode === 'laser') {
      dir.hold('a037-laser')
      if (now > this.nextPounceAt) {
        this.nextPounceAt = now + 2500
        this.d.setPearl((s) => playPounce(s, this.d.now()))
      }
      return
    }
    // 낚싯대: 노려보며 엉덩이 씰룩 → 가끔 덮치기. 위로 높이 들면 점프 캐치
    if (this.moveSpeed > 900 && Math.random() < 0.08) void play('wand-swish', { volume: 0.5 })
    if (now > this.nextPounceAt) {
      const r = dir.bodyRect()
      const high = r ? y < r.y - r.h * 0.4 : false
      if (this.nextPounceAt) {
        dir.perform([high ? 'a036-jump-catch' : 'a035-pounce'])
        this.d.setPearl((s) => playPounce(s, this.d.now()))
      }
      this.nextPounceAt = now + 3500 + Math.random() * 3000
    }
    dir.hold('a034-butt-wiggle')
    this.idleTimer = window.setTimeout(() => this.d.director()?.hold(null, false), 2500)
  }

  private toolUp() {
    const dir = this.d.director()
    if (this.mode === 'laser') {
      this.toolAt(0, 0, false)
      if (dir?.present) {
        dir.hold(null, false)
        dir.perform(['a038-laser-where'])
      }
    }
    if (this.mode === 'brush') {
      this.setPurr(false)
      dir?.hold(null, false)
    }
  }

  dispose() {
    this.endPet()
    clearTimeout(this.longTimer)
    clearTimeout(this.idleTimer)
    clearInterval(this.vibTimer)
    void purr.setVolume(0)
  }
}
