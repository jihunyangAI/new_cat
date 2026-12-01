// 앱 시계. 개발자 확인용으로 시간을 앞으로 돌릴 수 있다 (?debug 화면의 "+30분").

const KEY = 'pearl.debugOffsetMs'

let offset = 0
try {
  offset = Number(localStorage.getItem(KEY)) || 0
} catch {
  offset = 0
}

export function nowMs(): number {
  return Date.now() + offset
}

export function addDebugOffset(ms: number) {
  offset += ms
  try {
    localStorage.setItem(KEY, String(offset))
  } catch {
    /* 저장 못 해도 이번 실행에서는 유지 */
  }
}

export function resetDebugOffset() {
  offset = 0
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* 무시 */
  }
}

export function isDebug(): boolean {
  return typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug')
}
