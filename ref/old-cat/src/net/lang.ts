// 언어 (M7): 진주의 단어장, 오늘의 한국어, 아랍어 고정 문장 고치기

import { serverMode } from './api'

export interface TaughtWord {
  id: number
  term: string
  meaning: string
  count: number
  source: string
}

export interface LangInfo {
  fixes: Record<string, string>
  taught: TaughtWord[]
  level: number
  korean: { n: number; day: string }[]
  since: number | null
  letter?: Letter | null
}

/** 30일째 개발자의 편지 */
export interface Letter {
  ko: string
  en: string
  ar?: string
}

export interface TeachResult {
  id: number
  term: string
  count: number
  total: number
  level: number
  leveledUp: boolean
}

async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T | null> {
  if (serverMode() !== 'ok') return null
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), 15_000)
  try {
    const r = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    })
    return r.ok ? ((await r.json()) as T) : null
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

export const fetchLangInfo = () => call<LangInfo>('/api/lang')
export const teachPearl = (term: string, meaning: string, messageId?: number) => call<TeachResult>('/api/lang/teach', 'POST', { term, meaning, messageId })
export const forgetWord = (id: number) => call<{ ok: boolean }>(`/api/lang/teach/${id}`, 'DELETE')
export const fixText = (key: string, text: string) => call<{ fixes: Record<string, string> }>('/api/lang/fix', 'POST', { key, text })
export const nextKorean = () => call<{ lesson: number | null; letter?: Letter | null }>('/api/lang/korean', 'POST', {})

/** 한국어 소리 내어 읽기 (iPhone 기본 한국어 음성) */
export function speakKorean(text: string) {
  const s = window.speechSynthesis
  if (!s) return
  s.cancel()
  const u = new SpeechSynthesisUtterance(text.replace(/[?!.]/g, ''))
  u.lang = 'ko-KR'
  u.rate = 0.8
  const v = s.getVoices().find((x) => x.lang.startsWith('ko'))
  if (v) u.voice = v
  s.speak(u)
}
