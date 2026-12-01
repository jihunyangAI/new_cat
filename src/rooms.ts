// 집의 방 목록. 방이 늘어날 수 있다 (욕실은 M5에서 더한다. new_plan.md 5.1).
// rect: 집 단면도(정사각형 그림) 안에서 방이 차지하는 칸. 그림 한 변을 1로 본 비율.

import type { Lang } from './i18n'

export type RoomId = 'r1' | 'r2' | 'r3' | 'r4' | 'r5' | 'r6' | 'r7' | 'r8' | 'r9'

export interface Room {
  id: RoomId
  name: Record<Lang, string>
  /** 0 옥상, 1 2층, 2 1층 */
  row: 0 | 1 | 2
  rect: { x: number; y: number; w: number; h: number }
  /** 집 단면도에서 바닥 띠의 위아래 (진주가 걷는 높이). 그림 한 변을 1로 본 비율 */
  floor: [number, number]
  /** 진주가 머무는 자리 */
  spots: Spot[]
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
    spots: [{ id: 'ledge', x: 0.42, y: 0.49, size: 0.075, surface: 'window' }, { id: 'chair', x: 0.6, y: 0.53, size: 0.075, surface: 'soft' }, { id: 'tiles', x: 0.36, y: 0.71, size: 0.17, surface: 'floor' }, { id: 'floor', x: 0.55, y: 0.84, size: 0.215, surface: 'floor' }],
  },
  r3: {
    id: 'r3', name: { ko: '샤이카 방', en: "Shaikha's room", ar: 'غرفة شيخة' }, row: 1, rect: rect(185, 405, 345, 592),
    floor: [555 / 1024, 588 / 1024],
    spots: [{ id: 'bed', x: 0.47, y: 0.47, size: 0.11, surface: 'soft' }, { id: 'rug', x: 0.78, y: 0.66, size: 0.154, surface: 'floor' }, { id: 'floor', x: 0.48, y: 0.84, size: 0.231, surface: 'floor' }],
  },
  r1: {
    id: 'r1', name: { ko: '진주 방', en: "Pearl's room", ar: 'غرفة لؤلؤة' }, row: 1, rect: rect(420, 605, 345, 592),
    floor: [552 / 1024, 588 / 1024],
    spots: [{ id: 'bed', x: 0.47, y: 0.575, size: 0.138, surface: 'soft' }, { id: 'floor-c', x: 0.52, y: 0.82, size: 0.22, surface: 'floor' }, { id: 'floor-l', x: 0.3, y: 0.72, size: 0.176, surface: 'floor' }, { id: 'bowls', x: 0.64, y: 0.68, size: 0.176, surface: 'floor', special: 'bowls' }],
  },
  r6: {
    id: 'r6', name: { ko: '2층 복도', en: 'Upstairs hallway', ar: 'ممر الطابق الثاني' }, row: 1, rect: rect(622, 825, 345, 592),
    floor: [558 / 1024, 588 / 1024],
    spots: [{ id: 'runner', x: 0.5, y: 0.6, size: 0.115, surface: 'floor' }, { id: 'door-l', x: 0.22, y: 0.72, size: 0.17, surface: 'window' }, { id: 'door-r', x: 0.8, y: 0.71, size: 0.16, surface: 'window' }, { id: 'floor', x: 0.5, y: 0.85, size: 0.225, surface: 'floor' }],
  },
  r8: {
    id: 'r8', name: { ko: '현관', en: 'Entrance', ar: 'المدخل' }, row: 2, rect: rect(40, 210, 625, 882),
    floor: [845 / 1024, 880 / 1024],
    spots: [{ id: 'mat', x: 0.76, y: 0.66, size: 0.15, surface: 'window' }, { id: 'shoes', x: 0.3, y: 0.74, size: 0.17, surface: 'floor' }, { id: 'floor', x: 0.52, y: 0.85, size: 0.225, surface: 'floor' }],
  },
  r5: {
    id: 'r5', name: { ko: '마즐리스', en: 'Majlis', ar: 'المجلس' }, row: 2, rect: rect(225, 405, 625, 882),
    floor: [842 / 1024, 880 / 1024],
    spots: [{ id: 'cushion', x: 0.42, y: 0.445, size: 0.085, surface: 'soft' }, { id: 'cushion-r', x: 0.84, y: 0.5, size: 0.095, surface: 'soft' }, { id: 'rug', x: 0.42, y: 0.62, size: 0.14, surface: 'floor' }, { id: 'floor', x: 0.52, y: 0.84, size: 0.225, surface: 'floor' }],
  },
  r2: {
    id: 'r2', name: { ko: '거실', en: 'Living room', ar: 'غرفة الجلوس' }, row: 2, rect: rect(420, 605, 625, 882),
    floor: [842 / 1024, 880 / 1024],
    spots: [{ id: 'sofa', x: 0.2, y: 0.485, size: 0.11, surface: 'soft' }, { id: 'rug', x: 0.5, y: 0.7, size: 0.165, surface: 'floor' }, { id: 'floor', x: 0.56, y: 0.86, size: 0.231, surface: 'floor' }, { id: 'window', x: 0.55, y: 0.385, size: 0.072, surface: 'window' }],
  },
  r7: {
    id: 'r7', name: { ko: '계단', en: 'Stairs', ar: 'الدرج' }, row: 2, rect: rect(622, 775, 625, 882),
    floor: [858 / 1024, 880 / 1024],
    spots: [{ id: 'bench', x: 0.8, y: 0.36, size: 0.07, surface: 'window' }, { id: 'step', x: 0.7, y: 0.66, size: 0.14, surface: 'floor' }, { id: 'sunbeam', x: 0.42, y: 0.78, size: 0.2, surface: 'floor' }],
  },
  r4: {
    id: 'r4', name: { ko: '부엌', en: 'Kitchen', ar: 'المطبخ' }, row: 2, rect: rect(790, 978, 625, 882),
    floor: [852 / 1024, 880 / 1024],
    spots: [{ id: 'fridge', x: 0.72, y: 0.585, size: 0.115, surface: 'floor' }, { id: 'island', x: 0.36, y: 0.72, size: 0.17, surface: 'floor' }, { id: 'floor', x: 0.52, y: 0.85, size: 0.225, surface: 'floor' }],
  },
}

export const ROOM_IDS = Object.keys(ROOMS) as RoomId[]

export const START_ROOM: RoomId = 'r1'
