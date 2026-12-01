import { describe, expect, it } from 'vitest'
import { advance, call, feed, giveTreat, giveWater, initCat, needsAt, pet, reviveCat, startToy, stopToy, whereNow, type Cat } from './sim'

const SEC = 1000
const MIN = 60 * SEC
const HOUR = 60 * MIN

/** 바레인 시각 h시의 ms (2026-12-02) */
function bahrain(h: number, m = 0) {
  return Date.UTC(2026, 11, 2, h - 3, m)
}

/** 깨어서 가만히 있는 진주 (저녁 7시, 거실 바닥) */
function awake(at = bahrain(19)): Cat {
  return { ...initCat(at, 4), place: { room: 'r2', x: 0.5, y: 0.8 }, act: 'sit', since: at, until: at + 30 * SEC, walk: undefined }
}

/** from부터 ms 동안 step 간격으로 지켜본다 */
function watch(cat: Cat, from: number, ms: number, step: number, see: (cat: Cat, t: number) => void): Cat {
  for (let t = from; t <= from + ms; t += step) {
    cat = advance(cat, t)
    see(cat, t)
  }
  return cat
}

describe('상태 값', () => {
  it('늘 0과 1 사이에 있다 (돌보지 않아도, 며칠이 지나도)', () => {
    watch(initCat(bahrain(6), 21), bahrain(6), 72 * HOUR, 5 * MIN, (cat, t) => {
      const n = needsAt(cat, t)
      for (const v of Object.values(n)) {
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(1)
      }
    })
  })

  it('밥을 안 주면 배가 고파져서 빈 그릇 앞에서 조르지만, 계속 잘 지낸다', () => {
    const acts = new Set<string>()
    const last = watch(initCat(bahrain(6), 8), bahrain(6), 30 * HOUR, 20 * SEC, (cat) => acts.add(cat.act))
    expect(acts).toContain('beg')
    expect(needsAt(last, bahrain(6) + 30 * HOUR).food).toBeLessThan(0.3)
    for (const a of ['sleep', 'sit', 'walk', 'groom']) expect(acts).toContain(a)
  })

  it('자면 기운이 차고 깨어 있으면 줄어든다', () => {
    const t = bahrain(13)
    const base = awake(t)
    const asleep: Cat = { ...base, act: 'sleep', until: t + 2 * HOUR, needs: { ...base.needs, energy: 0.3 } }
    expect(needsAt(asleep, t + HOUR).energy).toBeGreaterThan(0.6)
    const up: Cat = { ...base, until: t + 2 * HOUR, needs: { ...base.needs, energy: 0.6 } }
    expect(needsAt(up, t + HOUR).energy).toBeLessThan(0.6)
  })
})

describe('밥, 물, 간식', () => {
  it('밥을 주면 그릇으로 달려가서 먹고 배가 찬다', () => {
    const t = bahrain(19)
    let cat = { ...awake(t), needs: { food: 0.2, energy: 0.8, fun: 0.6, clean: 0.9 }, bowl: { food: 0, water: 0 } }
    cat = feed(cat, t)
    expect(cat.bowl.food).toBe(1)
    expect(cat.act).toBe('run')
    expect(cat.walk?.then).toBe('eat')
    const acts: string[] = []
    cat = watch(cat, t, 2 * MIN, SEC, (c) => acts.push(c.act))
    expect(acts).toContain('eat')
    expect(needsAt(cat, t + 2 * MIN).food).toBeGreaterThan(0.6)
    expect(cat.bowl.food).toBeLessThan(1)
    // 먹은 곳은 밥그릇 앞
    const ate = acts.indexOf('eat')
    expect(whereNow(advance(feed({ ...awake(t), needs: { ...cat.needs, food: 0.2 } }, t), t + ate * SEC), t + ate * SEC).room).toBe('r1')
  })

  it('자고 있으면 그릇만 채워지고 깨우지 않는다', () => {
    const t = bahrain(2)
    const asleep: Cat = { ...awake(t), act: 'sleep', until: t + 30 * MIN }
    const cat = feed(asleep, t)
    expect(cat.act).toBe('sleep')
    expect(cat.bowl.food).toBe(1)
    expect(giveWater(asleep, t).act).toBe('sleep')
  })

  it('배가 부르면 밥을 줘도 먹으러 오지 않는다', () => {
    const t = bahrain(19)
    const full = { ...awake(t), needs: { food: 0.95, energy: 0.8, fun: 0.6, clean: 0.9 } }
    expect(feed(full, t).walk).toBeUndefined()
  })

  it('물을 주면 와서 마신다', () => {
    const t = bahrain(19)
    const acts = new Set<string>()
    watch(giveWater(awake(t), t), t, MIN, SEC, (c) => acts.add(c.act))
    expect(acts).toContain('drink')
  })

  it('간식은 자다가도 일어나서 보고 있는 방으로 온다', () => {
    const t = bahrain(2)
    const asleep: Cat = { ...awake(t), place: { room: 'r1', x: 0.47, y: 0.575, spot: 'bed' }, act: 'sleep', until: t + 30 * MIN }
    let cat = giveTreat(asleep, t, 'r4')
    expect(cat.act).toBe('run')
    let ate = false
    cat = watch(cat, t, MIN, SEC, (c, at) => {
      if (c.act === 'treat') {
        ate = true
        expect(whereNow(c, at).room).toBe('r4')
      }
    })
    expect(ate).toBe(true)
  })
})

describe('쓰다듬기, 놀기, 부르기', () => {
  it('쓰다듬으면 즐거워지고, 빗질하면 깨끗해진다', () => {
    const t = bahrain(19)
    const start = { ...awake(t), needs: { food: 0.7, energy: 0.8, fun: 0.3, clean: 0.3 } }
    const a = pet(start, t, false)
    expect(a.reply).toBe('ok')
    expect(a.cat.act).toBe('pet')
    expect(needsAt(a.cat, t + 5 * SEC).fun).toBeGreaterThan(0.33)
    const b = pet(start, t, true)
    expect(needsAt(b.cat, t + 5 * SEC).clean).toBeGreaterThan(0.4)
    // 계속 쓰다듬으면 이어진다
    const more = pet(a.cat, t + 3 * SEC, false)
    expect(more.cat.since).toBe(a.cat.since)
    expect(more.cat.until).toBeGreaterThan(a.cat.until)
  })

  it('자는 진주는 쓰다듬어도, 놀자고 해도, 불러도 깨지 않는다', () => {
    const t = bahrain(2)
    const asleep: Cat = { ...awake(t), act: 'sleep', until: t + 30 * MIN }
    expect(pet(asleep, t, false).reply).toBe('asleep')
    expect(startToy(asleep, t, 'r2', 'feather').reply).toBe('asleep')
    expect(call(asleep, t, { room: 'r2', x: 0.3, y: 0.8 }).reply).toBe('asleep')
    expect(pet(asleep, t, false).cat.act).toBe('sleep')
  })

  it('장난감으로 놀면 즐거워지고, 한참 놀면 지쳐서 스스로 그만둔다', () => {
    const t = bahrain(19)
    const start = { ...awake(t), needs: { food: 0.7, energy: 0.8, fun: 0.2, clean: 0.9 } }
    const r = startToy(start, t, 'r2', 'laser')
    expect(r.reply).toBe('ok')
    expect(r.cat.toy).toBe('laser')
    const acts: string[] = []
    const after = watch(r.cat, t, 2 * MIN, SEC, (c) => acts.push(c.act))
    expect(acts).toContain('toy')
    expect(acts[acts.length - 1]).not.toBe('toy')
    expect(after.toy).toBeUndefined()
    expect(needsAt(after, t + 2 * MIN).fun).toBeGreaterThan(0.5)
  })

  it('놀이를 끝내면 바로 멈춘다. 기운이 없으면 놀지 않는다', () => {
    const t = bahrain(19)
    const playing = advance(startToy(awake(t), t, 'r2', 'ball').cat, t + 10 * SEC)
    expect(stopToy(playing, t + 10 * SEC).act).toBe('sit')
    const tired = { ...awake(t), needs: { food: 0.7, energy: 0.05, fun: 0.5, clean: 0.9 } }
    expect(startToy(tired, t, 'r2', 'ball').reply).toBe('tired')
  })

  it('부르면 대개 그 자리로 온다', () => {
    const t = bahrain(19)
    let came = 0
    for (let seed = 1; seed <= 40; seed++) {
      const r = call({ ...awake(t), seed }, t, { room: 'r4', x: 0.3, y: 0.8 })
      if (r.reply !== 'ok') continue
      came++
      expect(r.cat.walk?.dest.room).toBe('r4')
    }
    expect(came).toBeGreaterThan(24)
    expect(came).toBeLessThan(40)
  })
})

describe('저장', () => {
  it('저장했다가 읽으면 같은 진주다', () => {
    const t = bahrain(19)
    const cat = advance(feed(awake(t), t), t + 3 * SEC)
    const back = reviveCat(JSON.parse(JSON.stringify(cat)))
    expect(back).toEqual(cat)
    expect(advance(back!, t + HOUR)).toEqual(advance(cat, t + HOUR))
  })

  it('형식이 다른 것은 읽지 않는다', () => {
    expect(reviveCat(null)).toBeNull()
    expect(reviveCat({ v: 0 })).toBeNull()
    expect(reviveCat({ v: 1, place: { room: 'r99', x: 0, y: 0 } })).toBeNull()
  })

  it('오래 비웠다 돌아오면 배고프고 그릇은 비었지만 멀쩡하다', () => {
    const t = bahrain(19)
    const later = t + 20 * 24 * HOUR
    const cat = advance(awake(t), later)
    expect(cat.until).toBeGreaterThan(later)
    expect(cat.bowl.food).toBe(0)
    expect(needsAt(cat, later).food).toBeLessThan(0.3)
  })
})
