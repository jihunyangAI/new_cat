// 소풍의 샤이카 (new_plan.md 5.2-1).
// 소풍을 가면 샤이카가 왼쪽에서 걸어 들어와 돗자리에 눕는다. 한참 쉬다가 일어나 오른쪽으로 걸어 나가고,
// 조금 뒤 다시 왼쪽에서 걸어 들어온다 (풀밭을 한 바퀴 돌아오는 것처럼). 진주와 따로 움직인다.
// 무엇을 하는지는 소풍을 시작한 시각에서 정해지므로, 창을 다시 열어도 같은 장면이 이어진다.
// 클립: public/assets/shaikha/ (tools/build_shaikha.py). 진주와 같은 알파 패킹 영상이다.

import meta from './data/shaikha.json'
import { AlphaRenderer, type Layer, type RoomRenderer } from './renderer'
import { Canvas2DRenderer } from './renderer2d'
import { TINT } from './roomCat'
import type { LightSlot } from './time'

export type ShaikhaClip = 'walk' | 'stop' | 'start' | 'down' | 'idle' | 'up'
export type ShaikhaSeg = 'away' | 'in' | ShaikhaClip | 'out'

// ---- 풀밭 그림(16:9) 위의 자리. x는 풀밭 너비, y와 키는 풀밭 높이에 대한 비율 ----
/** 발바닥 높이 (돗자리 가운데쯤) */
export const FLOOR_Y = 0.625
/** 서 있는 키 */
export const HEIGHT = 0.46
/** 누운 몸의 가운데 */
const LIE_X = 0.5
/** 걸어 들어오고 나가는 곳 (화면 밖) */
const X_IN = -0.08
const X_OUT = 1.08
/** 소풍을 시작하고 걸어 들어오기까지 (막이 걷히는 동안) */
const ENTER_DELAY = 2.5

const FPS = meta.fps
/** 클립 1px이 풀밭 높이의 얼마인가 */
const K = HEIGHT / meta.standH
/** 풀밭 높이 비율을 너비 비율로 */
const HW = 9 / 16
/** 서 있는 자리 (누운 몸이 LIE_X에 오도록) */
export const STAND_X = LIE_X - ((meta.lie.lieX0 + meta.lie.lieX1) / 2 - meta.lie.x) * K * HW
/** 걷는 속도 (풀밭 너비/초) */
const SPEED = meta.walk.speed * K * HW
const DUR = {
  stop: 8 / FPS,
  start: 8 / FPS,
  down: meta.lie.down / FPS,
  up: meta.lie.down / FPS,
  idle: meta.lie.idle / FPS,
}
const T_IN = (STAND_X - X_IN) / SPEED
const T_OUT = (X_OUT - STAND_X) / SPEED

export interface ShaikhaPose {
  seg: ShaikhaSeg
  /** 그 장면에 들어선 뒤 흐른 시간 (초) */
  t: number
  /** 틀 클립과 그 안의 시각 (초). away면 null */
  clip: ShaikhaClip | null
  time: number
  /** 기준점(서 있을 때 몸 가운데)의 풀밭 x */
  x: number
}

/** 0~1 사이의 고른 수 (seed마다 같은 값) */
function rand(seed: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  h ^= h >>> 16
  return (h >>> 0) / 0x100000000
}

/** 걷기 한 주기 안에서의 시각: 장면 끝(멈출 때)이나 처음(출발할 때)에 멈추는 장면이 오도록 맞춘다 */
function walkTime(framesFromStop: number): number {
  const n = meta.walk.frames
  const f = (((meta.walk.stopAt + framesFromStop) % n) + n) % n
  return f / FPS
}

/** 소풍을 시작한 시각(since, ms)부터 now(ms)까지 흘렀을 때 샤이카가 하는 일 */
export function shaikhaAt(since: number, now: number): ShaikhaPose {
  let t = (now - since) / 1000 - ENTER_DELAY
  if (t < 0) return { seg: 'away', t: 0, clip: null, time: 0, x: X_IN }
  const seed = Math.floor(since / 1000)
  for (let cycle = 0; cycle < 10_000; cycle++) {
    // 누워서 쉬는 시간: 1분 반 ~ 3분 (쉬기 클립을 통째로 반복한 만큼). 나가서 돌아오기까지 20~45초
    const rests = 18 + Math.floor(rand(seed + cycle * 7) * 17)
    const away = 20 + rand(seed + cycle * 7 + 3) * 25
    const steps: [ShaikhaSeg, number][] = [
      ['in', T_IN],
      ['stop', DUR.stop],
      ['down', DUR.down],
      ['idle', DUR.idle * rests],
      ['up', DUR.up],
      ['start', DUR.start],
      ['out', T_OUT],
      ['away', away],
    ]
    for (const [seg, len] of steps) {
      if (t < len) return pose(seg, t)
      t -= len
    }
  }
  return { seg: 'away', t: 0, clip: null, time: 0, x: X_IN }
}

function pose(seg: ShaikhaSeg, t: number): ShaikhaPose {
  switch (seg) {
    case 'in':
      return { seg, t, clip: 'walk', time: walkTime(-(T_IN - t) * FPS), x: X_IN + SPEED * t }
    case 'out':
      return { seg, t, clip: 'walk', time: walkTime(t * FPS), x: STAND_X + SPEED * t }
    case 'idle':
      return { seg, t, clip: 'idle', time: t % DUR.idle, x: STAND_X }
    case 'away':
      return { seg, t, clip: null, time: 0, x: X_IN }
    default:
      return { seg, t, clip: seg, time: t, x: STAND_X }
  }
}

/** 화면에서 풀밭 그림이 놓인 자리 (CSS px, 그리는 캔버스 기준) */
export interface MeadowRect {
  x: number
  y: number
  w: number
  h: number
}

const LOOPS: ShaikhaClip[] = ['walk', 'idle']
const CLIPS: ShaikhaClip[] = ['walk', 'stop', 'start', 'down', 'idle', 'up']
/** 영상 시각이 이만큼(초) 어긋나면 다시 맞춘다 */
const DRIFT = 0.2

function makeRenderer(canvas: HTMLCanvasElement): RoomRenderer | null {
  try {
    return new AlphaRenderer(canvas, true)
  } catch {
    // WebGL을 못 쓰면 2D 캔버스로 그린다
  }
  try {
    return new Canvas2DRenderer(canvas, true)
  } catch {
    return null
  }
}

export function createShaikha(canvas: HTMLCanvasElement, shadow: HTMLElement, holder: HTMLElement) {
  let renderer = makeRenderer(canvas)
  let size = { w: 1, h: 1 }
  // 영상은 하나만 열고 클립을 바꿔 끼운다. 영상마다 그래픽 메모리와 해독기를 차지해서,
  // 여러 개를 열어 두면 진주 영상과 합쳐 화면이 하얗게 되거나 그래픽을 잃는다 (roomCat.ts 참고)
  const v = document.createElement('video')
  v.muted = true
  v.defaultMuted = true
  v.playsInline = true
  v.setAttribute('playsinline', '')
  v.setAttribute('muted', '')
  v.preload = 'auto'
  v.style.display = 'block'
  holder.append(v)
  const urls = new Map<ShaikhaClip, string>()
  let loading: Promise<void> | null = null
  /** 영상에 끼운 클립 */
  let loaded: ShaikhaClip | null = null
  /** 끼운 클립의 장면이 준비되어 텍스처로 올려도 되는가 (바꿔 끼운 직후에는 앞 클립의 마지막 장면을 그대로 둔다) */
  let fresh = false
  /** 마지막으로 그린 모습 (바꿔 끼우는 동안 이것을 그린다) */
  let lastLayer: Layer | null = null

  /** 새 장면이 준비됐다: 텍스처를 새로 올리게 한다 (같은 시각이라도 다른 클립일 수 있다) */
  let renew = false
  const settle = () => {
    if (v.readyState >= 2 && !v.seeking) fresh = renew = true
  }
  v.addEventListener('loadeddata', settle)
  v.addEventListener('seeked', settle)

  /** 클립을 통째로 받아 둔다 (Cloudflare Pages는 나눠 받기를 하지 않아 iPhone이 주소로는 못 튼다) */
  function load() {
    loading ??= Promise.all(
      CLIPS.map(async (id) => {
        const r = await fetch(`/assets/shaikha/${id}.mp4`)
        if (!r.ok) throw new Error(`shaikha ${id}: ${r.status}`)
        urls.set(id, URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'video/mp4' })))
      }),
    ).then(
      () => undefined,
      () => {
        loading = null
      },
    )
    return loading
  }

  function stop() {
    if (!v.paused) v.pause()
  }

  function resize(cssW: number, cssH: number) {
    size = { w: cssW, h: cssH }
    renderer?.resize(cssW, cssH)
  }

  /** 그래픽을 잃었으면 새 캔버스(2D)로 바꾼다 */
  function recover() {
    if (!renderer?.lost()) return
    const next = document.createElement('canvas')
    next.className = canvas.className
    try {
      renderer = new Canvas2DRenderer(next, true)
    } catch {
      renderer = null
      return
    }
    canvas.replaceWith(next)
    canvas = next
    renderer.resize(size.w, size.h)
    fresh = false
  }

  /** 매 프레임. pose가 null이면(소풍이 아니면) 아무것도 그리지 않는다 */
  function draw(pose: ShaikhaPose | null, meadow: MeadowRect, slot: LightSlot) {
    recover()
    if (!renderer) return
    if (!pose || !pose.clip) {
      stop()
      if (lastLayer) renderer.draw([])
      lastLayer = null
      shadow.hidden = true
      return
    }
    void load()
    const id = pose.clip
    const url = urls.get(id)
    if (!url) return
    if (loaded !== id) {
      loaded = id
      fresh = false
      v.loop = LOOPS.includes(id)
      v.src = url
      v.currentTime = pose.time
    } else if (fresh && !v.seeking) {
      const d = v.duration || 0
      let off = Math.abs(v.currentTime - pose.time)
      if (v.loop && d) off = Math.min(off, d - off)
      // 끝난 클립(누운 뒤 등)은 마지막 장면에 둔다
      if (off > DRIFT && !(v.ended && pose.time >= d - 0.05)) v.currentTime = Math.min(pose.time, Math.max(0, d - 0.01))
    }
    if (v.paused && !v.ended) void v.play().catch(() => {})
    renderer.setTint(TINT[slot])
    if (!fresh) {
      // 새 클립의 장면이 아직 없다: 앞 모습을 그대로 둔다
      if (lastLayer) renderer.draw([lastLayer])
      return
    }
    if (renew) renderer.invalidate(v)
    renew = false
    renderer.upload(v)

    const info = id === 'walk' || id === 'stop' || id === 'start' ? meta.walk : meta.lie
    const s = (HEIGHT * meadow.h) / meta.standH
    const ax = meadow.x + pose.x * meadow.w
    const ay = meadow.y + FLOOR_Y * meadow.h
    const rect = { x: ax - info.x * s, y: ay - info.floor * s, w: info.w * s, h: info.h * s }
    lastLayer = { video: v, rect, opacity: 1, flip: false, tilt: 0, pivot: { x: 0, y: 0 } }
    renderer.draw([lastLayer])

    // 발밑 그림자: 서 있을 때는 발 사이, 누우면 몸 길이만큼. 눕고 일어나는 동안 서서히 바뀐다
    const standW = meta.standH * 0.22 * s
    const lieW = (meta.lie.lieX1 - meta.lie.lieX0) * s
    const lieC = meadow.x + LIE_X * meadow.w
    let f = 0
    if (id === 'down') f = Math.min(1, pose.t / DUR.down)
    else if (id === 'up') f = 1 - Math.min(1, pose.t / DUR.up)
    else if (id === 'idle') f = 1
    const w = standW + (lieW - standW) * f
    const cx = ax + (lieC - ax) * f
    shadow.hidden = false
    shadow.style.width = `${w}px`
    shadow.style.height = `${w * (0.14 - 0.06 * f)}px`
    shadow.style.transform = `translate(${cx - w / 2}px, ${ay - w * (0.07 - 0.03 * f)}px)`
  }

  return { draw, resize, stop }
}
