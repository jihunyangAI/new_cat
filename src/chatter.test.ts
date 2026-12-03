import { describe, expect, it } from 'vitest'
import { hijri, pickLine, type ChatContext } from './chatter'

function rngFrom(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

const base: ChatContext = { year: 2026, month: 12, day: 4, hour: 15, hMonth: 6, hDay: 14, weather: null, picnic: false }

function many(c: ChatContext, n = 400) {
  const rng = rngFrom(7)
  const out = new Set<string>()
  for (let i = 0; i < n; i++) out.add(pickLine(c, rng).ko)
  return [...out]
}

describe('혼잣말', () => {
  it('모든 말에 한국어, 영어, 아랍어가 있다', () => {
    const rng = rngFrom(3)
    for (let i = 0; i < 300; i++) {
      const l = pickLine({ ...base, weather: { temp: 10 + (i % 35), humidity: 80, wind: i % 40, code: [0, 3, 45, 61, 95][i % 5] }, picnic: i % 2 === 0 }, rng)
      expect(l.ko.length).toBeGreaterThan(3)
      expect(l.en.length).toBeGreaterThan(3)
      expect(l.ar).toMatch(/[؀-ۿ]/)
    }
  })

  it('날씨, 바레인 이야기, 샤이카에게 하는 말을 고루 한다', () => {
    const lines = many({ ...base, weather: { temp: 24, humidity: 60, wind: 10, code: 0 } })
    expect(lines.some((l) => l.includes('24도'))).toBe(true)
    expect(lines.some((l) => l.includes('바레인'))).toBe(true)
    expect(lines.some((l) => l.includes('향수'))).toBe(true)
    expect(lines.some((l) => l.includes('커피'))).toBe(true)
    expect(lines.some((l) => l.includes('언니'))).toBe(true)
    expect(lines.some((l) => l.includes('드라마'))).toBe(true)
  })

  it('달력에 맞춘 이야기: 국경일, 라마단', () => {
    expect(many({ ...base, month: 12, day: 16 }).some((l) => l.includes('국경일'))).toBe(true)
    expect(many({ ...base, hMonth: 9, hDay: 5 }).some((l) => l.includes('라마단'))).toBe(true)
    expect(many({ ...base, month: 7, day: 1 }).some((l) => l.includes('국경일'))).toBe(false)
  })

  it('방금 한 말은 되도록 다시 하지 않는다', () => {
    const rng = rngFrom(11)
    const recent: string[] = []
    let repeats = 0
    for (let i = 0; i < 30; i++) {
      const l = pickLine(base, rng, recent)
      if (recent.includes(l.en)) repeats++
      recent.push(l.en)
      if (recent.length > 12) recent.shift()
    }
    expect(repeats).toBeLessThan(5)
  })

  it('이슬람력 날짜를 안다', () => {
    // 2026-02-19 무렵 라마단 시작 (움 알쿠라)
    const h = hijri(new Date(Date.UTC(2026, 1, 25, 9)))
    expect(h.hMonth).toBe(9)
  })
})
