// 아랍어 고정 문장 고치기 (doc/plan.md 7.9.1): 아랍어 화면에서 버튼·메뉴·안내 문구를 길게 누르면
// 샤이카가 더 자연스러운 말로 고칠 수 있다. 고친 문장은 서버에 저장되고 바로 바뀐다.

import { useEffect, useRef, useState } from 'preact/hooks'
import { getFixes, getLang, original, setFixes, t, T } from '../i18n'
import { STRINGS, type StrKey } from '../i18n/strings'
import { fixText } from '../net/lang'

const HOLD_MS = 650

export function FixText({ onSaved }: { onSaved: () => void }) {
  const [key, setKey] = useState<StrKey | null>(null)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const swallow = useRef(0)

  useEffect(() => {
    let timer = 0
    let start: { x: number; y: number } | null = null
    const cancel = () => {
      clearTimeout(timer)
      start = null
    }
    const down = (e: PointerEvent) => {
      if (getLang() !== 'ar') return
      const el = (e.target as HTMLElement).closest?.('[data-t]') as HTMLElement | null
      const k = el?.dataset.t as StrKey | undefined
      if (!k || !(k in STRINGS)) return
      start = { x: e.clientX, y: e.clientY }
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        start = null
        swallow.current = Date.now()
        navigator.vibrate?.(10)
        setKey(k)
        setText(getFixes()[k] ?? original(k))
      }, HOLD_MS)
    }
    const move = (e: PointerEvent) => {
      if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel()
    }
    // 길게 누른 뒤 손을 떼면 버튼이 눌리지 않게
    // (고치기 창 안의 버튼은 막지 않는다: 빨리 고치고 바로 저장해도 눌리게. 막는 것도 한 번만)
    const click = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest?.('[data-testid=fix-sheet]')) return
      if (Date.now() - swallow.current < 800) {
        swallow.current = 0
        e.preventDefault()
        e.stopPropagation()
      }
    }
    document.addEventListener('pointerdown', down, true)
    document.addEventListener('pointermove', move, true)
    document.addEventListener('pointerup', cancel, true)
    document.addEventListener('pointercancel', cancel, true)
    document.addEventListener('click', click, true)
    return () => {
      cancel()
      document.removeEventListener('pointerdown', down, true)
      document.removeEventListener('pointermove', move, true)
      document.removeEventListener('pointerup', cancel, true)
      document.removeEventListener('pointercancel', cancel, true)
      document.removeEventListener('click', click, true)
    }
  }, [])

  if (!key) return null

  const save = async (value: string) => {
    setBusy(true)
    const r = await fixText(key, value === original(key) ? '' : value)
    setBusy(false)
    if (r) {
      setFixes(r.fixes)
      onSaved()
    }
    setKey(null)
  }

  return (
    <div class="sheet-back" data-testid="fix-sheet" onPointerDown={(e) => e.stopPropagation()}>
      <form
        class="sheet"
        onSubmit={(e) => {
          e.preventDefault()
          if (text.trim()) void save(text.trim())
        }}
      >
        <h3>
          <T k="fix.title" />
        </h3>
        <label>{t('fix.now')}</label>
        <p class="sheet-orig" dir="rtl">
          {t(key)}
        </p>
        <p class="sheet-en" dir="ltr">
          {original(key, 'en')}
        </p>
        <label>{t('fix.better')}</label>
        <textarea data-testid="fix-text" dir="rtl" rows={2} maxLength={300} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
        <div class="sheet-buttons">
          {getFixes()[key] && (
            <button type="button" onClick={() => void save('')} disabled={busy}>
              {t('fix.reset')}
            </button>
          )}
          <button type="button" onClick={() => setKey(null)}>
            {t('chat.cancel')}
          </button>
          <button type="submit" class="primary" data-testid="fix-save" disabled={busy || !text.trim()}>
            {busy ? '…' : t('fix.save')}
          </button>
        </div>
      </form>
    </div>
  )
}
