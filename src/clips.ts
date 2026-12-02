// 진주 클립 목록: 하는 일마다 어떤 클립을 쓸지 (new_plan.md 4.3).
// 크기와 발 위치 같은 숫자는 data/clipMeta.json에서 온다.

import metaJson from './data/clipMeta.json'
import gaitJson from './data/gait.json'
import type { RoomId, Surface } from './rooms'
import { pickWeighted, type Rng } from './rng'
import type { StillAct, Toy } from './sim'

export interface ClipMeta {
  w: number
  h: number
  duration: number
  /** 클립 전체에서 진주가 지나가는 범위 (px: 왼쪽, 위, 오른쪽, 아래) */
  union: [number, number, number, number]
  /** 발이 닿는 높이, 몸 가운데 (영상 크기 대비 비율) */
  footY: number
  centerX: number
  /** 진주가 차지하는 넓이 (px²). 크기를 맞출 때 쓴다 */
  catArea: number
  /** 기준 자세. 같은 자세끼리는 시작과 끝 장면이 같아서 바로 이어 붙일 수 있다 */
  pose: string
}

export const CLIP_META = metaJson as unknown as Record<string, ClipMeta>

export interface ClipUse {
  id: string
  /** 고르는 비율 */
  w: number
  /** 이 자리에서만 (없으면 어디서나) */
  surfaces?: Surface[]
  rooms?: RoomId[]
  /** 이 방에서는 쓰지 않는다 */
  not?: RoomId[]
  /** 크기 보정 (1 = 그대로) */
  scale?: number
}

// 걷기와 달리기: 원본 클립에서 실제로 걷는 구간만 잘라 이어 붙인 반복 클립 (tools/build_gait.py)
export const WALK_CLIP = gaitJson.walk.clip
export const RUN_CLIP = gaitJson.run.clip

/** 걸음의 종류: walk 옆모습 걷기, run 옆모습 달리기, front 앞모습으로 걸어오기, back 뒷모습으로 걸어가기.
 *  perSec: 자연스러운 속도. 1초에 몸 폭(along w)이나 몸 높이(along h)의 몇 배를 화면에서 가는지.
 *  이보다 빨리 옮기면 발이 바닥에서 미끄러져 보이므로, 옮기는 속도에 맞춰 클립의 빠르기를 조절한다 */
export type Gait = 'walk' | 'run' | 'front' | 'back' | 'runFront' | 'runBack' | 'up' | 'down' | 'turn' | 'turnIn' | 'turnOut'
/** up: 뒷모습으로 뛰어오르기, down: 앞모습으로 뛰어내리기 (반복하지 않고 한 번 튼다).
 *  move: 그 클립의 어느 구간(0 ~ 1)에서 발이 땅을 떠나 있는지. 그 사이에 자리를 옮긴다.
 *  once: 제자리에서 한 번 트는 모습 (turn 옆 → 앞 → 반대쪽 옆, turnIn 옆 → 앞, turnOut 앞 → 옆) */
export const GAIT = gaitJson as Record<Gait, { clip: string; cycle: number; along: 'w' | 'h'; perSec: number; move?: [number, number]; once?: boolean }>

const FLOORISH: Surface[] = ['floor', 'soft']
const FLOOR: Surface[] = ['floor']

/** 진주가 혼자 지낼 때 쓰는 클립 */
export const AMBIENT: Record<StillAct, ClipUse[]> = {
  sleep: [
    { id: 'a016-donut-sleep', w: 5, surfaces: FLOORISH },
    { id: 'a019-dream', w: 2, surfaces: FLOORISH },
    { id: 'a018-cover-eyes', w: 2, surfaces: FLOORISH },
    { id: 'a017-belly-sleep', w: 1.2, surfaces: FLOORISH },
    { id: 'a021-ac-melt', w: 2, surfaces: FLOOR },
    { id: 'a022-tile-stretch', w: 1, surfaces: FLOOR, rooms: ['r2', 'r4', 'r7'] },
    // 창가에서 잠들었을 때
    { id: 'a016-donut-sleep', w: 1, surfaces: ['window'] },
  ],
  loaf: [
    { id: 'a006-loaf', w: 5 },
    { id: 'a072-tail-thump', w: 1.5 },
    { id: 'a095-majlis-guest', w: 3, rooms: ['r5'] },
  ],
  groom: [
    { id: 'a004-face-wash', w: 3 },
    { id: 'a005-cello-groom', w: 2, surfaces: FLOORISH },
    { id: 'a028-lick-lips', w: 1 },
    { id: 'a011-blep', w: 0.8 },
  ],
  sit: [
    // 소풍: 풀 냄새 맡기
    { id: 'a101-sniff-grass', w: 7, surfaces: FLOOR, rooms: ['r11'] },
    { id: 'a008-look-around', w: 3 },
    { id: 'a009-ear-radar', w: 2 },
    { id: 'a012-stare', w: 2 },
    { id: 'a001-yawn', w: 1.5 },
    { id: 'a059-slow-blink', w: 1.5 },
    { id: 'a093-plane-ear', w: 1 },
    { id: 'a077-flehmen', w: 0.3 },
    // 작은 버릇: 야옹, 재채기, 기지개, 몸 털기
    { id: 'a029-meow-food', w: 0.9 },
    { id: 'a080-sneeze', w: 0.4 },
    { id: 'a002-stretch', w: 0.8, surfaces: FLOORISH },
    { id: 'a003-hind-stretch', w: 0.6, surfaces: FLOORISH },
    { id: 'a010-shake', w: 0.5, surfaces: FLOORISH },
    // 부엌: 냉장고 앞 대기, 드립커피 구경, 원두 봉지 소리
    { id: 'a033-fridge-wait', w: 3, surfaces: FLOOR, rooms: ['r4'] },
    { id: 'a088-coffee-watch', w: 2.5, rooms: ['r4'] },
    { id: 'a089-bean-rustle', w: 1.2, rooms: ['r4'] },
  ],
  window: [
    { id: 'a097-sunset-watch', w: 4 },
    { id: 'a098-door-wait', w: 2 },
    // 문 앞 (현관, 2층 복도의 방 문)
    { id: 'a053-door-no-go', w: 3, rooms: ['r6', 'r8'] },
    { id: 'a098-door-wait', w: 3, rooms: ['r8'] },
    // 옥상, 창가: 새 구경, 비행기
    { id: 'a076-chatter', w: 1.5, rooms: ['r2', 'r7', 'r9'] },
    { id: 'a092-plane-watch', w: 2.5, rooms: ['r9'] },
  ],
  play: [
    // 소풍: 나비 쫓기
    { id: 'a102-butterfly', w: 14, rooms: ['r11'] },
    { id: 'a034-butt-wiggle', w: 2 },
    { id: 'a035-pounce', w: 2 },
    { id: 'a036-jump-catch', w: 1 },
    { id: 'a039-ball-dribble', w: 2, not: ['r11'] },
    { id: 'a041-bunny-kick', w: 1.5, not: ['r11'] },
    { id: 'a044-box', w: 1, rooms: ['r1', 'r2', 'r6'] },
    { id: 'a046-paper-bag', w: 1, not: ['r11'] },
    { id: 'a051-scratcher', w: 1.5, rooms: ['r1'] },
    { id: 'a050-cup-tap', w: 1.5, rooms: ['r5'] },
  ],
  // 돌봄 (new_plan.md 5장)
  eat: [{ id: 'a027-eat', w: 1, scale: 0.82 }],
  drink: [{ id: 'a015-drink', w: 1, scale: 0.82 }],
  beg: [
    { id: 'a029-meow-food', w: 3 },
    { id: 'a030-empty-bowl', w: 2, scale: 0.85 },
  ],
  pet: [
    { id: 'a063-purr-pet', w: 4 },
    { id: 'a064-chin-up', w: 2 },
    { id: 'a066-belly-pet', w: 1, surfaces: FLOORISH },
    { id: 'a065-belly-trap', w: 0.6, surfaces: FLOORISH },
    { id: 'a062-knead', w: 1.5, surfaces: ['soft'] },
  ],
  treat: [{ id: 'a032-churu', w: 1 }],
  // 목욕: 뚱한 얼굴로 참는다
  bath: [
    { id: 'a070-sulk', w: 1 },
  ],
  shake: [{ id: 'a010-shake', w: 1 }],
  // 깨어나기: 하품, 기지개
  wake: [
    { id: 'a001-yawn', w: 3 },
    { id: 'a002-stretch', w: 2, surfaces: FLOORISH },
    { id: 'a003-hind-stretch', w: 1, surfaces: FLOORISH },
  ],
  // 장난감 놀이는 TOY_CLIPS에서 고른다 (장난감이 정해지지 않았을 때만 이것을 쓴다)
  toy: [{ id: 'a034-butt-wiggle', w: 1 }],
}

/** 장난감별 놀이 클립 */
export const TOY_CLIPS: Record<Toy, ClipUse[]> = {
  feather: [
    { id: 'a034-butt-wiggle', w: 2 },
    { id: 'a035-pounce', w: 2 },
    { id: 'a036-jump-catch', w: 2 },
    { id: 'a041-bunny-kick', w: 1 },
  ],
  laser: [
    { id: 'a037-laser', w: 3 },
    { id: 'a038-laser-where', w: 2 },
    { id: 'a034-butt-wiggle', w: 1 },
  ],
  ball: [
    { id: 'a039-ball-dribble', w: 3 },
    { id: 'a040-fetch-drop', w: 2 },
    { id: 'a035-pounce', w: 1 },
  ],
}

export function clipUrl(id: string): string {
  return `/assets/clips/${id}.mp4`
}

/** 이 방, 이 자리에서 쓸 수 있는 클립 */
export function clipsFor(act: StillAct, room: RoomId, surface: Surface): ClipUse[] {
  const fit = AMBIENT[act].filter((c) => (!c.surfaces || c.surfaces.includes(surface)) && (!c.rooms || c.rooms.includes(room)) && !c.not?.includes(room))
  return fit.length ? fit : AMBIENT[act]
}

/** 클립 하나 고르기. 방금 쓴 것(last)은 되도록 피한다 */
export function pickClip(act: StillAct, room: RoomId, surface: Surface, last: string, rng: Rng, toy?: Toy): ClipUse {
  const fit = act === 'toy' && toy ? TOY_CLIPS[toy] : clipsFor(act, room, surface)
  const fresh = fit.filter((c) => c.id !== last)
  // 방금 클립과 같은 자세면 끊김 없이 이어지므로 훨씬 자주 고른다.
  // 자세가 다른 클립으로 넘어가면 몸이 겹쳐 바뀌어서 어색하다
  const pose = CLIP_META[last]?.pose
  return pickWeighted(rng, fresh.length ? fresh : fit, (c) => c.w * (pose && CLIP_META[c.id]?.pose === pose ? 6 : 1))
}

/** 목록에 있는 모든 클립 (테스트용) */
export function allClipIds(): string[] {
  const ids = new Set<string>(Object.values(GAIT).map((g) => g.clip))
  for (const list of [...Object.values(AMBIENT), ...Object.values(TOY_CLIPS)]) for (const c of list) ids.add(c.id)
  return [...ids]
}
