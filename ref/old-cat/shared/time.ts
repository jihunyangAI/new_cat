// 바레인 시간 유틸리티 (doc/plan.md 4장 "실시간으로 산다", doc/interior.md 4장 시간대별 조명)
// 바레인은 UTC+3 고정이고 서머타임이 없다. 그래서 Intl 시간대 데이터에 기대지 않고 직접 계산한다.

export const BAHRAIN_UTC_OFFSET_MINUTES = 3 * 60

export type TimeOfDay = 'morning' | 'day' | 'sunset' | 'night'

export interface BahrainClock {
  /** 바레인 기준 연, 월(1-12), 일 */
  year: number
  month: number
  day: number
  /** 바레인 기준 시(0-23), 분(0-59) */
  hour: number
  minute: number
  /** 자정부터 지난 분 (0-1439) */
  minuteOfDay: number
}

export function bahrainClock(now: Date = new Date()): BahrainClock {
  const shifted = new Date(now.getTime() + BAHRAIN_UTC_OFFSET_MINUTES * 60_000)
  const hour = shifted.getUTCHours()
  const minute = shifted.getUTCMinutes()
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour,
    minute,
    minuteOfDay: hour * 60 + minute,
  }
}

// 시간대 경계 (분 단위, 바레인 시간)
const MORNING_START = 5 * 60 + 30 // 05:30
const DAY_START = 10 * 60 // 10:00
const SUNSET_START = 16 * 60 + 30 // 16:30
const NIGHT_START = 18 * 60 + 30 // 18:30

export function timeOfDay(minuteOfDay: number): TimeOfDay {
  if (minuteOfDay < 0 || minuteOfDay >= 24 * 60 || !Number.isInteger(minuteOfDay)) {
    throw new RangeError(`minuteOfDay out of range: ${minuteOfDay}`)
  }
  if (minuteOfDay >= MORNING_START && minuteOfDay < DAY_START) return 'morning'
  if (minuteOfDay >= DAY_START && minuteOfDay < SUNSET_START) return 'day'
  if (minuteOfDay >= SUNSET_START && minuteOfDay < NIGHT_START) return 'sunset'
  return 'night'
}

export function bahrainTimeOfDay(now: Date = new Date()): TimeOfDay {
  return timeOfDay(bahrainClock(now).minuteOfDay)
}

/** 바레인 날짜 키 (예: "2026-12-14"). 일기, 하루 마감 기준. */
export function bahrainDateKey(now: Date = new Date()): string {
  const c = bahrainClock(now)
  return `${c.year}-${String(c.month).padStart(2, '0')}-${String(c.day).padStart(2, '0')}`
}

/** 화면 표시용 "21:40" */
export function formatBahrainHHMM(now: Date = new Date()): string {
  const c = bahrainClock(now)
  return `${String(c.hour).padStart(2, '0')}:${String(c.minute).padStart(2, '0')}`
}

/** 배경 조명 5단계: 밤을 둘로 나눠 23:00~05:30은 불이 꺼진 "늦은 밤" (doc/assets/m1-backgrounds.md) */
export type LightSlot = TimeOfDay | 'late'

const LATE_START = 23 * 60 // 23:00

export function lightSlot(minuteOfDay: number): LightSlot {
  const tod = timeOfDay(minuteOfDay)
  if (tod === 'night' && (minuteOfDay >= LATE_START || minuteOfDay < MORNING_START)) return 'late'
  return tod
}

export function bahrainLightSlot(now: Date = new Date()): LightSlot {
  return lightSlot(bahrainClock(now).minuteOfDay)
}
