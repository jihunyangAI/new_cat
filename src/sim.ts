// 진주의 생활 (화면을 모르는 순수 계산. new_plan.md 4장, 5장).
// 시각을 넣으면 "어느 방, 어느 자리, 무슨 행동"이 나온다. 방 화면과 집 화면이 같은 결과를 본다.
// 진주는 상태 값 4개(배부름, 기운, 즐거움, 깨끗함)와 바레인 시각에 따라 스스로 행동을 고른다.
// 값이 바닥나도 나쁜 일은 없다. 그 욕구를 더 자주 표현할 뿐이다.

import { WALK_Y, along, alongLegs, freeSpot, legsLength, pace, pathLength, roomDistance, route, sizeAtY, toHouse, toRoomX, toRoomY, walkLegs, type HousePt, type Place, type StairKey } from './house'
import { PICNIC, ROOMS, ROOM_IDS, type RoomId, type Spot } from './rooms'
import { between, pickWeighted, rngFrom, type Rng } from './rng'
import { bahrainClock, lightSlot, type LightSlot } from './time'

/** 가만히 하는 일. eat~toy는 돌봄과 관련된 일 */
export type StillAct = 'sit' | 'loaf' | 'sleep' | 'groom' | 'window' | 'play' | 'eat' | 'drink' | 'beg' | 'pet' | 'treat' | 'toy' | 'bath' | 'shake' | 'wake'
export type Act = StillAct | 'walk' | 'run'
export type Toy = 'feather' | 'laser' | 'ball'

/** 상태 값 (0 ~ 1, 높을수록 좋다) */
export interface Needs {
  /** 배부름 */
  food: number
  /** 기운 */
  energy: number
  /** 즐거움 (낮으면 심심하다) */
  fun: number
  /** 깨끗함 */
  clean: number
}

export interface Cat {
  /** 저장 형식 번호 */
  v: 1
  /** 지금 있는 곳. 걷는 중이면 출발한 곳 */
  place: Place
  act: Act
  /** 이 행동을 시작한 시각, 끝나는 시각 (ms) */
  since: number
  until: number
  /** 걷거나 뛰는 중일 때 */
  walk?: {
    pts: HousePt[]
    len: number
    dest: Place
    /** 도착해서 할 일과 그 길이 (ms) */
    then: StillAct
    thenFor: number
    /** 높은 자리에서 출발하면: 먼저 뛰어내릴 바닥 지점 (방 그림 안의 위치) */
    off?: { x: number; y: number }
    /** 높은 자리로 가면: 그 앞까지 걸어가서 뛰어오를 바닥 지점 */
    on?: { x: number; y: number }
    /** 다른 방으로 갈 때: 방을 가로지르는 길까지 걸어 나오는 시간과, 도착한 방에서 갈 자리로 걸어 들어가는 시간 (ms) */
    lead?: number
    tail?: number
  }
  /** since 시각의 상태 값 */
  needs: Needs
  /** 밥그릇과 물그릇에 남은 양 (0 ~ 1) */
  bowl: { food: number; water: number }
  /** 지금 갖고 노는 장난감 (act가 toy이거나 놀러 오는 중일 때) */
  toy?: Toy
  /** 쓰다듬는 대신 빗질 중 */
  brush?: boolean
  /** 목욕 중: 거품을 낸 정도와 헹군 정도 (0 ~ 1) */
  bath?: { soap: number; rinse: number }
  /** 자는 동안 쓰다듬은 횟수와 마지막으로 쓰다듬은 시각 (몇 번 이어서 쓰다듬으면 깬다) */
  nudge?: { n: number; at: number }
  /** 소풍 중: 나온 시각 */
  picnic?: { since: number }
  /** 우다다 중: 지금 달리는 것까지 쳐서 남은 구간 수와, 바로 앞에 떠난 방 */
  /** 이어 달리기 (우다다, 운동). wide: 운동이라 다른 층으로도 자주 간다 */
  zoom?: { left: number; from: RoomId; wide?: boolean; perch?: boolean }
  /** 마지막으로 빈 밥그릇 앞에서 조른 시각 */
  begAt: number
  /** 난수 상태 (다음 결정에 쓴다) */
  seed: number
}

/** 속도: 집 그림 한 변을 1로 본 거리 / 초 */
// 걷기 클립의 걸음에서 잰 값에 맞췄다 (tools/build_gait.py). 고양이는 천천히 걷는다:
// 이보다 빠르면 발이 바닥에서 미끄러져 보인다. 급할 때는 걷는 속도를 올리지 않고 뛴다
export const SPEED = { walk: 0.022, run: 0.09 }

/** 방 화면에서의 속도: 방 그림 폭을 1로 본 거리 / 초 */
/** 몸 크기가 0.2(그림 폭 대비)일 때의 값. 멀리 있어 작게 보일수록 화면에서는 느리게 간다 */
const ROOM_SPEED = { walk: 0.085, run: 0.45 }

const SEC = 1000
/** 뛰어오르거나 뛰어내리는 데 걸리는 시간 (웅크리기부터 내려서기까지) */
export const HOP_MS = 1500
const MIN = 60 * SEC
const HOUR = 60 * MIN
const DAY = 24 * HOUR

/** 시간대별 활발함 (0 졸림 ~ 1 활발) */
const ENERGY: Record<LightSlot, number> = { morning: 0.7, day: 0.35, sunset: 0.6, night: 0.85, late: 0.08 }

/** 밥 한 끼가 채우는 배부름과 그릇에서 줄어드는 양 */
const MEAL = 0.55
const MEAL_FROM_BOWL = 0.34
const EAT_MS = 20 * SEC
const TREAT_MS = 9 * SEC
const PET_MS = 6 * SEC
/** 장난감 놀이는 이만큼 하면 지친다 */
const TOY_MS = 45 * SEC
/** 욕조에서 이만큼 기다리면 스스로 나온다 */
const BATH_MS = 3 * MIN
const SHAKE_MS = 5 * SEC
/** 깨어나서 하품하고 기지개를 켜는 시간 */
const WAKE_MS = 7 * SEC
/** 자는 진주는 이만큼 이어서 쓰다듬으면 깬다 */
const NUDGES_TO_WAKE = 3

type Surface = Spot['surface'] | 'open'

function clamp01(v: number) {
  return Math.min(1, Math.max(0, v))
}

function slotAt(t: number): LightSlot {
  return lightSlot(bahrainClock(new Date(t)).minuteOfDay)
}

/** 행동별 상태 값의 변화 속도 (1ms당) */
function rates(cat: Cat): Needs {
  const asleep = cat.act === 'sleep'
  const r: Needs = {
    // 4~5시간이면 배가 꺼진다 (자는 동안은 천천히)
    food: (asleep ? -0.5 : -1) / (4.5 * HOUR),
    // 깨어 있으면 서서히 줄고 자면 찬다
    energy: asleep ? 1 / (2.5 * HOUR) : -1 / (9 * HOUR),
    // 2~3시간이면 심심해진다
    fun: asleep ? -1 / (8 * HOUR) : -1 / (2.5 * HOUR),
    // 2~3일이면 꾀죄죄해진다
    clean: -1 / (60 * HOUR),
  }
  switch (cat.act) {
    case 'eat':
      r.food = MEAL / EAT_MS
      break
    case 'treat':
      r.food = 0.12 / TREAT_MS
      r.fun = 0.1 / TREAT_MS
      break
    case 'play':
      r.fun = 1 / (4 * MIN)
      r.energy = -1 / (2 * HOUR)
      break
    case 'toy':
      r.fun = 1 / (1.5 * MIN)
      r.energy = -1 / (1.2 * HOUR)
      break
    case 'run':
      r.fun = 1 / (6 * MIN)
      r.energy = -1 / (2 * HOUR)
      break
    case 'pet':
      r.fun = 1 / (1.2 * MIN)
      if (cat.brush) r.clean = 1 / (40 * SEC)
      break
    case 'groom':
      r.clean = 1 / (3 * HOUR)
      break
    case 'bath':
      // 목욕은 싫다
      r.fun = -1 / (12 * MIN)
      break
  }
  return r
}

/** t 시각의 상태 값 (지금 하는 일이 since부터 이어졌다고 보고 계산) */
export function needsAt(cat: Cat, t: number): Needs {
  const dt = Math.max(0, Math.min(t, cat.until) - cat.since)
  const r = rates(cat)
  return {
    food: clamp01(cat.needs.food + r.food * dt),
    energy: clamp01(cat.needs.energy + r.energy * dt),
    fun: clamp01(cat.needs.fun + r.fun * dt),
    clean: clamp01(cat.needs.clean + r.clean * dt),
  }
}

/** 행동 하나의 길이 (ms) */
function duration(act: StillAct, slot: LightSlot, rng: Rng): number {
  switch (act) {
    case 'sit':
      return between(rng, 8, 25) * SEC
    case 'groom':
      return between(rng, 10, 25) * SEC
    case 'play':
      return between(rng, 8, 20) * SEC
    case 'window':
      return between(rng, 20, 90) * SEC
    case 'loaf':
      return between(rng, 25, 100) * SEC
    case 'sleep':
      // 낮잠은 졸린 시간대일수록 길다
      return slot === 'late' ? between(rng, 20, 60) * MIN : between(rng, 1, 3 + 9 * (1 - ENERGY[slot])) * MIN
    case 'eat':
      return EAT_MS
    case 'drink':
      return between(rng, 8, 12) * SEC
    case 'beg':
      return between(rng, 12, 20) * SEC
    case 'pet':
      return PET_MS
    case 'treat':
      return TREAT_MS
    case 'toy':
      return TOY_MS
    case 'bath':
      return BATH_MS
    case 'shake':
      return SHAKE_MS
    case 'wake':
      return WAKE_MS
  }
}

/** 지금 얼마나 활발한지: 시간대와 기운을 함께 본다 */
function liveliness(slot: LightSlot, needs: Needs): number {
  return ENERGY[slot] * Math.min(1, 0.25 + needs.energy * 1.5)
}

/** 그 자리에서 할 일 고르기 */
function pickAct(surface: Surface, e: number, needs: Needs, rng: Rng): StillAct {
  const sleepy = 1 - e
  const bored = needs.fun < 0.3 ? 2.2 : 1
  const dirty = needs.clean < 0.35 ? 2 : 1
  let options: [StillAct, number][]
  if (surface === 'window') {
    options = [['window', 3], ['sit', 1], ['loaf', sleepy]]
  } else if (surface === 'soft') {
    options = [['sleep', 6 * sleepy * sleepy], ['loaf', 1.5], ['groom', dirty], ['sit', 0.6]]
  } else {
    options = [['sit', 2], ['groom', 1.5 * dirty], ['loaf', 1 + sleepy], ['play', 4 * e * bored], ['sleep', 1.8 * sleepy * sleepy]]
  }
  return pickWeighted(rng, options, (o) => o[1])[0]
}

function spotPlace(room: RoomId, s: Spot): Place {
  return { room, x: s.x, y: s.y, spot: s.id }
}

function floorPlace(room: RoomId, rng: Rng): Place {
  return { room, ...freeSpot(room, { x: between(rng, 0.16, 0.84), y: between(rng, 0.68, 0.88) }) }
}

/** 밥그릇 앞 */
function bowlsPlace(): Place {
  for (const id of ROOM_IDS) {
    const s = ROOMS[id].spots.find((sp) => sp.special === 'bowls')
    if (s) return spotPlace(id, s)
  }
  return spotPlace('r1', ROOMS.r1.spots[0])
}

/** 방 화면에서 그 자리에 있을 때의 몸 크기 (그림 폭 대비) */
function placeSize(p: Place): number {
  return ROOMS[p.room].spots.find((s) => s.id === p.spot)?.size ?? sizeAtY(p.y)
}

function surfaceOf(p: Place): Surface {
  return ROOMS[p.room].spots.find((s) => s.id === p.spot)?.surface ?? 'open'
}

function otherRoom(from: RoomId, rng: Rng): RoomId {
  // 같은 층을 더 자주 간다 (층을 자주 오가면 계단에서 보내는 시간이 너무 길다)
  return pickWeighted(rng, ROOM_IDS.filter((r) => r !== from), (r) => (ROOMS[r].row === ROOMS[from].row ? 6 : r === 'r9' ? 3 : 1))
}

/** 다음에 갈 곳 고르기: 졸리면 푹신한 자리를 더 좋아한다 */
function pickDest(from: Place, room: RoomId, e: number, slot: LightSlot, rng: Rng): Place {
  const sleepy = 1 - e
  // 같은 방이면 한두 걸음 거리의 자리는 뺀다 (걷는 시늉만 하고 끝나서 어색하다)
  const far = (p: { x: number; y: number }) => room !== from.room || roomDistance(from, p) > 0.28
  const spots: (Spot | null)[] = ROOMS[room].spots.filter((s) => !s.special && (room !== from.room || s.id !== from.spot) && far(s))
  // null = 바닥 아무 곳
  spots.push(null)
  const choice = pickWeighted(rng, spots, (s) => {
    if (s === null) return 1.5
    if (s.surface === 'soft') return 1 + 3 * sleepy
    if (s.surface === 'window') return slot === 'late' ? 0.3 : 1.2
    return 1
  })
  if (choice) return spotPlace(room, choice)
  let place = floorPlace(room, rng)
  for (let i = 0; i < 6 && !far(place); i++) place = floorPlace(room, rng)
  return place
}

/** 방 안의 길을 f만큼 간 곳 (방 화면에 보이는 자리와 같다) */
function onLegs(room: RoomId, a: { x: number; y: number }, b: { x: number; y: number }, f: number): Place {
  const p = alongLegs(walkLegs(a, b, room), pace(f))
  return { room, x: p.x, y: p.y }
}

/** 지금 서 있는 곳 (걷는 중이면 길 위의 그 자리) */
function herePlace(cat: Cat, now: number): Place {
  if (!cat.walk) return cat.place
  // 뛰어내리기 전이면 아직 그 자리에, 뛰어오르는 중이면 이미 도착한 것으로 본다
  const ph = walkPhase(cat, now)
  if (ph.phase === 'off') return cat.place
  if (ph.phase === 'on') return cat.walk.dest
  // 방을 가로지르는 길과 자리 사이를 걷는 중이면 그 사이의 한 점
  if (ph.phase === 'lead') {
    const a = cat.walk.off ?? cat.place
    return onLegs(cat.place.room, a, { x: cat.place.x, y: WALK_Y }, ph.f)
  }
  if (ph.phase === 'tail') {
    const b = cat.walk.on ?? cat.walk.dest
    return onLegs(cat.walk.dest.room, { x: cat.walk.dest.x, y: WALK_Y }, b, ph.f)
  }
  if (cat.place.room === cat.walk.dest.room) return onLegs(cat.place.room, cat.walk.off ?? cat.place, cat.walk.on ?? cat.walk.dest, ph.f)
  const w = whereNow(cat, now)
  return { room: w.room, x: Math.min(0.94, Math.max(0.06, toRoomX(w.room, w.u))), y: toRoomY(w.room, w.v) }
}

/** t 시각에 지금 하던 일을 그만두고 새로 시작하는 바탕 */
function fresh(cat: Cat, t: number, seed = cat.seed): Cat {
  return { v: 1, place: herePlace(cat, t), act: 'sit', since: t, until: t, needs: needsAt(cat, t), bowl: cat.bowl, begAt: cat.begAt, seed, picnic: cat.picnic }
}

/** base의 자리에서 한 가지 일을 한다 */
function doing(base: Cat, act: StillAct, ms: number): Cat {
  return { ...base, act, until: base.since + ms }
}

/** base의 자리에서 dest로 가서 then을 한다 */
/** 그 자리가 높은 자리면 그 앞의 바닥 지점 */
function baseOf(p: Place): { x: number; y: number } | undefined {
  const b = ROOMS[p.room].spots.find((s) => s.id === p.spot)?.base
  return b ? { x: b[0], y: b[1] } : undefined
}

/** 우다다에서 다음에 달려갈 곳: 주로 같은 층의 다른 방. 방금 떠난 방으로는 되도록 되돌아가지 않는다.
 *  방을 가로지르는 길 위에서 멈추므로 다음 구간으로 바로 이어 달린다 */
function zoomDest(here: Place, from: RoomId | null, wide: boolean, rng: Rng): Place {
  // 풀밭: 화면에 보이는 풀밭 전체를 가로세로로 내달린다. 길게 가로지르기도 하고 짧게 방향을 틀기도 한다
  if (here.room === PICNIC) {
    const [lo, hi] = picnicSpan
    const span = hi - lo
    const far = rng() < 0.65
    let x = between(rng, lo, hi)
    const want = far ? span * 0.45 : span * 0.15
    if (Math.abs(x - here.x) < want) {
      const right = here.x + want <= hi && (here.x - want < lo || rng() < 0.5)
      x = right ? between(rng, here.x + want, hi) : between(rng, lo, here.x - want)
    }
    return { room: PICNIC, x: Math.min(hi, Math.max(lo, x)), y: between(rng, 0.67, 0.93) }
  }
  // 같은 방의 가구(소파, 의자, 침대, 창턱)로 뛰어오르기도 한다
  const perch = (room: RoomId) => ROOMS[room].spots.filter((s) => s.base && !s.special && s.id !== here.spot)
  if (rng() < 0.3) {
    const ps = perch(here.room)
    if (ps.length) return spotPlace(here.room, pickWeighted(rng, ps, () => 1))
  }
  const others = ROOM_IDS.filter((r) => r !== here.room)
  const level = others.filter((r) => ROOMS[r].row === ROOMS[here.room].row)
  const pool = level.length === 0 || rng() < (wide ? 0.45 : 0.1) ? others : level
  const fresh = pool.filter((r) => r !== from)
  const room = pickWeighted(rng, fresh.length ? fresh : pool, () => 1)
  // 다른 방으로 달려가서 그 방의 가구 위로 뛰어오르기
  const ps = perch(room)
  if (ps.length && rng() < 0.4) return spotPlace(room, pickWeighted(rng, ps, () => 1))
  return { room, x: between(rng, 0.25, 0.75), y: WALK_Y }
}

/** 풀밭에서 진주가 다닐 수 있는 가로 범위 (방 그림 폭 기준). 넓은 화면에서는 가운데 9:16 밖의 풀밭까지 보인다 */
let picnicSpan: [number, number] = [0.1, 0.9]
export function setPicnicSpan(lo: number, hi: number) {
  picnicSpan = [Math.min(0.1, lo), Math.max(0.9, hi)]
}
export function getPicnicSpan(): [number, number] {
  return picnicSpan
}

/** 우다다 중 잠깐 멈춰 숨을 고르는 시간: 가구 위에 올라섰을 때, 풀밭에서는 가끔 */
function zoomPause(dest: Place, rng: Rng): number {
  if (baseOf(dest)) return between(rng, 1.5, 3.5) * SEC
  if (dest.room === PICNIC && rng() < 0.3) return between(rng, 1, 2.5) * SEC
  return 0
}

/** 우다다 한 구간. left: 이 구간까지 쳐서 남은 구간 수. 마지막에는 앉아서 숨을 고른다 */
function zooming(base: Cat, left: number, from: RoomId | null, rng: Rng, wide = false): Cat {
  const dest = zoomDest(base.place, from, wide, rng)
  return { ...going(base, dest, true, 'sit', between(rng, 12, 25) * SEC), zoom: { left, from: base.place.room, wide } }
}

function going(base: Cat, dest: Place, run: boolean, then: StillAct, thenFor: number): Cat {
  const pts = route(base.place, dest, run)
  const len = pathLength(pts)
  const sameRoom = dest.room === base.place.room
  if (sameRoom ? roomDistance(base.place, dest) < 0.03 : len < 0.004) return doing({ ...base, place: dest }, then, thenFor)
  // 높은 자리(침대, 소파, 창턱)는 걸어서 오르내리지 않는다: 그 앞 바닥까지 걸어가서 뛰어오르고, 내려올 때는 먼저 뛰어내린다
  const off = baseOf(base.place)
  const on = baseOf(dest)
  const a = off ?? base.place
  const b = on ?? dest
  const sizeA = off ? sizeAtY(off.y) : placeSize(base.place)
  const sizeB = on ? sizeAtY(on.y) : placeSize(dest)
  const roomSpeed = run ? ROOM_SPEED.run : ROOM_SPEED.walk
  /** 방 화면에서 그 거리를 걷는 데 걸리는 시간 (ms). 몸이 작게 보이는 먼 곳에서는 화면에서 느리게 간다 */
  const roomMs = (dist: number, size: number) => (dist / (roomSpeed * (size / 0.2))) * SEC
  let lead = 0
  let tail = 0
  let ms: number
  if (sameRoom) {
    // 같은 방 안에서는 방 화면에 보이는 거리로 걷는 시간을 정한다.
    // (집 그림에서는 방 하나가 작아서, 그 거리로 계산하면 방 화면에서 미끄러지듯 순식간에 옮겨 간다)
    ms = Math.max(1600, roomMs(legsLength(walkLegs(a, b, dest.room)), (sizeA + sizeB) / 2))
  } else {
    // 다른 방으로 갈 때: 먼저 방을 가로지르는 길(바닥 앞쪽)까지 똑바로 걸어 나오고,
    // 도착한 방에서는 갈 자리 앞까지 옆으로 간 다음 똑바로 걸어 들어간다
    // (방을 가로지르는 길은 자리의 가로 위치에서 시작하고 끝난다)
    const laneA = { x: base.place.x, y: WALK_Y }
    const laneB = { x: dest.x, y: WALK_Y }
    if (roomDistance(a, laneA) > 0.03) lead = roomMs(legsLength(walkLegs(a, laneA, base.place.room)), (sizeA + sizeAtY(WALK_Y)) / 2)
    if (roomDistance(laneB, b) > 0.03) tail = roomMs(legsLength(walkLegs(laneB, b, dest.room)), (sizeB + sizeAtY(WALK_Y)) / 2)
    // 집 그림의 길에서 처음과 끝의 짧은 구간(자리 ↔ 바닥)은 위의 시간에 들어 있다
    const mid = pts.length >= 4 ? pathLength(pts.slice(1, -1)) : len
    ms = (mid / (run ? SPEED.run : SPEED.walk)) * SEC
  }
  return {
    ...base,
    act: run ? 'run' : 'walk',
    until: base.since + ms + lead + tail + (off ? HOP_MS : 0) + (on ? HOP_MS : 0),
    walk: { pts, len, dest, then, thenFor, off, on, lead, tail },
  }
}

export type WalkPhaseName = 'off' | 'lead' | 'walk' | 'tail' | 'on'

/** 걷는 중의 단계:
 *  off 높은 자리에서 뛰어내리는 중 → lead 방을 가로지르는 길까지 걸어 나오는 중 → walk 가는 중
 *  → tail 갈 자리로 걸어 들어가는 중 → on 높은 자리로 뛰어오르는 중.
 *  f: 그 단계의 진행 (0 ~ 1) */
export function walkPhase(cat: Cat, now: number): { phase: WalkPhaseName; f: number } {
  const w = cat.walk
  const offMs = w?.off ? HOP_MS : 0
  const onMs = w?.on ? HOP_MS : 0
  const lead = w?.lead ?? 0
  const tail = w?.tail ?? 0
  const t = now - cat.since
  const total = cat.until - cat.since
  const part = (from: number, len: number) => Math.min(1, Math.max(0, (t - from) / Math.max(1, len)))
  if (t < offMs) return { phase: 'off', f: part(0, offMs) }
  if (t < offMs + lead) return { phase: 'lead', f: part(offMs, lead) }
  const travelEnd = total - onMs - tail
  if (t < travelEnd || (!tail && !onMs)) return { phase: 'walk', f: part(offMs + lead, travelEnd - offMs - lead) }
  if (t < total - onMs || !onMs) return { phase: 'tail', f: part(travelEnd, tail) }
  return { phase: 'on', f: part(total - onMs, onMs) }
}

/** 행동 하나가 끝난 시각 t에 다음 행동을 정한다 */
function next(cat: Cat, t: number): Cat {
  const rng = rngFrom(cat.seed)
  const seed = Math.floor(rng() * 0xffffffff)
  const slot = slotAt(t)
  const needs = needsAt(cat, t)

  // 도착: 도착한 자리에서 정해 둔 일을 한다
  if (cat.walk) {
    const here: Cat = { v: 1, place: cat.walk.dest, act: 'sit', since: t, until: t, needs, bowl: cat.bowl, toy: cat.toy, begAt: cat.begAt, seed, picnic: cat.picnic }
    // 우다다: 쉬지 않고 다음 방으로 (지치면 그만둔다)
    if (cat.zoom && cat.zoom.left > 1 && needs.energy > 0.12) {
      // 가구 위에 올라섰으면 잠깐 서서 둘러본 뒤 뛰어내려 다시 달린다
      const pause = zoomPause(cat.walk.dest, rng)
      if (pause) return { ...doing(here, 'sit', pause), zoom: { ...cat.zoom, left: cat.zoom.left - 1, perch: true } }
      return zooming(here, cat.zoom.left - 1, cat.zoom.from, rng, cat.zoom.wide)
    }
    let then = cat.walk.then
    let ms = cat.walk.thenFor
    if (then === 'eat') {
      if (cat.bowl.food > 0.05) {
        here.bowl = { ...cat.bowl, food: Math.max(0, cat.bowl.food - MEAL_FROM_BOWL) }
      } else {
        // 그릇이 비었다: 조른다
        then = 'beg'
        ms = duration('beg', slot, rng)
        here.begAt = t
      }
    } else if (then === 'bath') {
      here.bath = { soap: 0, rinse: 0 }
    } else if (then === 'drink') {
      if (cat.bowl.water > 0.05) here.bowl = { ...cat.bowl, water: Math.max(0, cat.bowl.water - 0.2) }
      else then = 'sit'
    }
    return doing(here, then, ms)
  }

  const base = fresh(cat, t, seed)
  // 우다다 중 잠깐 멈췄다: 다시 달린다
  if (cat.zoom?.perch && cat.act === 'sit') {
    if (needs.energy > 0.12) return zooming(base, cat.zoom.left, cat.zoom.from, rng, cat.zoom.wide)
    return doing(base, 'sit', between(rng, 12, 25) * SEC)
  }
  const e = liveliness(slot, needs)
  if (cat.picnic) return picnicNext(base, cat, t, rng)
  const hungry = needs.food < 0.3

  if (cat.act === 'sleep') {
    // 아주 배가 고프고 밥이 있으면 일어나서 먹는다. 아니면 졸린 동안은 대개 그대로 더 잔다
    const starving = needs.food < 0.12 && cat.bowl.food > 0.05
    const rested = needs.energy > 0.97 && slot !== 'late'
    if (!starving && !rested && rng() < 0.9 * (1 - ENERGY[slot])) return doing(base, 'sleep', duration('sleep', slot, rng))
  }

  // 깨워서 일어났다: 한동안은 깨어서 앉아 있는다 (깨우자마자 도로 자면 깨운 보람이 없다)
  if (cat.act === 'wake') return doing(base, 'sit', between(rng, 15, 25) * SEC)
  // 욕조에서 한참 기다렸다: 스스로 나온다
  if (cat.act === 'bath') return leaveBath(cat, t, seed)
  // 몸을 털고 나면 한동안 그루밍
  if (cat.act === 'shake') return doing(base, 'groom', between(rng, 40, 70) * SEC)

  // 놀다 지쳤다
  if (cat.act === 'toy') return doing(base, rng() < 0.5 ? 'loaf' : 'groom', duration('loaf', slot, rng) / 3)

  // 밥을 먹고 나면 세수
  if (cat.act === 'eat' || cat.act === 'treat') return doing(base, 'groom', duration('groom', slot, rng))

  if (hungry) {
    if (cat.bowl.food > 0.05) return going(base, bowlsPlace(), needs.food < 0.15, 'eat', EAT_MS)
    // 그릇이 비었으면 가끔 그릇 앞에 가서 조른다 (늦은 밤에는 참는다)
    if (slot !== 'late' && t - cat.begAt > 10 * MIN && rng() < 0.6) return going(base, bowlsPlace(), false, 'eat', EAT_MS)
  }
  if (cat.bowl.water > 0.05 && rng() < 0.05) return going(base, bowlsPlace(), false, 'drink', duration('drink', slot, rng))

  const what = pickWeighted(rng, ['stay', 'spot', 'room', 'zoom'] as const, (w) => {
    if (w === 'stay') return 3.2
    if (w === 'spot') return 2.5
    if (w === 'room') return 1 + 0.5 * e
    // 우다다: 저녁과 아침에는 한 시간에 두세 번, 낮에는 한 번쯤, 늦은 밤에는 하지 않는다
    return slot === 'late' ? 0 : 0.1 + 0.2 * e
  })
  if (what === 'stay') {
    let act = pickAct(surfaceOf(base.place), e, needs, rng)
    // 같은 일을 연달아 하지 않는다 (자는 것은 예외)
    if (act === cat.act && act !== 'sleep') act = act === 'sit' ? 'groom' : 'sit'
    return doing(base, act, duration(act, slot, rng))
  }
  // 우다다: 방 3~5개를 이어서 달린다
  if (what === 'zoom') return zooming(base, 3 + Math.floor(rng() * 3), null, rng)
  const dest = pickDest(base.place, what === 'room' ? otherRoom(base.place.room, rng) : base.place.room, e, slot, rng)
  const run = what === 'spot' && rng() < 0.15
  const then = pickAct(surfaceOf(dest), e, needs, rng)
  return going(base, dest, run, then, duration(then, slot, rng))
}

// ---- 소풍 (new_plan.md 5.2): 풀밭에서 풀 냄새를 맡고, 나비를 쫓고, 돗자리에서 존다. 돌아오면 즐거움이 가득 찬다 ----

/** 풀밭에서 혼자 오래 있으면 집으로 돌아온다 */
const PICNIC_MAX = 2 * HOUR
const PICNIC_SPEED_RUN = 0.35

/** 소풍 가기 */
export function startPicnic(cat: Cat, now: number): Cat {
  cat = advance(cat, now)
  if (cat.picnic) return cat
  const base = fresh(cat, now)
  return doing({ ...base, place: { room: PICNIC, x: 0.5, y: 0.8 }, picnic: { since: now } }, 'sit', 7 * SEC)
}

/** 집으로 돌아오기: 진주 방 바닥으로 */
export function endPicnic(cat: Cat, now: number): Cat {
  if (!cat.picnic) return cat
  const base = fresh(cat, now)
  return doing({ ...base, place: { room: 'r1', x: 0.5, y: 0.8 }, picnic: undefined, needs: { ...base.needs, fun: 1 } }, 'sit', 15 * SEC)
}

/** 풀밭에서 다음에 할 일 */
function picnicNext(base: Cat, cat: Cat, t: number, rng: Rng): Cat {
  if (t - cat.picnic!.since > PICNIC_MAX) return endPicnic(cat, t)
  const soft = (p: Place) => surfaceOf(p) === 'soft'
  const act = (p: Place): StillAct =>
    soft(p)
      ? pickWeighted(rng, [['loaf', 2], ['sleep', 1.6], ['sit', 1.2], ['groom', 1.4]] as [StillAct, number][], (o) => o[1])[0]
      : pickWeighted(rng, [['sit', 3.6], ['play', 4], ['groom', 0.6], ['loaf', 0.5]] as [StillAct, number][], (o) => o[1])[0]
  const ms = (a: StillAct) => (a === 'sleep' ? between(rng, 40, 90) : a === 'loaf' ? between(rng, 20, 45) : between(rng, 10, 22)) * SEC
  // 도착해서 둘러본 뒤에는 먼저 나비를 쫓는다
  if (t - cat.picnic!.since < 12 * SEC) return doing(base, 'play', ms('play'))
  // 가끔은 신이 나서 풀밭을 이리저리 뛰어다닌다
  if (cat.act !== 'sleep' && base.needs.energy > 0.25 && rng() < 0.18) return zooming(base, 3 + Math.floor(rng() * 3), null, rng)
  if (cat.act !== 'sleep' && rng() < 0.35) {
    let a = act(base.place)
    if (a === cat.act) a = a === 'sit' ? (soft(base.place) ? 'groom' : 'play') : 'sit'
    return doing(base, a, ms(a))
  }
  const spots = ROOMS[PICNIC].spots.filter((s) => s.id !== base.place.spot && roomDistance(base.place, s) > 0.15)
  const dest = spotPlace(PICNIC, pickWeighted(rng, spots, (s) => (s.surface === 'soft' ? 0.8 : 1.2)))
  const then = act(dest)
  return going(base, dest, rng() < PICNIC_SPEED_RUN, then, ms(then))
}

/** 확인용: 지금 바로 우다다를 시작한다 */
export function startZoom(cat: Cat, now: number): Cat {
  const rng = rngFrom(cat.seed)
  const seed = Math.floor(rng() * 0xffffffff)
  return zooming(fresh(advance(cat, now), now, seed), 5, null, rng)
}

/** 운동 (돌봄 버튼): 집 안 곳곳을 층을 오가며 이어 달린다. 소풍 중이면 풀밭을 이리저리 달린다 */
export function exercise(cat: Cat, now: number): { cat: Cat; reply: Reply } {
  cat = advance(cat, now)
  if (cat.act === 'sleep') return { cat: wake(cat, now), reply: 'woke' }
  if (eating(cat) || bathing(cat)) return { cat, reply: 'busy' }
  if (needsAt(cat, now).energy < 0.12) return { cat, reply: 'tired' }
  if (cat.zoom) return { cat, reply: 'ok' }
  const rng = rngFrom(cat.seed)
  const seed = Math.floor(rng() * 0xffffffff)
  return { cat: zooming(fresh(cat, now, seed), 6 + Math.floor(rng() * 3), null, rng, true), reply: 'ok' }
}

/** 욕조에서 나온다: 몸을 턴다. 거품을 낸 만큼은 깨끗해진다 */
function leaveBath(cat: Cat, t: number, seed: number): Cat {
  const base = fresh(cat, t, seed)
  const gain = (cat.bath?.soap ?? 0) * 0.3
  return doing({ ...base, needs: { ...base.needs, clean: clamp01(base.needs.clean + gain) } }, 'shake', SHAKE_MS)
}

/** 처음 시작: 진주 방 침대에서 */
export function initCat(now: number, seed: number): Cat {
  const bed = ROOMS.r1.spots[0]
  const slot = slotAt(now)
  const rng = rngFrom(seed)
  const needs: Needs = { food: 0.7, energy: 0.8, fun: 0.6, clean: 0.9 }
  const act = pickAct('soft', liveliness(slot, needs), needs, rng)
  const first = Math.min(duration(act, slot, rng), 20 * SEC)
  return {
    v: 1,
    place: spotPlace('r1', bed),
    act,
    since: now,
    until: now + first,
    needs,
    bowl: { food: 0.6, water: 0.8 },
    begAt: 0,
    seed: Math.floor(rng() * 0xffffffff),
  }
}

/** now까지 시간을 흘려보낸다. 꺼 둔 시간이 길면 최근 하루치만 계산한다 */
export function advance(cat: Cat, now: number): Cat {
  if (now - cat.until > DAY) {
    // 오래 비웠다: 배고프고 심심하지만 멀쩡하다
    const days = (now - cat.until) / DAY
    const from = now - DAY
    cat = {
      v: 1,
      place: cat.picnic ? { room: 'r1', x: 0.5, y: 0.8 } : (cat.walk?.dest ?? cat.place),
      act: 'sit',
      since: from,
      until: from,
      needs: { food: 0.2, energy: 0.8, fun: 0.25, clean: clamp01(cat.needs.clean - days * 0.4) },
      bowl: { food: 0, water: 0 },
      begAt: 0,
      seed: cat.seed,
    }
  }
  while (now >= cat.until) cat = next(cat, cat.until)
  return cat
}

export interface Where {
  /** 집 그림 위의 위치 */
  u: number
  v: number
  /** 지금 있는 방 */
  room: RoomId
  act: Act
  /** 걷는 방향: 왼쪽으로 가면 true */
  left: boolean
  /** 벽이나 바닥 속을 지나는 중 (계단으로 층을 넘어갈 때). 집 화면에서 잠깐 안 보인다 */
  hidden: boolean
  /** 계단을 오르는 중(-1), 내려오는 중(1), 계단이 아님(0). 계단은 화면 안쪽으로 올라가므로 오를 때는 뒷모습이 보인다 */
  climb: -1 | 0 | 1
  /** 그 계단의 어디쯤인지 (0 아래 ~ 1 위) */
  stairF: number
  /** 계단에서 몸의 기울기 (house.ts slopeOf). 0이면 앞뒤 모습으로 다니는 계단 */
  slope: number
  /** 지금 지나는 계단 (계단이 아니면 null) */
  stair: StairKey | null
  /** 높은 자리로 뛰어오르거나 뛰어내리는 중 */
  hop: boolean
  /** 집 화면에서의 크기 (1 = 그대로). 안쪽에 있는 높은 자리에서는 작게 보인다 */
  far: number
}

/** 높은 자리가 집 그림에서 어디인지 */
function houseSpot(p: Place): { u: number; v: number; far: number } | null {
  const s = ROOMS[p.room].spots.find((sp) => sp.id === p.spot)
  return s?.house ? { u: s.house[0] / 1024, v: s.house[1] / 1024, far: Math.min(1, Math.max(0.6, s.size / 0.16)) } : null
}

/** 지금 이 순간 어디에 있는지 (걷는 중이면 길 위의 한 점) */
export function whereNow(cat: Cat, now: number): Where {
  if (cat.walk) {
    // 뛰어내리고 뛰어오르는 동안에는 길의 처음과 끝에 머문다
    const ph = walkPhase(cat, now)
    const pts = cat.walk.pts
    // 다른 방으로 가는 길은 [자리, 바닥, …, 바닥, 자리]다. 가는 동안(walk)에는 바닥에서 바닥까지를 가고,
    // 걸어 나올 때(lead)와 걸어 들어갈 때(tail)에 양 끝의 짧은 구간을 간다
    const ends = pts.length >= 4
    const mid = ends ? pts.slice(1, -1) : pts
    let p
    if (ph.phase === 'off') p = along(pts, 0)
    else if (ph.phase === 'on') p = along(pts, cat.walk.len)
    else if (ph.phase === 'lead' && ends) p = along(pts.slice(0, 2), pathLength(pts.slice(0, 2)) * ph.f)
    else if (ph.phase === 'tail' && ends) p = along(pts.slice(-2), pathLength(pts.slice(-2)) * ph.f)
    else p = along(mid, pathLength(mid) * (ph.phase === 'walk' ? ph.f : ph.phase === 'lead' ? 0 : 1))
    const hop = ph.phase === 'off' || ph.phase === 'on'
    // 뛰어오르고 뛰어내리는 동안: 바닥과 높은 자리 사이를 포물선으로
    const high = hop ? houseSpot(ph.phase === 'off' ? cat.place : cat.walk.dest) : null
    if (high) {
      const k = Math.min(1, Math.max(0, (ph.f - 0.3) / 0.4))
      const up = ph.phase === 'off' ? 1 - k : k
      return { u: p.u + (high.u - p.u) * up, v: p.v + (high.v - p.v) * up - 0.012 * Math.sin(Math.PI * k), room: p.room, act: cat.act, left: false, hidden: false, climb: ph.phase === 'off' ? 1 : -1, stair: null, stairF: 0, slope: 0, hop, far: 1 + (high.far - 1) * up }
    }
    return { u: p.u, v: p.v, far: 1, room: cat.picnic ? PICNIC : p.room, act: cat.act, left: p.du < 0, hidden: p.hidden, climb: p.climb, stair: p.stair, stairF: p.stairF, slope: p.slope, hop }
  }
  const p = houseSpot(cat.place) ?? { ...toHouse(cat.place.room, cat.place.x, cat.place.y), far: 1 }
  return { u: p.u, v: p.v, far: p.far, room: cat.place.room, act: cat.act, left: false, hidden: false, climb: 0, stair: null, stairF: 0, slope: 0, hop: false }
}

// ---- 플레이어가 하는 일 (new_plan.md 5장). 모두 now까지 시간을 흘려보낸 뒤 적용한다 ----

/** woke: 자고 있어서 그 일은 하지 않았지만, 깨어났다 */
export type Reply = 'ok' | 'asleep' | 'woke' | 'tired' | 'busy' | 'no'

/** 자는 진주를 깨운다: 하품하고 기지개를 켠다 */
function wake(cat: Cat, now: number): Cat {
  return doing(fresh(cat, now), 'wake', WAKE_MS)
}

/** 방의 앞쪽 바닥 가운데 (간식, 놀이를 하러 오는 자리) */
function frontOf(room: RoomId): Place {
  return { room, x: 0.5, y: 0.8 }
}

/** 지금 밥이나 간식을 먹는 중이거나 먹으러 가는 중인가 */
function eating(cat: Cat): boolean {
  const a = cat.walk?.then ?? cat.act
  return a === 'eat' || a === 'treat' || a === 'drink'
}

/** 목욕 중이거나 목욕하러 가는 중인가 */
export function bathing(cat: Cat): boolean {
  const a = cat.walk?.then ?? cat.act
  return a === 'bath' || a === 'shake'
}

/** 밥 주기: 그릇을 채운다. 깨어 있고 배가 덜 찼으면 바로 먹으러 온다 */
export function feed(cat: Cat, now: number): Cat {
  cat = advance(cat, now)
  cat = { ...cat, bowl: { ...cat.bowl, food: 1 } }
  if (cat.act === 'sleep' || eating(cat) || bathing(cat) || needsAt(cat, now).food > 0.85) return cat
  return going(fresh(cat, now), bowlsPlace(), true, 'eat', EAT_MS)
}

/** 물 주기: 그릇을 채운다. 깨어 있으면 와서 마신다 */
export function giveWater(cat: Cat, now: number): Cat {
  cat = advance(cat, now)
  cat = { ...cat, bowl: { ...cat.bowl, water: 1 } }
  if (cat.act === 'sleep' || eating(cat) || bathing(cat)) return cat
  return going(fresh(cat, now), bowlsPlace(), false, 'drink', 10 * SEC)
}

/** 간식: 자다가도 일어나서 그 방 앞쪽으로 뛰어온다 */
export function giveTreat(cat: Cat, now: number, room: RoomId): Cat {
  cat = advance(cat, now)
  if (cat.act === 'treat' || cat.walk?.then === 'treat') return cat
  return going(fresh(cat, now), frontOf(room), true, 'treat', TREAT_MS)
}

/** 쓰다듬기 (brush면 빗질). 가만히 있을 때만 된다. 자고 있으면 깨우지 않는다 */
export function pet(cat: Cat, now: number, brush: boolean): { cat: Cat; reply: Reply } {
  cat = advance(cat, now)
  if (cat.walk) return { cat, reply: 'busy' }
  if (cat.act === 'sleep') {
    // 한두 번 쓰다듬으면 골골거리며 계속 잔다. 이어서 여러 번 쓰다듬으면 깬다
    const n = cat.nudge && now - cat.nudge.at < 10 * SEC ? cat.nudge.n + 1 : 1
    if (n >= NUDGES_TO_WAKE) return { cat: wake(cat, now), reply: 'woke' }
    return { cat: { ...cat, nudge: { n, at: now } }, reply: 'asleep' }
  }
  if (eating(cat) || bathing(cat)) return { cat, reply: 'busy' }
  // 이미 쓰다듬는 중이면 조금 더 이어진다
  if (cat.act === 'pet' && !!cat.brush === brush) return { cat: { ...cat, until: now + PET_MS }, reply: 'ok' }
  return { cat: { ...doing(fresh(cat, now), 'pet', PET_MS), brush }, reply: 'ok' }
}

/** 장난감 놀이 시작: 그 방 앞쪽으로 와서 논다 */
export function startToy(cat: Cat, now: number, room: RoomId, toy: Toy): { cat: Cat; reply: Reply } {
  cat = advance(cat, now)
  // 자고 있으면 먼저 깨운다 (놀이는 깬 뒤에 다시 시작한다)
  if (cat.act === 'sleep') return { cat: wake(cat, now), reply: 'woke' }
  if (bathing(cat)) return { cat, reply: 'busy' }
  if (needsAt(cat, now).energy < 0.12) return { cat, reply: 'tired' }
  return { cat: { ...going(fresh(cat, now), frontOf(room), true, 'toy', TOY_MS), toy }, reply: 'ok' }
}

/** 장난감 놀이 끝 */
export function stopToy(cat: Cat, now: number): Cat {
  cat = advance(cat, now)
  if (cat.act !== 'toy' && cat.walk?.then !== 'toy') return cat
  return doing(fresh(cat, now), 'sit', 6 * SEC)
}

/** 부르기: 그 자리로 걸어온다. 자거나 먹는 중이면 안 오고, 가끔은 그냥 안 온다 */
export function call(cat: Cat, now: number, place: Place): { cat: Cat; reply: Reply } {
  cat = advance(cat, now)
  // 자고 있으면 부르는 소리에 깬다 (오지는 않는다. 깬 뒤에 다시 부르면 온다)
  if (cat.act === 'sleep') return { cat: wake(cat, now), reply: 'woke' }
  if (eating(cat) || cat.act === 'toy' || bathing(cat)) return { cat, reply: 'busy' }
  const rng = rngFrom(cat.seed)
  const seed = Math.floor(rng() * 0xffffffff)
  if (rng() < 0.2) return { cat: { ...cat, seed }, reply: 'no' }
  const base = fresh(cat, now, seed)
  const far = place.room !== base.place.room
  return { cat: going(base, { ...place, ...freeSpot(place.room, place) }, far && rng() < 0.5, 'sit', between(rng, 10, 20) * SEC), reply: 'ok' }
}

// ---- 목욕 (new_plan.md 5.1) ----
// 순서: 욕조로 간다 → 문질러서 거품 (soap) → 샤워기로 헹굼 (rinse) → 몸 털기 → 한동안 그루밍.
// 진주는 싫어하는 티를 내지만 끝나면 깨끗함이 가득 찬다. 한참 내버려 두면 스스로 나온다.

/** 목욕하는 자리: 욕조가 있는 방이 있으면 거기, 없으면 null */
export function tubPlace(): Place | null {
  for (const id of ROOM_IDS) {
    const s = ROOMS[id].spots.find((sp) => sp.special === 'tub')
    if (s) return spotPlace(id, s)
  }
  return null
}

/** 목욕 시작: 욕조로 걸어간다. at을 주면 그 자리에서 한다 (욕실 그림이 없을 때의 확인용) */
export function startBath(cat: Cat, now: number, at: Place | null = tubPlace()): { cat: Cat; reply: Reply } {
  cat = advance(cat, now)
  if (!at) return { cat, reply: 'no' }
  if (cat.act === 'sleep') return { cat: wake(cat, now), reply: 'woke' }
  if (cat.act === 'bath' || cat.walk?.then === 'bath') return { cat, reply: 'ok' }
  // 가기 싫어서 느릿느릿 걸어간다
  return { cat: going(fresh(cat, now), at, false, 'bath', BATH_MS), reply: 'ok' }
}

/** 문지르기: 거품이 는다. 다 차면 헹굴 차례 */
export function scrubBath(cat: Cat, now: number, amount: number): Cat {
  cat = advance(cat, now)
  if (cat.act !== 'bath' || !cat.bath || cat.bath.soap >= 1) return cat
  const soap = cat.bath.soap + amount
  // 거의 다 찼으면 다 찬 것으로 본다 (소수 계산의 작은 오차 때문에 끝나지 않는 일이 없게)
  return { ...cat, bath: { ...cat.bath, soap: soap > 0.999 ? 1 : soap } }
}

/** 헹구기: 거품이 다 찬 뒤에만 된다. 다 헹구면 몸을 털고 깨끗해진다 */
export function rinseBath(cat: Cat, now: number, amount: number): Cat {
  cat = advance(cat, now)
  if (cat.act !== 'bath' || !cat.bath || cat.bath.soap < 1) return cat
  const rinse = cat.bath.rinse + amount
  if (rinse <= 0.999) return { ...cat, bath: { ...cat.bath, rinse } }
  const done = fresh(cat, now)
  return doing({ ...done, needs: { ...done.needs, clean: 1 } }, 'shake', SHAKE_MS)
}

/** 목욕 그만두기: 욕조에서 나와 몸을 턴다. 거품을 낸 만큼은 깨끗해진다 */
export function stopBath(cat: Cat, now: number): Cat {
  cat = advance(cat, now)
  if (cat.walk?.then === 'bath') return doing(fresh(cat, now), 'sit', 6 * SEC)
  if (cat.act !== 'bath') return cat
  return leaveBath(cat, now, cat.seed)
}

/** 확인용: 지금 하던 일을 그만두고 그 자리로 걸어간다 (부르기와 달리 늘 가고, 늘 걷는다) */
export function walkTo(cat: Cat, now: number, place: Place): Cat {
  cat = advance(cat, now)
  return going(fresh(cat, now), place, false, 'sit', 20 * SEC)
}

/** 저장해 둔 상태를 읽는다. 형식이 맞지 않으면 null */
export function reviveCat(raw: unknown): Cat | null {
  const c = raw as Partial<Cat> | null
  if (!c || c.v !== 1 || !c.place || !ROOMS[c.place.room] || !c.needs || !c.bowl) return null
  if (typeof c.since !== 'number' || typeof c.until !== 'number' || typeof c.seed !== 'number') return null
  if (c.walk && !ROOMS[c.walk.dest?.room]) return null
  return c as Cat
}
