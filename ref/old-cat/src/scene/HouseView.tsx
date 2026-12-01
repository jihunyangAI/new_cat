// 집 전체 화면 (인형의 집 단면도): 옥상 · 2층 · 1층의 방 9개가 한눈에 보이고,
// 작은 진주가 방에서 방으로, 계단으로 걸어(뛰어)다닌다. 방 이름표를 누르면 그 방으로 줌인해서 들어간다.
// - 시뮬레이션(PearlState)이 진주를 다른 방으로 보내면 지금 있는 곳에서 그리로 걸어간다.
// - 집 화면에서는 한가할 때 몇 초마다 혼자 돌아다니고, 가끔 다른 방으로 놀러 간다 (방이 바뀌면 시뮬레이션에도 반영).
// - 바닥을 터치하면 그 점으로 뛰어온다 (자고 있으면 깨어서, 삐졌으면 안 온다).
// 작은 진주 그림은 tools/build_house_sprites.py가 클립에서 뽑은 스프라이트.

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { LightSlot } from '../../shared/time'
import type { Activity, PearlState } from '../../shared/sim/pearl'
import { ROOMS, spotOf, type RoomId } from '../../shared/sim/rooms'
import { asset } from '../net/asset'
import { appBox } from '../ui/appBox'
import { getLang, t, T } from '../i18n'
import spritesJson from '../data/houseSprites.json'

interface SpriteInfo {
  frames: number
  fps: number
  w: number
  h: number
  footY: number
  centerX: number
  bodyW: number
}
type SpriteId = 'walk' | 'run' | 'sit' | 'loaf' | 'sleep' | 'groom' | 'play' | 'window' | 'eat'
const SPRITES = spritesJson as Record<SpriteId, SpriteInfo>

/** 하는 일 → 작은 진주 모습 */
const POSE: Record<Exclude<Activity, 'walk'>, SpriteId> = {
  sleep: 'sleep',
  loaf: 'loaf',
  sulk: 'loaf',
  groom: 'groom',
  sit: 'sit',
  attention: 'sit',
  beg: 'sit',
  stretch: 'sit',
  window: 'window',
  eat: 'eat',
  drink: 'eat',
  sniff: 'eat',
  play: 'play',
}

/** 집 그림 (정사각형, public/assets/house/house-<시간대>.webp) 안의 방 9칸.
 *  x0~x1, y0~y1: 방 칸, f0~f1: 바닥 띠 (진주가 걷는 높이). 1024 기준 픽셀 (tools/house_rooms 측정값) */
const RAW: Record<RoomId, [number, number, number, number, number, number]> = {
  r9: [598, 812, 85, 300, 268, 298],
  r3: [185, 405, 345, 592, 555, 588],
  r1: [420, 605, 345, 592, 552, 588],
  r6: [622, 825, 345, 592, 558, 588],
  r8: [40, 210, 625, 882, 845, 880],
  r5: [225, 405, 625, 882, 842, 880],
  r2: [420, 605, 625, 882, 842, 880],
  r7: [622, 775, 625, 882, 858, 880],
  r4: [790, 978, 625, 882, 852, 880],
}
const RECT = Object.fromEntries(
  Object.entries(RAW).map(([r, [x0, x1, y0, y1, f0, f1]]) => [r, { x: x0 / 1024, y: y0 / 1024, w: (x1 - x0) / 1024, h: (y1 - y0) / 1024, f0: f0 / 1024, f1: f1 / 1024 }]),
) as Record<RoomId, { x: number; y: number; w: number; h: number; f0: number; f1: number }>
/** 층: 0 옥상, 1 2층, 2 1층 */
const ROW: Record<RoomId, number> = { r9: 0, r3: 1, r1: 1, r6: 1, r8: 2, r5: 2, r2: 2, r7: 2, r4: 2 }

export type HouseZoom = 'all' | 'near'

interface Geo {
  /** 집 그림 한 변 (px) */
  W: number
  /** 방 한 칸의 대략 폭 (속도·크기 기준) */
  tw: number
}

function geo(zoom: HouseZoom): Geo {
  const { width: vw, height: vh } = appBox()
  const W = zoom === 'all' ? Math.max(300, Math.min(vw, vh - 170)) : Math.min(1300, Math.max(vw * 2.3, 760))
  return { W, tw: W * 0.19 }
}

function tileX(g: Geo, r: RoomId) {
  return RECT[r].x * g.W
}
function tileY(g: Geo, r: RoomId) {
  return RECT[r].y * g.W
}
/** 방 배경 좌표(비율) → 집 그림 좌표(px). 방 사진의 바닥 깊이(y 0.55~0.9)를 그림의 바닥 띠에 옮긴다 */
function pt(g: Geo, r: RoomId, x: number, y: number): [number, number] {
  const R = RECT[r]
  const fx = Math.min(0.94, Math.max(0.06, x))
  const fy = Math.min(1, Math.max(0, (y - 0.55) / 0.35))
  return [g.W * (R.x + fx * R.w), g.W * (R.f0 + fy * (R.f1 - R.f0))]
}
const FLOOR_Y = 0.86

/** 바닥으로 걸을 수 있는 범위 (배경 높이 비율) */
const WALK_Y0 = 0.62
const WALK_Y1 = 0.9

type Pt = [number, number]
/** 방 안의 한 점 (배경 좌표 비율). 확대 단계가 바뀌어도 같은 곳 */
interface Wp {
  room: RoomId
  x: number
  y: number
  /** 계단 길처럼 그림 위의 정해진 점 (1024 기준 px). 있으면 x, y 대신 */
  abs?: [number, number]
}

/** 계단 길 (그림 1024 기준, 아래층 → 위층 순서).
 *  1층 계단 방(r7): 바닥 → 층계참 → 계단 위 (천장) → 2층 복도(r6) 바닥.  2층 복도 안쪽 계단 → 옥상(r9) 바닥 */
const STAIRS: Record<string, [number, number][]> = {
  '2-1': [[700, 872], [740, 752], [690, 690], [650, 640], [690, 586]],
  '1-0': [[748, 586], [748, 500], [745, 470], [745, 296]],
}
/** 층 사이를 오갈 때 지나는 계단 점들 (from 층 → to 층) */
function stairsBetween(from: number, to: number): Wp[] {
  const out: Wp[] = []
  const step = from > to ? -1 : 1
  for (let f = from; f !== to; f += step) {
    const key = step < 0 ? `${f}-${f - 1}` : `${f + 1}-${f}`
    const pts = STAIRS[key]
    const seq = step < 0 ? pts : [...pts].reverse()
    const room: RoomId = f === 2 ? 'r7' : f === 1 ? 'r6' : 'r9'
    for (const abs of seq) out.push({ room, x: 0.5, y: FLOOR_Y, abs })
  }
  return out
}

/** a → b 걸어가는 길: 바닥으로 내려와서 → (다른 층이면 계단 칸을 따라 위아래로) → 도착할 방 바닥 → 도착 점 */
function route(a: Wp, b: Wp): Wp[] {
  if (a.room === b.room) return [a, b]
  const pts: Wp[] = [a, { room: a.room, x: a.x, y: FLOOR_Y }]
  if (ROW[a.room] !== ROW[b.room]) pts.push(...stairsBetween(ROW[a.room], ROW[b.room]))
  pts.push({ room: b.room, x: b.x, y: FLOOR_Y }, b)
  return pts
}

function along(pts: Pt[], d: number): { at: Pt; dx: number; done: boolean } {
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    const len = Math.hypot(x1 - x0, y1 - y0)
    if (d <= len) {
      const k = len ? d / len : 1
      return { at: [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k], dx: x1 - x0, done: false }
    }
    d -= len
  }
  return { at: pts[pts.length - 1], dx: 0, done: true }
}

function rand(a: number, b: number) {
  return a + Math.random() * (b - a)
}

/** 방 바닥의 아무 곳 */
function floorPoint(room: RoomId): Wp {
  return { room, x: rand(0.16, 0.84), y: rand(0.68, 0.88) }
}

/** 점에서 가장 가까운 자리 (시뮬레이션에는 자리 이름으로 저장한다) */
function nearestSpot(w: Wp): string {
  let best = ROOMS[w.room].spots[0]
  for (const s of ROOMS[w.room].spots) if (Math.hypot(s.x - w.x, s.y - w.y) < Math.hypot(best.x - w.x, best.y - w.y)) best = s
  return best.id
}

function spotWp(room: RoomId, spot: string): Wp {
  const s = spotOf(room, spot)
  return { room, x: s.x, y: s.y }
}

/** 돌아다녀도 되는 때 (자거나 먹거나 삐졌으면 가만히) */
const ROAMS: Activity[] = ['sit', 'loaf', 'groom', 'window', 'attention', 'play', 'stretch']
/** 다른 방으로 놀러 가기: 최소 간격 */
const ROOM_HOP_MS = 25_000

/** 문장 안에 넣을 방 이름 (영어는 the living room / Shaikha's room) */
export function roomInSentence(r: RoomId, lang: 'en' | 'ar' | 'ko') {
  const n = ROOMS[r].name[lang]
  if (lang !== 'en') return n
  return n.includes("'s ") ? n : `the ${n.toLowerCase()}`
}

export type HouseMove = { room: RoomId; spot: string; why: 'tap' | 'roam' }

export function HouseView({
  view,
  pearl,
  slot,
  zoomFrom,
  onPick,
  onMove,
  onClose,
}: {
  view: RoomId
  pearl: PearlState
  slot: LightSlot
  /** 방에서 나올 때: 그 방에서 줌아웃해서 시작 */
  zoomFrom: RoomId | null
  /** 방을 골랐을 때 (줌인 시작). 뒤의 방 화면을 미리 그 방으로 바꿔 둔다 */
  onPick: (r: RoomId) => void
  /** 진주가 집 화면에서 다른 방으로 갔을 때 (터치로 불렀거나 혼자 놀러 감): 시뮬레이션에도 반영. 안 가면 false */
  onMove: (m: HouseMove) => boolean
  /** 줌인이 끝나서 닫을 때 */
  onClose: () => void
}) {
  const lang = getLang()
  const [zoom, setZoom] = useState<HouseZoom>(() => (localStorage.getItem('pearl.houseZoom') === 'near' ? 'near' : 'all'))
  const g = geo(zoom)
  const gRef = useRef(g)
  gRef.current = g
  const scrollRef = useRef<HTMLDivElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const catRef = useRef<HTMLButtonElement>(null)
  const pingRef = useRef<HTMLDivElement>(null)
  const pearlRef = useRef(pearl)
  pearlRef.current = pearl
  const onMoveRef = useRef(onMove)
  onMoveRef.current = onMove
  const [leaving, setLeaving] = useState(false)
  const busy = useRef(false)

  /** 작은 진주의 움직임 (화면에만 있는 상태: 어느 방 어느 점에 있고, 어디로 가는 중인지) */
  const mv = useRef<{
    at: Wp
    path: Wp[] | null
    d: number
    run: boolean
    flip: boolean
    /** 다음에 혼자 움직일 시각 */
    nextRoam: number
    lastHop: number
    /** 시뮬레이션에서 마지막으로 본 위치 (바뀌면 그리로 간다) */
    simKey: string
    /** 걷는 중 지금 위치 (그림 1024 기준 px): 가는 도중에 다른 곳으로 부르면 여기서 출발 */
    pos: [number, number] | null
  } | null>(null)
  if (!mv.current) {
    // 걷는 중이면 출발한 곳에서 시작해서 시뮬레이션의 도착 자리로 걸어간다
    const from = pearl.activity === 'walk' && pearl.from ? pearl.from : { room: pearl.room, spot: pearl.spot }
    const at = spotWp(from.room, from.spot)
    const dest = spotWp(pearl.room, pearl.spot)
    const moving = pearl.activity === 'walk' && (from.room !== pearl.room || from.spot !== pearl.spot)
    mv.current = {
      at,
      path: moving ? route(at, dest) : null,
      d: 0,
      run: pearl.next?.activity === 'eat' || pearl.next?.activity === 'play',
      flip: false,
      nextRoam: performance.now() + rand(2000, 5000),
      lastHop: performance.now(),
      simKey: `${pearl.room}|${pearl.spot}|${pearl.since}`,
      pos: null,
    }
  }

  const walking = pearl.activity === 'walk' && pearl.from && pearl.from.room !== pearl.room

  /** 칸을 화면에 가득 차게 하는 변환 */
  const coverTransform = (r: RoomId) => {
    const el = scrollRef.current?.querySelector<HTMLElement>(`[data-testid="house-tile-${r}"]`)
    if (!el) return ''
    // 집 화면(스크롤 상자) 기준 좌표로: PC에서는 앱이 가운데 기둥이라 화면 왼쪽 끝이 0이 아니다
    const sc = scrollRef.current!
    const o = sc.getBoundingClientRect()
    const b = el.getBoundingClientRect()
    const { width: vw, height: vh } = appBox()
    const s = Math.max(vw / b.width, vh / b.height)
    const cx = b.left - o.left + b.width / 2
    const cy = b.top - o.top + b.height / 2
    return `translate(${o.width / 2 - cx * s}px, ${o.height / 2 - cy * s}px) scale(${s})`
  }

  // 처음: 진주(또는 보던 방)가 화면 가운데 오게 스크롤, 방에서 나왔으면 그 방에서 줌아웃
  useLayoutEffect(() => {
    const sc = scrollRef.current
    if (!sc) return
    const focus = zoomFrom ?? pearl.room
    sc.scrollLeft = (RECT[focus].x + RECT[focus].w / 2) * g.W - sc.clientWidth / 2
    sc.scrollTop = (RECT[focus].y + RECT[focus].h / 2) * g.W - sc.clientHeight / 2
    if (zoomFrom) {
      sc.style.transition = 'none'
      sc.style.transform = coverTransform(zoomFrom)
      sc.style.opacity = '0.4'
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          sc.style.transition = ''
          sc.style.transform = ''
          sc.style.opacity = ''
        }),
      )
    }
  }, [])

  // 확대/전체 바꿀 때 진주가 가운데 오게
  useEffect(() => {
    const sc = scrollRef.current
    if (!sc) return
    const r = RECT[mv.current!.at.room]
    sc.scrollLeft = (r.x + r.w / 2) * g.W - sc.clientWidth / 2
    sc.scrollTop = (r.y + r.h / 2) * g.W - sc.clientHeight / 2
    localStorage.setItem('pearl.houseZoom', zoom)
  }, [zoom])

  /** 작은 진주를 어느 점으로 보낸다 */
  const goTo = (to: Wp, run: boolean) => {
    const m = mv.current!
    let from = m.at
    if (m.path && m.pos) {
      // 가는 도중: 지금 있는 곳(가장 가까운 방)에서 다시 출발
      const [ax, ay] = [m.pos[0] / 1024, m.pos[1] / 1024]
      const room = (Object.keys(RECT) as RoomId[]).find((r) => ax >= RECT[r].x && ax <= RECT[r].x + RECT[r].w && ay >= RECT[r].y && ay <= RECT[r].f1 + 0.02) ?? m.path[m.path.length - 1].room
      from = { room, x: Math.min(0.94, Math.max(0.06, (ax - RECT[room].x) / RECT[room].w)), y: FLOOR_Y, abs: m.pos }
    }
    m.path = route(from, to)
    m.d = 0
    m.run = run
  }

  // 시뮬레이션이 진주를 다른 곳으로 보냈으면 (밥 먹으러, 자러 …) 지금 있는 곳에서 그리로 걸어간다
  useEffect(() => {
    const m = mv.current!
    const key = `${pearl.room}|${pearl.spot}|${pearl.since}`
    if (key === m.simKey) return
    m.simKey = key
    const destRoom = m.path ? m.path[m.path.length - 1].room : m.at.room
    if (pearl.activity === 'walk' && (pearl.room !== destRoom || !m.path)) {
      goTo(spotWp(pearl.room, pearl.spot), pearl.next?.activity === 'eat' || pearl.next?.activity === 'play')
    } else if (pearl.room !== destRoom) {
      goTo(spotWp(pearl.room, pearl.spot), false)
    }
  }, [pearl.room, pearl.spot, pearl.since])

  // 매 프레임: 길을 따라 움직이고, 가만히 있으면 가끔 혼자 돌아다닌다 (리렌더 없이)
  useEffect(() => {
    let raf = 0
    let frame = 0
    let lastFrame = 0
    let lastTs = 0
    let cur: SpriteId | null = null
    const loop = (ts: number) => {
      raf = requestAnimationFrame(loop)
      const el = catRef.current
      const g = gRef.current
      if (!el) return
      const dt = lastTs ? Math.min(0.1, (ts - lastTs) / 1000) : 0
      lastTs = ts
      const m = mv.current!
      const p = pearlRef.current
      const act: Activity = p.activity === 'walk' ? (p.next?.activity ?? 'sit') : p.activity

      // 혼자 돌아다니기: 깨어 있고 한가할 때 몇 초마다 방 안 다른 곳으로, 가끔은 옆방·다른 층으로
      if (!m.path && ts > m.nextRoam) {
        const playing = act === 'play'
        m.nextRoam = ts + (playing ? rand(1200, 2600) : rand(4000, 9000))
        if (ROAMS.includes(act)) {
          if (!playing && ts - m.lastHop > ROOM_HOP_MS && Math.random() < 0.35) {
            const rooms = (Object.keys(ROOMS) as RoomId[]).filter((r) => r !== m.at.room)
            const to = floorPoint(rooms[Math.floor(Math.random() * rooms.length)])
            if (onMoveRef.current({ room: to.room, spot: nearestSpot(to), why: 'roam' })) {
              m.lastHop = ts
              goTo(to, Math.random() < 0.4)
            }
          } else {
            goTo(floorPoint(m.at.room), playing || Math.random() < 0.25)
          }
        }
      }

      // 길 따라 가기 (속도: 칸 폭 기준, 뛰면 빠르게)
      let x: number
      let y: number
      let sprite: SpriteId
      let rate = 1
      const boost = zoom === 'all' ? 1.5 : 1.15
      let body = 0.2 * g.tw * boost
      if (m.path) {
        m.d += dt * (m.run ? 0.85 : 0.32)
        const px = m.path.map((w): Pt => (w.abs ? [(w.abs[0] / 1024) * g.W, (w.abs[1] / 1024) * g.W] : pt(g, w.room, w.x, w.y)))
        const r = along(px, m.d * g.tw)
        ;[x, y] = r.at
        m.pos = [(x / g.W) * 1024, (y / g.W) * 1024]
        if (r.dx) m.flip = r.dx < 0
        if (r.done) {
          m.at = m.path[m.path.length - 1]
          m.path = null
        }
        // 뛸 때는 달리기 그림 (우다다 클립), 걸을 때는 걷기
        sprite = m.run ? 'run' : 'walk'
        rate = m.run ? 1.4 : 1
      } else {
        ;[x, y] = pt(g, m.at.room, m.at.x, m.at.y)
        sprite = POSE[act] ?? 'sit'
        // 앉거나 누운 모습은 앞에서 본 몸 폭이라 걷는 옆모습(몸 길이)보다 작게
        body = (sprite === 'sleep' || sprite === 'loaf' || sprite === 'play' || sprite === 'eat' ? 0.17 : 0.12) * g.tw * boost
      }

      const info = SPRITES[sprite]
      if (cur !== sprite) {
        cur = sprite
        el.style.backgroundImage = `url(${asset(`/assets/house/${sprite}.webp`)})`
        frame = 0
      }
      if (ts - lastFrame > 1000 / (info.fps * rate)) {
        lastFrame = ts
        frame = (frame + 1) % info.frames
      }
      const w = body / info.bodyW
      const h = (w * info.h) / info.w
      el.style.width = `${w}px`
      el.style.height = `${h}px`
      el.style.backgroundSize = `${w * info.frames}px ${h}px`
      el.style.backgroundPosition = `${-frame * w}px 0`
      const flip = (sprite === 'walk' || sprite === 'run') && m.flip
      el.style.transform = `translate(${x - info.centerX * w}px, ${y - info.footY * h}px)${flip ? ' scaleX(-1)' : ''}`
      el.dataset.sprite = sprite
      el.dataset.room = m.path ? m.path[m.path.length - 1].room : m.at.room
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [zoom])

  /** 집 그림을 터치: 그 방 바닥의 그 점으로 진주를 부른다 */
  const onTap = (e: MouseEvent) => {
    if (busy.current || !bodyRef.current) return
    const b = bodyRef.current.getBoundingClientRect()
    const hx = e.clientX - b.left
    const hy = e.clientY - b.top
    const fx = hx / g.W
    const fy = hy / g.W
    const room = (Object.keys(ROOMS) as RoomId[]).find((r) => fx >= RECT[r].x && fx <= RECT[r].x + RECT[r].w && fy >= RECT[r].y && fy <= RECT[r].f1 + 0.01)
    if (!room) return
    const R = RECT[room]
    const x = Math.min(0.88, Math.max(0.12, (fx - R.x) / R.w))
    // 방 안 어디를 눌러도 바닥 띠의 그 근처로 (위쪽을 누르면 바닥 안쪽 끝)
    const y = Math.min(WALK_Y1, Math.max(WALK_Y0, 0.55 + Math.min(1, Math.max(0, (fy - R.f0) / (R.f1 - R.f0))) * 0.35))
    const to: Wp = { room, x, y }
    const m = mv.current!
    const curRoom = m.path ? m.path[m.path.length - 1].room : m.at.room
    // 다른 방이면 시뮬레이션에도 (자고 있으면 깨우고, 삐졌으면 안 온다)
    const ok = room === curRoom ? !['sleep', 'sulk', 'eat'].includes(pearlRef.current.activity) : onMoveRef.current({ room, spot: nearestSpot(to), why: 'tap' })
    // 터치한 곳 표시
    const ping = pingRef.current
    if (ping) {
      ping.style.transform = `translate(${hx - 14}px, ${hy - 14}px)`
      ping.classList.remove('on', 'no')
      void ping.offsetWidth
      ping.classList.add(ok ? 'on' : 'no')
    }
    if (!ok) return
    goTo(to, true)
    m.nextRoam = performance.now() + rand(6000, 10000)
  }

  const pick = (r: RoomId) => {
    if (busy.current) return
    busy.current = true
    const sc = scrollRef.current
    onPick(r)
    if (!sc || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onClose()
      return
    }
    sc.style.transform = coverTransform(r)
    setLeaving(true)
    window.setTimeout(onClose, 480)
  }

  return (
    <section class={`house slot-${slot} ${leaving ? 'leaving' : ''}`} data-testid="house-map" data-zoom={zoom}>
      <header class="house-head">
        <button type="button" aria-label={t('shelf.close')} data-testid="map-close" onClick={() => pick(view)}>
          ✕
        </button>
        <span class="house-title">
          <T k="map.title" />
        </span>
        <button
          type="button"
          class="house-zoom"
          data-testid="house-zoom"
          aria-label={zoom === 'all' ? '+' : '−'}
          onClick={() => setZoom((z) => (z === 'all' ? 'near' : 'all'))}
        >
          {zoom === 'all' ? '🔍+' : '🔍−'}
        </button>
      </header>
      <div class="house-scroll" ref={scrollRef}>
        <div
          class="house-body"
          ref={bodyRef}
          style={{ width: `${g.W}px`, height: `${g.W}px`, backgroundImage: `url(${asset(`/assets/house/house-${slot}.webp`)})` }}
          onClick={onTap}
        >
          {(Object.keys(ROOMS) as RoomId[]).map((r) => (
            <div
              key={r}
              class={`map-room house-tile ${r === view ? 'cur' : ''} ${pearl.room === r ? 'pearl' : ''}`}
              data-testid={`house-tile-${r}`}
              style={{
                left: `${tileX(g, r)}px`,
                top: `${tileY(g, r)}px`,
                width: `${RECT[r].w * g.W}px`,
                height: `${RECT[r].h * g.W}px`,
              }}
            >
              {/* 방 이름표를 누르면 그 방으로 들어간다 */}
              <button
                type="button"
                class="house-label"
                data-testid={`map-${r}`}
                aria-label={ROOMS[r].name[lang]}
                onClick={(e) => {
                  e.stopPropagation()
                  pick(r)
                }}
              >
                {ROOMS[r].icon}
                {zoom === 'near' ? ` ${ROOMS[r].name[lang]}` : ''} <b>›</b>
              </button>
            </div>
          ))}
          <div ref={pingRef} class="house-ping" aria-hidden="true" />
          <button
            type="button"
            ref={catRef}
            class="house-cat"
            data-testid="house-cat"
            aria-label={t('map.pearlHere')}
            onClick={(e) => {
              e.stopPropagation()
              const m = mv.current!
              pick(m.path ? m.path[m.path.length - 1].room : m.at.room)
            }}
          />
        </div>
      </div>
      <p class="house-hint">{t('house.tapHint')}</p>
      <p class="map-foot house-foot">
        {walking ? t('map.walking', { room: roomInSentence(pearl.room, lang) }) : t('map.where', { room: roomInSentence(pearl.room, lang) })}
      </p>
    </section>
  )
}
