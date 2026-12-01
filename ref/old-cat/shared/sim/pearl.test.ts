import { describe, expect, it } from 'vitest'
import { advance, callPearl, currentWant, feed, giveTreat, maybeSulk, migrate, newPearl, petSecond, treatsLeft, type PearlState } from './pearl'
import { ROOMS } from './rooms'

const T0 = Date.parse('2026-12-14T03:00:00Z') // 바레인 06:00
const H = 3_600_000

function simulate(hours: number, stepMin = 10) {
  let s = newPearl(T0)
  const seen: PearlState[] = []
  for (let t = T0; t <= T0 + hours * H; t += stepMin * 60_000) {
    s = advance(s, t)
    seen.push(s)
  }
  return seen
}

describe('진주 시뮬레이션', () => {
  it('같은 시작과 같은 시각이면 결과가 같다 (앱을 다시 열어도 하루가 바뀌지 않음)', () => {
    const a = advance(newPearl(T0), T0 + 30 * H)
    const b = advance(advance(advance(newPearl(T0), T0 + 5 * H), T0 + 17 * H), T0 + 30 * H)
    expect(b.activity).toBe(a.activity)
    expect(b.room).toBe(a.room)
    expect(b.spot).toBe(a.spot)
    expect(b.until).toBe(a.until)
    expect(b.needs.food).toBeCloseTo(a.needs.food, 6)
  })

  it('하루 동안 여러 방과 여러 일을 한다', () => {
    const seen = simulate(24)
    expect(new Set(seen.map((s) => s.room)).size).toBeGreaterThanOrEqual(3)
    expect(new Set(seen.map((s) => s.activity)).size).toBeGreaterThanOrEqual(5)
  })

  it('한낮(12~16시)에는 주로 잔다', () => {
    const seen = simulate(24 * 7, 5)
    const midday = seen.filter((s) => {
      const h = (new Date(s.t).getUTCHours() + 3) % 24
      return h >= 12 && h < 16
    })
    const sleeping = midday.filter((s) => s.activity === 'sleep').length / midday.length
    expect(sleeping).toBeGreaterThan(0.33)
  })

  it('배가 고프면 진주 방 밥그릇 앞에서 조른다', () => {
    let s = newPearl(T0)
    s = { ...s, needs: { ...s.needs, food: 0.1 }, until: T0 + 60_000 }
    s = advance(s, T0 + 2 * 60_000)
    const target = s.activity === 'walk' ? s.next : s
    // 배고프면 먼저 밥그릇 앞에서 조른다 (M3: 샤이카가 밥을 주면 먹는다)
    expect(target?.activity).toBe('beg')
    expect(target?.room).toBe('r1')
    expect(ROOMS.r1.spots.find((p) => p.id === target?.spot)?.special).toBe('bowls')
  })

  it('밥을 먹고 나면 배가 찬다, 상태 값은 0~1을 벗어나지 않는다', () => {
    const seen = simulate(24 * 3)
    for (const s of seen) {
      for (const v of Object.values(s.needs)) {
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(1)
      }
    }
    expect(Math.max(...seen.map((s) => s.needs.food))).toBeGreaterThan(0.95)
    expect(Math.min(...seen.map((s) => s.needs.food))).toBeGreaterThan(0.1)
  })

  it('방을 옮길 때는 걸어서 간다', () => {
    const seen = simulate(24 * 2, 1)
    for (let i = 1; i < seen.length; i++) {
      const a = seen[i - 1]
      const b = seen[i]
      if (a.room !== b.room && b.activity !== 'walk') {
        // 1분 간격 안에 걷기가 끝났을 수 있으니 걷기를 거쳤는지 since로 확인
        expect(b.since - a.t).toBeLessThanOrEqual(2 * 60_000 + 60_000)
      }
    }
    expect(seen.some((s) => s.activity === 'walk' && s.from && s.from.room !== s.room)).toBe(true)
  })

  it('오래 비워 두어도 빨리 계산하고, 진주가 살아 있다', () => {
    const s = advance(newPearl(T0), T0 + 40 * 24 * H)
    expect(s.t).toBe(T0 + 40 * 24 * H)
    expect(s.needs.food).toBeGreaterThan(0)
  })

  it('시계가 뒤로 가도 망가지지 않는다', () => {
    const s = advance(newPearl(T0), T0 + 5 * H)
    expect(advance(s, T0)).toBe(s)
  })
})

describe('돌봄 (M3)', () => {
  const at = T0 + 30 * H

  it('배고플 때 사료를 주면 진주 방 밥그릇으로 가서 먹는다', () => {
    let s = advance(newPearl(T0), at)
    s = { ...s, needs: { ...s.needs, food: 0.2 } }
    s = feed(s, at)
    const target = s.activity === 'walk' ? s.next! : s
    expect(target.activity).toBe('eat')
    expect(s.room).toBe('r1')
    const later = advance(s, at + 15 * 60_000)
    expect(later.needs.food).toBeGreaterThan(0.9)
    expect(later.bond).toBeGreaterThan(0)
  })

  it('배부를 때 사료를 주면 냄새만 맡는다', () => {
    let s = advance(newPearl(T0), at)
    s = { ...s, activity: 'sit', needs: { ...s.needs, food: 0.95 } }
    s = feed(s, at)
    const target = s.activity === 'walk' ? s.next! : s
    expect(target.activity).toBe('sniff')
  })

  it('간식은 하루 3번까지', () => {
    let s = advance(newPearl(T0), at)
    expect(treatsLeft(s, at)).toBe(3)
    for (let i = 0; i < 5; i++) s = giveTreat(s, at + i * 1000)
    expect(treatsLeft(s, at + 5000)).toBe(0)
    expect(s.care.treats).toBe(3)
    // 다음 날 바레인 날짜가 바뀌면 다시 3번
    expect(treatsLeft(s, at + 24 * H)).toBe(3)
  })

  it('유대감은 하루에 너무 많이 쌓이지 않는다', () => {
    let s = advance(newPearl(T0), at)
    for (let i = 0; i < 500; i++) s = petSecond(s, at + i * 1000)
    expect(s.bond).toBeLessThanOrEqual(4.0001)
    expect(s.needs.affection).toBe(1)
  })

  it('오래 조르면 언니들이 밥을 준다 (벌 없음)', () => {
    let s = advance(newPearl(T0), at)
    s = { ...s, needs: { ...s.needs, food: 0.25 }, until: at + 1000 }
    s = advance(s, at + 8 * H)
    expect(s.needs.food).toBeGreaterThan(0.5)
    expect(s.care.sistersAt).toBeGreaterThan(at)
  })

  it('하루 넘게 못 보면 삐지고, 쓰다듬으면 풀린다', () => {
    let s = advance(newPearl(T0), at)
    s = { ...s, activity: 'sit', care: { ...s.care, lastTouch: at - 30 * H } }
    s = maybeSulk(s, at)
    const target = s.activity === 'walk' ? s.next! : s
    expect(target.activity).toBe('sulk')
    s = advance(s, at + 20_000)
    s = petSecond(s, at + 21_000)
    expect(s.activity === 'sulk' || s.next?.activity === 'sulk').toBe(false)
  })

  it('원하는 것은 한 번에 하나만', () => {
    let s = advance(newPearl(T0), at)
    s = { ...s, needs: { ...s.needs, food: 0.1, water: 0.1, litter: 0.1, coat: 0.1 } }
    expect(currentWant(s)).toBe('food')
    s = { ...s, activity: 'sit', needs: { ...s.needs, food: 1 } }
    expect(currentWant(s)).toBe('water')
  })

  it('예전 저장값(M2)도 읽힌다', () => {
    const old = { ...newPearl(T0), needs: { food: 0.5, energy: 0.5, fun: 0.5, affection: 0.5 } } as unknown as PearlState
    delete (old as Partial<PearlState>).care
    const m = migrate(old)
    expect(m.needs.water).toBeGreaterThan(0)
    expect(m.care.treats).toBe(0)
    expect(m.needs.food).toBe(0.5)
  })
})

describe('집 전체 (M8)', () => {
  it('일주일 동안 9개 공간을 모두 가 보고, 밤에는 옥상에 없다', () => {
    const seen = simulate(24 * 7, 10)
    const rooms = new Set(seen.filter((s) => s.activity !== 'walk').map((s) => s.room))
    expect([...rooms].sort()).toEqual(Object.keys(ROOMS).sort())
    for (const s of seen) {
      const h = new Date(s.t + 3 * H).getUTCHours()
      if (s.activity !== 'walk' && s.room === 'r9') expect(h >= 22 || h < 6).toBe(false)
    }
  })
  it('창가·문 앞 자리는 밖을 보는 일에만 쓴다', () => {
    for (const s of simulate(24 * 3, 10)) {
      if (s.activity === 'walk') continue
      const spot = ROOMS[s.room].spots.find((p) => p.id === s.spot)!
      if (spot.surface === 'window') expect(['window', 'stretch', 'sulk', 'attention']).toContain(s.activity)
    }
  })
})

describe('층과 방 이동', () => {
  it('같은 층 옆 방, 계단으로 위·아래층', async () => {
    const { sideRoom, stairsRoom, floorsBetween } = await import('./rooms')
    expect(sideRoom('r1', 1)).toBe('r6')
    expect(sideRoom('r3', -1)).toBeNull()
    expect(stairsRoom('r2', 'up')).toBe('r6')
    expect(stairsRoom('r6', 'up')).toBe('r9')
    expect(stairsRoom('r9', 'up')).toBeNull()
    expect(stairsRoom('r1', 'down')).toBe('r7')
    expect(floorsBetween('r2', 'r9')).toBe(2)
  })
  it('모든 자리가 iPhone 화면 안에 있다', () => {
    for (const r of Object.values(ROOMS)) for (const p of r.spots) expect(p.x > 0.1 && p.x < 0.9, `${r.id}/${p.id}`).toBe(true)
  })
})

describe('따라다니기 (동작 69)', () => {
  it('유대감이 쌓이고 한가할 때만 따라온다', async () => {
    const { follow, canFollow, newPearl: np } = await import('./pearl')
    const s = { ...np(T0), activity: 'sit' as const, room: 'r1' as const, bond: 0 }
    expect(canFollow(s, 'r2')).toBe(false)
    const close = { ...s, bond: 5 }
    expect(canFollow(close, 'r2')).toBe(true)
    const f = follow(close, T0 + 1000, 'r2')
    expect(f.activity).toBe('walk')
    expect(f.room).toBe('r2')
    expect(canFollow({ ...close, activity: 'sleep' }, 'r2')).toBe(false)
  })
})

describe('집 화면에서 부르기 (callPearl)', () => {
  const base = (activity: PearlState['activity']): PearlState => ({ ...newPearl(T0), activity, room: 'r1', spot: 'floor-c', since: T0, until: T0 + H })
  it('다른 방으로 부르면 걸어오고, 챙긴 시각이 남는다 (다른 기기와 맞출 때 이 상태가 이긴다)', () => {
    const s = callPearl(base('sit'), T0 + 1000, 'r4', 'floor')
    expect(s.room).toBe('r4')
    expect(s.activity).toBe('walk')
    expect(s.next?.activity).toBe('attention')
    expect(s.care.lastTouch).toBe(T0 + 1000)
  })
  it('자고 있으면 깨어서 온다', () => {
    const s = callPearl(base('sleep'), T0 + 1000, 'r2', 'rug')
    expect(s.room).toBe('r2')
  })
  it('삐졌거나 먹는 중이면 안 온다', () => {
    for (const a of ['sulk', 'eat'] as const) {
      const b = base(a)
      expect(callPearl(b, T0 + 1000, 'r4', 'floor')).toBe(b)
    }
  })
})
