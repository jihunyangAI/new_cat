// 화면 언어 (doc/roadmap.md M7): 영어 · 아랍어(오른쪽→왼쪽) · 한국어
// - 언어와 학습 모드는 이 기기에 저장한다 (localStorage)
// - 아랍어 고정 문장은 샤이카가 고칠 수 있다. 고친 문장은 서버에 저장되고 여기서 덮어쓴다.

import { useEffect, useState } from 'preact/hooks'
import type { Lang } from '../../shared/lang'
import { romanize } from '../../shared/romanize'
import { STRINGS, type StrKey } from './strings'

const LANG_KEY = 'pearl.uiLang'
const LEARN_KEY = 'pearl.learn'
const FIX_KEY = 'pearl.fixes'

function initialLang(): Lang {
  const l = localStorage.getItem(LANG_KEY)
  if (l === 'en' || l === 'ar' || l === 'ko') return l
  const nav = (navigator.language || 'en').toLowerCase()
  return nav.startsWith('ar') ? 'ar' : nav.startsWith('ko') ? 'ko' : 'en'
}

function loadFixes(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(FIX_KEY) ?? '{}') as Record<string, string>
  } catch {
    return {}
  }
}

let lang: Lang = initialLang()
let learn = localStorage.getItem(LEARN_KEY) !== '0'
let fixes: Record<string, string> = loadFixes()
const listeners = new Set<() => void>()

function emit() {
  applyDir()
  for (const f of listeners) f()
}

export function applyDir() {
  const html = document.documentElement
  html.lang = lang === 'ar' ? 'ar' : lang === 'ko' ? 'ko' : 'en'
  html.dir = lang === 'ar' ? 'rtl' : 'ltr'
}

export function getLang(): Lang {
  return lang
}

export function setLang(l: Lang) {
  if (l === lang) return
  lang = l
  localStorage.setItem(LANG_KEY, l)
  emit()
}

export function learnMode(): boolean {
  return lang === 'ko' && learn
}

export function setLearn(on: boolean) {
  learn = on
  localStorage.setItem(LEARN_KEY, on ? '1' : '0')
  emit()
}

/** 서버에 저장된 아랍어 고친 문장 */
export function setFixes(f: Record<string, string>) {
  fixes = f
  localStorage.setItem(FIX_KEY, JSON.stringify(f))
  emit()
}

export function getFixes() {
  return fixes
}

function fill(s: string, vars?: Record<string, string | number>): string {
  if (!vars) return s
  return s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''))
}

/** 원래 문장 (고치기 전) */
export function original(key: StrKey, l: Lang = lang): string {
  return STRINGS[key][l]
}

export function t(key: StrKey, vars?: Record<string, string | number>, l: Lang = lang): string {
  const fixed = l === 'ar' ? fixes[key] : undefined
  return fill(fixed ?? STRINGS[key][l], vars)
}

export function isRtl(): boolean {
  return lang === 'ar'
}

/** 언어가 바뀌면 다시 그린다 */
export function useLang(): Lang {
  const [, set] = useState(0)
  useEffect(() => {
    const f = () => set((x) => x + 1)
    listeners.add(f)
    return () => {
      listeners.delete(f)
    }
  }, [])
  return lang
}

/** 화면 문장. 아랍어일 때 길게 누르면 고칠 수 있고(data-t), 한국어 학습 모드에선 발음과 뜻을 작게 함께 보여 준다 */
export function T({ k, vars }: { k: StrKey; vars?: Record<string, string | number> }) {
  const text = t(k, vars)
  return (
    <span class="t" data-t={k}>
      {text}
      {learnMode() && /[가-힣]/.test(text) && (
        <small class="t-learn">
          {romanize(text.replace(/[^\s가-힣]/g, '').trim())} · {t(k, vars, 'en')}
        </small>
      )}
    </span>
  )
}

applyDir()
