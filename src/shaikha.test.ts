import { describe, expect, it } from 'vitest'
import { STAND_X, shaikhaAt } from './shaikha'

describe('소풍의 샤이카', () => {
  const since = Date.UTC(2026, 11, 3, 9, 0)

  it('걸어 들어와 서고, 눕고, 쉬다가 일어나 걸어 나간 뒤 다시 들어온다', () => {
    const order: string[] = []
    for (let t = 0; t < 12 * 60_000; t += 100) {
      const seg = shaikhaAt(since, since + t).seg
      if (order[order.length - 1] !== seg) order.push(seg)
    }
    expect(order.slice(0, 10)).toEqual(['away', 'in', 'stop', 'down', 'idle', 'up', 'start', 'out', 'away', 'in'])
  })

  it('끊기지 않고 움직인다: 걸어 들어온 자리에서 눕고, 그 자리에서 일어나 나간다', () => {
    let prev = shaikhaAt(since, since)
    for (let t = 100; t < 12 * 60_000; t += 100) {
      const p = shaikhaAt(since, since + t)
      if (p.seg !== 'away' && prev.seg !== 'away') expect(Math.abs(p.x - prev.x)).toBeLessThan(0.01)
      if (p.seg !== 'in' && p.seg !== 'out' && p.seg !== 'away') expect(p.x).toBeCloseTo(STAND_X, 6)
      prev = p
    }
  })

  it('누워 있는 시간이 가장 길다', () => {
    let lying = 0
    let n = 0
    for (let t = 0; t < 60 * 60_000; t += 1000, n++) if (shaikhaAt(since, since + t).seg === 'idle') lying++
    expect(lying / n).toBeGreaterThan(0.6)
  })
})
