// 진주 시뮬레이션 (doc/plan.md 6.1 하루 일과, 6.2 내부 상태, 4.4 가끔 신경 써 주기)
// 진주는 바레인 시간에 맞춰 혼자 산다. 앱을 닫아 둔 동안 흐른 시간도 같은 규칙으로 따라잡는다.
// 같은 상태와 같은 시각이면 언제 계산해도 결과가 같다 (씨앗 난수).
// 못 챙겨 줘도 벌은 없다: 오래 배고프면 언니들이 밥·물·모래를 챙겨 준다.

import { bahrainClock, bahrainDateKey } from '../time'
import { between, hashSeed, pickWeighted, rngFrom, type Rng } from './rng'
import { floorsBetween, ROOMS, type RoomId, type Surface } from './rooms'
import { seasonOf } from '../season'

export type Activity =
  | 'sleep'
  | 'loaf'
  | 'groom'
  | 'sit'
  | 'window'
  | 'play'
  | 'eat'
  | 'stretch'
  | 'walk'
  /** 배고파서 밥그릇 앞에서 조르기 */
  | 'beg'
  /** 배부를 때 밥을 주면: 냄새만 맡고 간다 */
  | 'sniff'
  | 'drink'
  /** 오래 못 봐서 등 돌리고 삐짐 */
  | 'sulk'
  /** 관심이 필요해서 화면 앞에 와서 앉기 */
  | 'attention'

export type PlanActivity = Exclude<Activity, 'walk'>

/** 0~1. 1이 가득 */
export interface Needs {
  food: number
  energy: number
  fun: number
  affection: number
  water: number
  /** 털 상태 (빗질) */
  coat: number
  /** 화장실 모래 */
  litter: number
}

export interface Plan {
  activity: PlanActivity
  room: RoomId
  spot: string
  minutes: number
}

export interface Care {
  /** 샤이카가 마지막으로 진주를 챙긴 시각 (ms, 0 = 아직) */
  lastTouch: number
  /** 오늘 간식 수 (바레인 날짜 기준) */
  treatDay: string
  treats: number
  /** 오늘 쌓인 유대감 (하루 상한) */
  bondDay: string
  bondToday: number
  /** 연속 조르기 횟수 (오래 조르면 언니들이 밥을 준다) */
  begs: number
  /** 언니들이 마지막으로 챙겨 준 시각 */
  sistersAt: number
}

export interface PearlState {
  v: 1
  /** 마지막으로 계산한 시각 (ms) */
  t: number
  needs: Needs
  /** 유대감 (오래 쌓임, 0 이상) */
  bond: number
  activity: Activity
  room: RoomId
  spot: string
  /** 지금 일을 시작한 시각, 끝나는 시각 (ms) */
  since: number
  until: number
  /** 걷는 중일 때: 출발한 곳과 도착해서 할 일 */
  from?: { room: RoomId; spot: string }
  next?: Plan
  care: Care
}

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

const DURATION: Record<PlanActivity, [number, number]> = {
  sleep: [40, 120],
  loaf: [15, 45],
  groom: [5, 15],
  sit: [8, 25],
  window: [15, 40],
  play: [5, 15],
  eat: [4, 8],
  stretch: [1, 2],
  beg: [30, 50],
  sniff: [1, 2],
  drink: [2, 3],
  sulk: [15, 25],
  attention: [6, 12],
}

const Z = { food: 0, energy: 0, fun: 0, affection: 0, water: 0, coat: 0, litter: 0 }
const BASE_DECAY = { water: -0.04, coat: -0.016, litter: -0.042 }

/** 시간당 변화량 */
const RATES: Record<Activity, Needs> = {
  sleep: { ...Z, ...BASE_DECAY, food: -0.04, energy: 0.22, fun: -0.02, affection: -0.01, water: -0.02 },
  loaf: { ...Z, ...BASE_DECAY, food: -0.05, energy: 0.05, fun: -0.05, affection: -0.02 },
  groom: { ...Z, ...BASE_DECAY, food: -0.05, energy: -0.04, affection: -0.02, coat: 0.02 },
  sit: { ...Z, ...BASE_DECAY, food: -0.05, energy: -0.05, fun: -0.06, affection: -0.03 },
  window: { ...Z, ...BASE_DECAY, food: -0.05, energy: -0.03, fun: 0.15, affection: -0.02 },
  play: { ...Z, ...BASE_DECAY, food: -0.12, energy: -0.3, fun: 0.6, affection: -0.02, water: -0.08 },
  eat: { ...Z, ...BASE_DECAY, fun: 0.05 },
  stretch: { ...Z, ...BASE_DECAY, food: -0.05, affection: -0.02 },
  walk: { ...Z, ...BASE_DECAY, food: -0.08, energy: -0.12, fun: 0.05, affection: -0.02 },
  beg: { ...Z, ...BASE_DECAY, food: -0.05, energy: -0.05, affection: -0.03 },
  sniff: { ...Z, ...BASE_DECAY },
  drink: { ...Z, ...BASE_DECAY },
  sulk: { ...Z, ...BASE_DECAY, food: -0.05 },
  attention: { ...Z, ...BASE_DECAY, food: -0.05, affection: -0.02 },
}

/** 바레인 시각대별 하고 싶은 일 (doc/plan.md 6.1) */
function hourWeights(hour: number): Partial<Record<PlanActivity, number>> {
  if (hour < 5) return { sleep: 6, loaf: 1.5, sit: 1, groom: 0.6, play: 0.4 }
  if (hour < 8) return { play: 2.5, sit: 2, groom: 2, sleep: 1.5, loaf: 1, window: 1 }
  if (hour < 12) return { window: 3.5, groom: 2.5, loaf: 2, sleep: 2, sit: 1 }
  if (hour < 16) return { sleep: 6.5, loaf: 2, groom: 1, sit: 0.5, window: 0.5 }
  if (hour < 19) return { sit: 2.5, play: 3, groom: 1.5, loaf: 1.5, window: 1.5, sleep: 0.5 }
  if (hour < 23) return { play: 4, sit: 2, groom: 1, loaf: 1, window: 0.6, sleep: 0.8 }
  return { sleep: 5, loaf: 2, sit: 1.5, groom: 1.5 }
}

/** 하는 일별로 좋아하는 방 (시각에 따라 다름). M8: 집 전체 (부엌·마즐리스·복도·계단·현관·옥상) */
function roomWeights(a: PlanActivity, hour: number): Partial<Record<RoomId, number>> {
  const night = hour >= 22 || hour < 6
  // 옥상은 밤에 가지 않고, 한낮(햇빛 강함)에는 잘 가지 않는다
  const roof = night ? 0 : hour >= 11 && hour < 16 ? 0.3 : 1
  switch (a) {
    case 'sleep':
      return night ? { r3: 5, r1: 3, r2: 1, r5: 0.8 } : { r2: 4, r1: 3, r3: 2, r5: 2, r7: 1 }
    case 'window':
      // 아침·해 질 녘엔 옥상, 저녁엔 현관 앞에서 샤이카를 기다린다
      return {
        r2: 2,
        r7: 1,
        r9: (hour >= 6 && hour < 10) || (hour >= 16 && hour < 19) ? 3 * roof : roof,
        r8: hour >= 16 && hour < 21 ? 2.5 : 0.5,
        r6: 0.6,
      }
    case 'play':
      return { r1: 4, r2: 3, r3: 1.5, r6: 1.5, r4: 1, r5: 0.8 }
    case 'eat':
    case 'beg':
    case 'sniff':
    case 'drink':
      return { r1: 1 }
    default:
      return {
        r1: 3,
        r2: 3,
        r3: 2,
        // 아침엔 부엌에서 커피 냄새 구경
        r4: hour >= 6 && hour < 11 ? 2.5 : 1.2,
        r5: 1.5,
        r6: 0.8,
        r7: 0.8,
        r8: 0.6,
        r9: 0.8 * roof,
      }
  }
}

const SURFACE_PREF: Record<PlanActivity, Partial<Record<Surface, number>>> = {
  sleep: { soft: 5, floor: 1 },
  loaf: { soft: 3, floor: 2 },
  groom: { soft: 2, floor: 3 },
  sit: { floor: 3, soft: 1 },
  window: { window: 1 },
  play: { floor: 1 },
  eat: { floor: 1 },
  stretch: { floor: 1, soft: 1 },
  beg: { floor: 1 },
  sniff: { floor: 1 },
  drink: { floor: 1 },
  sulk: { floor: 1 },
  attention: { floor: 1 },
}

const AT_BOWLS = new Set<PlanActivity>(['eat', 'beg', 'sniff', 'drink'])

function clamp01(x: number) {
  return Math.min(1, Math.max(0, x))
}

export function defaultCare(): Care {
  return { lastTouch: 0, treatDay: '', treats: 0, bondDay: '', bondToday: 0, begs: 0, sistersAt: 0 }
}

/** 예전(M2) 저장값에 새 항목 채우기 */
export function migrate(s: PearlState): PearlState {
  const n = s.needs as Partial<Needs>
  return {
    ...s,
    needs: { food: 0.8, energy: 0.7, fun: 0.6, affection: 0.6, water: 0.8, coat: 0.8, litter: 0.8, ...n },
    care: { ...defaultCare(), ...(s.care ?? {}) },
  }
}

function decay(s: PearlState, to: number): PearlState {
  const h = Math.max(0, to - s.t) / HOUR
  if (h === 0) return s
  const r = RATES[s.activity]
  const n = s.needs
  const needs: Needs = {
    food: clamp01(n.food + r.food * h),
    energy: clamp01(n.energy + r.energy * h),
    fun: clamp01(n.fun + r.fun * h),
    affection: clamp01(n.affection + r.affection * h),
    water: clamp01(n.water + r.water * h),
    coat: clamp01(n.coat + r.coat * h),
    litter: clamp01(n.litter + r.litter * h),
  }
  let care = s.care
  // 언니들이 물과 모래를 챙겨 준다 (바닥나기 전에)
  if (needs.water < 0.08 || needs.litter < 0.08) {
    if (needs.water < 0.08) needs.water = 0.7
    if (needs.litter < 0.08) needs.litter = 0.7
    care = { ...care, sistersAt: to }
  }
  return { ...s, t: to, needs, care }
}

/** 이 자리의 밥그릇 자리 */
function bowlsSpot(room: RoomId): string {
  return ROOMS[room].spots.find((p) => p.special === 'bowls')?.id ?? ROOMS[room].spots[0].id
}

/** 화면 가까운 바닥 자리 (관심 끌기, 삐짐) */
export function frontSpot(room: RoomId): string {
  const floors = ROOMS[room].spots.filter((p) => p.surface === 'floor' && !p.special)
  return (floors.sort((a, b) => b.y - a.y)[0] ?? ROOMS[room].spots[0]).id
}

export function choosePlan(s: PearlState, at: number, rng: Rng): Plan {
  const hour = bahrainClock(new Date(at)).hour
  const n = s.needs
  let activity: PlanActivity
  if (s.activity === 'sleep' && at - s.since >= 30 * MIN && rng() < 0.6) {
    activity = 'stretch'
  } else if (n.food < 0.3) {
    // 배고프면 조른다. 오래(약 3시간) 조르면 언니들이 밥을 준다
    activity = s.care.begs >= 4 ? 'eat' : 'beg'
  } else if (n.water < 0.35 && rng() < 0.5) {
    activity = 'drink'
  } else if (n.affection < 0.3 && n.energy > 0.3 && rng() < 0.35) {
    activity = 'attention'
  } else {
    const w = { ...hourWeights(hour) }
    // 라마단: 해가 진 뒤 집이 북적여서 진주도 늦게까지 깨어 있고, 대신 오전에 더 잔다
    if (seasonOf(bahrainDateKey(new Date(at))) === 'ramadan') {
      if (hour >= 19 || hour < 2) Object.assign(w, { play: (w.play ?? 0) + 2, sit: (w.sit ?? 0) + 1.5, sleep: (w.sleep ?? 0) * 0.3 })
      else if (hour >= 8 && hour < 13) w.sleep = (w.sleep ?? 0) + 3
    }
    const acts = Object.keys(w) as PlanActivity[]
    activity = pickWeighted(rng, acts, (a) => {
      let x = w[a] ?? 0
      if (a === 'sleep') x *= n.energy < 0.3 ? 3 : n.energy > 0.85 ? 0.3 : 1
      if (a === 'play') x *= n.energy < 0.25 ? 0.2 : n.fun < 0.35 ? 2.2 : 1
      if (a === s.activity) x *= 0.5 // 같은 일만 계속하지 않게
      return x
    })
  }

  let room: RoomId
  if (activity === 'stretch') {
    room = s.room
  } else if (activity === 'attention') {
    room = s.room
  } else {
    const rw = roomWeights(activity, hour)
    const rooms = Object.keys(rw) as RoomId[]
    // 지금 있는 방에 머무르는 쪽을 조금 더 좋아한다
    const rooms2 = rooms.filter((r) => (rw[r] ?? 0) > 0)
    room = pickWeighted(rng, rooms2, (r) => (rw[r] ?? 0) * (r === s.room ? 1.8 : 1))
  }

  let spot: string
  if (activity === 'stretch') {
    spot = s.spot
  } else if (AT_BOWLS.has(activity)) {
    spot = bowlsSpot(room)
  } else if (activity === 'attention') {
    spot = frontSpot(room)
  } else {
    const pref = SURFACE_PREF[activity]
    const spots = ROOMS[room].spots.filter((p) => (pref[p.surface] ?? 0) > 0 && !p.special)
    const list = spots.length ? spots : ROOMS[room].spots
    spot = pickWeighted(rng, list, (p) => (pref[p.surface] ?? 0.2) * (p.id === s.spot && room === s.room ? 1.5 : 1)).id
  }

  const [lo, hi] = DURATION[activity]
  return { activity, room, spot, minutes: Math.round(between(rng, lo, hi)) }
}

function finish(s: PearlState): PearlState {
  const n = s.needs
  switch (s.activity) {
    case 'eat': {
      // 샤이카가 안 줬는데 먹었다면 언니들이 채워 준 것
      const sisters = s.care.begs >= 4
      return { ...s, needs: { ...n, food: 1 }, care: { ...s.care, begs: 0, sistersAt: sisters ? s.until : s.care.sistersAt } }
    }
    case 'beg':
      return { ...s, care: { ...s.care, begs: s.care.begs + 1 } }
    case 'drink':
      return { ...s, needs: { ...n, water: Math.max(n.water, 0.5) } }
    default:
      return s
  }
}

function start(s: PearlState, at: number, plan: Plan): PearlState {
  const moving = plan.room !== s.room || plan.spot !== s.spot
  if (moving) {
    // 다른 방이면 1~2분, 계단으로 다른 층이면 층마다 1분 더
    const walkMs = plan.room !== s.room ? (between(rngFrom(hashSeed('walk', at)), 60, 120) + floorsBetween(s.room, plan.room) * 60) * 1000 : 15_000
    return {
      ...s,
      activity: 'walk',
      from: { room: s.room, spot: s.spot },
      room: plan.room,
      spot: plan.spot,
      since: at,
      until: at + Math.round(walkMs),
      next: plan,
    }
  }
  return { ...s, activity: plan.activity, since: at, until: at + plan.minutes * MIN, from: undefined, next: undefined }
}

function step(s: PearlState): PearlState {
  const at = s.until
  let cur = finish(decay(s, at))
  if (cur.activity === 'walk' && cur.next) {
    const p = cur.next
    return { ...cur, activity: p.activity, since: at, until: at + p.minutes * MIN, from: undefined, next: undefined }
  }
  const plan = choosePlan(cur, at, rngFrom(hashSeed('plan', at)))
  cur = start(cur, at, plan)
  return cur
}

export function newPearl(now: number): PearlState {
  return {
    v: 1,
    t: now,
    needs: { food: 0.8, energy: 0.7, fun: 0.6, affection: 0.6, water: 0.8, coat: 0.8, litter: 0.8 },
    bond: 0,
    activity: 'loaf',
    room: 'r1',
    spot: 'bed',
    since: now,
    until: now + 10 * MIN,
    care: defaultCare(),
  }
}

/** now까지 진주의 시간을 흘려보낸다. 오래 비웠으면(3일 넘게) 마지막 하루만 계산한다 (언니들이 돌봐 준 설정). */
export function advance(state: PearlState, now: number): PearlState {
  let s = state
  if (now < s.t) return s
  if (now - s.t > 3 * DAY) {
    const restart = now - DAY
    s = {
      ...s,
      t: restart,
      since: restart,
      until: restart,
      needs: { ...s.needs, food: 0.8, energy: 0.7, fun: 0.5, water: 0.8, litter: 0.8 },
      care: { ...s.care, begs: 0, sistersAt: restart },
    }
  }
  let guard = 0
  while (s.until <= now && guard++ < 3000) s = step(s)
  return decay(s, now)
}

/** 다음에 상태가 바뀌는 시각까지 남은 시간 (화면 갱신 예약용) */
export function msUntilChange(s: PearlState, now: number): number {
  return Math.max(0, s.until - now)
}

// ─────────────────────────────────────────────
// 샤이카가 해 주는 일 (M3). 모두 (상태, 시각) → 새 상태. 반응 클립은 화면 쪽에서 고른다.
// ─────────────────────────────────────────────

const BOND_PER_DAY = 4

/** 유대감 더하기 (하루 상한) + 마지막으로 챙긴 시각 */
function touched(s: PearlState, now: number, bond: number): PearlState {
  const day = bahrainDateKey(new Date(now))
  let { bondDay, bondToday } = s.care
  if (bondDay !== day) {
    bondDay = day
    bondToday = 0
  }
  const add = Math.max(0, Math.min(bond, BOND_PER_DAY - bondToday))
  return { ...s, bond: s.bond + add, care: { ...s.care, bondDay, bondToday: bondToday + add, lastTouch: now } }
}

function addNeeds(s: PearlState, d: Partial<Needs>): PearlState {
  const n = { ...s.needs }
  for (const k of Object.keys(d) as (keyof Needs)[]) n[k] = clamp01(n[k] + (d[k] ?? 0))
  return { ...s, needs: n }
}

/** 지금 하던 일을 끊고 새 일을 시킨다 (걸어가야 하면 걷기부터) */
export function command(s: PearlState, now: number, plan: Plan): PearlState {
  const cur = decay(s, now)
  return start({ ...cur, from: undefined, next: undefined }, now, plan)
}

export function isAwake(s: PearlState): boolean {
  return s.activity !== 'sleep'
}

/** 사료: 배고프면 달려와서 먹고, 배부르면 냄새만 맡고 간다 */
export function feed(s0: PearlState, now: number): PearlState {
  let s = touched(advance(s0, now), now, 0.5)
  s = addNeeds(s, { affection: 0.1 })
  s = { ...s, care: { ...s.care, begs: 0 } }
  const hungry = s.needs.food < 0.7
  if (!hungry && s.activity === 'sleep') return s
  const plan: Plan = { activity: hungry ? 'eat' : 'sniff', room: 'r1', spot: bowlsSpot('r1'), minutes: hungry ? 6 : 1 }
  return command(s, now, plan)
}

/** 물 갈아 주기 */
export function giveWater(s0: PearlState, now: number): PearlState {
  let s = touched(advance(s0, now), now, 0.3)
  s = { ...s, needs: { ...s.needs, water: 1 } }
  if (s.activity === 'sleep' || s.needs.food < 0.3) return s
  return s.activity === 'beg' ? s : command(s, now, { activity: 'drink', room: 'r1', spot: bowlsSpot('r1'), minutes: 2 })
}

export const TREATS_PER_DAY = 3

export function treatsLeft(s: PearlState, now: number): number {
  const day = bahrainDateKey(new Date(now))
  return s.care.treatDay === day ? Math.max(0, TREATS_PER_DAY - s.care.treats) : TREATS_PER_DAY
}

/** 간식 (츄르, 생선). 하루 3번까지. 자고 있으면 깬다 */
export function giveTreat(s0: PearlState, now: number): PearlState {
  let s = advance(s0, now)
  if (treatsLeft(s, now) <= 0) return s
  const day = bahrainDateKey(new Date(now))
  const treats = s.care.treatDay === day ? s.care.treats + 1 : 1
  s = touched(s, now, 0.3)
  s = addNeeds(s, { food: 0.1, affection: 0.15, fun: 0.05 })
  s = { ...s, care: { ...s.care, treatDay: day, treats } }
  if (s.activity === 'sleep' || s.activity === 'sulk' || s.activity === 'walk') {
    // 간식 냄새에 일어나 앉는다 (걷던 중이면 그 자리에서)
    const room = s.room
    const spot = s.spot
    s = command({ ...s, from: undefined, next: undefined }, now, { activity: 'sit', room, spot, minutes: 10 })
  }
  return s
}

export function brushStroke(s0: PearlState, now: number): PearlState {
  const s = touched(advance(s0, now), now, 0.05)
  return addNeeds(s, { coat: 0.06, affection: 0.02 })
}

export function cleanLitter(s0: PearlState, now: number): PearlState {
  const s = touched(advance(s0, now), now, 0.2)
  return { ...s, needs: { ...s.needs, litter: 1 } }
}

/** 쓰다듬기 1초 */
export function petSecond(s0: PearlState, now: number): PearlState {
  let s = touched(advance(s0, now), now, 0.03)
  s = addNeeds(s, { affection: 0.03 })
  if (s.activity === 'sulk') {
    // 쓰다듬으면 금방 풀린다
    s = command(s, now, { activity: 'loaf', room: s.room, spot: s.spot, minutes: 15 })
  }
  return s
}

/** 진주와 이야기했을 때 (대화 한 번) */
export function talked(s0: PearlState, now: number): PearlState {
  let s = touched(advance(s0, now), now, 0.1)
  s = addNeeds(s, { affection: 0.04, fun: 0.02 })
  return unsulk(s, now)
}

/** 말을 계속 걸어서 깼을 때 */
export function wakeUp(s0: PearlState, now: number): PearlState {
  const s = advance(s0, now)
  if (s.activity !== 'sleep') return s
  return command(s, now, { activity: 'sit', room: s.room, spot: s.spot, minutes: 10 })
}

/** 대화 한도에 닿아서 잠든다 */
export function fallAsleep(s0: PearlState, now: number): PearlState {
  const s = advance(s0, now)
  return command({ ...s, from: undefined, next: undefined }, now, { activity: 'sleep', room: s.room, spot: s.spot, minutes: 60 })
}

export function slowBlink(s0: PearlState, now: number): PearlState {
  const s = touched(advance(s0, now), now, 0.15)
  return addNeeds(s, { affection: 0.05 })
}

/** 놀이 중 한 번 덮칠 때마다 */
export function playPounce(s0: PearlState, now: number): PearlState {
  const s = touched(advance(s0, now), now, 0.08)
  return addNeeds(s, { fun: 0.08, energy: -0.02, affection: 0.01 })
}

/** 놀이를 끝냈을 때: 만족하면 그루밍 → 낮잠 */
export function endPlay(s0: PearlState, now: number): PearlState {
  const s = advance(s0, now)
  if (s.needs.fun > 0.75) return command(s, now, { activity: 'groom', room: s.room, spot: s.spot, minutes: 6 })
  return s
}

/** 진주가 놀 기분인지 (피곤하거나 자면 시큰둥) */
export function wantsToPlay(s: PearlState): boolean {
  return s.activity !== 'sleep' && s.needs.energy > 0.2
}

/** 앱을 열었을 때: 하루 넘게 못 봤으면 살짝 삐져서 등 돌리고 있다 */
export function maybeSulk(s: PearlState, now: number): PearlState {
  if (!s.care.lastTouch || now - s.care.lastTouch < DAY) return s
  if (s.activity === 'sulk' || s.activity === 'sleep' || s.activity === 'eat' || s.activity === 'beg') return s
  const room = s.activity === 'walk' ? s.room : s.room
  return command({ ...s, from: undefined, next: undefined }, now, { activity: 'sulk', room, spot: frontSpot(room), minutes: 20 })
}

/** 하나라도 챙기면 삐짐이 풀린다 */
export function unsulk(s: PearlState, now: number): PearlState {
  if (s.activity !== 'sulk') return s
  return command(s, now, { activity: 'loaf', room: s.room, spot: s.spot, minutes: 15 })
}

export type Want = 'food' | 'water' | 'litter' | 'play' | 'brush' | 'attention'

/** 진주가 지금 원하는 것 (많아야 하나). 하단 버튼에 작은 발자국으로만 보인다 */
export function currentWant(s: PearlState): Want | null {
  const n = s.needs
  if (s.activity === 'beg' || n.food < 0.3) return 'food'
  if (n.water < 0.3) return 'water'
  if (n.litter < 0.25) return 'litter'
  if (n.fun < 0.25 && n.energy > 0.35 && s.activity !== 'sleep') return 'play'
  if (n.coat < 0.3) return 'brush'
  if (n.affection < 0.3 || s.activity === 'attention') return 'attention'
  return null
}

/** 유대감에 따라 열리는 행동 (doc/actions.md) */
export const BOND_UNLOCK = {
  slowBlinkReply: 2,
  knead: 5,
  headBump: 7,
  fetch: 8,
  bellyPet: 12,
  /** 샤이카가 방을 옮기면 조금 뒤 따라온다 (동작 69) */
  follow: 3,
} as const

/** 따라다니기 (doc/actions.md 69): 깨어서 한가할 때, 유대감이 쌓였으면 샤이카가 보는 방으로 따라온다 */
/** 집 화면에서 바닥을 두드려 부름: 샤이카가 챙겨 준 일로 친다 (유대감 조금, 마지막으로 챙긴 시각).
 *  자고 있으면 깨어서 오고, 삐졌거나 먹는 중이면 안 온다 (그대로 돌려준다). */
export function callPearl(s0: PearlState, now: number, room: RoomId, spot: string): PearlState {
  const s = advance(s0, now)
  if (s.activity === 'sulk' || s.activity === 'eat' || s.activity === 'drink') return s0
  return command(touched(s, now, 0.05), now, { activity: 'attention', room, spot, minutes: 6 })
}

export function canFollow(s: PearlState, room: RoomId): boolean {
  return room !== s.room && s.bond >= BOND_UNLOCK.follow && ['sit', 'loaf', 'groom', 'window', 'attention'].includes(s.activity)
}

export function follow(s: PearlState, now: number, room: RoomId): PearlState {
  if (!canFollow(s, room)) return s
  return command(s, now, { activity: 'sit', room, spot: frontSpot(room), minutes: 8 })
}
