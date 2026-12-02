// 집 단면도 위의 길 (화면을 모르는 순수 계산).
// 좌표는 집 그림 한 변을 1로 본 비율 (u: 가로, v: 세로).
// 방 안의 점(방 배경 그림 기준 x, y)을 집 그림의 바닥 띠 위로 옮기고, 방에서 방으로 가는 길을 만든다.

import { ROOMS, ROOM_IDS, type RoomId } from './rooms'

/** 방 안의 한 점. x, y는 방 배경 그림(세로 9:16) 기준 비율 */
export interface Place {
  room: RoomId
  x: number
  y: number
  /** 자리 이름 (바닥 아무 곳이면 없음) */
  spot?: string
}

/** 집 그림 위의 한 점 */
export interface HousePt {
  u: number
  v: number
  room: RoomId
  /** 계단 위의 점이면 어느 계단인지 */
  stair?: StairKey
  /** 벽이나 바닥 속 (계단이 층 사이를 지나는 곳). 이런 점 둘 사이를 지날 때는 보이지 않는다 */
  inside?: boolean
  /** 뛰어가는 길의 계단: 계단에서는 뛰지 않고 걸으므로 그만큼 길게 친다 (없으면 1) */
  brake?: number
}

/** 방 배경에서 바닥이 보이는 높이 범위 (이 범위를 집 그림의 바닥 띠에 옮긴다) */
const FLOOR_TOP = 0.55
const FLOOR_DEPTH = 0.35
/** 방을 가로질러 걸을 때의 높이 */
export const WALK_Y = 0.86

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v))
}

/** 방 안의 점 → 집 그림 위의 점. 침대나 창가처럼 높은 자리는 바닥 띠의 안쪽 끝에 놓인다 */
export function toHouse(room: RoomId, x: number, y: number): HousePt {
  const R = ROOMS[room]
  const fx = clamp(x, 0.06, 0.94)
  const fy = clamp((y - FLOOR_TOP) / FLOOR_DEPTH, 0, 1)
  return { u: R.rect.x + fx * R.rect.w, v: R.floor[0] + fy * (R.floor[1] - R.floor[0]), room }
}

/** 집 그림 위의 점 → 그 방 안의 가로 위치 (방 화면에서 걷는 진주를 그릴 때) */
export function toRoomX(room: RoomId, u: number): number {
  const R = ROOMS[room].rect
  return (u - R.x) / R.w
}

/** 집 그림 위의 높이 → 그 방 안의 바닥 깊이 (방 배경 그림 기준 y) */
export function toRoomY(room: RoomId, v: number): number {
  const [f0, f1] = ROOMS[room].floor
  return FLOOR_TOP + clamp((v - f0) / (f1 - f0), 0, 1) * FLOOR_DEPTH
}

/** 바닥의 깊이에 따른 진주 크기 (그림 폭 대비). 앞으로 올수록 크다 */
export function sizeAtY(y: number): number {
  return Math.max(0.07, 0.115 + (y - 0.6) * 0.45)
}

export type StairKey = '2-1' | '1-0'
type Row = 0 | 1 | 2

/** 계단 길 (아래층 → 위층 순서). 1024 기준 픽셀 측정값 */
const STAIRS: Record<StairKey, [number, number][]> = {
  // 1층 계단 방 바닥 → 층계참 → 층계참 왼쪽 (난간 뒤) → 윗계단 첫 단 → 그림 왼쪽 위 → (천장 속) → 2층 복도 바닥
  '2-1': [[717, 872], [735, 757], [690, 753], [671, 728], [632, 676], [634, 604], [640, 586]],
  // 2층 복도 앞 → 복도 끝 계단 아래 → 첫 단 → 계단 위 → (천장 속) → 옥상 바닥
  '1-0': [[726, 586], [732, 501], [732, 489], [729, 398], [726, 296]],
}
/** 계단 길에서 벽이나 바닥 속을 지나는 점 (이 점들 사이에서는 진주가 보이지 않는다) */
const STAIRS_INSIDE: Record<StairKey, number[]> = {
  '2-1': [4, 5, 6],
  // 복도 안쪽 계단을 다 올라간 뒤 옥상 바닥으로 나오기까지
  '1-0': [3, 4],
}
/** 계단은 바닥보다 천천히 간다 (한 단씩 디딘다). 같은 거리를 몇 배 길게 치는지 */
// 값은 한 단을 오르는 시간이 걷기 클립의 걸음 속도와 맞게 정했다 (한 단에 1초쯤)
const STAIR_SLOW: Record<StairKey, number> = { '2-1': 2.5, '1-0': 3 }
/** 뛰어가는 길에서 계단을 몇 배 더 길게 치는지: 달리기는 걷기의 4배 빠르므로 계단에서는 걷기보다 조금 빠른 정도가 된다 */
const RUN_BRAKE = 3.2

/** 길 한 구간의 길이 (계단은 STAIR_SLOW만큼 길게 친다) */
function segLength(p: HousePt, q: HousePt): number {
  // 천장 속을 지나는 구간은 얼른 지나간다 (집 화면에서 오래 사라져 있지 않게)
  if (p.stair && p.stair === q.stair && p.inside && q.inside) return Math.hypot(q.u - p.u, q.v - p.v) * 0.3 * (p.brake ?? 1)
  const slow = p.stair && p.stair === q.stair ? STAIR_SLOW[p.stair] * (p.brake ?? 1) : 1
  return Math.hypot(q.u - p.u, q.v - p.v) * slow
}

/** 층마다 계단이 있는 방 */
const STAIR_ROOM: Record<Row, RoomId> = { 0: 'r9', 1: 'r6', 2: 'r7' }

function stairsBetween(from: number, to: number, run: boolean): HousePt[] {
  const out: HousePt[] = []
  const up = from > to
  for (let f = from; f !== to; f += up ? -1 : 1) {
    const lowerRow = (up ? f : f + 1) as Row
    const upperRow = (lowerRow - 1) as Row
    const key = (lowerRow + '-' + upperRow) as StairKey
    const climb = STAIRS[key]
    // 계단의 아래쪽 절반은 아래층 방, 위쪽 절반은 위층 방으로 본다
    const pts = climb.map(([px, py], i): HousePt => ({ u: px / 1024, v: py / 1024, room: STAIR_ROOM[i < climb.length / 2 ? lowerRow : upperRow], stair: key, inside: STAIRS_INSIDE[key].includes(i), ...(run ? { brake: RUN_BRAKE } : {}) }))
    out.push(...(up ? pts : pts.reverse()))
  }
  return out
}

/** a → b 걸어가는 길: 바닥으로 내려와서 → (다른 층이면 계단) → 도착할 방 바닥 → 도착 점 */
export function route(a: Place, b: Place, run = false): HousePt[] {
  const start = toHouse(a.room, a.x, a.y)
  const end = toHouse(b.room, b.x, b.y)
  if (a.room === b.room) return [start, end]
  const pts: HousePt[] = [start, toHouse(a.room, a.x, WALK_Y)]
  const ra = ROOMS[a.room].row
  const rb = ROOMS[b.room].row
  if (ra !== rb) pts.push(...stairsBetween(ra, rb, run))
  pts.push(toHouse(b.room, b.x, WALK_Y), end)
  return pts
}

export function pathLength(pts: HousePt[]): number {
  let len = 0
  for (let i = 1; i < pts.length; i++) len += segLength(pts[i - 1], pts[i])
  return len
}

/** i번째 구간(pts[i-1] → pts[i])을 지날 때 바라보는 쪽. 위아래로만 가는 구간에서는
 *  몸을 돌리지 않고, 이어지는 구간(없으면 지나온 구간)에서 가는 쪽을 그대로 본다 */
function facing(pts: HousePt[], i: number): number {
  const turn = (j: number) => pts[j].u - pts[j - 1].u
  for (let j = i; j < pts.length; j++) if (Math.abs(turn(j)) > 0.004) return turn(j)
  for (let j = i - 1; j >= 1; j--) if (Math.abs(turn(j)) > 0.004) return turn(j)
  return 0
}

/** i번째 구간의 k만큼 간 곳이 그 계단의 어디쯤인지 (0 아래 ~ 1 위) */
function stairProgress(pts: HousePt[], i: number, k: number, climb: number): number {
  const key = pts[i].stair
  let before = 0
  let total = 0
  for (let j = 1; j < pts.length; j++) {
    if (!pts[j].stair || pts[j].stair !== key || pts[j - 1].stair !== key) continue
    const len = segLength(pts[j - 1], pts[j])
    if (j < i) before += len
    if (j === i) before += len * k
    total += len
  }
  const f = total ? before / total : 0
  return climb < 0 ? f : 1 - f
}

/** 계단의 한 구간이 옆으로 난 정도: 0이면 화면 안쪽으로 난 계단(앞뒤 모습으로 다닌다),
 *  0이 아니면 옆으로 난 계단(옆모습으로 다닌다). 값은 몸의 기울기 (라디안, 시계 방향), 평평하면 아주 작은 값 */
function slopeOf(du: number, dv: number): number {
  if (Math.abs(du) < Math.abs(dv) * 0.4) return 0
  return Math.abs(dv) < Math.abs(du) * 0.3 ? 0.001 : du * dv > 0 ? 0.45 : -0.45
}

/** 길을 따라 d만큼 간 곳. du: 바라보는 쪽 (음수면 왼쪽), hidden: 벽이나 바닥 속을 지나는 중 */
export function along(pts: HousePt[], d: number): { u: number; v: number; du: number; room: RoomId; hidden: boolean; climb: -1 | 0 | 1; stair: StairKey | null; stairF: number; slope: number } {
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1]
    const q = pts[i]
    const len = segLength(p, q)
    if (d <= len) {
      const k = len ? d / len : 1
      const u = p.u + (q.u - p.u) * k
      const v = p.v + (q.v - p.v) * k
      // 계단 구간이면 올라가는 중(-1)인지 내려가는 중(1)인지
      const stair = p.stair && p.stair === q.stair ? p.stair : null
      const climb = stair ? (q.v < p.v ? -1 : 1) : 0
      // 옥상 그림에는 계단이 없다: 계단을 다 지날 때까지는 복도에 있는 것으로 본다
      const room = stair === '1-0' ? 'r6' : roomAt(u, v, k < 0.5 ? p.room : q.room)
      return { u, v, du: facing(pts, i), room, hidden: !!p.inside && !!q.inside, climb, stair, stairF: stair ? stairProgress(pts, i, k, climb) : 0, slope: stair ? slopeOf(q.u - p.u, q.v - p.v) : 0 }
    }
    d -= len
  }
  const last = pts[pts.length - 1]
  return { u: last.u, v: last.v, du: 0, room: last.room, hidden: false, climb: 0, stair: null, stairF: 0, slope: 0 }
}

/** 집 그림 위의 점이 어느 방 칸 안인지.
 *  방과 방 사이의 벽 위에서는 같은 층의 가장 가까운 방으로 본다 (벽 한가운데에서 딱 한 번 바뀐다).
 *  어느 층의 높이도 아니면 (계단 중간) fallback */
export function roomAt(u: number, v: number, fallback: RoomId): RoomId {
  let best: RoomId | null = null
  let bestGap = Infinity
  for (const id of ROOM_IDS) {
    const R = ROOMS[id]
    if (v < R.rect.y || v > R.floor[1] + 0.01) continue
    const gap = Math.max(R.rect.x - u, u - (R.rect.x + R.rect.w), 0)
    if (gap < bestGap) {
      bestGap = gap
      best = id
    }
  }
  // 벽 두께보다 멀리 떨어져 있으면 집 밖이나 계단 통로다
  return best !== null && bestGap < 0.03 ? best : fallback
}

/** 화면 안쪽이나 앞쪽으로 걸을 때는 같은 거리도 화면에서는 짧게 보인다 (원근). tools/build_gait.py의 DEPTH와 같은 값 */
export const DEPTH = 0.6

/** 방 화면에서 걸어갈 거리: 앞뒤로 가는 만큼은 원근만큼 더 멀다고 본다 (그만큼 오래 걸린다) */
export function walkDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(b.x - a.x, ((b.y - a.y) * 16) / 9 / DEPTH)
}

/** 걷는 방향: side 옆으로, front 화면 앞쪽으로 (걸어온다), back 화면 안쪽으로 (걸어간다) */
export type Heading = 'side' | 'front' | 'back'

interface XY {
  x: number
  y: number
}

/** 이보다 짧은 옆걸음이나 앞뒤 걸음은 따로 떼지 않는다 (방 그림 폭 대비) */
const SMALL_LEG = 0.04

/** 방 안에서 a에서 b로 걸어가는 길. 진주는 옆모습, 앞모습, 뒷모습만 있어서 대각선으로 가면
 *  몸이 보는 쪽과 가는 쪽이 어긋난다 (앞을 보고 걸어오면서 옆으로 밀린다).
 *  그래서 옆으로 걷는 구간과 앞뒤로 걷는 구간으로 나눈다:
 *  안쪽으로 갈 때는 먼저 옆으로 간 뒤 안쪽으로, 앞쪽으로 올 때는 먼저 앞으로 나온 뒤 옆으로. */
export function walkLegs(a: XY, b: XY, room?: RoomId): XY[] {
  const plain = plainLegs(a, b)
  const blocks = room ? ROOMS[room].blocks : undefined
  if (!blocks) return plain
  // 가구 안에서 나오거나 들어갈 때는 그 가구를 따지지 않는다
  const walls = blocks.filter((w) => !inside(w, a) && !inside(w, b))
  const clear = (p: XY, q: XY) => !walls.some((w) => crosses(w, p, q))
  if (plain.every((p, i) => i === 0 || clear(plain[i - 1], p))) return plain
  const key = `${room}:${a.x},${a.y},${b.x},${b.y}`
  if (key !== detourKey) {
    detourKey = key
    detour = findDetour(a, b, walls, clear) ?? plain
  }
  return detour
}

type Block = [number, number, number, number]
let detourKey = ''
let detour: XY[] = []

function inside(w: Block, p: XY): boolean {
  return p.x > w[0] && p.x < w[2] && p.y > w[1] && p.y < w[3]
}

/** 선분(거의 가로나 세로)이 가구를 지나는가 */
function crosses(w: Block, p: XY, q: XY): boolean {
  return Math.max(p.x, q.x) > w[0] && Math.min(p.x, q.x) < w[2] && Math.max(p.y, q.y) > w[1] && Math.min(p.y, q.y) < w[3]
}

/** 가구에 들어간 점을 가장 가까운 빈 바닥으로 옮긴다 (앞쪽으로) */
export function freeSpot(room: RoomId, p: XY): XY {
  let y = p.y
  for (const w of [...(ROOMS[room].blocks ?? [])].sort((m, n) => m[3] - n[3])) if (inside(w, { x: p.x, y })) y = w[3] + 0.01
  return { x: p.x, y }
}

/** 꺾을 때마다 이만큼 더 먼 것으로 친다 (자주 꺾지 않게) */
const TURN_COST = 0.08

/** 가구를 피해 옆과 앞뒤로만 가는 가장 짧은 길. 꺾는 곳은 가구의 모서리와 출발, 도착 지점의 가로세로 줄 위에 있다 */
function findDetour(a: XY, b: XY, walls: Block[], clear: (p: XY, q: XY) => boolean): XY[] | null {
  const E = 0.006
  const uniq = (v: number[]) => [...new Set(v)].sort((m, n) => m - n)
  const xs = uniq([a.x, b.x, ...walls.flatMap((w) => [w[0] - E, w[2] + E]).filter((x) => x > 0.06 && x < 0.94)])
  const ys = uniq([a.y, b.y, ...walls.flatMap((w) => [w[1] - E, w[3] + E]).filter((y) => y > 0.4 && y < 0.88)])
  // 상태: 줄의 교차점 하나와 그곳에 온 방향 (0 옆으로, 1 앞뒤로)
  const id = (i: number, j: number, d: number) => (i * ys.length + j) * 2 + d
  const total = xs.length * ys.length * 2
  const cost = new Array<number>(total).fill(Infinity)
  const from = new Array<number>(total).fill(-1)
  const done = new Array<boolean>(total).fill(false)
  const at = (n: number): XY => ({ x: xs[Math.floor(n / 2 / ys.length)], y: ys[Math.floor(n / 2) % ys.length] })
  for (const d of [0, 1]) cost[id(xs.indexOf(a.x), ys.indexOf(a.y), d)] = 0
  const goal = [0, 1].map((d) => id(xs.indexOf(b.x), ys.indexOf(b.y), d))
  for (;;) {
    let n = -1
    for (let k = 0; k < total; k++) if (!done[k] && cost[k] < Infinity && (n < 0 || cost[k] < cost[n])) n = k
    if (n < 0) return null
    if (goal.includes(n)) {
      const path: XY[] = []
      for (let k = n; k >= 0; k = from[k]) path.unshift(at(k))
      // 한 줄로 이어지는 점은 뺀다
      return path.filter((p, i) => i === 0 || i === path.length - 1 || !((path[i - 1].x === p.x && path[i + 1].x === p.x) || (path[i - 1].y === p.y && path[i + 1].y === p.y)))
    }
    done[n] = true
    const i = Math.floor(n / 2 / ys.length)
    const j = Math.floor(n / 2) % ys.length
    const steps: [number, number, number][] = [[i - 1, j, 0], [i + 1, j, 0], [i, j - 1, 1], [i, j + 1, 1]]
    for (const [x, y, d] of steps) {
      if (x < 0 || y < 0 || x >= xs.length || y >= ys.length) continue
      const m = id(x, y, d)
      if (done[m] || !clear(at(n), at(m))) continue
      const c = cost[n] + leg(at(n), at(m)).len + (d === n % 2 ? 0 : TURN_COST)
      if (c < cost[m]) {
        cost[m] = c
        from[m] = n
      }
    }
  }
}

function plainLegs(a: XY, b: XY): XY[] {
  const dx = Math.abs(b.x - a.x)
  const dy = (Math.abs(b.y - a.y) * 16) / 9
  if (dx < SMALL_LEG || dy < SMALL_LEG) return [a, b]
  const corner = b.y < a.y ? { x: b.x, y: a.y } : { x: a.x, y: b.y }
  return [a, corner, b]
}

/** 한 구간의 방향과 걷는 거리 (앞뒤로 가는 구간은 원근만큼 더 멀다) */
function leg(p: XY, q: XY): { len: number; dir: Heading; left: boolean } {
  const dx = q.x - p.x
  const dy = ((q.y - p.y) * 16) / 9
  if (Math.abs(dy) > Math.abs(dx)) return { len: Math.hypot(dx, dy / DEPTH), dir: dy > 0 ? 'front' : 'back', left: false }
  return { len: Math.hypot(dx, dy), dir: 'side', left: dx < 0 }
}

/** 걷기용: 처음과 끝의 15%만 속도를 올리고 내리고, 가운데는 일정하게 간다 */
export function pace(f: number): number {
  const t = Math.min(1, Math.max(0, f))
  const r = 0.15
  const peak = 1 / (1 - r)
  if (t < r) return (peak * t * t) / (2 * r)
  if (t > 1 - r) return 1 - (peak * (1 - t) * (1 - t)) / (2 * r)
  return peak * (t - r / 2)
}

/** 길 전체의 걷는 거리 */
export function legsLength(pts: XY[]): number {
  let len = 0
  for (let i = 1; i < pts.length; i++) len += leg(pts[i - 1], pts[i]).len
  return len
}

/** 길을 f(0 ~ 1)만큼 간 곳과 그때 보는 방향 */
export function alongLegs(pts: XY[], f: number): { x: number; y: number; dir: Heading; left: boolean } {
  let d = Math.min(1, Math.max(0, f)) * legsLength(pts)
  for (let i = 1; i < pts.length; i++) {
    const g = leg(pts[i - 1], pts[i])
    if (d <= g.len || i === pts.length - 1) {
      const k = g.len ? Math.min(1, d / g.len) : 1
      return { x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * k, y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * k, dir: g.dir, left: g.left }
    }
    d -= g.len
  }
  const last = pts[pts.length - 1]
  return { x: last.x, y: last.y, dir: 'side', left: false }
}

/** 방 화면에서 두 점 사이의 거리 (방 그림 폭을 1로 본 길이). 그림은 세로 9:16 */
export function roomDistance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(b.x - a.x, ((b.y - a.y) * 16) / 9)
}
