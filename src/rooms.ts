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
}

/** 1024 기준 픽셀: x0, x1, y0, y1 (이전 프로젝트 HouseView의 측정값) */
function rect(x0: number, x1: number, y0: number, y1: number) {
  return { x: x0 / 1024, y: y0 / 1024, w: (x1 - x0) / 1024, h: (y1 - y0) / 1024 }
}

export const ROOMS: Record<RoomId, Room> = {
  r9: { id: 'r9', name: { ko: '옥상', en: 'Rooftop', ar: 'السطح' }, row: 0, rect: rect(598, 812, 85, 300) },
  r3: { id: 'r3', name: { ko: '샤이카 방', en: "Shaikha's room", ar: 'غرفة شيخة' }, row: 1, rect: rect(185, 405, 345, 592) },
  r1: { id: 'r1', name: { ko: '진주 방', en: "Pearl's room", ar: 'غرفة لؤلؤة' }, row: 1, rect: rect(420, 605, 345, 592) },
  r6: { id: 'r6', name: { ko: '2층 복도', en: 'Upstairs hallway', ar: 'ممر الطابق الثاني' }, row: 1, rect: rect(622, 825, 345, 592) },
  r8: { id: 'r8', name: { ko: '현관', en: 'Entrance', ar: 'المدخل' }, row: 2, rect: rect(40, 210, 625, 882) },
  r5: { id: 'r5', name: { ko: '마즐리스', en: 'Majlis', ar: 'المجلس' }, row: 2, rect: rect(225, 405, 625, 882) },
  r2: { id: 'r2', name: { ko: '거실', en: 'Living room', ar: 'غرفة الجلوس' }, row: 2, rect: rect(420, 605, 625, 882) },
  r7: { id: 'r7', name: { ko: '계단', en: 'Stairs', ar: 'الدرج' }, row: 2, rect: rect(622, 775, 625, 882) },
  r4: { id: 'r4', name: { ko: '부엌', en: 'Kitchen', ar: 'المطبخ' }, row: 2, rect: rect(790, 978, 625, 882) },
}

export const ROOM_IDS = Object.keys(ROOMS) as RoomId[]

export const START_ROOM: RoomId = 'r1'
