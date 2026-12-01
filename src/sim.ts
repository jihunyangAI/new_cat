// 진주의 생활 (화면을 모르는 순수 계산. new_plan.md 4장).
// 시각을 넣으면 "어느 방, 어느 자리, 무슨 행동"이 나온다. 방 화면과 집 화면이 같은 결과를 본다.
// M1: 욕구 없이 바레인 시각에 맞춰 무작위로 지낸다.

import { along, pathLength, route, toHouse, type HousePt, type Place } from './house'
import { ROOMS, ROOM_IDS, type RoomId, type Spot } from './rooms'
import { between, pickWeighted, rngFrom, type Rng } from './rng'
import { bahrainClock, lightSlot, type LightSlot } from './time'

/** 가만히 하는 일 */
export type StillAct = 'sit' | 'loaf' | 'sleep' | 'groom' | 'window' | 'play'
export type Act = StillAct | 'walk' | 'run'

export interface Cat {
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
  }
  /** 난수 상태 (다음 결정에 쓴다) */
  seed: number
}

/** 속도: 집 그림 한 변을 1로 본 거리 / 초 */
export const SPEED = { walk: 0.06, run: 0.16 }

const SEC = 1000
const MIN = 60 * SEC
const DAY = 24 * 60 * MIN

/** 시간대별 활발함 (0 졸림 ~ 1 활발) */
const ENERGY: Record<LightSlot, number> = { morning: 0.7, day: 0.35, sunset: 0.6, night: 0.85, late: 0.08 }

type Surface = Spot['surface'] | 'open'

function slotAt(t: number): LightSlot {
  return lightSlot(bahrainClock(new Date(t)).minuteOfDay)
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
      return between(rng, 30, 150) * SEC
    case 'sleep':
      // 낮잠은 졸린 시간대일수록 길다
      return slot === 'late' ? between(rng, 20, 60) * MIN : between(rng, 1, 3 + 9 * (1 - ENERGY[slot])) * MIN
  }
}

/** 그 자리에서 할 일 고르기 */
function pickAct(surface: Surface, slot: LightSlot, rng: Rng): StillAct {
  const e = ENERGY[slot]
  const sleepy = 1 - e
  let options: [StillAct, number][]
  if (surface === 'window') {
    options = [['window', 3], ['sit', 1], ['loaf', sleepy]]
  } else if (surface === 'soft') {
    options = [['sleep', 6 * sleepy * sleepy], ['loaf', 1.5], ['groom', 1], ['sit', 0.6]]
  } else {
    options = [['sit', 2], ['groom', 1.5], ['loaf', 1 + sleepy], ['play', 2.5 * e], ['sleep', 1.8 * sleepy * sleepy]]
  }
  return pickWeighted(rng, options, (o) => o[1])[0]
}

function spotPlace(room: RoomId, s: Spot): Place {
  return { room, x: s.x, y: s.y, spot: s.id }
}

function floorPlace(room: RoomId, rng: Rng): Place {
  return { room, x: between(rng, 0.16, 0.84), y: between(rng, 0.68, 0.88) }
}

function surfaceOf(p: Place): Surface {
  return ROOMS[p.room].spots.find((s) => s.id === p.spot)?.surface ?? 'open'
}

function otherRoom(from: RoomId, rng: Rng): RoomId {
  return pickWeighted(rng, ROOM_IDS.filter((r) => r !== from), () => 1)
}

/** 다음에 갈 곳 고르기: 졸리면 푹신한 자리를 더 좋아한다 */
function pickDest(from: Place, room: RoomId, slot: LightSlot, rng: Rng): Place {
  const sleepy = 1 - ENERGY[slot]
  const spots: (Spot | null)[] = ROOMS[room].spots.filter((s) => room !== from.room || s.id !== from.spot)
  // null = 바닥 아무 곳
  spots.push(null)
  const choice = pickWeighted(rng, spots, (s) => {
    if (s === null) return 1.5
    if (s.surface === 'soft') return 1 + 3 * sleepy
    if (s.surface === 'window') return slot === 'late' ? 0.3 : 1.2
    return 1
  })
  return choice ? spotPlace(room, choice) : floorPlace(room, rng)
}

function startWalk(cat: Cat, t: number, dest: Place, run: boolean, slot: LightSlot, rng: Rng, seed: number): Cat {
  const pts = route(cat.place, dest)
  const len = pathLength(pts)
  const then = pickAct(surfaceOf(dest), slot, rng)
  return {
    place: cat.place,
    act: run ? 'run' : 'walk',
    since: t,
    until: t + (len / (run ? SPEED.run : SPEED.walk)) * SEC,
    walk: { pts, len, dest, then, thenFor: duration(then, slot, rng) },
    seed,
  }
}

/** 행동 하나가 끝난 시각 t에 다음 행동을 정한다 */
function next(cat: Cat, t: number): Cat {
  const rng = rngFrom(cat.seed)
  const seed = Math.floor(rng() * 0xffffffff)
  const slot = slotAt(t)

  // 도착: 도착한 자리에서 정해 둔 일을 한다
  if (cat.walk) {
    return { place: cat.walk.dest, act: cat.walk.then, since: t, until: t + cat.walk.thenFor, seed }
  }

  const e = ENERGY[slot]
  // 자다가 깼을 때: 졸린 시간대면 대개 그대로 더 잔다
  if (cat.act === 'sleep' && rng() < 0.9 * (1 - e)) {
    return { place: cat.place, act: 'sleep', since: t, until: t + duration('sleep', slot, rng), seed }
  }

  const what = pickWeighted(rng, ['stay', 'spot', 'room', 'zoom'] as const, (w) => {
    if (w === 'stay') return 2
    if (w === 'spot') return 2.5
    if (w === 'room') return 1.6 + e
    return 1.2 * e * e
  })
  if (what === 'stay') {
    let act = pickAct(surfaceOf(cat.place), slot, rng)
    // 같은 일을 연달아 하지 않는다 (자는 것은 예외)
    if (act === cat.act && act !== 'sleep') act = act === 'sit' ? 'groom' : 'sit'
    return { place: cat.place, act, since: t, until: t + duration(act, slot, rng), seed }
  }
  if (what === 'zoom') {
    // 우다다: 다른 방으로 뛰어간다
    return startWalk(cat, t, floorPlace(otherRoom(cat.place.room, rng), rng), true, slot, rng, seed)
  }
  const room = what === 'room' ? otherRoom(cat.place.room, rng) : cat.place.room
  return startWalk(cat, t, pickDest(cat.place, room, slot, rng), what === 'spot' && rng() < 0.15, slot, rng, seed)
}

/** 처음 시작: 진주 방 침대에서 */
export function initCat(now: number, seed: number): Cat {
  const bed = ROOMS.r1.spots[0]
  const slot = slotAt(now)
  const rng = rngFrom(seed)
  const act = pickAct('soft', slot, rng)
  const first = Math.min(duration(act, slot, rng), 20 * SEC)
  return { place: spotPlace('r1', bed), act, since: now, until: now + first, seed: Math.floor(rng() * 0xffffffff) }
}

/** now까지 시간을 흘려보낸다. 꺼 둔 시간이 길면 최근 하루치만 계산한다 */
export function advance(cat: Cat, now: number): Cat {
  if (now - cat.until > DAY) {
    const place = cat.walk?.dest ?? cat.place
    cat = { place, act: 'sit', since: now - DAY, until: now - DAY, seed: cat.seed }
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
}

/** 지금 이 순간 어디에 있는지 (걷는 중이면 길 위의 한 점) */
export function whereNow(cat: Cat, now: number): Where {
  if (cat.walk) {
    const speed = cat.act === 'run' ? SPEED.run : SPEED.walk
    const d = Math.min(cat.walk.len, (Math.max(0, now - cat.since) / SEC) * speed)
    const p = along(cat.walk.pts, d)
    return { u: p.u, v: p.v, room: p.room, act: cat.act, left: p.du < 0 }
  }
  const p = toHouse(cat.place.room, cat.place.x, cat.place.y)
  return { u: p.u, v: p.v, room: cat.place.room, act: cat.act, left: false }
}
