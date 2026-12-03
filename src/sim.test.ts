import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { AMBIENT, CLIP_META, allClipIds, clipsFor } from './clips'
import { sceneFor } from './roomCat'
import { route } from './house'
import { PICNIC, ROOMS, ROOM_IDS } from './rooms'
import { endPicnic, exercise, setPicnicSpan, startPicnic, startZoom, HOP_MS, advance, initCat, walkPhase, walkTo, whereNow, type Cat } from './sim'

const HOUR = 3600_000
const SEC = 1000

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
        else expect(['walk', 'run', 'front', 'back', 'runFront', 'runBack', 'up', 'down']).toContain(scene.gait)
        expect(scene.kind === 'still').toBe(!cat.walk)
      }
    })
    expect(shown).toBeGreaterThan(1000)
  })
})

describe('높은 자리 오르내리기', () => {
  const t = bahrain(19)
  const onFloor = (): Cat => ({ ...initCat(t, 4), place: { room: 'r2', x: 0.5, y: 0.86, spot: 'floor' }, act: 'sit', since: t, until: t + 30_000, walk: undefined })

  it('소파로 갈 때는 소파 앞 바닥까지 걸어가서 뛰어오른다', () => {
    const cat = walkTo(onFloor(), t, { room: 'r2', x: 0.2, y: 0.485, spot: 'sofa' })
    expect(cat.walk?.on).toEqual({ x: 0.2, y: 0.645 })
    expect(cat.walk?.off).toBeUndefined()
    const seen: string[] = []
    let lastWalk = { x: 0, y: 0 }
    for (let at = t; at < cat.until; at += 100) {
      const ph = walkPhase(cat, at)
      const scene = sceneFor(cat, at, 'r2')!
      if (seen[seen.length - 1] !== scene.gait) seen.push(scene.gait!)
      if (ph.phase === 'walk') lastWalk = scene.pos
    }
    // 걷다가 마지막에 뛰어오른다. 뛰어오를 때는 뒷모습
    expect(seen[seen.length - 1]).toBe('up')
    expect(seen).not.toContain('down')
    // 걷기는 소파 앞 바닥에서 끝난다 (소파 위까지 걸어가지 않는다)
    expect(lastWalk.x).toBeCloseTo(0.2, 1)
    expect(lastWalk.y).toBeCloseTo(0.645, 1)
    // 뛰는 시간은 정해져 있다
    expect(walkPhase(cat, cat.until - HOP_MS + 1).phase).toBe('on')
    expect(walkPhase(cat, cat.until - HOP_MS - 1).phase).toBe('walk')
    // 도착하면 소파 위에 있다
    const after = advance(cat, cat.until + 1)
    expect(after.place.spot).toBe('sofa')
    expect(sceneFor(after, cat.until + 1, 'r2')!.pos.y).toBeCloseTo(0.485)
  })

  it('소파에서 떠날 때는 먼저 앞 바닥으로 뛰어내린 뒤 걷는다', () => {
    const onSofa: Cat = { ...onFloor(), place: { room: 'r2', x: 0.2, y: 0.485, spot: 'sofa' } }
    const cat = walkTo(onSofa, t, { room: 'r2', x: 0.5, y: 0.7, spot: 'rug' })
    expect(cat.walk?.off).toEqual({ x: 0.2, y: 0.645 })
    expect(sceneFor(cat, t + 10, 'r2')!.gait).toBe('down')
    // 웅크리는 동안에는 아직 소파 위에 있다
    expect(sceneFor(cat, t + 10, 'r2')!.pos.y).toBeCloseTo(0.485)
    // 뛰어내린 뒤에는 소파 앞 바닥에서 걷기 시작한다
    const first = sceneFor(cat, t + HOP_MS + 1, 'r2')!
    expect(first.gait).not.toBe('down')
    expect(first.pos.y).toBeCloseTo(0.645, 1)
    // 집 화면에서는 뛰는 동안 제자리에 있다
    expect(whereNow(cat, t + 100).hop).toBe(true)
    expect(whereNow(cat, t + HOP_MS + 500).hop).toBe(false)
  })

  it('다른 방으로 갈 때도 높은 자리에서는 뛰어내리고, 높은 자리로는 뛰어오른다', () => {
    const onSofa: Cat = { ...onFloor(), place: { room: 'r2', x: 0.2, y: 0.485, spot: 'sofa' } }
    const cat = walkTo(onSofa, t, { room: 'r1', x: 0.47, y: 0.575, spot: 'bed' })
    expect(sceneFor(cat, t + 10, 'r2')!.gait).toBe('down')
    expect(sceneFor(cat, cat.until - 10, 'r1')!.gait).toBe('up')
    // 방 화면에서 한 번에 크게 튀지 않는다 (방을 건너는 순간은 빼고)
    let prev: { room: string; x: number; y: number } | null = null
    for (let at = t; at < cat.until; at += 50) {
      const room = whereNow(cat, at).room
      const pos = sceneFor(cat, at, room)!.pos
      if (prev && prev.room === room) expect(Math.hypot(pos.x - prev.x, ((pos.y - prev.y) * 16) / 9), `at ${at - t}ms in ${room}`).toBeLessThan(0.06)
      prev = { room, x: pos.x, y: pos.y }
    }
  })

  it('다른 방으로 떠날 때는 앞모습으로 똑바로 걸어 나오고, 도착해서는 뒷모습으로 똑바로 걸어 들어간다', () => {
    // 거실 러그(방 안쪽)에서 진주 방의 왼쪽 바닥(방 안쪽)으로
    const onRug: Cat = { ...onFloor(), place: { room: 'r2', x: 0.5, y: 0.7, spot: 'rug' } }
    const cat = walkTo(onRug, t, { room: 'r1', x: 0.3, y: 0.72, spot: 'floor-l' })
    expect(cat.walk!.lead).toBeGreaterThan(500)
    expect(cat.walk!.tail).toBeGreaterThan(500)
    // 걸어 나오는 동안: 앞모습, 가로 위치는 그대로
    const out = sceneFor(cat, t + cat.walk!.lead! / 2, 'r2')!
    expect(out.gait).toBe('front')
    expect(out.pos.x).toBeCloseTo(0.5)
    expect(out.pos.y).toBeGreaterThan(0.7)
    // 방을 가로지르는 동안: 옆모습, 깊이는 그대로
    const across = sceneFor(cat, t + cat.walk!.lead! + 500, 'r2')!
    expect(across.gait).toBe('walk')
    expect(across.pos.y).toBeCloseTo(0.86)
    // 걸어 들어가는 동안: 뒷모습, 가로 위치는 그대로
    const into = sceneFor(cat, cat.until - cat.walk!.tail! / 2, 'r1')!
    expect(into.gait).toBe('back')
    expect(into.pos.x).toBeCloseTo(0.3)
  })

  it('같은 방 안에서 비스듬한 곳으로 갈 때는 옆으로 걷는 구간과 앞뒤로 걷는 구간으로 나눠 간다', () => {
    // 거실 앞쪽 바닥에서 왼쪽 안쪽으로: 먼저 옆으로, 그다음 안쪽으로
    const cat = walkTo(onFloor(), t, { room: 'r2', x: 0.25, y: 0.66 })
    const gaits: string[] = []
    for (let at = t; at < cat.until; at += 100) {
      const g = sceneFor(cat, at, 'r2')!.gait!
      if (gaits[gaits.length - 1] !== g) gaits.push(g)
    }
    expect(gaits).toEqual(['walk', 'back'])
    // 돌아올 때는 먼저 앞으로 나온 뒤 옆으로
    const there: Cat = { ...onFloor(), place: { room: 'r2', x: 0.25, y: 0.66 } }
    const backCat = walkTo(there, t, { room: 'r2', x: 0.5, y: 0.86, spot: 'floor' })
    const gaits2: string[] = []
    for (let at = t; at < backCat.until; at += 100) {
      const g = sceneFor(backCat, at, 'r2')!.gait!
      if (gaits2[gaits2.length - 1] !== g) gaits2.push(g)
    }
    expect(gaits2).toEqual(['front', 'walk'])
  })

  it('바닥에서 바닥으로 갈 때는 뛰지 않는다', () => {
    const cat = walkTo(onFloor(), t, { room: 'r2', x: 0.5, y: 0.7, spot: 'rug' })
    expect(cat.walk?.off).toBeUndefined()
    expect(cat.walk?.on).toBeUndefined()
  })
})

describe('움직임이 이어진다', () => {
  it('혼자 지내는 동안 방 화면에서 순간이동하지 않는다', () => {
    // 여러 날을 저녁 시간(가장 활발할 때)에 0.05초 간격으로 따라가 본다
    const worst: string[] = []
    for (let seed = 1; seed <= 6; seed++) {
      let cat = initCat(bahrain(18), seed)
      let prev: { room: string; x: number; y: number } | null = null
      for (let at = bahrain(18); at < bahrain(18) + 40 * 60_000; at += 50) {
        cat = advance(cat, at)
        const room = whereNow(cat, at).room
        const pos = sceneFor(cat, at, room)!.pos
        // 높은 자리를 뛰어 오르내리는 순간은 빠르게 움직이는 것이 맞으므로 뺀다
        const hopping = !!cat.walk && walkPhase(cat, at).phase !== 'walk'
        if (prev && prev.room === room && !hopping) {
          const d = Math.hypot(pos.x - prev.x, ((pos.y - prev.y) * 16) / 9)
          if (d > 0.06) worst.push(`seed ${seed} ${room} ${cat.act} ${d.toFixed(2)} (${prev.x.toFixed(2)},${prev.y.toFixed(2)})>(${pos.x.toFixed(2)},${pos.y.toFixed(2)})`)
        }
        prev = { room, x: pos.x, y: pos.y }
      }
    }
    expect(worst.slice(0, 8)).toEqual([])
  })
})

describe('보는 쪽으로만 간다', () => {
  it('앞모습과 뒷모습으로 걸을 때는 옆으로 밀리지 않고, 옆모습으로 걸을 때는 앞뒤로 밀리지 않는다', () => {
    const bad: string[] = []
    let front = 0
    let side = 0
    for (let seed = 1; seed <= 6; seed++) {
      let cat = initCat(bahrain(18), seed)
      let prev: { room: string; since: number; gait: string | null; x: number; y: number } | null = null
      for (let at = bahrain(18); at < bahrain(18) + 40 * 60_000; at += 50) {
        cat = advance(cat, at)
        const w = whereNow(cat, at)
        const scene = sceneFor(cat, at, w.room)!
        // 계단 위는 그려진 계단을 따라가므로 뺀다 (계단은 조금 비스듬하다)
        const cur = w.stair ? null : { room: w.room, since: cat.since, gait: scene.gait, x: scene.pos.x, y: scene.pos.y }
        if (cur && prev && prev.room === cur.room && prev.since === cur.since && prev.gait === cur.gait) {
          const dx = Math.abs(cur.x - prev.x)
          const dy = (Math.abs(cur.y - prev.y) * 16) / 9
          if (cur.gait === 'front' || cur.gait === 'back') {
            front++
            if (dx > 0.002) bad.push(`seed ${seed} ${cur.room} ${cur.gait} shifts sideways ${dx.toFixed(3)}`)
          }
          if (cur.gait === 'walk' || cur.gait === 'run') {
            side++
            if (dy > 0.002) bad.push(`seed ${seed} ${cur.room} side walk shifts in depth ${dy.toFixed(3)}`)
          }
        }
        prev = cur
      }
    }
    expect(bad.slice(0, 8)).toEqual([])
    // 두 가지 걸음이 모두 충분히 나왔는지
    expect(front).toBeGreaterThan(500)
    expect(side).toBeGreaterThan(500)
  })
})

describe('우다다', () => {
  const evening = bahrain(19)

  it('쉬지 않고 여러 방을 이어 달린 뒤 앉는다', () => {
    let cat = startZoom({ ...initCat(evening, 3), needs: { food: 0.9, energy: 0.9, fun: 0.5, clean: 0.9 } }, evening)
    const rooms = new Set<string>()
    let legs = 1
    let t = evening
    while (cat.zoom) {
      const prev = cat
      expect(cat.act === 'run' || (cat.act === 'sit' && cat.zoom.perch)).toBe(true)
      rooms.add(whereNow(cat, t).room)
      t += 100
      cat = advance(cat, t)
      if (cat.zoom && cat.act === 'run' && cat.since !== prev.since) legs++
    }
    expect(legs).toBe(5)
    expect(rooms.size).toBeGreaterThanOrEqual(3)
    expect(cat.act).toBe('sit')
  })

  it('지치면 그만두고, 늦은 밤에는 하지 않는다', () => {
    let cat = startZoom({ ...initCat(evening, 3), needs: { food: 0.9, energy: 0.05, fun: 0.5, clean: 0.9 } }, evening)
    cat = advance(cat, cat.until)
    expect(cat.zoom).toBeUndefined()
    for (let seed = 1; seed <= 10; seed++) watch(advance(initCat(bahrain(0), seed), bahrain(0) + 60_000), bahrain(0) + 60_000, 4, 5, (c) => expect(c.zoom).toBeUndefined())
  })
})

describe('운동', () => {
  const noon = bahrain(12)
  const lively = (seed: number) => ({ ...initCat(noon, seed), needs: { food: 0.9, energy: 0.9, fun: 0.5, clean: 0.9 } })

  it('집 안 곳곳을 여러 층으로 이어 달린 뒤 앉는다', () => {
    const floors = new Set<number>()
    const perched = new Set<string>()
    for (let seed = 1; seed <= 6; seed++) {
      let { cat, reply } = exercise(lively(seed), noon)
      expect(reply).toBe('ok')
      const rooms = new Set<string>()
      let t = noon
      while (cat.zoom) {
        expect(cat.act === 'run' || (cat.act === 'sit' && cat.zoom.perch)).toBe(true)
        if (cat.walk?.dest.spot) perched.add(cat.walk.dest.spot)
        const w = whereNow(cat, t)
        rooms.add(w.room)
        floors.add(ROOMS[w.room].row)
        t += 100
        cat = advance(cat, t)
      }
      expect(rooms.size).toBeGreaterThanOrEqual(3)
      expect(cat.act).toBe('sit')
    }
    expect(floors.size).toBeGreaterThanOrEqual(2)
    // 소파, 침대, 의자 같은 가구 위로도 뛰어오른다
    expect(perched.size).toBeGreaterThanOrEqual(3)
  })

  it('자고 있으면 깨우고, 지쳤으면 못 한다', () => {
    const asleep = { ...lively(2), act: 'sleep' as const, until: noon + HOUR }
    expect(exercise(asleep, noon).reply).toBe('woke')
    expect(exercise({ ...lively(2), needs: { food: 0.9, energy: 0.05, fun: 0.5, clean: 0.9 } }, noon).reply).toBe('tired')
  })

  it('소풍 중에는 풀밭을 이리저리 달린다', () => {
    let cat = startPicnic(lively(4), noon)
    cat = advance(cat, noon + 20 * SEC)
    const r = exercise(cat, noon + 20 * SEC)
    expect(r.reply).toBe('ok')
    cat = r.cat
    const xs: number[] = []
    let t = noon + 20 * SEC
    while (cat.zoom) {
      expect(whereNow(cat, t).room).toBe(PICNIC)
      if (cat.walk && cat.walk.dest.x !== xs[xs.length - 1]) xs.push(cat.walk.dest.x)
      t += 100
      cat = advance(cat, t)
    }
    expect(xs.length).toBeGreaterThanOrEqual(6)
    // 풀밭 양쪽 끝까지 간다
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.45)
    expect(cat.picnic).toBeDefined()
  })
})

describe('운동 (넓은 화면의 소풍)', () => {
  it('가운데 9:16 밖의 풀밭까지 달린다', () => {
    const noon = bahrain(12)
    setPicnicSpan(-0.7, 1.7)
    try {
      let cat = startPicnic({ ...initCat(noon, 5), needs: { food: 0.9, energy: 0.9, fun: 0.5, clean: 0.9 } }, noon)
      cat = advance(cat, noon + 20 * SEC)
      cat = exercise(cat, noon + 20 * SEC).cat
      const xs: number[] = []
      for (let t = noon + 20 * SEC; cat.zoom; t += 100) {
        if (cat.walk) xs.push(cat.walk.dest.x)
        cat = advance(cat, t)
      }
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(-0.7)
      expect(Math.max(...xs)).toBeLessThanOrEqual(1.7)
      expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(1.2)
    } finally {
      setPicnicSpan(0.1, 0.9)
    }
  })
})

describe('소풍', () => {
  const noon = bahrain(12)

  it('풀밭에만 있으면서 냄새 맡고, 나비를 쫓고, 돗자리에서 쉰다', () => {
    const acts = new Set<string>()
    const spots = new Set<string | undefined>()
    for (let seed = 1; seed <= 6; seed++) {
      let cat = startPicnic(initCat(noon, seed), noon)
      for (let t = noon; t < noon + 30 * 60_000; t += 500) {
        cat = advance(cat, t)
        expect(whereNow(cat, t).room).toBe(PICNIC)
        const pos = sceneFor(cat, t, PICNIC)!.pos
        expect(pos.x).toBeGreaterThan(0.08)
        expect(pos.x).toBeLessThan(0.92)
        expect(pos.y).toBeGreaterThan(0.6)
        expect(pos.y).toBeLessThan(0.94)
        acts.add(cat.act)
        if (!cat.walk) spots.add(cat.place.spot)
      }
    }
    for (const a of ['sit', 'play', 'loaf', 'sleep', 'groom', 'walk']) expect(acts, a).toContain(a)
    expect(spots).toContain('mat')
    expect(clipsFor('sit', PICNIC, 'floor').map((c) => c.id)).toContain('a101-sniff-grass')
    expect(clipsFor('play', PICNIC, 'floor').map((c) => c.id)).toContain('a102-butterfly')
    expect(clipsFor('play', 'r2', 'floor').map((c) => c.id)).not.toContain('a102-butterfly')
  })

  it('돌아오면 집에 있고 즐거움이 가득 찬다. 오래 두면 스스로 돌아온다', () => {
    const t = noon + 10 * 60_000
    const back = endPicnic(advance(startPicnic(initCat(noon, 2), noon), t), t)
    expect(back.picnic).toBeUndefined()
    expect(ROOM_IDS).toContain(whereNow(back, t).room)
    expect(back.needs.fun).toBe(1)
    const alone = advance(startPicnic(initCat(noon, 2), noon), noon + 3 * HOUR)
    expect(alone.picnic).toBeUndefined()
    expect(ROOM_IDS).toContain(whereNow(alone, noon + 3 * HOUR).room)
  })
})

describe('계단', () => {
  it('한 단씩 빠뜨리지 않고, 멈칫거리거나 펄쩍 뛰지 않고 고르게 걷는다', () => {
    const t = bahrain(19)
    const start = (room: 'r2' | 'r9'): Cat => ({ ...initCat(t, 4), place: { room, x: 0.5, y: 0.86, spot: 'floor' }, act: 'sit', since: t, until: t + 30_000, walk: undefined })
    for (const cat of [walkTo(start('r2'), t, { room: 'r9', x: 0.55, y: 0.84 }), walkTo(start('r9'), t, { room: 'r2', x: 0.5, y: 0.86 })]) {
      for (const room of ['r7', 'r6'] as const) {
        const treads = ROOMS[room].stairs!.pts.filter((p) => p.step && p.y > 0.02)
        const top = treads[treads.length - 1].y
        let all = 0
        let prev: number | null = null
        const moves: number[] = []
        const touched = new Set<number>()
        for (let at = cat.since; at < cat.until; at += 50) {
          const w = whereNow(cat, at)
          if (w.room !== room || w.stair !== ROOMS[room].stairs!.key) {
            prev = null
            continue
          }
          const pos = sceneFor(cat, at, room)!.pos
          // 층계참을 옆으로 건너는 구간은 뺀다
          if (pos.y > treads[0].y || pos.y < top || (room === 'r7' && pos.y < 0.4041 && pos.y > 0.357)) {
            prev = null
            continue
          }
          all++
          // 지금 몇째 단인지 (단과 단 사이는 소수)
          const i = treads.findIndex((p, j) => j > 0 && pos.y >= p.y)
          const rung = i - 1 + (treads[i - 1].y - pos.y) / (treads[i - 1].y - treads[i].y)
          touched.add(Math.round(rung))
          if (prev !== null) moves.push(Math.abs(rung - prev))
          prev = rung
        }
        expect(all, room).toBeGreaterThan(40)
        // 0.05초에 한 단의 1/7보다 많이 가면 뛰는 것이고, 아주 조금만 가면 멈춘 것이다
        expect(Math.max(...moves), room).toBeLessThan(0.14)
        expect(Math.min(...moves), room).toBeGreaterThan(0.02)
        expect(touched.size, room).toBeGreaterThan(treads.length - 3)
      }
    }
  })
})
