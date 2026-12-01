// 정해진 씨앗(seed)으로 늘 같은 순서의 난수를 만든다.
// 같은 시각에서 시작한 계산은 언제 다시 해도 같은 결과가 나온다 (앱을 닫았다 열어도 진주의 하루가 바뀌지 않음).

export type Rng = () => number

export function hashSeed(...parts: (string | number)[]): number {
  let h = 2166136261 >>> 0
  for (const p of parts) {
    const s = String(p)
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i)
      h = Math.imul(h, 16777619) >>> 0
    }
    h ^= 0x9e3779b9
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

/** mulberry32: 작고 빠른 난수 */
export function rngFrom(seed: number): Rng {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function pickWeighted<T>(rng: Rng, items: readonly T[], weight: (t: T) => number): T {
  let total = 0
  for (const it of items) total += Math.max(0, weight(it))
  if (total <= 0) return items[Math.floor(rng() * items.length)]
  let r = rng() * total
  for (const it of items) {
    r -= Math.max(0, weight(it))
    if (r < 0) return it
  }
  return items[items.length - 1]
}

export function between(rng: Rng, lo: number, hi: number): number {
  return lo + (hi - lo) * rng()
}
