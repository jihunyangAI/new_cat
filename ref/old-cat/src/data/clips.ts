// 진주 클립 목록: 하는 일(Activity)별로 어떤 클립을 쓸지 (doc/actions.md, doc/assets/m1-clips.md)
// 크기와 발 위치 같은 숫자는 tools/build_web_assets.py가 만든 clipMeta.json에서 온다.

import type { Activity } from '../../shared/sim/pearl'
import type { RoomId, Surface } from '../../shared/sim/rooms'
import { asset } from '../net/asset'
import { seasonOf } from '../../shared/season'
import metaJson from './clipMeta.json'

export interface ClipMeta {
  w: number
  h: number
  fps: number
  frames: number
  duration: number
  box: [number, number, number, number]
  union: [number, number, number, number]
  footY: number
  centerX: number
  catArea: number
  loopIoU: number
  pose: string
}

export const CLIP_META = metaJson as unknown as Record<string, ClipMeta>

export interface ClipUse {
  id: string
  /** 고르는 비율 */
  w: number
  surfaces?: Surface[]
  rooms?: RoomId[]
  /** 자동 크기 맞추기 보정 (1 = 그대로) */
  scale?: number
  /** 화면 가까이 온 클로즈업 (화면 폭에 맞춰 아래쪽에 크게) */
  closeup?: boolean
  /** 날마다 바뀌는 소품 (그날의 소품이면 더 자주) */
  prop?: DailyProp
  /** 이 클립 다음에 바로 이어서 (예: 점프 실패 → 아무 일 없던 듯 세수, 동작 14) */
  then?: string
}

/** 날마다 바뀌는 소품 (doc/interior.md 5. 살아 있는 집) */
export type DailyProp = 'clothes' | 'bag' | 'box' | 'mug'
const PROPS: DailyProp[] = ['clothes', 'bag', 'box', 'mug']

/** 바레인 날짜로 그날의 소품을 정한다 (같은 날이면 같은 소품) */
export function dailyProp(day: string): DailyProp {
  // 이드에는 쇼핑백 (이드 쇼핑, 동작 100 대신)
  if (String(seasonOf(day)).startsWith('eid')) return 'bag'
  let h = 0
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return PROPS[h % PROPS.length]
}

export const WALK_CLIP = 'a068-walk'

const FLOORISH: Surface[] = ['floor', 'soft']

/** 진주가 혼자 지낼 때 쓰는 클립 (M2). 만지기·대화 반응 클립은 M3에서 붙인다. */
export const AMBIENT: Record<Exclude<Activity, 'walk'>, ClipUse[]> = {
  sleep: [
    { id: 'a016-donut-sleep', w: 5, surfaces: FLOORISH },
    { id: 'a019-dream', w: 2, surfaces: FLOORISH },
    { id: 'a018-cover-eyes', w: 2, surfaces: FLOORISH },
    { id: 'a017-belly-sleep', w: 1.2, surfaces: FLOORISH },
    { id: 'a021-ac-melt', w: 2, surfaces: ['floor'] },
    { id: 'a022-tile-stretch', w: 1, surfaces: ['floor'], rooms: ['r2', 'r4', 'r7'] },
    { id: 'a023-tower-sleep', w: 1.5, surfaces: ['floor'], rooms: ['r1'] },
    { id: 'a025-clothes-sleep', w: 1.5, surfaces: ['soft'], rooms: ['r3'], prop: 'clothes' },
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
    { id: 'a008-look-around', w: 3 },
    { id: 'a009-ear-radar', w: 2 },
    { id: 'a012-stare', w: 2 },
    { id: 'a001-yawn', w: 1.5 },
    { id: 'a093-plane-ear', w: 1 },
    { id: 'a092-plane-watch', w: 0.8 },
    { id: 'a077-flehmen', w: 0.3 },
    // 부엌: 냉장고 앞 대기, 드립커피 구경, 원두 봉지 소리, 머그잔
    { id: 'a033-fridge-wait', w: 3, surfaces: ['floor'], rooms: ['r4'] },
    { id: 'a088-coffee-watch', w: 2.5, rooms: ['r4'] },
    { id: 'a089-bean-rustle', w: 1.2, rooms: ['r4'] },
    { id: 'a090-mug-sniff', w: 1.5, surfaces: ['floor'], rooms: ['r4', 'r5'], prop: 'mug' },
    // 마즐리스 손님 놀이
    { id: 'a095-majlis-guest', w: 3, rooms: ['r5'] },
    // 샤이카 화장대: 향수 (클로즈업)
    { id: 'a078-perfume-sniff', w: 0.7, rooms: ['r3'], closeup: true },
    { id: 'a079-perfume-pat', w: 0.5, rooms: ['r3'], closeup: true },
  ],
  window: [
    { id: 'a097-sunset-watch', w: 4 },
    { id: 'a098-door-wait', w: 2 },
    // 문 앞 (현관, 언니들 방 문)
    { id: 'a053-door-no-go', w: 3, rooms: ['r6', 'r8'] },
    { id: 'a098-door-wait', w: 3, rooms: ['r8'] },
    // 옥상·창가: 새 구경, 비행기
    { id: 'a076-chatter', w: 1.5, rooms: ['r2', 'r7', 'r9'] },
    { id: 'a092-plane-watch', w: 2.5, rooms: ['r9'] },
  ],
  play: [
    { id: 'a034-butt-wiggle', w: 2, surfaces: ['floor'] },
    { id: 'a035-pounce', w: 2, surfaces: ['floor'] },
    { id: 'a036-jump-catch', w: 1, surfaces: ['floor'] },
    { id: 'a039-ball-dribble', w: 2, surfaces: ['floor'] },
    { id: 'a040-fetch-drop', w: 1, surfaces: ['floor'] },
    { id: 'a041-bunny-kick', w: 1.5, surfaces: ['floor'] },
    { id: 'a044-box', w: 1.5, surfaces: ['floor'], rooms: ['r1', 'r2', 'r6'], prop: 'box' },
    { id: 'a045-box-periscope', w: 1, surfaces: ['floor'], rooms: ['r1', 'r2', 'r6'], prop: 'box' },
    { id: 'a046-paper-bag', w: 1, surfaces: ['floor'] },
    { id: 'a051-scratcher', w: 1.5, surfaces: ['floor'], rooms: ['r1'] },
    { id: 'a083-shopping-bag', w: 1.5, surfaces: ['floor'], rooms: ['r3'], prop: 'bag' },
    { id: 'a084-bag-peek', w: 1, surfaces: ['floor'], rooms: ['r3'], prop: 'bag' },
    { id: 'a052-sofa-scratch-freeze', w: 1.2, surfaces: ['floor'], rooms: ['r2'] },
    { id: 'a050-cup-tap', w: 1.5, surfaces: ['floor'], rooms: ['r5'] },
    { id: 'a055-jump-fail', w: 1, surfaces: ['floor'], rooms: ['r4', 'r8'], scale: 0.5, then: 'a004-face-wash' },
    { id: 'a058-gift', w: 0.8, surfaces: ['floor'], rooms: ['r1', 'r3'] },
    { id: 'a075-mirror', w: 1, surfaces: ['floor'], rooms: ['r3'] },
  ],
  eat: [
    { id: 'a027-eat', w: 4, scale: 0.82 },
    { id: 'a015-drink', w: 2, scale: 0.82 },
    { id: 'a031-pretend-bury', w: 1, scale: 0.82 },
  ],
  beg: [
    { id: 'a029-meow-food', w: 3 },
    { id: 'a030-empty-bowl', w: 2, scale: 0.85 },
    { id: 'a008-look-around', w: 1 },
  ],
  sniff: [{ id: 'a031-pretend-bury', w: 1, scale: 0.82 }],
  drink: [{ id: 'a015-drink', w: 1, scale: 0.82 }],
  sulk: [
    { id: 'a070-sulk', w: 4 },
    { id: 'a072-tail-thump', w: 1 },
  ],
  attention: [
    { id: 'a012-stare', w: 2 },
    { id: 'a008-look-around', w: 1 },
    { id: 'a064-chin-up', w: 1 },
    // 화면 가까이 와서 (클로즈업): 톡, 킁킁, 머리 박치기, 몸 비비기
    { id: 'a071-screen-tap', w: 1.5, closeup: true },
    { id: 'a067-sniff-screen', w: 1, closeup: true },
    { id: 'a060-head-bump', w: 1, closeup: true },
    { id: 'a061-body-rub', w: 0.8, closeup: true },
  ],
  stretch: [
    { id: 'a002-stretch', w: 3, surfaces: FLOORISH },
    { id: 'a003-hind-stretch', w: 2, surfaces: FLOORISH },
    { id: 'a010-shake', w: 1, surfaces: FLOORISH },
    { id: 'a001-yawn', w: 1.5 },
  ],
}

export function clipUrl(id: string): string {
  return asset(`/assets/clips/${id}.mp4`)
}

/** 모든 클립 id (테스트용) */
export function allAmbientClipIds(): string[] {
  const ids = new Set<string>([WALK_CLIP])
  for (const list of Object.values(AMBIENT)) for (const c of list) ids.add(c.id)
  return [...ids]
}
