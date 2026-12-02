import { describe, expect, it } from 'vitest'
import { WALK_Y, walkLegs } from './house'
import { ROOMS, ROOM_IDS } from './rooms'

describe('가구 피하기', () => {
  for (const id of ROOM_IDS) {
    const R = ROOMS[id]
    const blocks = R.blocks ?? []
    // 걷는 길의 처음과 끝이 되는 바닥 지점들
    const floor = R.spots.map((s) => (s.base ? { x: s.base[0], y: s.base[1] } : { x: s.x, y: s.y }))
    const lane = R.spots.map((s) => ({ x: s.x, y: WALK_Y }))
    it(`${id}: 머무는 바닥 자리는 가구 밖이다`, () => {
      for (const p of floor) for (const b of blocks) expect(p.x > b[0] && p.x < b[2] && p.y > b[1] && p.y < b[3], `${p.x},${p.y} in ${b}`).toBe(false)
    })
    it(`${id}: 어느 자리에서 어느 자리로 걸어도 가구를 지나지 않고, 옆이나 앞뒤로만 걷는다`, () => {
      const pairs = [...floor.flatMap((a) => [...floor, ...lane].map((b) => [a, b])), ...lane.flatMap((a) => floor.map((b) => [a, b]))]
      for (const [a, b] of pairs) {
        const pts = walkLegs(a, b, id)
        expect(pts[0]).toEqual(a)
        expect(pts[pts.length - 1]).toEqual(b)
        for (let i = 1; i < pts.length; i++) {
          const [p, q] = [pts[i - 1], pts[i]]
          if (pts.length > 2) expect(Math.min(Math.abs(p.x - q.x), Math.abs(p.y - q.y))).toBeLessThan(1e-9)
          for (const w of blocks) {
            const hit = Math.max(p.x, q.x) > w[0] && Math.min(p.x, q.x) < w[2] && Math.max(p.y, q.y) > w[1] && Math.min(p.y, q.y) < w[3]
            expect(hit, `${JSON.stringify(pts)} × ${w}`).toBe(false)
          }
        }
      }
    })
  }
})
