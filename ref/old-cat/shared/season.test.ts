import { describe, expect, it } from 'vitest'
import { SEASON_FACT, SEASON_LINE, seasonOf } from './season'

describe('시즌', () => {
  it('국경일, 라마단, 이드, 생일', () => {
    expect(seasonOf('2026-12-16')).toBe('national')
    expect(seasonOf('2027-12-17')).toBe('national')
    expect(seasonOf('2026-12-15')).toBeNull()
    expect(seasonOf('2027-02-20')).toBe('ramadan')
    expect(seasonOf('2027-03-10')).toBe('eid_fitr')
    expect(seasonOf('2027-05-17')).toBe('eid_adha')
    expect(seasonOf('2027-07-03', [{ md: '07-03', kind: 'birthday' }])).toBe('birthday')
  })
  it('모든 시즌에 3개 언어 인사와 일기 재료가 있다', () => {
    for (const [k, v] of Object.entries(SEASON_LINE)) {
      for (const l of ['en', 'ar', 'ko'] as const) expect(v[l], `${k}.${l}`).toBeTruthy()
      expect(SEASON_FACT[k as keyof typeof SEASON_FACT]).toBeTruthy()
    }
  })
})
