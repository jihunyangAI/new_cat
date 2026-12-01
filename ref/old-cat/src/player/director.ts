// 진주 연출: 시뮬레이션이 정한 "지금 할 일"을 클립 순서로 바꿔 끊김 없이 재생한다.
// - 같은 기준 자세 클립끼리는 바로 이어 붙인다 (시작·끝 프레임이 같음)
// - 자세가 바뀌거나 걷기 시작·끝은 0.45초 겹쳐 바꾼다
// - 자리를 옮길 때는 걷기 클립을 재생하면서 화면 위에서 실제로 옮긴다

import type { Activity } from '../../shared/sim/pearl'
import type { RoomId, Spot } from '../../shared/sim/rooms'
import { AMBIENT, CLIP_META, dailyProp, WALK_CLIP, type ClipUse } from '../data/clips'
import { bahrainDateKey } from '../../shared/time'
import { ClipCache } from './clipCache'
import { AlphaRenderer, type Layer, type Rect } from './renderer'

export interface Target {
  room: RoomId
  visible: boolean
  /** 다른 방에서 오는 중: 처음 나타날 때 화면 가장자리에서 걸어 들어온다 */
  arriving?: boolean
  /** 아주 더운 날 (M6 날씨) */
  hot?: boolean
  activity: Exclude<Activity, 'walk'>
  spot: Spot
  exitSide: 'left' | 'right'
}

/** 배경 이미지가 화면에 놓인 자리 (CSS px) */
export interface ImageLayout {
  offX: number
  offY: number
  imgW: number
  imgH: number
}

interface Pos {
  x: number
  y: number
  size: number
}

interface Item {
  clip: string
  kind: 'clip' | 'walk'
  from: Pos
  to: Pos
  /** 걷기만: 초 */
  duration: number
  flip: boolean
  scale: number
  /** 화면 가까이 온 클로즈업 */
  closeup?: boolean
}

interface Playing {
  item: Item
  video: HTMLVideoElement
  started: number
  /** 앞 클립을 중간에 끊고 들어옴 → 겹쳐 바꾸기 */
  afterCut?: boolean
}

const FADE_MS = 450
const WALK_SPEED = 1.1 // 몸 크기 단위 / 초
const IMG_ASPECT = 1910 / 1080

export class Director {
  private renderer: AlphaRenderer
  private cache = new ClipCache()
  private cur: Playing | null = null
  private prev: { p: Playing; fadeStart: number } | null = null
  private curFadeStart = 0
  private pending: Playing | null = null
  private pos: Pos | null = null
  private flip = false
  private lastClip = ''
  private target: Target | null = null
  private appearDirect = true
  private layout: ImageLayout = { offX: 0, offY: 0, imgW: 1, imgH: 1 }
  private cssW = 390
  private cssH = 844
  private raf = 0
  private lastPlanTry = 0
  private rng: () => number = Math.random
  /** 반응 클립 (만지기, 간식, 놀이): 자리에 있으면 일상 클립보다 먼저 재생 */
  private queue: { clip: string; scale?: number; closeup?: boolean }[] = []
  /** 이 클립을 계속 반복 (쓰다듬는 동안, 놀이 중) */
  private holdClip: string | null = null
  private cutNow = false
  /** 지금 화면에 진주가 그려진 영역 (터치 판정용, M3) */
  catRect: Rect | null = null
  onClip?: (clip: string, kind: 'clip' | 'walk', duration: number) => void

  constructor(
    canvas: HTMLCanvasElement,
    private videos: HTMLVideoElement[],
  ) {
    this.renderer = new AlphaRenderer(canvas)
    for (const v of videos) {
      v.addEventListener('error', () => {
        const p = this.pending
        if (!p || p.video !== v) return
        if (v.src.startsWith('blob:') && this.cache.useBlob) {
          // 이 브라우저는 blob 영상을 못 읽는다 → 파일 주소로 다시
          this.cache.disableBlob()
          this.pending = null
          this.lastPlanTry = 0
          this.pos = p.item.from
        } else {
          this.pending = null
        }
      })
    }
  }

  setLayout(l: ImageLayout, cssW: number, cssH: number) {
    this.layout = l
    this.cssW = cssW
    this.cssH = cssH
    this.renderer.resize(cssW, cssH)
  }

  setTint(t: [number, number, number]) {
    this.renderer.setTint(t)
  }

  setTarget(t: Target) {
    this.target = t
  }

  /** 방을 바꿔 들어왔을 때: 진주가 이 방에 있으면 바로 그 자리에 있다 */
  reset(t: Target) {
    this.target = t
    for (const v of this.videos) v.pause()
    this.cur = null
    this.prev = null
    this.pending = null
    this.pos = null
    this.appearDirect = true
    this.catRect = null
    this.queue = []
    this.holdClip = null
    this.cutNow = false
  }

  /** 반응 클립을 바로(지금 클립을 끊고) 또는 지금 클립이 끝난 뒤 재생 */
  perform(clips: (string | { clip: string; scale?: number; closeup?: boolean })[], interrupt = true) {
    this.queue = clips.map((c) => (typeof c === 'string' ? { clip: c } : c)).filter((c) => CLIP_META[c.clip])
    if (interrupt && this.cur?.item.kind === 'clip') {
      this.cutNow = true
      this.lastPlanTry = 0
    }
  }

  /** 반복할 클립 (null이면 일상으로) */
  hold(clip: string | null, interrupt = true) {
    if (this.holdClip === clip) return
    this.holdClip = clip && CLIP_META[clip] ? clip : null
    if (clip && interrupt && this.cur?.item.kind === 'clip' && this.cur.item.clip !== clip && !this.queue.length) {
      this.cutNow = true
      this.lastPlanTry = 0
    }
  }

  get currentClip(): string | null {
    return this.cur?.item.clip ?? null
  }

  /** 진주가 이 방에서 자리에 있고 걷는 중이 아님 */
  get present(): boolean {
    return !!this.target?.visible && !!this.cur && this.cur.item.kind === 'clip'
  }

  /** 진주 몸(첫 프레임 기준) 영역, CSS px */
  bodyRect(): Rect | null {
    const c = this.cur
    const r = this.catRect
    if (!c || !r) return null
    const m = CLIP_META[c.item.clip]
    const k = r.w / m.w
    const [x0, y0, x1, y1] = m.box
    const bx = c.item.flip ? m.w - x1 : x0
    return { x: r.x + bx * k, y: r.y + y0 * k, w: (x1 - x0) * k, h: (y1 - y0) * k }
  }

  start() {
    if (this.raf) return
    const loop = (ts: number) => {
      this.raf = requestAnimationFrame(loop)
      this.frame(ts)
    }
    this.raf = requestAnimationFrame(loop)
  }

  stop() {
    cancelAnimationFrame(this.raf)
    this.raf = 0
    for (const v of this.videos) v.pause()
  }

  // ── 계획 ──

  private pickClip(t: Target): ClipUse {
    const list = AMBIENT[t.activity].filter(
      (c) => (!c.surfaces || c.surfaces.includes(t.spot.surface)) && (!c.rooms || c.rooms.includes(t.room)) && CLIP_META[c.id],
    )
    const pool = list.length ? list : AMBIENT[t.activity].filter((c) => !c.rooms && CLIP_META[c.id])
    const lastPose = CLIP_META[this.lastClip]?.pose
    const prop = dailyProp(bahrainDateKey(new Date()))
    let total = 0
    const ws = pool.map((c) => {
      let w = c.w
      if (lastPose && CLIP_META[c.id].pose === lastPose) w *= 3 // 같은 자세면 끊김 없이 이어짐
      if (c.id === this.lastClip && t.activity !== 'sleep') w *= 0.4
      if (t.hot && (c.id === 'a021-ac-melt' || c.id === 'a022-tile-stretch')) w *= 4
      // 날마다 바뀌는 소품: 오늘의 소품은 자주, 다른 날 소품은 가끔
      if (c.prop) w *= c.prop === prop ? 3 : 0.35
      // 클로즈업은 바로 앞 클립도 클로즈업이면 다시 고르지 않는다
      if (c.closeup && this.cur?.item.closeup) w *= 0.1
      total += w
      return w
    })
    let r = this.rng() * total
    for (let i = 0; i < pool.length; i++) {
      r -= ws[i]
      if (r < 0) return pool[i]
    }
    return pool[pool.length - 1]
  }

  private plan(): Item | null {
    const t = this.target
    if (!t) return null
    const onScreen = (p: Pos) => p.x > -0.15 && p.x < 1.15
    if (!t.visible) {
      if (this.pos && onScreen(this.pos)) {
        const to = { ...this.pos, x: t.exitSide === 'left' ? -0.4 : 1.4 }
        return this.walk(this.pos, to)
      }
      this.pos = null
      // 진주가 이 방에 없었으니, 다음에 나타날 때는 걸어 들어온다
      this.appearDirect = false
      return null
    }
    const spotPos: Pos = { x: t.spot.x, y: t.spot.y, size: t.spot.size }
    if (!this.pos) {
      if (this.appearDirect && !t.arriving) {
        this.pos = spotPos
      } else {
        this.pos = { ...spotPos, x: t.exitSide === 'left' ? -0.4 : 1.4 }
      }
    }
    this.appearDirect = false
    const d = Math.hypot(this.pos.x - spotPos.x, (this.pos.y - spotPos.y) * IMG_ASPECT)
    if (d > 0.02) return this.walk(this.pos, spotPos)
    const q = this.queue.shift()
    const forced = q?.clip ?? this.holdClip
    if (forced)
      return { clip: forced, kind: 'clip', from: spotPos, to: spotPos, duration: CLIP_META[forced].duration, flip: q?.closeup ? false : this.flip, scale: q?.scale ?? 1, closeup: q?.closeup }
    const use = this.pickClip(t)
    if (use.then && CLIP_META[use.then]) this.queue.push({ clip: use.then })
    return {
      clip: use.id,
      kind: 'clip',
      from: spotPos,
      to: spotPos,
      duration: CLIP_META[use.id].duration,
      flip: use.closeup ? false : this.flip,
      scale: use.scale ?? 1,
      closeup: use.closeup,
    }
  }

  private walk(from: Pos, to: Pos): Item {
    const size = (from.size + to.size) / 2
    const d = Math.hypot(to.x - from.x, (to.y - from.y) * IMG_ASPECT) / size
    const duration = Math.min(14, Math.max(1.2, d / WALK_SPEED))
    this.flip = to.x < from.x
    return { clip: WALK_CLIP, kind: 'walk', from, to, duration, flip: this.flip, scale: 1 }
  }

  private freeVideo(): HTMLVideoElement {
    const busy = new Set([this.cur?.video, this.prev?.p.video, this.pending?.video])
    return this.videos.find((v) => !busy.has(v)) ?? this.videos[0]
  }

  private startNext(now: number) {
    if (now - this.lastPlanTry < 300) return
    this.lastPlanTry = now
    const wasCut = this.cutNow
    this.cutNow = false
    const item = this.plan()
    if (!item) {
      if (this.cur && !this.target?.visible) {
        // 화면 밖으로 나감
        this.cur.video.pause()
        this.cur = null
        this.catRect = null
      }
      return
    }
    this.pos = item.to
    const video = this.freeVideo()
    const p: Playing = { item, video, started: 0, afterCut: wasCut }
    this.pending = p
    this.cache.setInUse([item.clip, this.cur?.item.clip ?? '', this.prev?.p.item.clip ?? ''])
    this.cache
      .get(item.clip)
      .then((url) => {
        if (this.pending !== p) return
        this.renderer.invalidate(video)
        if (video.src !== url) video.src = url
        video.loop = item.kind === 'walk'
        video.currentTime = 0
        const pr = video.play()
        if (pr) pr.catch(() => {})
      })
      .catch(() => {
        if (this.pending === p) this.pending = null
      })
    // 다음에 쓸 만한 클립 미리 받기
    if (this.target?.visible) this.cache.prefetch(this.pickClip(this.target).id)
  }

  private finished(p: Playing, now: number): boolean {
    if (this.cutNow && p.item.kind === 'clip') return true
    if (p.item.kind === 'walk') return now - p.started >= p.item.duration * 1000
    const v = p.video
    return v.ended || (v.duration > 0 && v.currentTime >= v.duration - 0.06)
  }

  private needsFade(a: Item, b: Item): boolean {
    if (a.kind === 'walk' || b.kind === 'walk') return true
    if (a.flip !== b.flip) return true
    if (!!a.closeup !== !!b.closeup) return true
    return CLIP_META[a.clip]?.pose !== CLIP_META[b.clip]?.pose
  }

  private rectFor(item: Item, pos: Pos): Rect {
    const m = CLIP_META[item.clip]
    if (item.closeup) {
      // 화면 폭에 맞춰, 하단 버튼 바로 위까지 크게
      const w = Math.min(this.cssW * 1.05, this.cssH * 0.62 * (m.w / m.h))
      const h = (w * m.h) / m.w
      const base = this.cssH - Math.min(110, this.cssH * 0.12)
      return { x: (this.cssW - w) / 2, y: base - m.footY * h, w, h }
    }
    const L = this.layout
    const k = ((pos.size * L.imgW) / Math.sqrt(m.catArea)) * item.scale
    const w = m.w * k
    const h = m.h * k
    const cx = item.flip ? 1 - m.centerX : m.centerX
    return { x: L.offX + pos.x * L.imgW - cx * w, y: L.offY + pos.y * L.imgH - m.footY * h, w, h }
  }

  private posAt(p: Playing, now: number): Pos {
    const it = p.item
    if (it.kind !== 'walk' || !p.started) return it.kind === 'walk' && !p.started ? it.from : it.to
    const f = Math.min(1, (now - p.started) / (it.duration * 1000))
    return { x: it.from.x + (it.to.x - it.from.x) * f, y: it.from.y + (it.to.y - it.from.y) * f, size: it.from.size + (it.to.size - it.from.size) * f }
  }

  private frame(now: number) {
    for (const v of this.videos) if (!v.paused || v === this.cur?.video || v === this.prev?.p.video) this.renderer.upload(v)

    // 준비된 다음 클립으로 넘어가기
    if (this.pending) {
      const p = this.pending
      const ready = this.renderer.upload(p.video) && !p.video.paused && p.video.currentTime > 0
      if (ready) {
        p.started = now
        const fade = this.cur ? p.afterCut || this.needsFade(this.cur.item, p.item) : true
        if (this.cur && fade) {
          this.prev = { p: this.cur, fadeStart: now }
        } else if (this.cur) {
          this.cur.video.pause()
        }
        this.curFadeStart = fade ? now : now - FADE_MS
        this.cur = p
        this.pending = null
        this.lastClip = p.item.kind === 'clip' ? p.item.clip : this.lastClip
        this.onClip?.(p.item.clip, p.item.kind, p.item.duration)
      }
    }

    if (!this.pending && (!this.cur || (this.cur.started && this.finished(this.cur, now)))) this.startNext(now)

    if (this.prev && now - this.prev.fadeStart > FADE_MS) {
      if (this.prev.p.video !== this.cur?.video) this.prev.p.video.pause()
      this.prev = null
    }

    const layers: Layer[] = []
    if (this.prev) {
      const f = (now - this.prev.fadeStart) / FADE_MS
      layers.push({ video: this.prev.p.video, rect: this.rectFor(this.prev.p.item, this.posAt(this.prev.p, now)), opacity: 1 - f, flip: this.prev.p.item.flip })
    }
    if (this.cur) {
      const f = Math.min(1, (now - this.curFadeStart) / FADE_MS)
      const rect = this.rectFor(this.cur.item, this.posAt(this.cur, now))
      layers.push({ video: this.cur.video, rect, opacity: f, flip: this.cur.item.flip })
      this.catRect = rect
    }
    this.renderer.draw(layers)
  }
}
