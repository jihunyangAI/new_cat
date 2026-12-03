// 집의 방 목록. 방이 늘어날 수 있다 (욕실은 M5에서 더한다. new_plan.md 5.1).
// rect: 집 단면도(정사각형 그림) 안에서 방이 차지하는 칸. 그림 한 변을 1로 본 비율.

import type { Lang } from './i18n'

export type RoomId = 'r1' | 'r2' | 'r3' | 'r4' | 'r5' | 'r6' | 'r7' | 'r8' | 'r9' | 'r10' | 'r11'

export interface Room {
  id: RoomId
  name: Record<Lang, string>
  /** 0 옥상, 1 2층, 2 1층 */
  row: 0 | 1 | 2
  rect: { x: number; y: number; w: number; h: number }
  /** 집 단면도에서 바닥 띠의 위아래 (진주가 걷는 높이). 그림 한 변을 1로 본 비율 */
  floor: [number, number]
  /** 가구가 차지한 바닥 (방 그림 비율: 왼쪽, 위, 오른쪽, 아래). 진주의 발이 들어가지 않고 돌아서 걷는다 */
  blocks?: [number, number, number, number][]
  /** 진주가 머무는 자리 */
  spots: Spot[]
  /** 방 그림에 그려진 계단 */
  stairs?: RoomStairs
  /** 계단을 다니는 진주 앞을 가리는 것 (난간). 방 그림에서 이 그림의 불투명한 곳만 오려 진주 위에 그린다 (tools/build_front.py) */
  rail?: string
  /** 진주 앞을 가리는 물건의 테두리 (욕조 앞벽). 방 그림 안의 점들 (비율). 진주가 그 뒤에 있을 때만 가린다 */
  front?: [number, number][]
}

export interface StairPt {
  x: number
  y: number
  size: number
  step?: boolean
  side?: boolean
}

export interface RoomStairs {
  /** 집 그림의 어느 계단인지: '2-1' 1층과 2층 사이, '1-0' 2층과 옥상 사이 */
  key: '2-1' | '1-0'
  /** 집 그림의 계단 길을 어디까지(0 아래 ~ 1 위) 갔을 때 이 방 그림을 벗어나는지 */
  end: number
  /** 방 그림에서 계단이 차지하는 가로 범위 */
  x: [number, number]
  /** 방 그림에서 계단을 따라 올라가는 길 (아래 → 위). x, y: 발이 닿는 곳, size: 그 자리에서의 몸 크기.
   *  step: 앞 점에서 한 단을 디뎌 올라온 자리 (디딤판 위), side: 옆모습으로 가는 구간 */
  pts: StairPt[]
}

/** floor: 바닥 / soft: 침대, 소파, 방석 / window: 창가, 문 앞, 난간 (밖을 보는 자리) */
export type Surface = 'floor' | 'soft' | 'window'

/** x, y: 방 배경 그림(세로 9:16) 안에서 진주 발이 닿는 곳 (비율) */
export interface Spot {
  id: string
  x: number
  y: number
  /** 방 화면에서 진주의 크기 (앉은 몸 폭 정도, 그림 폭 대비) */
  size: number
  surface: Surface
  /** 높은 자리 (침대, 소파, 창턱, 욕조): 그 앞의 바닥 지점. 여기까지 걸어와서 뛰어오르고, 내려올 때도 여기로 뛰어내린다 */
  base?: [number, number]
  /** 높은 자리가 집 그림에서 어디인지 (1024 기준 px) */
  house?: [number, number]
  /** 이 자리에서만 하는 일 (bowls: 밥그릇 앞, tub: 욕조 안) */
  special?: 'bowls' | 'tub'
}

/** 1024 기준 픽셀: x0, x1, y0, y1 (이전 프로젝트 HouseView의 측정값) */
function rect(x0: number, x1: number, y0: number, y1: number) {
  return { x: x0 / 1024, y: y0 / 1024, w: (x1 - x0) / 1024, h: (y1 - y0) / 1024 }
}

export const ROOMS: Record<RoomId, Room> = {
  r9: {
    id: 'r9', name: { ko: '옥상', en: 'Rooftop', ar: 'السطح' }, row: 0, rect: rect(598, 812, 85, 300),
    floor: [268 / 1024, 298 / 1024],
    blocks: [[0, 0.5, 0.12, 0.74], [0.1, 0.5, 0.3, 0.715], [0.28, 0.5, 0.48, 0.675], [0.47, 0.4, 1, 0.66]],
    spots: [{ id: 'ledge', x: 0.495, y: 0.495, size: 0.095, surface: 'window', base: [0.495, 0.67], house: [706, 191] }, { id: 'chair', x: 0.6, y: 0.53, size: 0.075, surface: 'soft', base: [0.6, 0.675], house: [716, 236] }, { id: 'tiles', x: 0.36, y: 0.71, size: 0.17, surface: 'floor' }, { id: 'floor', x: 0.55, y: 0.84, size: 0.215, surface: 'floor' }],
  },
  r3: {
    id: 'r3', name: { ko: '샤이카 방', en: "Shaikha's room", ar: 'غرفة شيخة' }, row: 1, rect: rect(185, 405, 345, 592),
    floor: [555 / 1024, 588 / 1024],
    blocks: [[0, 0.4, 0.17, 0.57], [0.1, 0.3, 0.72, 0.6], [0.74, 0.3, 1, 0.475]],
    spots: [{ id: 'bed', x: 0.47, y: 0.47, size: 0.11, surface: 'soft', base: [0.5, 0.61], house: [284, 492] }, { id: 'rug', x: 0.78, y: 0.66, size: 0.154, surface: 'floor' }, { id: 'floor', x: 0.48, y: 0.84, size: 0.231, surface: 'floor' }],
  },
  r1: {
    id: 'r1', name: { ko: '진주 방', en: "Pearl's room", ar: 'غرفة لؤلؤة' }, row: 1, rect: rect(420, 605, 345, 592),
    floor: [552 / 1024, 588 / 1024],
    blocks: [[0, 0.5, 0.3, 0.71], [0.22, 0.45, 0.72, 0.62], [0.66, 0.45, 1, 0.6], [0.74, 0.55, 1, 0.74]],
    spots: [{ id: 'bed', x: 0.47, y: 0.575, size: 0.138, surface: 'soft', base: [0.47, 0.67], house: [512, 530] }, { id: 'floor-c', x: 0.52, y: 0.82, size: 0.22, surface: 'floor' }, { id: 'floor-l', x: 0.3, y: 0.72, size: 0.176, surface: 'floor' }, { id: 'bowls', x: 0.64, y: 0.68, size: 0.176, surface: 'floor', special: 'bowls' }],
  },
  r6: {
    id: 'r6', name: { ko: '2층 복도', en: 'Upstairs hallway', ar: 'ممر الطابق الثاني' }, row: 1, rect: rect(622, 780, 345, 592),
    floor: [558 / 1024, 588 / 1024],
    // 복도 앞 → 복도 끝 → 끝에 있는 계단 아래 → 계단 위 (안쪽으로 올라가 사라짐)
    stairs: { key: '1-0', end: 1, x: [0.62, 0.69], pts: [{ x: 0.660, y: 0.8600, size: 0.232 }, { x: 0.658, y: 0.4680, size: 0.058 }, { x: 0.657, y: 0.4435, size: 0.055, step: true }, { x: 0.656, y: 0.4247, size: 0.054, step: true }, { x: 0.656, y: 0.4074, size: 0.053, step: true }, { x: 0.655, y: 0.3912, size: 0.051, step: true }, { x: 0.654, y: 0.3755, size: 0.050, step: true }, { x: 0.653, y: 0.3624, size: 0.049, step: true }, { x: 0.653, y: 0.3493, size: 0.048, step: true }, { x: 0.652, y: 0.3388, size: 0.047, step: true }, { x: 0.651, y: 0.3252, size: 0.046, step: true }, { x: 0.651, y: 0.3148, size: 0.044, step: true }, { x: 0.650, y: 0.3022, size: 0.043, step: true }, { x: 0.649, y: 0.2928, size: 0.042, step: true }, { x: 0.649, y: 0.2812, size: 0.041, step: true }, { x: 0.648, y: 0.2723, size: 0.040, step: true }, { x: 0.647, y: 0.2614, size: 0.039, step: true }, { x: 0.646, y: 0.2525, size: 0.037, step: true }, { x: 0.646, y: 0.2451, size: 0.036, step: true }, { x: 0.645, y: 0.2352, size: 0.035, step: true }] },
    blocks: [[0, 0.3, 0.12, 0.66], [0.3, 0.3, 0.47, 0.525], [0.88, 0.3, 1, 0.68]],
    spots: [{ id: 'runner', x: 0.5, y: 0.6, size: 0.115, surface: 'floor' }, { id: 'door-l', x: 0.22, y: 0.72, size: 0.17, surface: 'window' }, { id: 'door-r', x: 0.8, y: 0.71, size: 0.16, surface: 'window' }, { id: 'floor', x: 0.5, y: 0.85, size: 0.225, surface: 'floor' }],
  },
  r10: {
    id: 'r10', name: { ko: '욕실', en: 'Bathroom', ar: 'الحمّام' }, row: 1, rect: rect(795, 985, 345, 592),
    floor: [550 / 1024, 588 / 1024],
    blocks: [[0, 0.3, 0.17, 0.6], [0.12, 0.3, 0.78, 0.585], [0.74, 0.3, 1, 0.6], [0.86, 0.3, 1, 0.67]],
    spots: [{ id: 'tub', x: 0.445, y: 0.478, size: 0.2, surface: 'floor', special: 'tub', base: [0.445, 0.61], house: [876, 514] }, { id: 'mat', x: 0.45, y: 0.63, size: 0.17, surface: 'floor' }, { id: 'window', x: 0.2, y: 0.325, size: 0.095, surface: 'window', base: [0.27, 0.6], house: [828, 464] }, { id: 'floor', x: 0.5, y: 0.84, size: 0.225, surface: 'floor' }],
    // 욕조의 앞벽: 위쪽은 앞 테두리의 곡선, 아래쪽은 욕조 바닥
    front: [[0.155, 0.45], [0.2, 0.462], [0.27, 0.47], [0.36, 0.476], [0.447, 0.478], [0.54, 0.476], [0.63, 0.47], [0.7, 0.461], [0.74, 0.45], [0.735, 0.49], [0.7, 0.53], [0.63, 0.555], [0.54, 0.567], [0.36, 0.567], [0.27, 0.555], [0.2, 0.53], [0.16, 0.49]],
  },
  r8: {
    id: 'r8', name: { ko: '현관', en: 'Entrance', ar: 'المدخل' }, row: 2, rect: rect(40, 210, 625, 882),
    floor: [845 / 1024, 880 / 1024],
    blocks: [[0, 0.4, 0.56, 0.72], [0.55, 0.3, 1, 0.615]],
    spots: [{ id: 'mat', x: 0.76, y: 0.66, size: 0.15, surface: 'window' }, { id: 'shoes', x: 0.3, y: 0.74, size: 0.17, surface: 'floor' }, { id: 'floor', x: 0.52, y: 0.85, size: 0.225, surface: 'floor' }],
  },
  r5: {
    id: 'r5', name: { ko: '마즐리스', en: 'Majlis', ar: 'المجلس' }, row: 2, rect: rect(225, 405, 625, 882),
    floor: [842 / 1024, 880 / 1024],
    blocks: [[0, 0.4, 0.14, 0.6], [0, 0.3, 0.72, 0.475], [0.28, 0.46, 0.7, 0.575], [0.74, 0.3, 1, 0.5], [0.86, 0.3, 1, 0.57]],
    spots: [{ id: 'cushion', x: 0.24, y: 0.445, size: 0.085, surface: 'soft', base: [0.22, 0.53], house: [277, 779] }, { id: 'cushion-r', x: 0.84, y: 0.5, size: 0.095, surface: 'soft', base: [0.72, 0.565], house: [384, 797] }, { id: 'rug', x: 0.42, y: 0.62, size: 0.14, surface: 'floor' }, { id: 'floor', x: 0.52, y: 0.84, size: 0.225, surface: 'floor' }],
  },
  r2: {
    id: 'r2', name: { ko: '거실', en: 'Living room', ar: 'غرفة الجلوس' }, row: 2, rect: rect(420, 605, 625, 882),
    floor: [842 / 1024, 880 / 1024],
    blocks: [[0, 0.3, 0.16, 0.62], [0, 0.3, 0.64, 0.42], [0.1, 0.5, 0.39, 0.63], [0.3, 0.43, 0.71, 0.56], [0.735, 0.5, 0.97, 0.6], [0.6, 0.3, 0.74, 0.425], [0.78, 0.3, 1, 0.46]],
    spots: [{ id: 'sofa', x: 0.2, y: 0.485, size: 0.11, surface: 'soft', base: [0.2, 0.645], house: [455, 780] }, { id: 'rug', x: 0.5, y: 0.7, size: 0.165, surface: 'floor' }, { id: 'floor', x: 0.56, y: 0.86, size: 0.231, surface: 'floor' }, { id: 'window', x: 0.58, y: 0.385, size: 0.072, surface: 'window', base: [0.722, 0.46], house: [530, 752] }],
  },
  r7: {
    id: 'r7', rail: '/assets/bg/r7-front.webp', name: { ko: '계단', en: 'Stairs', ar: 'الدرج' }, row: 2, rect: rect(622, 775, 625, 882),
    floor: [858 / 1024, 880 / 1024],
    // 바닥 → 첫 계단 앞 → 층계참 (안쪽으로 올라감) → 왼쪽 위 계단 (옆으로 올라가 그림 밖으로)
    stairs: { key: '2-1', end: 0.969, x: [0.36, 0.95], pts: [{ x: 0.620, y: 0.8600, size: 0.232 }, { x: 0.620, y: 0.7200, size: 0.180 }, { x: 0.620, y: 0.6650, size: 0.168, step: true }, { x: 0.625, y: 0.6220, size: 0.157, step: true }, { x: 0.629, y: 0.5836, size: 0.147, step: true }, { x: 0.633, y: 0.5480, size: 0.138, step: true }, { x: 0.637, y: 0.5170, size: 0.129, step: true }, { x: 0.640, y: 0.4890, size: 0.122, step: true }, { x: 0.643, y: 0.4640, size: 0.116, step: true }, { x: 0.646, y: 0.4427, size: 0.110, step: true }, { x: 0.648, y: 0.4244, size: 0.105, step: true }, { x: 0.650, y: 0.4040, size: 0.100, step: true }, { x: 0.470, y: 0.3980, size: 0.096, side: true }, { x: 0.415, y: 0.3880, size: 0.095, side: true }, { x: 0.378, y: 0.3700, size: 0.095, step: true, side: true }, { x: 0.342, y: 0.3380, size: 0.095, step: true, side: true }, { x: 0.307, y: 0.3060, size: 0.095, step: true, side: true }, { x: 0.274, y: 0.2760, size: 0.095, step: true, side: true }, { x: 0.237, y: 0.2440, size: 0.095, step: true, side: true }, { x: 0.199, y: 0.2105, size: 0.095, step: true, side: true }, { x: 0.160, y: 0.1760, size: 0.095, step: true, side: true }, { x: 0.118, y: 0.1390, size: 0.095, step: true, side: true }, { x: 0.070, y: 0.0960, size: 0.095, step: true, side: true }, { x: 0.026, y: 0.0545, size: 0.095, step: true, side: true }, { x: -0.080, y: 0.0140, size: 0.095, step: true, side: true }] },
    blocks: [[0.08, 0.4, 0.4, 0.715]],
    spots: [{ id: 'bench', x: 0.8, y: 0.36, size: 0.07, surface: 'window', base: [0.72, 0.404], house: [744, 741] }, { id: 'step', x: 0.7, y: 0.66, size: 0.14, surface: 'floor' }, { id: 'sunbeam', x: 0.42, y: 0.78, size: 0.2, surface: 'floor' }],
  },
  r4: {
    id: 'r4', name: { ko: '부엌', en: 'Kitchen', ar: 'المطبخ' }, row: 2, rect: rect(790, 978, 625, 882),
    floor: [852 / 1024, 880 / 1024],
    blocks: [[0, 0.4, 0.66, 0.69], [0.67, 0.3, 1, 0.575]],
    spots: [{ id: 'fridge', x: 0.72, y: 0.585, size: 0.115, surface: 'floor' }, { id: 'island', x: 0.36, y: 0.72, size: 0.17, surface: 'floor' }, { id: 'floor', x: 0.52, y: 0.85, size: 0.225, surface: 'floor' }],
  },
  // 소풍 풀밭 (new_plan.md 5.2): 넓은 그림의 가운데 9:16을 방 그림처럼 쓴다. rect와 floor는 방 안 좌표를 그대로 옮기는 값이다
  r11: {
    id: 'r11', name: { ko: '소풍', en: 'Picnic', ar: 'كشتة' }, row: 2, rect: rect(0, 1024, 0, 1024),
    floor: [0.55, 0.9],
    // 돗자리 자리는 앞쪽 가장자리: 가운데에는 샤이카가 눕는다 (shaikha.ts)
    spots: [{ id: 'mat', x: 0.64, y: 0.655, size: 0.15, surface: 'soft' }, { id: 'mat-l', x: 0.3, y: 0.655, size: 0.15, surface: 'soft' }, { id: 'grass-l', x: 0.3, y: 0.76, size: 0.185, surface: 'floor' }, { id: 'grass-r', x: 0.7, y: 0.79, size: 0.2, surface: 'floor' }, { id: 'grass-f', x: 0.5, y: 0.87, size: 0.23, surface: 'floor' }],
  },
}

/** 소풍 풀밭. 집 안의 방이 아니라서 집 화면과 혼자 돌아다니는 길에는 없다 */
export const PICNIC: RoomId = 'r11'

/** 집 안의 방들 */
export const ROOM_IDS = (Object.keys(ROOMS) as RoomId[]).filter((id) => id !== PICNIC)

export const START_ROOM: RoomId = 'r1'
