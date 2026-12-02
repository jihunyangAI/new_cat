import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { AMBIENT, CLIP_META, allClipIds, clipsFor } from './clips'
import { sceneFor } from './roomCat'
import { route } from './house'
import { ROOMS, ROOM_IDS } from './rooms'
import { advance, initCat, whereNow, type Cat } from './sim'

const HOUR = 3600_000

/** 바레인 시각 h시의 ms (2026-12-02) */
function bahrain(h: number, m = 0) {
  return Date.UTC(2026, 11, 2, h - 3, m)
}

/** from부터 hours시간을 step초 간격으로 지켜본다 */
function watch(cat: Cat, from: number, hours: number, stepSec: number, see: (cat: Cat, t: number) => void) {
  for (let t = from; t <= from + hours * HOUR; t += stepSec * 1000) {
    cat = advance(cat, t)
    see(cat, t)
  }
  return cat
}

describe('진주의 생활', () => {
  it('같은 씨앗이면 같은 하루를 보낸다', () => {
    const a = advance(initCat(bahrain(8), 7), bahrain(20))
    const b = advance(initCat(bahrain(8), 7), bahrain(20))
    expect(a).toEqual(b)
  })

  it('한꺼번에 흘려보내도 조금씩 흘려보낸 것과 같다', () => {
    const once = advance(initCat(bahrain(8), 11), bahrain(14))
    // 7초씩 흘려보낸 뒤 같은 시각까지 맞춘다
    const steps = advance(watch(initCat(bahrain(8), 11), bahrain(8), 6, 7, () => {}), bahrain(14))
    expect(steps).toEqual(once)
  })

  it('늘 집 안에 있고, 다음 행동이 늘 정해져 있다', () => {
    watch(initCat(bahrain(6), 3), bahrain(6), 24, 5, (cat, t) => {
      const w = whereNow(cat, t)
      expect(ROOM_IDS).toContain(w.room)
      expect(w.u).toBeGreaterThan(0)
      expect(w.u).toBeLessThan(1)
      expect(w.v).toBeGreaterThan(0)
      expect(w.v).toBeLessThan(1)
      expect(cat.until).toBeGreaterThan(t)
    })
  })

  it('하루 동안 집 여기저기를 다니며 여러 가지 일을 한다', () => {
    const seen = new Set<string>()
    const acts = new Set<string>()
    watch(initCat(bahrain(6), 5), bahrain(6), 17, 5, (cat, t) => {
      seen.add(whereNow(cat, t).room)
      acts.add(cat.act)
    })
    expect(seen.size).toBeGreaterThanOrEqual(7)
    for (const a of ['sit', 'loaf', 'sleep', 'groom', 'window', 'play', 'walk', 'run']) expect(acts, a).toContain(a)
  })

  it('늦은 밤에는 거의 자고, 저녁에는 거의 깨어 있다', () => {
    const asleepShare = (from: number, hours: number) => {
      let asleep = 0
      let n = 0
      for (let seed = 1; seed <= 8; seed++) {
        // 한 시간 전부터 시작해서 자리를 잡은 뒤부터 센다
        const cat = advance(initCat(from - HOUR, seed), from)
        watch(cat, from, hours, 30, (c) => {
          n++
          if (c.act === 'sleep') asleep++
        })
      }
      return asleep / n
    }
    expect(asleepShare(bahrain(24), 5)).toBeGreaterThan(0.75)
    expect(asleepShare(bahrain(19), 3)).toBeLessThan(0.25)
  })

  it('오래 꺼 두었다 켜도 바로 계산된다', () => {
    const later = bahrain(8) + 40 * 24 * HOUR
    const cat = advance(initCat(bahrain(8), 2), later)
    expect(cat.until).toBeGreaterThan(later)
  })
})

describe('길', () => {
  it('다른 층으로 갈 때는 계단을 지난다', () => {
    const a = { room: 'r2', x: 0.5, y: 0.8 } as const
    const up = route(a, { room: 'r1', x: 0.5, y: 0.8 })
    expect(up.some((p) => p.room === 'r7')).toBe(true)
    expect(up.some((p) => p.room === 'r6')).toBe(true)
    const roof = route(a, { room: 'r9', x: 0.5, y: 0.8 })
    expect(roof[roof.length - 1].room).toBe('r9')
    // 올라가는 길은 위로만 간다 (v가 줄어든다)
    const vs = roof.slice(1, -1).map((p) => p.v)
    for (let i = 1; i < vs.length; i++) expect(vs[i]).toBeLessThanOrEqual(vs[i - 1] + 1e-9)
  })

  it('내려오는 길은 올라가는 길의 반대다', () => {
    const a = { room: 'r4', x: 0.5, y: 0.86 } as const
    const b = { room: 'r9', x: 0.5, y: 0.86 } as const
    const up = route(a, b).map((p) => [p.u, p.v])
    const down = route(b, a).map((p) => [p.u, p.v])
    expect(down).toEqual(up.reverse())
  })

  it('모든 자리는 그 방 칸 안에 놓인다', () => {
    for (const id of ROOM_IDS) {
      const R = ROOMS[id]
      for (const s of R.spots) {
        const [p] = route({ room: id, x: s.x, y: s.y }, { room: id, x: s.x, y: s.y })
        expect(p.u).toBeGreaterThan(R.rect.x)
        expect(p.u).toBeLessThan(R.rect.x + R.rect.w)
      }
    }
  })
})

describe('클립', () => {
  it('목록의 모든 클립은 파일과 크기 정보가 있다', () => {
    for (const id of allClipIds()) {
      expect(CLIP_META[id], id).toBeTruthy()
      expect(existsSync(`public/assets/clips/${id}.mp4`), id).toBe(true)
    }
  })

  it('어느 방 어느 자리에서 무슨 일을 하든 쓸 클립이 있다', () => {
    for (const id of ROOM_IDS) {
      for (const act of Object.keys(AMBIENT) as (keyof typeof AMBIENT)[]) {
        for (const surface of ['floor', 'soft', 'window'] as const) {
          expect(clipsFor(act, id, surface).length, `${id} ${act} ${surface}`).toBeGreaterThan(0)
        }
      }
    }
  })
})

describe('방 화면의 장면', () => {
  it('진주가 있는 방에서만 보이고, 늘 그림 안에 있다', () => {
    let shown = 0
    watch(initCat(bahrain(17), 9), bahrain(17), 4, 2, (cat, t) => {
      const w = whereNow(cat, t)
      for (const id of ROOM_IDS) {
        const scene = sceneFor(cat, t, id)
        expect(scene !== null, `${id} at ${t}`).toBe(id === w.room)
        if (!scene) continue
        shown++
        // 계단을 다 올라가면 그림 위쪽이나 왼쪽 밖으로 나간다
        expect(scene.pos.x).toBeGreaterThanOrEqual(-0.1)
        expect(scene.pos.x).toBeLessThanOrEqual(1)
        expect(scene.pos.y).toBeGreaterThanOrEqual(0)
        expect(scene.pos.y).toBeLessThan(0.95)
        expect(scene.pos.size).toBeGreaterThan(0.02)
        if (scene.kind === 'still') expect(scene.gait).toBeNull()
        else expect(['walk', 'run', 'front', 'back']).toContain(scene.gait)
        // 달릴 때는 옆모습뿐이다
        if (scene.kind === 'run') expect(scene.gait).toBe('run')
        expect(scene.kind === 'still').toBe(!cat.walk)
      }
    })
    expect(shown).toBeGreaterThan(1000)
  })
})
