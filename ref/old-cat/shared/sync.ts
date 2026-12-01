// 두 진주 상태 중 어느 쪽이 더 최근인가 (서버와 기기가 같이 쓴다)
// 샤이카가 마지막으로 챙긴 시각이 기준이고, 같으면 더 나중까지 계산된 쪽.

export interface Stamped {
  t?: number
  care?: { lastTouch?: number }
}

export function newerState(a: Stamped, b: Stamped): boolean {
  const ta = a.care?.lastTouch ?? 0
  const tb = b.care?.lastTouch ?? 0
  if (ta !== tb) return ta > tb
  return (a.t ?? 0) >= (b.t ?? 0)
}
