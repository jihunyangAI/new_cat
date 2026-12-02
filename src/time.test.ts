import { describe, expect, it } from 'vitest'
import { handAngles, towerDate } from './clockTower'
import { bahrainClock, bahrainDateKey, bahrainTimeOfDay, formatBahrainHHMM, lightSlot, timeOfDay } from './time'

describe('bahrainClock', () => {
  it('UTC보다 3시간 빠르다', () => {
    const c = bahrainClock(new Date('2026-12-14T18:40:00Z'))
    expect(c.hour).toBe(21)
    expect(c.minute).toBe(40)
    expect(c.minuteOfDay).toBe(21 * 60 + 40)
  })

  it('UTC 21시 이후는 바레인 다음 날이다', () => {
    const c = bahrainClock(new Date('2026-12-31T21:30:00Z'))
    expect([c.year, c.month, c.day, c.hour, c.minute]).toEqual([2027, 1, 1, 0, 30])
  })

  it('서머타임이 없어서 여름에도 UTC+3이다', () => {
    expect(bahrainClock(new Date('2026-07-01T00:00:00Z')).hour).toBe(3)
  })
})

describe('timeOfDay 경계', () => {
  const at = (h: number, m = 0) => timeOfDay(h * 60 + m)

  it.each([
    [5, 29, 'night'],
    [5, 30, 'morning'],
    [9, 59, 'morning'],
    [10, 0, 'day'],
    [16, 29, 'day'],
    [16, 30, 'sunset'],
    [18, 29, 'sunset'],
    [18, 30, 'night'],
    [0, 0, 'night'],
    [23, 59, 'night'],
  ] as const)('%i:%i → %s', (h, m, expected) => {
    expect(at(h, m)).toBe(expected)
  })

  it('범위 밖 값은 거부한다', () => {
    expect(() => timeOfDay(-1)).toThrow(RangeError)
    expect(() => timeOfDay(1440)).toThrow(RangeError)
    expect(() => timeOfDay(1.5)).toThrow(RangeError)
  })
})

describe('표시와 날짜 키', () => {
  it('바레인 시간 문자열', () => {
    expect(formatBahrainHHMM(new Date('2026-12-14T02:05:00Z'))).toBe('05:05')
  })

  it('날짜 키는 바레인 날짜 기준', () => {
    expect(bahrainDateKey(new Date('2026-12-14T21:00:00Z'))).toBe('2026-12-15')
    expect(bahrainDateKey(new Date('2026-12-14T20:59:00Z'))).toBe('2026-12-14')
  })

  it('bahrainTimeOfDay는 실제 시각을 시간대로 바꾼다', () => {
    // UTC 15:00 = 바레인 18:00 → 노을
    expect(bahrainTimeOfDay(new Date('2026-12-14T15:00:00Z'))).toBe('sunset')
  })
})

describe('lightSlot (조명 5단계)', () => {
  it.each([
    [22 * 60 + 59, 'night'],
    [23 * 60, 'late'],
    [2 * 60, 'late'],
    [5 * 60 + 29, 'late'],
    [5 * 60 + 30, 'morning'],
    [12 * 60, 'day'],
    [17 * 60, 'sunset'],
    [19 * 60, 'night'],
  ])('%i분 → %s', (m, slot) => {
    expect(lightSlot(m)).toBe(slot)
  })
})

describe('옥상 시계탑', () => {
  it('바늘이 바레인 시각을 가리킨다', () => {
    // 바레인 15:30:15
    expect(handAngles(Date.parse('2026-12-14T12:30:15Z'))).toEqual({ hour: 105.125, minute: 181.5, second: 90 })
    expect(handAngles(Date.parse('2026-12-14T21:00:00Z'))).toEqual({ hour: 0, minute: 0, second: 0 })
  })

  it('날짜는 바레인 날짜이고 언어를 따른다', () => {
    const t = Date.parse('2026-12-31T21:30:00Z')
    expect(towerDate(t, 'ko')).toEqual(['1월 1일', '금요일 · 2027'])
    expect(towerDate(t, 'en')).toEqual(['1 January', 'Friday · 2027'])
    expect(towerDate(t, 'ar')[0]).toContain('يناير')
  })
})
