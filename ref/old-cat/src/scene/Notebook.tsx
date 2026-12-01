// 진주의 수첩 (doc/screens.md 3.10): 할 일 · 일정 · 기억 · 한국어 · 아랍어

import { useEffect, useState } from 'preact/hooks'
import { lesson } from '../../shared/korean'
import { detectLang, type Lang } from '../../shared/lang'
import { bahrainDateKey } from '../../shared/time'
import { getLang, t, T } from '../i18n'
import type { StrKey } from '../i18n/strings'
import { addMemo, deleteMemo, loadMemos, updateMemo, type Memo } from '../net/chat'
import { forgetWord, speakKorean, type LangInfo } from '../net/lang'

type Tab = Memo['kind'] | 'korean' | 'arabic'
const TABS: Tab[] = ['todo', 'event', 'memory', 'korean', 'arabic']

export function Notebook({
  info,
  onClose,
  onDone,
  onChanged,
  initialTab = 'todo',
}: {
  info: LangInfo | null
  onClose: () => void
  onDone: (lang: Lang) => void
  onChanged: () => void
  initialTab?: Tab
}) {
  const [tab, setTab] = useState<Tab>(initialTab)
  const [memos, setMemos] = useState<Memo[]>([])
  const [adding, setAdding] = useState(false)
  const [text, setText] = useState('')
  const [due, setDue] = useState('')
  const [editing, setEditing] = useState<number | null>(null)
  const [editText, setEditText] = useState('')
  const [gone, setGone] = useState<Set<number>>(new Set())
  const today = bahrainDateKey(new Date())
  const lang = getLang()
  const memoTab = tab === 'todo' || tab === 'event' || tab === 'memory'

  const reload = () => void loadMemos().then(setMemos)
  useEffect(reload, [])

  const list = memos.filter((m) => m.kind === tab)

  const add = async (e: Event) => {
    e.preventDefault()
    if (!text.trim() || !memoTab) return
    await addMemo(tab, text.trim(), due || null)
    setText('')
    setDue('')
    setAdding(false)
    reload()
  }

  const toggle = async (m: Memo) => {
    const done = !m.done
    setMemos((l) => l.map((x) => (x.id === m.id ? { ...x, done: done ? 1 : 0 } : x)))
    await updateMemo(m.id, { done })
    if (done) onDone(detectLang(m.text))
  }

  const saveEdit = async (m: Memo) => {
    if (editText.trim() && editText.trim() !== m.text) await updateMemo(m.id, { text: editText.trim() })
    setEditing(null)
    reload()
  }

  const korean = [...(info?.korean ?? [])].sort((a, b) => b.n - a.n)
  const taught = (info?.taught ?? []).filter((w) => !gone.has(w.id))

  return (
    <section class="notebook" data-testid="notebook" onPointerDown={(e) => e.stopPropagation()}>
      <header class="nb-head">
        <button type="button" aria-label={t('nb.close')} data-testid="nb-close" onClick={onClose}>
          {lang === 'ar' ? '→' : '←'}
        </button>
        <span class="nb-title">
          <T k="nb.title" />
        </span>
        {memoTab ? (
          <button type="button" aria-label={t('nb.add')} data-testid="nb-add" onClick={() => setAdding((a) => !a)}>
            ＋
          </button>
        ) : (
          <span style={{ width: '40px' }} />
        )}
      </header>
      <nav class="nb-tabs">
        {TABS.map((id) => (
          <button type="button" key={id} class={tab === id ? 'on' : ''} data-testid={`nb-tab-${id}`} onClick={() => setTab(id)}>
            <T k={`nb.tab.${id}` as StrKey} />
          </button>
        ))}
      </nav>
      {adding && memoTab && (
        <form class="nb-add" onSubmit={add}>
          <input
            data-testid="nb-text"
            value={text}
            onInput={(e) => setText((e.target as HTMLInputElement).value)}
            placeholder={tab === 'memory' ? t('nb.remember') : t('nb.what')}
            dir="auto"
            maxLength={200}
          />
          {tab !== 'memory' && <input type="date" value={due} min={today} onInput={(e) => setDue((e.target as HTMLInputElement).value)} />}
          <button type="submit" data-testid="nb-save">
            {t('nb.save')}
          </button>
        </form>
      )}

      {memoTab && (
        <ul class="nb-list">
          {!list.length && (
            <li class="nb-empty">
              <T k={`nb.empty.${tab}` as StrKey} />
            </li>
          )}
          {list.map((m) => (
            <li key={m.id} class={`${m.done ? 'done' : ''} ${m.due === today && !m.done ? 'today' : ''}`}>
              {m.kind === 'todo' && (
                <button type="button" class="nb-check" aria-label={m.done ? t('nb.undo') : t('nb.done')} onClick={() => toggle(m)}>
                  {m.done ? '☑' : '☐'}
                </button>
              )}
              {editing === m.id ? (
                <input
                  class="nb-edit"
                  value={editText}
                  dir="auto"
                  autoFocus
                  onInput={(e) => setEditText((e.target as HTMLInputElement).value)}
                  onBlur={() => saveEdit(m)}
                  onKeyDown={(e) => e.key === 'Enter' && saveEdit(m)}
                />
              ) : (
                <span
                  class="nb-text"
                  dir="auto"
                  onClick={() => {
                    setEditing(m.id)
                    setEditText(m.text)
                  }}
                >
                  {m.text}
                </span>
              )}
              {m.due && <span class="nb-due">{m.due === today ? t('nb.today') : m.due.slice(5).replace('-', '/')}</span>}
              <button
                type="button"
                class="nb-del"
                aria-label={t('nb.delete')}
                onClick={async () => {
                  setMemos((l) => l.filter((x) => x.id !== m.id))
                  await deleteMemo(m.id)
                }}
              >
                🗑
              </button>
            </li>
          ))}
        </ul>
      )}

      {tab === 'korean' && (
        <ul class="nb-list nb-korean" data-testid="nb-korean">
          {!korean.length && (
            <li class="nb-empty">
              <T k="nb.empty.korean" />
            </li>
          )}
          {korean.map((k) => {
            const l = lesson(k.n)
            if (!l) return null
            return (
              <li key={k.n}>
                <button type="button" class="ko-word" aria-label={t('nb.listen')} onClick={() => speakKorean(l.ko)}>
                  <span class="ko-hangul" lang="ko">
                    {l.ko}
                    {l.love && ' 💌'}
                  </span>
                  <span class="ko-rom" dir="ltr">
                    {l.rom}
                  </span>
                  <span class="ko-mean" dir="auto">
                    {lang === 'ar' ? l.ar : l.en}
                  </span>
                </button>
                <span class="ko-play" aria-hidden="true">
                  🔊
                </span>
              </li>
            )
          })}
        </ul>
      )}

      {tab === 'arabic' && (
        <ul class="nb-list nb-arabic" data-testid="nb-arabic">
          {!taught.length && (
            <li class="nb-empty">
              <T k="nb.empty.arabic" />
            </li>
          )}
          {taught.map((w) => (
            <li key={w.id}>
              <span class="ar-word">
                <span class="ar-term" dir="rtl" lang="ar">
                  {w.term}
                </span>
                {w.meaning && (
                  <span class="ar-mean" dir="auto">
                    {w.source === 'correct' ? `${t('nb.instead')}: ` : ''}
                    {w.meaning}
                  </span>
                )}
              </span>
              {w.count > 1 && <span class="nb-due">×{w.count}</span>}
              <button
                type="button"
                class="nb-del"
                aria-label={t('nb.delete')}
                onClick={async () => {
                  setGone((g) => new Set(g).add(w.id))
                  await forgetWord(w.id)
                  onChanged()
                }}
              >
                🗑
              </button>
            </li>
          ))}
        </ul>
      )}

      <p class="nb-foot">
        <T k={tab === 'korean' ? 'nb.footKorean' : tab === 'arabic' ? 'nb.footArabic' : 'nb.foot'} />
      </p>
    </section>
  )
}
