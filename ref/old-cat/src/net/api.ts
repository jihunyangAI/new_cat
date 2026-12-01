// 서버와 이야기하기 (M4): 로그인, 진주 상태 동기화, 이벤트 기록
// 서버가 없는 환경(로컬 미리보기)에서는 'local' 모드로 기기 안에서만 동작한다.

import type { PearlState } from '../../shared/sim/pearl'
import { newerState } from '../../shared/sync'
import { setMediaToken } from './asset'

export type SessionState = 'ok' | 'locked' | 'local'
export type LoginResult = 'ok' | 'wrong' | 'too_many' | 'error'

let mode: SessionState = 'local'

/** 시간 제한이 있는 fetch: 약한 인터넷에서 앱이 시작 화면에 멈추지 않게 */
function fetchT(input: string, init: RequestInit = {}, ms = 6000): Promise<Response> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), ms)
  return fetch(input, { credentials: 'same-origin', ...init, signal: ctrl.signal }).finally(() => clearTimeout(timer))
}

export function serverMode(): SessionState {
  return mode
}

async function isJson(r: Response) {
  return (r.headers.get('content-type') ?? '').includes('application/json')
}

export async function checkSession(): Promise<SessionState> {
  try {
    const r = await fetchT('/api/session', { cache: 'no-store' })
    if (r.status === 401) mode = 'locked'
    else if (r.ok && (await isJson(r))) {
      mode = 'ok'
      const body = (await r.json()) as { media?: string }
      if (body.media) setMediaToken(body.media)
    }
    else mode = 'local' // 서버 기능이 없는 미리보기
  } catch {
    // 인터넷이 끊겼거나 너무 느릴 때: 등록된 기기면 이 기기에 저장된 진주로 계속, 아니면 코드 입력
    mode = localStorage.getItem('pearl.registered') ? 'ok' : 'locked'
  }
  return mode
}

export async function login(kind: 'link' | 'code', value: string): Promise<LoginResult> {
  try {
    const r = await fetchT(`/api/auth/${kind}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(kind === 'link' ? { key: value } : { code: value }),
    })
    if (r.ok) {
      mode = 'ok'
      localStorage.setItem('pearl.registered', '1')
      return 'ok'
    }
    if (r.status === 429) return 'too_many'
    if (r.status === 403) return 'wrong'
    return 'error'
  } catch {
    return 'error'
  }
}

// ── 진주 상태 ──

const STATE_KEY = 'pearl.state.v1'

/** 서버의 진주가 더 최근이면 이 기기에 덮어쓴다. 이 기기가 더 최근이면 서버로 올린다 */
export async function syncDown(): Promise<void> {
  if (mode !== 'ok') return
  try {
    const r = await fetchT('/api/state', { cache: 'no-store' }, 5000)
    if (!r.ok) return
    const { state } = (await r.json()) as { state: PearlState | null }
    const raw = localStorage.getItem(STATE_KEY)
    const local = raw ? (JSON.parse(raw) as PearlState) : null
    if (state && (!local || newerState(state, local))) {
      localStorage.setItem(STATE_KEY, JSON.stringify(state))
    } else if (local) {
      void pushNow(local)
    }
  } catch {
    /* 다음에 다시 */
  }
}

let pending: PearlState | null = null
let timer = 0

/** 저장 예약 (몇 초 모아서 한 번에) */
export function pushState(s: PearlState) {
  if (mode !== 'ok') return
  pending = s
  clearTimeout(timer)
  timer = window.setTimeout(() => void flush(), 4000)
}

async function pushNow(s: PearlState, keepalive = false): Promise<void> {
  try {
    const r = await fetchT('/api/state', {
      method: 'PUT',
      keepalive,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ state: s }),
    })
    if (r.status === 409) {
      // 다른 기기에서 더 최근에 챙겼다 → 서버 쪽을 받아 둔다 (다음에 열 때 반영)
      const body = (await r.json()) as { state: PearlState }
      if (body.state) localStorage.setItem(STATE_KEY, JSON.stringify(body.state))
      onServerNewer?.(body.state)
    }
  } catch {
    /* 오프라인: 다음 저장 때 다시 */
  }
}

let onServerNewer: ((s: PearlState) => void) | null = null
export function setOnServerNewer(f: ((s: PearlState) => void) | null) {
  onServerNewer = f
}

/** 앱이 뒤로 갈 때 바로 보내기 */
export async function flush(keepalive = false) {
  clearTimeout(timer)
  const s = pending
  pending = null
  if (s) await pushNow(s, keepalive)
  await flushEvents(keepalive)
}

// ── 이벤트 (일기 재료) ──

const EV_KEY = 'pearl.events'

interface Ev {
  id: string
  at: number
  type: string
  data?: Record<string, unknown>
}

function loadQueue(): Ev[] {
  try {
    return JSON.parse(localStorage.getItem(EV_KEY) ?? '[]') as Ev[]
  } catch {
    return []
  }
}

function saveQueue(q: Ev[]) {
  try {
    localStorage.setItem(EV_KEY, JSON.stringify(q.slice(-500)))
  } catch {
    /* 공간 부족 */
  }
}

let evTimer = 0

export function logEvent(type: string, data?: Record<string, unknown>, at = Date.now()) {
  const q = loadQueue()
  q.push({ id: `${at.toString(36)}-${Math.random().toString(36).slice(2, 8)}`, at, type, data })
  saveQueue(q)
  if (mode === 'ok') {
    clearTimeout(evTimer)
    evTimer = window.setTimeout(() => void flushEvents(), 15_000)
  }
}

let flushing = false
async function flushEvents(keepalive = false) {
  if (mode !== 'ok' || flushing) return
  const q = loadQueue()
  if (!q.length) return
  flushing = true
  try {
    const batch = q.slice(0, 200)
    const r = await fetchT('/api/events', {
      method: 'POST',
      keepalive,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(batch),
    })
    if (r.ok) {
      const sent = new Set(batch.map((e) => e.id))
      saveQueue(loadQueue().filter((e) => !sent.has(e.id)))
    }
  } catch {
    /* 다음에 */
  } finally {
    flushing = false
  }
}
