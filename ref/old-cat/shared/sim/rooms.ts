// 방과 진주가 머무는 자리 (doc/interior.md, doc/assets/m1-backgrounds.md)
// 좌표는 배경 이미지(9:16) 기준 비율. x, y = 진주 발이 닿는 곳, size = 진주 크기 (앉은 몸 폭 정도, 이미지 폭 대비).
// 확인: python tools/preview_spots.py (방마다 모든 자리에 진주를 합성해 본다)
// iPhone 세로 화면에는 이미지 가운데 약 82%만 보이므로 자리는 x 0.12~0.88 안에 둔다.

export type RoomId = 'r1' | 'r2' | 'r3' | 'r4' | 'r5' | 'r6' | 'r7' | 'r8' | 'r9'

/** floor: 바닥 (소품 클립 가능) / soft: 침대·소파·방석 / window: 창가·문 앞·난간 (밖을 보는 자리) */
export type Surface = 'floor' | 'soft' | 'window'

export interface Spot {
  id: string
  x: number
  y: number
  size: number
  surface: Surface
  /** 이 자리에서만 하는 일 (예: 밥그릇 앞) */
  special?: 'bowls'
}

export type FloorId = 'f1' | 'f2' | 'roof'

export interface Room {
  id: RoomId
  name: { en: string; ar: string; ko: string }
  /** 지도에 쓰는 아이콘 */
  icon: string
  floor: FloorId
  /** 진주가 걸어 나가는 쪽 (방에서 나갈 때 화면 가장자리) */
  exitSide: 'left' | 'right'
  spots: Spot[]
}

export const ROOMS: Record<RoomId, Room> = {
  r1: {
    id: 'r1',
    name: { en: "Pearl's room", ar: 'غرفة لؤلؤة', ko: '진주 방' },
    icon: '🐾',
    floor: 'f2',
    exitSide: 'left',
    spots: [
      { id: 'bed', x: 0.47, y: 0.575, size: 0.138, surface: 'soft' },
      { id: 'floor-c', x: 0.52, y: 0.82, size: 0.22, surface: 'floor' },
      { id: 'floor-l', x: 0.3, y: 0.72, size: 0.176, surface: 'floor' },
      { id: 'bowls', x: 0.64, y: 0.68, size: 0.176, surface: 'floor', special: 'bowls' },
    ],
  },
  r2: {
    id: 'r2',
    name: { en: 'Living room', ar: 'غرفة الجلوس', ko: '거실' },
    icon: '🛋️',
    floor: 'f1',
    exitSide: 'right',
    spots: [
      { id: 'sofa', x: 0.2, y: 0.485, size: 0.11, surface: 'soft' },
      { id: 'rug', x: 0.5, y: 0.7, size: 0.165, surface: 'floor' },
      { id: 'floor', x: 0.56, y: 0.86, size: 0.231, surface: 'floor' },
      { id: 'window', x: 0.55, y: 0.385, size: 0.072, surface: 'window' },
    ],
  },
  r3: {
    id: 'r3',
    name: { en: "Shaikha's room", ar: 'غرفة شيخة', ko: '샤이카 방' },
    icon: '💐',
    floor: 'f2',
    exitSide: 'left',
    spots: [
      { id: 'bed', x: 0.47, y: 0.47, size: 0.11, surface: 'soft' },
      { id: 'rug', x: 0.78, y: 0.66, size: 0.154, surface: 'floor' },
      { id: 'floor', x: 0.48, y: 0.84, size: 0.231, surface: 'floor' },
    ],
  },
  r4: {
    id: 'r4',
    name: { en: 'Kitchen', ar: 'المطبخ', ko: '부엌' },
    icon: '☕',
    floor: 'f1',
    exitSide: 'right',
    spots: [
      { id: 'fridge', x: 0.72, y: 0.585, size: 0.115, surface: 'floor' },
      { id: 'island', x: 0.36, y: 0.72, size: 0.17, surface: 'floor' },
      { id: 'floor', x: 0.52, y: 0.85, size: 0.225, surface: 'floor' },
    ],
  },
  r5: {
    id: 'r5',
    name: { en: 'Majlis', ar: 'المجلس', ko: '마즐리스' },
    icon: '🫖',
    floor: 'f1',
    exitSide: 'left',
    spots: [
      { id: 'cushion', x: 0.42, y: 0.445, size: 0.085, surface: 'soft' },
      { id: 'cushion-r', x: 0.84, y: 0.5, size: 0.095, surface: 'soft' },
      { id: 'rug', x: 0.42, y: 0.62, size: 0.14, surface: 'floor' },
      { id: 'floor', x: 0.52, y: 0.84, size: 0.225, surface: 'floor' },
    ],
  },
  r6: {
    id: 'r6',
    name: { en: 'Upstairs hallway', ar: 'ممر الطابق الثاني', ko: '2층 복도' },
    icon: '🚪',
    floor: 'f2',
    exitSide: 'right',
    spots: [
      { id: 'runner', x: 0.5, y: 0.6, size: 0.115, surface: 'floor' },
      { id: 'door-l', x: 0.22, y: 0.72, size: 0.17, surface: 'window' },
      { id: 'door-r', x: 0.8, y: 0.71, size: 0.16, surface: 'window' },
      { id: 'floor', x: 0.5, y: 0.85, size: 0.225, surface: 'floor' },
    ],
  },
  r7: {
    id: 'r7',
    name: { en: 'Stairs', ar: 'الدرج', ko: '계단' },
    icon: '🪜',
    floor: 'f1',
    exitSide: 'left',
    spots: [
      { id: 'bench', x: 0.8, y: 0.36, size: 0.07, surface: 'window' },
      { id: 'step', x: 0.7, y: 0.66, size: 0.14, surface: 'floor' },
      { id: 'sunbeam', x: 0.42, y: 0.78, size: 0.2, surface: 'floor' },
    ],
  },
  r8: {
    id: 'r8',
    name: { en: 'Entrance', ar: 'المدخل', ko: '현관' },
    icon: '🚪',
    floor: 'f1',
    exitSide: 'left',
    spots: [
      { id: 'mat', x: 0.76, y: 0.66, size: 0.15, surface: 'window' },
      { id: 'shoes', x: 0.3, y: 0.74, size: 0.17, surface: 'floor' },
      { id: 'floor', x: 0.52, y: 0.85, size: 0.225, surface: 'floor' },
    ],
  },
  r9: {
    id: 'r9',
    name: { en: 'Rooftop', ar: 'السطح', ko: '옥상' },
    icon: '🌅',
    floor: 'roof',
    exitSide: 'left',
    spots: [
      { id: 'ledge', x: 0.42, y: 0.49, size: 0.075, surface: 'window' },
      { id: 'chair', x: 0.6, y: 0.53, size: 0.075, surface: 'soft' },
      { id: 'tiles', x: 0.36, y: 0.71, size: 0.17, surface: 'floor' },
      { id: 'floor', x: 0.55, y: 0.84, size: 0.215, surface: 'floor' },
    ],
  },
}

/** 층마다 좌우로 넘기는 순서 (doc/interior.md 2. 평면도) */
export const FLOORS: { id: FloorId; name: { en: string; ar: string; ko: string }; rooms: RoomId[] }[] = [
  { id: 'roof', name: { en: 'Rooftop', ar: 'السطح', ko: '옥상' }, rooms: ['r9'] },
  { id: 'f2', name: { en: '2nd floor', ar: 'الطابق الثاني', ko: '2층' }, rooms: ['r3', 'r1', 'r6'] },
  { id: 'f1', name: { en: '1st floor', ar: 'الطابق الأول', ko: '1층' }, rooms: ['r8', 'r5', 'r2', 'r7', 'r4'] },
]

/** 계단으로 다른 층에 가면 도착하는 방: 위로 / 아래로 */
const STAIRS_UP: Partial<Record<FloorId, RoomId>> = { f1: 'r6', f2: 'r9' }
const STAIRS_DOWN: Partial<Record<FloorId, RoomId>> = { roof: 'r6', f2: 'r7' }

/** 예전 순서 (M2~M7 테스트와 호환): 한 층 안에서 옆 방 */
export const ROOM_ORDER: RoomId[] = ['r3', 'r1', 'r6']

export function floorRooms(room: RoomId): RoomId[] {
  return FLOORS.find((f) => f.id === ROOMS[room].floor)!.rooms
}

/** 같은 층에서 옆 방 (없으면 null). dir: 1 = 오른쪽, -1 = 왼쪽 */
export function sideRoom(room: RoomId, dir: 1 | -1): RoomId | null {
  const list = floorRooms(room)
  const i = list.indexOf(room) + dir
  return i >= 0 && i < list.length ? list[i] : null
}

/** 계단: 위층/아래층에 도착하는 방 (없으면 null) */
export function stairsRoom(room: RoomId, dir: 'up' | 'down'): RoomId | null {
  const f = ROOMS[room].floor
  return (dir === 'up' ? STAIRS_UP[f] : STAIRS_DOWN[f]) ?? null
}

/** 두 방 사이 층 수 (걷는 시간 계산용) */
export function floorsBetween(a: RoomId, b: RoomId): number {
  const order: FloorId[] = ['f1', 'f2', 'roof']
  return Math.abs(order.indexOf(ROOMS[a].floor) - order.indexOf(ROOMS[b].floor))
}

export function spotOf(room: RoomId, spotId: string): Spot {
  const r = ROOMS[room]
  return r.spots.find((s) => s.id === spotId) ?? r.spots[0]
}

export function isRoomId(x: unknown): x is RoomId {
  return typeof x === 'string' && x in ROOMS
}
