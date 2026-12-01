// 대화와 수첩 (M5). 서버가 없으면(로컬 미리보기) 미리 써 둔 말로 대답한다.

import { detectLang, type Lang } from '../../shared/lang'
import { canned } from '../../shared/lines'
import { serverMode } from './api'

export interface ChatMessage {
  id: number
  at: number
  day: string
  role: 'shaikha' | 'pearl'
  lang: Lang
  text: string
  good?: boolean
  memoId?: number | null
  /** 이 말을 고쳐서 가르친 표현 */
  taught?: string | null
}

export interface Memo {
  id: number
  created_at: number
  kind: 'todo' | 'event' | 'memory'
  text: string
  due: string | null
  done: number
}

export interface ChatResult {
  reply: string
  reaction: string
  clip: string
  mood: string
  lang: Lang
  memo: { id: number; kind: string; text: string; due: string | null } | null
  ids: { user?: number; pearl?: number }
  at: number
  used: number
  limit: number
  wake: boolean
  asleep: boolean
  sleep: boolean
  source: string
  /** 대화로 아랍어를 배웠을 때 */
  taught?: { term: string; level: number; leveledUp: boolean } | null
  /** 샤이카가 배운 한국어를 썼을 때 */
  koreanUsed?: string | null
}

function req(path: string, init: RequestInit = {}, ms = 25_000): Promise<Response> {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  return fetch(path, {
    credentials: 'same-origin',
    ...init,
    headers: { 'content-type': 'application/json', ...(init.headers ?? {}) },
    signal: ctrl.signal,
  }).finally(() => clearTimeout(t))
}

let localId = 1

export async function sendChat(text: string, state: { activity: string; needs: Record<string, number>; bond: number; room: string }): Promise<ChatResult> {
  const lang = detectLang(text)
  const offline = (): ChatResult => ({
    reply: canned(state.activity === 'sleep' ? 'asleep' : 'fallback', lang),
    reaction: 'ears_up',
    clip: 'a009-ear-radar',
    mood: 'neutral',
    lang,
    memo: null,
    ids: { user: -localId++, pearl: -localId++ },
    at: Date.now(),
    used: 0,
    limit: 80,
    wake: false,
    asleep: state.activity === 'sleep',
    sleep: false,
    source: 'offline',
  })
  if (serverMode() !== 'ok') return offline()
  try {
    const r = await req('/api/chat', { method: 'POST', body: JSON.stringify({ text, state }) })
    if (!r.ok) return offline()
    return (await r.json()) as ChatResult
  } catch {
    return offline()
  }
}

export async function loadMessages(before?: number): Promise<{ messages: ChatMessage[]; more: boolean }> {
  if (serverMode() !== 'ok') return { messages: [], more: false }
  try {
    const r = await req(`/api/messages?limit=40${before ? `&before=${before}` : ''}`, {}, 8000)
    if (!r.ok) return { messages: [], more: false }
    return (await r.json()) as { messages: ChatMessage[]; more: boolean }
  } catch {
    return { messages: [], more: false }
  }
}

export async function searchMessages(q: string): Promise<ChatMessage[]> {
  if (serverMode() !== 'ok') return []
  try {
    const r = await req(`/api/messages?q=${encodeURIComponent(q)}`, {}, 8000)
    return r.ok ? ((await r.json()) as { messages: ChatMessage[] }).messages : []
  } catch {
    return []
  }
}

export async function toggleGood(id: number): Promise<boolean | null> {
  if (serverMode() !== 'ok' || id < 0) return null
  try {
    const r = await req(`/api/messages/${id}/good`, { method: 'POST' }, 8000)
    return r.ok ? ((await r.json()) as { good: boolean }).good : null
  } catch {
    return null
  }
}

// ── 수첩 ──

const LOCAL_MEMOS = 'pearl.memos.local'

function localMemos(): Memo[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_MEMOS) ?? '[]') as Memo[]
  } catch {
    return []
  }
}

function saveLocal(m: Memo[]) {
  localStorage.setItem(LOCAL_MEMOS, JSON.stringify(m))
}

export async function loadMemos(): Promise<Memo[]> {
  if (serverMode() !== 'ok') return localMemos()
  try {
    const r = await req('/api/memos', {}, 8000)
    return r.ok ? ((await r.json()) as { memos: Memo[] }).memos : []
  } catch {
    return []
  }
}

export async function addMemo(kind: Memo['kind'], text: string, due: string | null): Promise<void> {
  if (serverMode() !== 'ok') {
    const list = localMemos()
    list.unshift({ id: Date.now(), created_at: Date.now(), kind, text, due, done: 0 })
    saveLocal(list)
    return
  }
  await req('/api/memos', { method: 'POST', body: JSON.stringify({ kind, text, due }) }, 8000).catch(() => {})
}

export async function updateMemo(id: number, patch: Partial<Pick<Memo, 'text' | 'due' | 'kind'>> & { done?: boolean }): Promise<void> {
  if (serverMode() !== 'ok') {
    saveLocal(localMemos().map((m) => (m.id === id ? { ...m, ...patch, done: patch.done == null ? m.done : patch.done ? 1 : 0 } : m)))
    return
  }
  await req(`/api/memos/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }, 8000).catch(() => {})
}

export async function deleteMemo(id: number): Promise<void> {
  if (serverMode() !== 'ok') {
    saveLocal(localMemos().filter((m) => m.id !== id))
    return
  }
  await req(`/api/memos/${id}`, { method: 'DELETE' }, 8000).catch(() => {})
}
