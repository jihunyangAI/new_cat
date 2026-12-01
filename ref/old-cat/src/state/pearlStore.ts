// 진주 상태를 이 기기에 저장한다. (M4에서 서버 저장으로 옮긴다)

import { advance, migrate, newPearl, type PearlState } from '../../shared/sim/pearl'
import { ROOMS } from '../../shared/sim/rooms'

const KEY = 'pearl.state.v1'

function valid(s: unknown): s is PearlState {
  if (!s || typeof s !== 'object') return false
  const p = s as PearlState
  return p.v === 1 && typeof p.t === 'number' && typeof p.until === 'number' && p.room in ROOMS && !!p.needs
}

export function loadPearl(now: number): PearlState {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw)
      if (valid(s)) return advance(migrate(s), now)
    }
  } catch {
    /* 망가진 저장값은 새로 시작 */
  }
  // 처음 만나는 날: 하루 전부터 살고 있던 것처럼 시작해서 지금 시각에 맞는 일을 하고 있게 한다
  return advance(newPearl(now - 24 * 3_600_000), now)
}

export function savePearl(s: PearlState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {
    /* 저장 공간이 없으면 다음 실행 때 새로 계산 */
  }
}

export function clearPearl() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* 무시 */
  }
}
