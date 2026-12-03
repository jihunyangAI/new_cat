// 방 화면의 큰 진주: 시뮬레이션이 정한 "지금 하는 일"을 투명 영상 클립으로 그린다 (new_plan.md 3.1).
// - 보고 있는 방에 진주가 있을 때만 보인다.
// - 같은 기준 자세의 클립끼리는 바로 이어 붙이고, 자세가 바뀌거나 걷기가 끼면 잠깐 겹쳐 바꾼다.
// - 걷는 동안에는 걷기 클립을 틀어 놓고 화면 위에서 실제로 옮긴다.

import { ClipCache } from './clipCache'
import { CLIP_META, GAIT, pickClip, type Gait } from './clips'
import { WALK_Y, alongLegs, pace, sizeAtY, toRoomX, walkDistance, walkLegs, type Heading } from './house'
import { AlphaRenderer, type Layer, type Rect, type RoomRenderer } from './renderer'
import { Canvas2DRenderer } from './renderer2d'
import { ROOMS, type RoomId, type StairPt, type Surface } from './rooms'
import type { Cat, StillAct, Toy } from './sim'
import { HOP_MS, walkPhase, whereNow } from './sim'
import type { LightSlot } from './time'

/** 시간대별 진주 색감 (배경 조명에 맞춤) */
export const TINT: Record<LightSlot, [number, number, number]> = {
  morning: [1.06, 0.97, 0.88],
  day: [1, 1, 1],
  sunset: [1.1, 0.88, 0.78],
  night: [0.86, 0.8, 0.74],
  late: [0.42, 0.45, 0.58],
}

const FADE_MS = 300
/** 돌아서는 모습과 바뀔 때는 짧게 (자세가 비슷해서, 길면 몸이 둘로 보인다) */
const TURN_FADE_MS = 130
/** 돌아서는 클립의 빠르기 */
const TURN_RATE = 1.2
/** 돌아선 뒤, 그동안 멈춰 있던 만큼을 따라잡는 시간 (초) */
const CATCH_UP = 0.45

/** 반복하지 않고 한 번만 트는 모습 (뛰어 오르내리기, 돌아서기) */
function isOnce(g: Gait): boolean {
  return !!GAIT[g].move || !!GAIT[g].once
}

/** 걷는 모습이 바뀔 때 사이에 넣을 돌아서는 모습. flip은 클립을 뒤집을지 (클립은 오른쪽 → 앞 → 왼쪽으로 돈다) */
function turnBetween(from: Gait, fromLeft: boolean, to: Gait, toLeft: boolean): { gait: Gait; flip: boolean } | null {
  const side = (g: Gait) => g === 'walk' || g === 'run'
  const front = (g: Gait) => g === 'front' || g === 'runFront'
  if (side(from) && side(to)) return fromLeft === toLeft ? null : { gait: 'turn', flip: fromLeft }
  if (side(from) && front(to)) return { gait: 'turnIn', flip: fromLeft }
  if (front(from) && side(to)) return { gait: 'turnOut', flip: !toLeft }
  return null
}

/** 방 배경 그림 안의 위치와 크기 (비율) */
export interface Pos {
  x: number
  y: number
  size: number
  /** 몸의 기울기 (라디안, 시계 방향). 옆으로 난 계단에서만 */
  tilt?: number
}

/** 지금 그려야 할 장면 */
interface Scene {
  /** 장면이 바뀌었는지 알아보는 표 */
  key: string
  kind: 'still' | 'walk' | 'run'
  /** 걷는 모습의 종류 (가만히 있으면 null) */
  gait: Gait | null
  act: StillAct | null
  toy?: Toy
  surface: Surface
  pos: Pos
  flip: boolean
}

interface Playing {
  key: string
  kind: Scene['kind']
  gait: Gait | null
  clip: string
  scale: number
  video: HTMLVideoElement
  pos: Pos
  flip: boolean
  /** 지금 기울어진 만큼 (pos.tilt를 부드럽게 따라간다) */
  tilt: number
  /** 화면에 나오기 시작한 시각 (ms). 아직 준비 중이면 0 */
  started: number
  /** 재생을 시작하려 한 시각 (ms) */
  asked: number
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

/** 걷는 중: t 시각에 이 방 화면의 어디에 있고 어느 쪽을 보는지. 이 방에 없으면 null.
 *  (뛰어 오르내리는 동안에는 dir가 없다) */
function walkPos(cat: Cat, t: number, viewRoom: RoomId): (Pos & { dir?: Heading; left?: boolean }) | null {
  const walk = cat.walk
  if (!walk) return null
  const w = whereNow(cat, t)
  if (w.room !== viewRoom) return null
  const dest = walk.dest
  const fromSpot = placePos(cat.place.room, cat.place.x, cat.place.y, cat.place.spot)
  const toSpot = placePos(dest.room, dest.x, dest.y, dest.spot)
  // 높은 자리에서 떠나거나 높은 자리로 갈 때는 그 앞 바닥 지점이 걷는 길의 시작과 끝이다
  const from = walk.off ? { x: walk.off.x, y: walk.off.y, size: sizeAtY(walk.off.y) } : fromSpot
  const to = walk.on ? { x: walk.on.x, y: walk.on.y, size: sizeAtY(walk.on.y) } : toSpot
  const ph = walkPhase(cat, t)
  // 뛰어내리기, 뛰어오르기: 클립에서 발이 땅을 떠나 있는 동안에만 자리를 옮긴다 (웅크릴 때와 내려선 뒤에는 제자리)
  if (ph.phase === 'off') return mix(fromSpot, from, airborne(ph.f, GAIT.down.move))
  if (ph.phase === 'on') return mix(to, toSpot, airborne(ph.f, GAIT.up.move))

  /** a에서 b로 가는 길 위의 한 점. 옆으로 걷는 구간과 앞뒤로 걷는 구간으로 나뉘어 있어서
   *  늘 보는 쪽으로만 간다. 몸 크기는 깊이(y)를 따라 바뀐다 */
  const onLegs = (a: Pos, b: Pos, f: number) => {
    const p = alongLegs(walkLegs(a, b, viewRoom), pace(f))
    const k = Math.abs(b.y - a.y) > 0.001 ? (p.y - a.y) / (b.y - a.y) : f
    return { x: p.x, y: onTreads(viewRoom, p.x, p.y), size: lerp(a.size, b.size, Math.min(1, Math.max(0, k))), dir: p.dir, left: p.left }
  }
  const lane = (x: number): Pos => ({ x, y: WALK_Y, size: sizeAtY(WALK_Y) })

  // 같은 방 안에서 자리 옮기기
  if (cat.place.room === dest.room) return onLegs(from, to, ph.f)
  // 다른 방으로: 방을 가로지르는 길까지 똑바로 걸어 나오고, 도착해서는 갈 자리로 똑바로 걸어 들어간다
  // (방을 가로지르는 길은 자리의 가로 위치에서 시작하고 끝난다. 집 화면의 길이 그렇게 나 있다)
  if (ph.phase === 'lead') return onLegs(from, lane(cat.place.x), ph.f)
  if (ph.phase === 'tail') return onLegs(lane(dest.x), to, ph.f)

  const R = ROOMS[viewRoom]
  if (R.stairs && w.stair === R.stairs.key) {
    // 계단 위: 방 그림에 그려진 계단을 따라 오르내린다
    return alongStairs(R.stairs.pts, w.stairF / R.stairs.end, w.climb < 0)
  }
  // 방을 가로지르는 중: 집 화면의 가로 위치를 이 방의 바닥 앞쪽 길로 옮긴다
  return { x: Math.min(0.98, Math.max(0.02, toRoomX(viewRoom, w.u))), y: WALK_Y, size: sizeAtY(WALK_Y), dir: 'side', left: w.left }
}

/** 뛰는 동안의 자리 옮김: 클립의 move 구간에서만 0 → 1 */
function airborne(f: number, move: [number, number] | undefined): number {
  const [a, b] = move ?? [0.3, 0.7]
  const t = Math.min(1, Math.max(0, (f - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** 한 단을 오르내리는 동안의 움직임: 거의 고르게 걷되 단 위에서 아주 조금 느려진다
 *  (단마다 멈췄다가 올라서면 펄쩍펄쩍 뛰는 것처럼 보인다) */
function stepEase(f: number): number {
  return lerp(f, f * f * (3 - 2 * f), 0.25)
}

/** 계단 길의 한 구간을 가는 데 드는 시간 (한 단 = 1, 약 1초). 바닥 구간은 보이는 거리와 몸 크기로 정한다 */
function stairCost(p: StairPt, q: StairPt): number {
  if (q.step) return 1
  return (walkDistance(p, q) / (0.425 * ((p.size + q.size) / 2))) * 0.8
}

/** 옆으로 난 계단에서의 몸 기울기 (라디안) */
const STAIR_TILT = 0.5

/** 계단 길을 t(0 아래 ~ 1 위)만큼 올라간 곳. up: 올라가는 중 */
function alongStairs(pts: StairPt[], t: number, up: boolean): Pos & { dir: Heading; left: boolean } {
  const costs = pts.slice(1).map((q, i) => stairCost(pts[i], q))
  let d = Math.min(1, Math.max(0, t)) * costs.reduce((a, b) => a + b, 0)
  let i = 0
  while (i < costs.length - 1 && d > costs[i]) d -= costs[i++]
  const p = pts[i]
  const q = pts[i + 1]
  const f = Math.min(1, d / costs[i])
  const pos = mix(p, q, q.step ? stepEase(f) : f)
  // 옆으로 난 계단에서는 머리가 오르막 쪽으로 들리게 몸을 기울인다
  const tilt = q.step && q.side ? (q.x < p.x ? STAIR_TILT : -STAIR_TILT) : 0
  return { ...pos, tilt, dir: q.side ? 'side' : up ? 'back' : 'front', left: up ? q.x < p.x : q.x > p.x }
}

/** 계단이 있는 방에서 앞뒤로 걸을 때: 발을 디딤판 높이에 맞춘다 (계단참의 벤치로 갈 때 등) */
function onTreads(room: RoomId, x: number, y: number): number {
  const st = ROOMS[room].stairs
  if (!st || x < st.x[0] || x > st.x[1]) return y
  for (let i = 1; i < st.pts.length; i++) {
    const p = st.pts[i - 1]
    const q = st.pts[i]
    if (q.step && !q.side && y <= p.y && y >= q.y) return lerp(p.y, q.y, stepEase((p.y - y) / (p.y - q.y)))
  }
  return y
}

/** 시뮬레이션 상태 → 이 방 화면에서 그릴 장면. 진주가 이 방에 없으면 null */
export function sceneFor(cat: Cat, now: number, viewRoom: RoomId): Scene | null {
  const w = whereNow(cat, now)
  if (w.room !== viewRoom) return null

  if (cat.walk) {
    const pos = walkPos(cat, now, viewRoom)!
    // 뛰어가는 중이어도 계단은 걸어서 오르내린다
    const kind = cat.act === 'run' && !w.stair ? 'run' : 'walk'
    // 높은 자리를 오르내리는 중: 뛰어내릴 때는 앞모습, 뛰어오를 때는 뒷모습
    const ph = walkPhase(cat, now)
    if (ph.phase === 'off' || ph.phase === 'on') {
      const hop: Gait = ph.phase === 'off' ? 'down' : 'up'
      return { key: `${hop}:${cat.since}`, kind, gait: hop, act: null, surface: 'floor', pos, flip: false }
    }
    const dir = pos.dir ?? 'side'
    const left = pos.left ?? w.left
    // 앞뒤로 갈 때는 앞모습과 뒷모습으로 간다
    const gait: Gait = dir === 'side' ? kind : kind === 'run' ? (dir === 'front' ? 'runFront' : 'runBack') : dir
    return { key: `${gait}:${cat.since}`, kind, gait, act: null, surface: 'floor', pos, flip: gait === 'walk' || gait === 'run' ? left : false }
  }

  const p = cat.place
  const spot = ROOMS[p.room].spots.find((s) => s.id === p.spot)
  return {
    key: `still:${cat.since}:${cat.act}`,
    kind: 'still',
    gait: null,
    act: cat.act as StillAct,
    toy: cat.toy,
    surface: spot?.surface ?? 'floor',
    pos: placePos(p.room, p.x, p.y, p.spot),
    flip: false,
  }
}

function mix(a: Pos, b: Pos, f: number): Pos {
  return { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f), size: lerp(a.size, b.size, f) }
}

function placePos(room: RoomId, x: number, y: number, spotId?: string): Pos {
  const spot = ROOMS[room].spots.find((s) => s.id === spotId)
  return { x, y, size: spot?.size ?? sizeAtY(y) }
}

export function createRoomCat(canvas: HTMLCanvasElement, videoHolder: HTMLElement) {
  let renderer: RoomRenderer | null = null
  try {
    renderer = new AlphaRenderer(canvas)
  } catch {
    // WebGL을 못 쓴다: 아래에서 rebuild()가 2D 캔버스로 바꾼다
  }
  // 영상은 다섯 개만 연다: 걷기 전용 하나와 돌려쓰는 넷.
  // (동작마다 하나씩 열어 두면 아홉 개가 되는데, 영상 하나하나가 그래픽 메모리와 해독기를 차지해서
  //  메모리가 빠듯한 컴퓨터나 휴대폰에서는 화면이 하얗게 되거나 진주가 사라진다)
  const videos = [makeVideo(videoHolder), makeVideo(videoHolder), makeVideo(videoHolder), makeVideo(videoHolder)]
  // 걷기는 가장 자주 쓰고, 움직이기 시작하는 순간 바로 나와야 해서 늘 준비해 둔다
  const walkVideo = makeVideo(videoHolder)
  walkVideo.loop = true
  const allVideos = [...videos, walkVideo]
  // 걸음 클립은 언제든 바로 필요하므로 지우지 않는다
  const gaitClips = Object.values(GAIT).map((g) => g.clip)
  const cache = new ClipCache(() => [...allVideos.map((v) => v.dataset.clip), ...gaitClips])
  /** 곧 쓸 클립을 미리 받아 둔 것 (한 번에 하나). key: 무엇을 위한 것인지 */
  let prepared: { key: string; clip: string; scale: number; video: HTMLVideoElement } | null = null

  let cur: Playing | null = null
  let prev: { p: Playing; fadeStart: number } | null = null
  let pending: Playing | null = null
  let curFadeStart = 0
  let fadeMs = FADE_MS
  let lastClip = ''
  let clipErrors = 0
  let warmed = false
  let imgW = 1
  let imgH = 1
  /** 캔버스가 방 그림보다 넓을 때 (소풍: 가운데 9:16 밖의 풀밭까지) 캔버스 폭과 방 그림의 왼쪽 끝 자리 (CSS px) */
  let canvasW = 1
  let offX = 0

  function freeVideo(): HTMLVideoElement {
    const free = videos.find((v) => v !== cur?.video && v !== prev?.p.video && v !== pending?.video && v !== prepared?.video)
    if (free) return free
    // 남는 것이 없으면 미리 받아 둔 것을 내준다
    if (prepared) {
      const v = prepared.video
      prepared = null
      return v
    }
    return videos[0]
  }

  function setClip(video: HTMLVideoElement, clip: string) {
    if (video.dataset.clip === clip) return
    video.dataset.clip = clip
    const ready = cache.ready(clip)
    if (ready) {
      video.src = ready
      return
    }
    // 받는 동안 앞 클립의 장면이 남지 않게 비운다
    video.removeAttribute('src')
    video.load()
    fetchClip(video, clip)
  }

  /** 클립을 받아서 (그사이 다른 클립으로 바뀌지 않았으면) 넣는다 */
  function fetchClip(video: HTMLVideoElement, clip: string) {
    cache.get(clip).then(
      (url) => {
        if (video.dataset.clip !== clip || video.getAttribute('src') === url) return
        video.src = url
        if (video === cur?.video || video === pending?.video) video.play().catch(() => {})
      },
      () => {}, // 실패하면 아래 1초마다의 확인에서 다시 받는다
    )
  }

  function load(scene: Scene, clip: string, scale: number) {
    if (pending) pending.video.pause()
    let video: HTMLVideoElement
    if (scene.gait === 'walk') {
      video = walkVideo
    } else if (prepared?.clip === clip) {
      video = prepared.video
      prepared = null
    } else {
      video = freeVideo()
    }
    pending = { key: scene.key, kind: scene.kind, gait: scene.gait, clip, scale, video, pos: scene.pos, flip: scene.flip, tilt: scene.pos.tilt ?? 0, started: 0, asked: performance.now() }
    renderer?.invalidate(video)
    setClip(video, clip)
    const hop = !!scene.gait && isOnce(scene.gait)
    video.loop = scene.kind !== 'still' && !hop
    // 걷기와 달리기는 반복 클립이라 어디서 이어 틀어도 된다. 되감으면 그 순간 걸음이 끊긴다
    if (scene.kind === 'still' || hop) video.currentTime = 0
    // 뛰는 클립은 뛰는 시간에 딱 맞게 튼다
    // (아직 받는 중이면 다 받았을 때 빠르기가 기본값으로 돌아가므로 기본값도 함께 정한다)
    video.defaultPlaybackRate = hop ? (GAIT[scene.gait!].move ? GAIT[scene.gait!].cycle / (HOP_MS / 1000) : TURN_RATE) : 1
    video.playbackRate = video.defaultPlaybackRate
    video.play().catch(() => {})
  }

  function prepareClip(key: string, clip: string, scale: number) {
    if (prepared?.key === key) return
    prepared = null
    const video = freeVideo()
    setClip(video, clip)
    video.loop = false
    video.load()
    prepared = { key, clip, scale, video }
  }

  /** 곧 쓸 클립을 미리 받아 둔다 (그 순간이 왔을 때 바로 이어지게) */
  function prepare(cat: Cat, now: number) {
    const w = cat.walk
    if (!w) {
      // 높은 자리에 앉아 있으면: 다음에는 뛰어내릴 것이다
      if (ROOMS[cat.place.room].spots.find((s) => s.id === cat.place.spot)?.base) prepareClip('hop:down', GAIT.down.clip, 1)
      return
    }
    // 높은 자리로 걸어가는 중이면: 뛰어오를 클립
    if (w.on && walkPhase(cat, now).phase !== 'on') return prepareClip('hop:up', GAIT.up.clip, 1)
    // 그 밖에는 도착해서 틀 클립을 미리 고른다
    const key = `still:${cat.until}:${w.then}`
    if (prepared?.key === key) return
    const spot = ROOMS[w.dest.room].spots.find((sp) => sp.id === w.dest.spot)
    const use = pickClip(w.then, w.dest.room, spot?.surface ?? 'floor', lastClip, Math.random, cat.toy)
    prepareClip(key, use.id, use.scale ?? 1)
  }

  function startScene(scene: Scene) {
    if (scene.kind === 'still') {
      // 미리 골라 받아 둔 클립이 있으면 그것을 쓴다
      if (prepared?.key === scene.key) return load(scene, prepared.clip, prepared.scale)
      const use = pickClip(scene.act!, currentRoom, scene.surface, lastClip, Math.random, scene.toy)
      load(scene, use.id, use.scale ?? 1)
      // 다음에 쓸 만한 클립을 미리 받아 둔다
      const nextUse = pickClip(scene.act!, currentRoom, scene.surface, use.id, Math.random, scene.toy)
      if (nextUse.id !== use.id) cache.get(nextUse.id).catch(() => {})
    } else {
      load(scene, GAIT[scene.gait!].clip, 1)
    }
  }

  setClip(walkVideo, GAIT.walk.clip)
  // 처음에 진주가 나온 뒤, 나머지 걸음도 하나씩 미리 받아 둔다 (느린 통신에서 걷기 시작할 때 사라지지 않게)
  function warmGaits() {
    gaitClips.reduce((wait, clip) => wait.then(() => cache.get(clip)).then(() => {}, () => {}), Promise.resolve())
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

  const footOf = (p: Playing) => ({ x: p.pos.x * imgW, y: p.pos.y * imgH })

  /** 걷는 동안: 화면에서 실제로 옮겨 가는 속도에 맞춰 걸음의 빠르기를 조절한다.
   *  걸음보다 빨리 옮기면 발이 바닥에서 미끄러지고, 느리게 옮기면 제자리걸음으로 보인다 */
  let strideFrom: Pos | null = null
  let strideRate = 1
  function matchStride(scene: Scene, dt: number) {
    if (!cur || !cur.gait || isOnce(cur.gait) || cur.key !== scene.key || dt <= 0) {
      strideFrom = null
      return
    }
    const now = cur.pos
    if (strideFrom) {
      const speed = Math.hypot((now.x - strideFrom.x) * imgW, (now.y - strideFrom.y) * imgH) / dt
      const g = GAIT[cur.gait]
      const body = bodyRect(cur)
      const natural = g.perSec * (g.along === 'w' ? body.w : body.h)
      const want = Math.min(2.2, Math.max(0.35, speed / Math.max(1, natural)))
      // 갑자기 바뀌지 않게 조금씩 따라간다
      strideRate += (want - strideRate) * Math.min(1, dt * 6)
      if (Math.abs(cur.video.playbackRate - strideRate) > 0.04) cur.video.playbackRate = strideRate
    }
    strideFrom = now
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
  let lastTs = 0
  let lastCheck = 0
  let gaitWant: Gait | null = null
  let gaitWantAt = 0
  /** 돌아서는 중: 그동안 제자리에 있다. 끝나면 lag만큼 뒤처진 곳에서 따라잡는다 */
  let turn: { gait: Gait; flip: boolean; pos: Pos; key: string; asked: number } | null = null
  let lag: { x: number; y: number; size: number } | null = null

  /** 방 그림의 크기가 바뀌었을 때 (CSS px) */
  function resize(w: number, h: number, cw = w, ox = 0) {
    imgW = w
    imgH = h
    canvasW = cw
    offX = ox
    canvas.style.left = ox ? `${-ox}px` : ''
    canvas.style.width = cw !== w ? `${cw}px` : ''
    renderer?.resize(cw, h)
  }

  let slotNow: LightSlot = 'day'
  function setSlot(slot: LightSlot) {
    slotNow = slot
    renderer?.setTint(TINT[slot])
  }

  // 브라우저가 그래픽 자원을 거둬 가는 일이 있다 (그래픽 메모리 부족, 그래픽 드라이버 재시작).
  // 자원을 잃은 캔버스는 하얀 판으로 보여서 방 그림을 덮는다. 잃는 즉시 감추고, 새 캔버스를 만들어 다시 그린다.
  // 새로 만들 수 없거나 거듭 잃으면 WebGL 없이 2D 캔버스로 그린다 (그때도 진주는 보여야 한다).
  let losses = 0
  let retryTimer = 0

  function lose() {
    canvas.style.visibility = 'hidden'
    renderer = null
    catRect = null
    for (const p of [cur, prev?.p, pending]) p?.video.pause()
    cur = null
    prev = null
    pending = null
    if (shown) {
      shown = false
      onClip(null, 'still', null)
    }
    losses++
    if (!retryTimer) retryTimer = window.setTimeout(rebuild, 300)
  }

  function rebuild() {
    retryTimer = 0
    let next = document.createElement('canvas')
    let r: RoomRenderer | null = null
    if (losses < 3) {
      try {
        r = new AlphaRenderer(next)
      } catch {
        // 아래에서 2D 캔버스로 그린다
      }
    }
    if (!r) {
      next = document.createElement('canvas')
      try {
        r = new Canvas2DRenderer(next)
      } catch {
        retryTimer = window.setTimeout(rebuild, 3000)
        return
      }
    }
    next.className = canvas.className
    next.style.left = canvas.style.left
    next.style.width = canvas.style.width
    r.resize(canvasW, imgH)
    r.setTint(TINT[slotNow])
    canvas.replaceWith(next)
    canvas = next
    watch(next)
    renderer = r
  }

  function watch(c: HTMLCanvasElement) {
    c.addEventListener('webglcontextlost', () => {
      if (c === canvas) lose()
    })
  }
  watch(canvas)
  if (!renderer) rebuild()

  /** 매 프레임 부른다. 진주가 이 방에 보이면 그 위치를, 아니면 null을 돌려준다 */
  function draw(cat: Cat, now: number, viewRoom: RoomId, ts: number): Pos | null {
    // 잃었다는 알림이 늦게 오거나 오지 않는 경우도 있어서 매번 확인한다
    if (renderer?.lost()) lose()
    if (!renderer) return null
    let scene = sceneFor(cat, now, viewRoom)
    // 걷는 모습(옆, 앞, 뒤)은 새 방향이 잠깐이라도 이어질 때만 바꾼다. 모퉁이에서 한순간 몸을 돌렸다 되돌리지 않게
    if (scene?.gait && cur?.gait && scene.gait !== cur.gait && viewRoom === currentRoom && !isOnce(scene.gait) && !isOnce(cur.gait)) {
      if (gaitWant !== scene.gait) {
        gaitWant = scene.gait
        gaitWantAt = ts
      }
      if (ts - gaitWantAt < 120) scene = { ...scene, gait: cur.gait, key: `${cur.gait}:${cat.since}`, flip: cur.flip }
    } else {
      gaitWant = null
    }
    // 계단 위에서는 계단 길을 그대로 따른다 (깊이를 천천히 따라가게 하면 계단에서 벗어난다)
    const onStairs = !!cat.walk && !!ROOMS[viewRoom].stairs && whereNow(cat, now).stair === ROOMS[viewRoom].stairs!.key
    const dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 0
    lastTs = ts
    const viewChanged = viewRoom !== currentRoom
    if (viewChanged || !scene?.gait || isOnce(scene.gait) || whereNow(cat, now).stair) {
      turn = null
      lag = null
    } else {
      // 걷다가 옆에서 옆으로, 옆에서 앞으로, 앞에서 옆으로 방향을 바꾸면 제자리에서 몸을 돌린다.
      // 곧 도착하거나 클립을 아직 받지 못했으면 넘어간다 (겹쳐 바뀐다)
      if (!turn && !lag && !pending && cur?.gait && !isOnce(cur.gait) && cat.until - now > 1600) {
        const t = turnBetween(cur.gait, cur.flip, scene.gait, scene.flip)
        if (t && cache.ready(GAIT[t.gait].clip)) turn = { ...t, pos: { ...cur.pos, tilt: 0 }, key: `${t.gait}:${ts}`, asked: ts }
      }
      if (turn) {
        const left = cur?.key === turn.key ? cur.video.duration - cur.video.currentTime : Infinity
        if (left < 0.06 || ts - turn.asked > 2000) {
          lag = { x: turn.pos.x - scene.pos.x, y: turn.pos.y - scene.pos.y, size: turn.pos.size - scene.pos.size }
          turn = null
        } else {
          scene = { ...scene, gait: turn.gait, key: turn.key, pos: turn.pos, flip: turn.flip }
        }
      }
      if (!turn && lag) {
        const k = Math.max(0, 1 - dt / CATCH_UP)
        lag = { x: lag.x * k, y: lag.y * k, size: lag.size * k }
        if (Math.hypot(lag.x, lag.y) < 0.002) lag = null
        else scene = { ...scene, pos: { ...scene.pos, x: scene.pos.x + lag.x, y: scene.pos.y + lag.y, size: scene.pos.size + lag.size } }
      }
    }
    if (viewChanged) {
      currentRoom = viewRoom
      // 진주를 따라 옆방으로 넘어온 것이면 걷던 모습 그대로 이어 간다. 아니면 앞 방의 진주를 바로 지운다
      const walkingOn = !!scene && !!cur && cur.gait !== null && cur.gait === scene.gait
      if (!walkingOn) {
        for (const p of [cur, prev?.p, pending]) p?.video.pause()
        cur = null
        pending = null
      }
      prev = null
    }
    prepare(cat, now)
    // 걷는 중에 목적지가 바뀌어도 (부르기, 밥 주기) 걷던 모습은 그대로 이어 간다
    if (scene && cur && !pending && cur.gait !== null && cur.gait === scene.gait) cur.key = scene.key
    // 아직 받는 중인 걸음도 마찬가지 (우다다에서 구간이 바뀔 때마다 새로 받기 시작하지 않게)
    if (scene && pending && pending.gait !== null && pending.gait === scene.gait) pending.key = scene.key

    if (!scene) {
      // 진주가 이 방에 없다: 있던 진주는 서서히 사라진다
      if (pending) {
        pending.video.pause()
        pending = null
      }
      if (cur) {
        prev = { p: cur, fadeStart: ts }
        fadeMs = FADE_MS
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
          // 걷는 동안 앞뒤(깊이)로는 천천히 움직인다. 계단을 다 내려온 순간처럼
          // 집 그림에서는 몇 픽셀인 높이 차이가 방 화면에서는 바닥 끝에서 끝이라, 그대로 쓰면 휙 튄다
          const glide = p === cur && p.kind !== 'still' && !viewChanged && !onStairs && !(p.gait && isOnce(p.gait))
          const maxDy = 0.22 * dt
          const maxDs = 0.1 * dt
          p.pos = glide
            ? {
                x: scene.pos.x,
                y: p.pos.y + Math.min(maxDy, Math.max(-maxDy, scene.pos.y - p.pos.y)),
                size: p.pos.size + Math.min(maxDs, Math.max(-maxDs, scene.pos.size - p.pos.size)),
              }
            : scene.pos
          p.tilt += ((scene.pos.tilt ?? 0) - p.tilt) * Math.min(1, dt * 5)
          const flip = scene.act === 'toy' ? lookLeft : scene.flip
          // 걷거나 달리다 돌아설 때: 순간 뒤집히지 않고 앞 모습과 겹쳐 바뀐다
          if (p === cur && p.gait && flip !== p.flip && !viewChanged && !prev) {
            prev = { p: { ...p }, fadeStart: ts }
            curFadeStart = ts
            fadeMs = FADE_MS
          }
          p.flip = flip
        }
      }
      matchStride(scene, dt)
    }

    // 모습이 잇달아 바뀌면 앞앞 모습의 영상이 화면 밖에서 계속 돌아간다: 멈춘다
    for (const v of allVideos) if (!v.paused && v !== cur?.video && v !== prev?.p.video && v !== pending?.video) v.pause()
    for (const v of allVideos) if (!v.paused || v === cur?.video || v === prev?.p.video) renderer.upload(v)

    // 브라우저가 재생을 거절하거나 (뒤로 간 탭의 절전 등) 영상이 깨지면 1초마다 다시 시도한다
    if (ts - lastCheck > 1000) {
      lastCheck = ts
      for (const p of [cur, pending]) {
        if (!p) continue
        const v = p.video
        const broken = !!v.error || (p === pending && ts - p.asked > 6000 && v.readyState < 2)
        if (broken) {
          p.asked = ts
          if (v.error) {
            // 한두 번은 다시 넣어 본다. 거듭 실패하면 blob 영상을 못 읽는 브라우저로 보고 파일 주소를 바로 준다
            console.warn('clip', p.clip, v.error.code, v.error.message)
            if (++clipErrors >= 3) cache.disableBlob()
            const url = cache.ready(p.clip)
            if (url) v.src = url
            else fetchClip(v, p.clip)
          } else if (!v.hasAttribute('src')) {
            fetchClip(v, p.clip)
          } else {
            v.load()
          }
          v.play().catch(() => {})
        } else if (v.paused && !v.ended) {
          v.play().catch(() => {})
        }
      }
    }

    // 준비된 다음 클립으로 넘어가기
    if (pending) {
      const p = pending
      const waited = ts - p.asked
      const frame = renderer.upload(p.video)
      // 보통은 재생이 시작된 뒤에 바꾼다. 재생이 시작되지 않아도 첫 장면을 받았으면 1.5초 뒤에는 멈춘 모습이라도 보여 준다
      if (frame && ((!p.video.paused && p.video.currentTime > 0) || waited > 1500)) {
        p.started = ts
        const fade = cur ? needsFade(cur, p) : true
        if (cur && fade) prev = { p: cur, fadeStart: ts }
        else if (cur) cur.video.pause()
        const turning = (g: Gait | null) => !!g && !!GAIT[g].once
        fadeMs = turning(p.gait) || (cur && turning(cur.gait)) ? TURN_FADE_MS : FADE_MS
        curFadeStart = fade ? ts : ts - FADE_MS
        cur = p
        pending = null
        if (p.kind === 'still') lastClip = p.clip
        if (!warmed) {
          warmed = true
          warmGaits()
        }
        canvas.dataset.clip = p.clip
        shown = true
        onClip(p.clip, p.kind, p.pos)
      }
    }

    if (prev && ts - prev.fadeStart > fadeMs) {
      if (prev.p.video !== cur?.video) prev.p.video.pause()
      prev = null
    }

    const layers: Layer[] = []
    // 모습을 바꿀 때: 새 모습이 다 나타날 때까지 앞 모습을 그대로 두고, 그 뒤에 앞 모습을 거둔다.
    // (둘을 동시에 반씩 섞으면 그 사이에 진주가 반투명해져서 뒤 배경이 비친다)
    const fadeIn = cur ? Math.min(1, (ts - curFadeStart) / fadeMs) : 1
    if (prev) {
      const f = (ts - prev.fadeStart) / fadeMs
      const opacity = cur ? (f < 0.5 ? 1 : 2 - 2 * f) : 1 - f
      layers.push({ video: prev.p.video, rect: rectFor(prev.p), opacity, flip: prev.p.flip, tilt: prev.p.tilt, pivot: footOf(prev.p) })
    }
    if (cur) layers.push({ video: cur.video, rect: rectFor(cur), opacity: prev ? Math.min(1, fadeIn * 2) : fadeIn, flip: cur.flip, tilt: cur.tilt, pivot: footOf(cur) })
    if (offX) for (const l of layers) {
      l.rect = { ...l.rect, x: l.rect.x + offX }
      l.pivot = { ...l.pivot, x: l.pivot.x + offX }
    }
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
    /** 방 그림 위의 점(CSS px)이 진주의 몸 위인가. 영상 테두리의 빈 곳은 뺀다 */
    hit(x: number, y: number): boolean {
      if (!catRect) return false
      // 손가락으로 누르기 쉽게 조금 넉넉하게
      const pad = 10
      return x > catRect.x - pad && x < catRect.x + catRect.w + pad && y > catRect.y - pad && y < catRect.y + catRect.h + pad
    },
    /** 확인용: 영상들의 상태 */
    debug() {
      const v = (x: HTMLVideoElement | undefined) => (x ? `${x.dataset.clip} paused=${x.paused} rs=${x.readyState} t=${x.currentTime.toFixed(2)} err=${x.error?.code ?? ''}` : null)
      return { ok: renderer !== null, gl: renderer instanceof AlphaRenderer, cur: cur && [cur.key, v(cur.video)], pending: pending && [pending.key, v(pending.video)], prepared: prepared && [prepared.key, v(prepared.video)], prev: prev && v(prev.p.video) }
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
