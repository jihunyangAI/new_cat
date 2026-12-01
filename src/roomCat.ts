// 방 화면의 큰 진주: 시뮬레이션이 정한 "지금 하는 일"을 투명 영상 클립으로 그린다 (new_plan.md 3.1).
// - 보고 있는 방에 진주가 있을 때만 보인다.
// - 같은 기준 자세의 클립끼리는 바로 이어 붙이고, 자세가 바뀌거나 걷기가 끼면 잠깐 겹쳐 바꾼다.
// - 걷는 동안에는 걷기 클립을 틀어 놓고 화면 위에서 실제로 옮긴다.

import { CLIP_META, RUN_CLIP, WALK_CLIP, clipUrl, pickClip } from './clips'
import { sizeAtY, toRoomX, toRoomY } from './house'
import { AlphaRenderer, type Layer, type Rect } from './renderer'
import { ROOMS, type RoomId, type Surface } from './rooms'
import type { Cat, StillAct, Toy } from './sim'
import { whereNow } from './sim'
import type { LightSlot } from './time'

/** 시간대별 진주 색감 (배경 조명에 맞춤) */
const TINT: Record<LightSlot, [number, number, number]> = {
  morning: [1.06, 0.97, 0.88],
  day: [1, 1, 1],
  sunset: [1.1, 0.88, 0.78],
  night: [0.86, 0.8, 0.74],
  late: [0.42, 0.45, 0.58],
}

const FADE_MS = 450

/** 방 배경 그림 안의 위치와 크기 (비율) */
export interface Pos {
  x: number
  y: number
  size: number
}

/** 지금 그려야 할 장면 */
interface Scene {
  /** 장면이 바뀌었는지 알아보는 표 */
  key: string
  kind: 'still' | 'walk' | 'run'
  act: StillAct | null
  toy?: Toy
  surface: Surface
  pos: Pos
  flip: boolean
}

interface Playing {
  key: string
  kind: Scene['kind']
  clip: string
  scale: number
  video: HTMLVideoElement
  pos: Pos
  flip: boolean
  /** 화면에 나오기 시작한 시각 (ms). 아직 준비 중이면 0 */
  started: number
}

export type ClipListener = (clip: string | null, kind: Scene['kind'], pos: Pos | null) => void

function makeVideo(holder: HTMLElement): HTMLVideoElement {
  const v = document.createElement('video')
  v.muted = true
  v.defaultMuted = true
  v.playsInline = true
  v.setAttribute('playsinline', '')
  v.setAttribute('webkit-playsinline', '')
  v.setAttribute('muted', '')
  v.preload = 'auto'
  v.style.display = 'block'
  holder.append(v)
  return v
}

function lerp(a: number, b: number, f: number) {
  return a + (b - a) * f
}

/** 시뮬레이션 상태 → 이 방 화면에서 그릴 장면. 진주가 이 방에 없으면 null */
export function sceneFor(cat: Cat, now: number, viewRoom: RoomId): Scene | null {
  const w = whereNow(cat, now)
  if (w.room !== viewRoom) return null

  if (cat.walk) {
    const dest = cat.walk.dest
    let pos: Pos
    if (cat.place.room === dest.room) {
      // 같은 방 안에서 자리 옮기기: 출발 자리에서 도착 자리로 곧게
      const f = Math.min(1, Math.max(0, (now - cat.since) / (cat.until - cat.since)))
      const a = placePos(cat.place.room, cat.place.x, cat.place.y, cat.place.spot)
      const b = placePos(dest.room, dest.x, dest.y, dest.spot)
      pos = { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), size: lerp(a.size, b.size, f) }
    } else {
      // 방을 지나가는 중: 집 화면의 위치를 이 방의 바닥으로 옮긴다
      const y = toRoomY(viewRoom, w.v)
      pos = { x: Math.min(0.98, Math.max(0.02, toRoomX(viewRoom, w.u))), y, size: sizeAtY(y) }
    }
    const kind = cat.act === 'run' ? 'run' : 'walk'
    return { key: `${kind}:${cat.since}`, kind, act: null, surface: 'floor', pos, flip: w.left }
  }

  const p = cat.place
  const spot = ROOMS[p.room].spots.find((s) => s.id === p.spot)
  return {
    key: `still:${cat.since}:${cat.act}`,
    kind: 'still',
    act: cat.act as StillAct,
    toy: cat.toy,
    surface: spot?.surface ?? 'floor',
    pos: placePos(p.room, p.x, p.y, p.spot),
    flip: false,
  }
}

function placePos(room: RoomId, x: number, y: number, spotId?: string): Pos {
  const spot = ROOMS[room].spots.find((s) => s.id === spotId)
  return { x, y, size: spot?.size ?? sizeAtY(y) }
}

export function createRoomCat(canvas: HTMLCanvasElement, videoHolder: HTMLElement) {
  let renderer: AlphaRenderer | null = null
  try {
    renderer = new AlphaRenderer(canvas)
  } catch {
    // WebGL을 못 쓰는 브라우저: 방 화면에 진주가 안 보인다 (집 화면에는 보인다)
  }
  const videos = [makeVideo(videoHolder), makeVideo(videoHolder), makeVideo(videoHolder)]

  let cur: Playing | null = null
  let prev: { p: Playing; fadeStart: number } | null = null
  let pending: Playing | null = null
  let curFadeStart = 0
  let lastClip = ''
  let imgW = 1
  let imgH = 1

  function freeVideo(): HTMLVideoElement {
    return videos.find((v) => v !== cur?.video && v !== prev?.p.video && v !== pending?.video) ?? videos[0]
  }

  function load(scene: Scene, clip: string, scale: number) {
    if (pending) pending.video.pause()
    const video = freeVideo()
    pending = { key: scene.key, kind: scene.kind, clip, scale, video, pos: scene.pos, flip: scene.flip, started: 0 }
    renderer?.invalidate(video)
    const url = clipUrl(clip)
    if (video.dataset.clip !== clip) {
      video.dataset.clip = clip
      video.src = url
    }
    video.loop = scene.kind !== 'still'
    video.currentTime = 0
    video.play().catch(() => {})
  }

  function startScene(scene: Scene) {
    if (scene.kind === 'still') {
      const use = pickClip(scene.act!, currentRoom, scene.surface, lastClip, Math.random, scene.toy)
      load(scene, use.id, use.scale ?? 1)
      // 다음에 쓸 만한 클립을 미리 받아 둔다
      const nextUse = pickClip(scene.act!, currentRoom, scene.surface, use.id, Math.random, scene.toy)
      if (nextUse.id !== use.id) fetch(clipUrl(nextUse.id)).catch(() => {})
    } else {
      load(scene, scene.kind === 'run' ? RUN_CLIP : WALK_CLIP, 1)
    }
  }

  function finished(p: Playing): boolean {
    if (p.kind !== 'still') return false
    const v = p.video
    return v.ended || (v.duration > 0 && v.currentTime >= v.duration - 0.06)
  }

  function needsFade(a: Playing, b: Playing): boolean {
    if (a.kind !== 'still' || b.kind !== 'still') return true
    if (a.key !== b.key) return true
    return CLIP_META[a.clip]?.pose !== CLIP_META[b.clip]?.pose
  }

  function rectFor(p: Playing): Rect {
    const m = CLIP_META[p.clip]
    const k = ((p.pos.size * imgW) / Math.sqrt(m.catArea)) * p.scale
    const w = m.w * k
    const h = m.h * k
    const cx = p.flip ? 1 - m.centerX : m.centerX
    return { x: p.pos.x * imgW - cx * w, y: p.pos.y * imgH - m.footY * h, w, h }
  }

  /** 클립 안에서 진주의 몸이 차지하는 영역 (방 그림 기준 CSS px) */
  function bodyRect(p: Playing): Rect {
    const m = CLIP_META[p.clip]
    const r = rectFor(p)
    const [x0, y0, x1, y1] = m.union
    const left = p.flip ? m.w - x1 : x0
    return { x: r.x + (left / m.w) * r.w, y: r.y + (y0 / m.h) * r.h, w: ((x1 - x0) / m.w) * r.w, h: ((y1 - y0) / m.h) * r.h }
  }

  let currentRoom: RoomId = 'r1'
  let onClip: ClipListener = () => {}
  /** 장난감 놀이 중 장난감이 진주의 왼쪽에 있는가 */
  let lookLeft = false
  /** 지금 화면에 진주가 그려진 영역 (방 그림 기준 CSS px). 터치 판정용 */
  let catRect: Rect | null = null
  let shown = false

  /** 방 그림의 크기가 바뀌었을 때 (CSS px) */
  function resize(w: number, h: number) {
    imgW = w
    imgH = h
    renderer?.resize(w, h)
  }

  function setSlot(slot: LightSlot) {
    renderer?.setTint(TINT[slot])
  }

  /** 매 프레임 부른다. 진주가 이 방에 보이면 그 위치를, 아니면 null을 돌려준다 */
  function draw(cat: Cat, now: number, viewRoom: RoomId, ts: number): Pos | null {
    if (!renderer) return null
    if (viewRoom !== currentRoom) {
      // 다른 방을 보기 시작: 앞 방의 진주를 바로 지운다
      currentRoom = viewRoom
      for (const p of [cur, prev?.p, pending]) p?.video.pause()
      cur = null
      prev = null
      pending = null
    }
    const scene = sceneFor(cat, now, viewRoom)

    if (!scene) {
      // 진주가 이 방에 없다: 있던 진주는 서서히 사라진다
      if (pending) {
        pending.video.pause()
        pending = null
      }
      if (cur) {
        prev = { p: cur, fadeStart: ts }
        cur = null
      }
    } else {
      const showing = pending ?? cur
      if (!showing || showing.key !== scene.key) {
        startScene(scene)
      } else if (!pending && cur && cur.started && finished(cur)) {
        // 같은 일을 계속하는 중: 다음 클립으로
        startScene(scene)
      }
      // 걷는 중이면 위치를 따라간다
      for (const p of [cur, pending]) {
        if (p && p.key === scene.key) {
          p.pos = scene.pos
          p.flip = scene.act === 'toy' ? lookLeft : scene.flip
        }
      }
    }

    for (const v of videos) if (!v.paused || v === cur?.video || v === prev?.p.video) renderer.upload(v)

    // 준비된 다음 클립으로 넘어가기
    if (pending) {
      const p = pending
      if (renderer.upload(p.video) && !p.video.paused && p.video.currentTime > 0) {
        p.started = ts
        const fade = cur ? needsFade(cur, p) : true
        if (cur && fade) prev = { p: cur, fadeStart: ts }
        else if (cur) cur.video.pause()
        curFadeStart = fade ? ts : ts - FADE_MS
        cur = p
        pending = null
        if (p.kind === 'still') lastClip = p.clip
        canvas.dataset.clip = p.clip
        shown = true
        onClip(p.clip, p.kind, p.pos)
      }
    }

    if (prev && ts - prev.fadeStart > FADE_MS) {
      if (prev.p.video !== cur?.video) prev.p.video.pause()
      prev = null
    }

    const layers: Layer[] = []
    if (prev) layers.push({ video: prev.p.video, rect: rectFor(prev.p), opacity: 1 - (ts - prev.fadeStart) / FADE_MS, flip: prev.p.flip })
    if (cur) layers.push({ video: cur.video, rect: rectFor(cur), opacity: Math.min(1, (ts - curFadeStart) / FADE_MS), flip: cur.flip })
    renderer.draw(layers)
    catRect = cur && scene ? bodyRect(cur) : null
    if (!cur) {
      canvas.dataset.clip = ''
      if (shown) {
        shown = false
        onClip(null, 'still', null)
      }
    }
    return scene ? scene.pos : null
  }

  return {
    draw,
    resize,
    setSlot,
    ok: renderer !== null,
    /** 방 그림 위의 점(CSS px)이 진주의 몸 위인가. 영상 테두리의 빈 곳은 뺀다 */
    hit(x: number, y: number): boolean {
      if (!catRect) return false
      // 손가락으로 누르기 쉽게 조금 넉넉하게
      const pad = 10
      return x > catRect.x - pad && x < catRect.x + catRect.w + pad && y > catRect.y - pad && y < catRect.y + catRect.h + pad
    },
    /** 지금 화면에 보이는 진주의 몸 영역 (방 그림 기준 CSS px). 안 보이면 null */
    body(): Rect | null {
      return catRect
    },
    /** 장난감이 있는 곳 (방 그림 기준 가로 비율) */
    lookAt(x: number, catX: number) {
      lookLeft = x < catX
    },
    /** 새 클립이 화면에 나올 때 부른다 (소리용). clip이 null이면 진주가 사라진 것 */
    set onClip(fn: ClipListener) {
      onClip = fn
    },
  }
}
