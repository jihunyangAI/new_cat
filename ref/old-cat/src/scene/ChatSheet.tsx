// 대화창 (doc/screens.md 3.6): 화면 아래 절반. 위쪽에서는 진주가 보이고 반응한다.
// 진주의 말을 길게 누르면: 복사 / 말 고쳐 주기 (아랍어 가르치기, 3.6.1)

import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import { detectLang } from '../../shared/lang'
import { hasHangul, romanize } from '../../shared/romanize'
import { bahrainDateKey, formatBahrainHHMM } from '../../shared/time'
import { getLang, learnMode, t, T } from '../i18n'
import type { StrKey } from '../i18n/strings'
import { loadMessages, searchMessages, sendChat, toggleGood, type ChatMessage, type ChatResult } from '../net/chat'
import { teachPearl, type TeachResult } from '../net/lang'

interface Props {
  getState: () => { activity: string; needs: Record<string, number>; bond: number; room: string }
  onThinking: (on: boolean) => void
  onReply: (r: ChatResult) => void
  onTaught: (r: TeachResult) => void
  onToast: (text: string) => void
  onClose: () => void
}

type Msg = ChatMessage & { memoNote?: string }

const LOCALE = { en: 'en-GB', ar: 'ar-BH', ko: 'ko-KR' } as const

function dayLabel(day: string, today: string, yesterday: string) {
  if (day === today) return t('chat.today')
  if (day === yesterday) return t('chat.yesterday')
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(LOCALE[getLang()], { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** 말 고쳐 주기 (3.6.1) */
function TeachSheet({ msg, onDone, onCancel }: { msg: Msg; onDone: (r: TeachResult | null, term: string) => void; onCancel: () => void }) {
  const [text, setText] = useState(msg.text)
  const [busy, setBusy] = useState(false)
  const save = async (e: Event) => {
    e.preventDefault()
    const term = text.trim()
    if (!term || term === msg.text.trim() || busy) return
    setBusy(true)
    const r = await teachPearl(term, msg.text, msg.id > 0 ? msg.id : undefined)
    setBusy(false)
    onDone(r, term)
  }
  return (
    <div class="sheet-back" onPointerDown={(e) => e.stopPropagation()}>
      <form class="sheet" data-testid="teach-sheet" onSubmit={save}>
        <h3>
          <T k="teach.title" />
        </h3>
        <label>
          <T k="teach.said" />
        </label>
        <p class="sheet-orig" dir="auto">
          {msg.text}
        </p>
        <label>
          <T k="teach.better" />
        </label>
        <textarea data-testid="teach-text" dir="auto" rows={3} maxLength={300} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
        <div class="sheet-buttons">
          <button type="button" onClick={onCancel}>
            {t('chat.cancel')}
          </button>
          <button type="submit" class="primary" data-testid="teach-save" disabled={busy || !text.trim() || text.trim() === msg.text.trim()}>
            {busy ? '…' : t('teach.save')}
          </button>
        </div>
      </form>
    </div>
  )
}

export function ChatSheet({ getState, onThinking, onReply, onTaught, onToast, onClose }: Props) {
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [more, setMore] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [searching, setSearching] = useState(false)
  const [q, setQ] = useState('')
  const [found, setFound] = useState<ChatMessage[] | null>(null)
  const [kb, setKb] = useState(0)
  const [menu, setMenu] = useState<Msg | null>(null)
  const [teach, setTeach] = useState<Msg | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const stick = useRef(true)
  const press = useRef<{ id: number; timer: number; x: number; y: number } | null>(null)

  useEffect(() => {
    void loadMessages().then((r) => {
      setMsgs(r.messages)
      setMore(r.more)
    })
  }, [])

  // iPhone 키보드가 올라오면 대화창도 같이 올린다
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const on = () => setKb(Math.max(0, window.innerHeight - vv.height - vv.offsetTop))
    vv.addEventListener('resize', on)
    vv.addEventListener('scroll', on)
    return () => {
      vv.removeEventListener('resize', on)
      vv.removeEventListener('scroll', on)
    }
  }, [])

  useLayoutEffect(() => {
    const el = listRef.current
    if (el && stick.current) el.scrollTop = el.scrollHeight
  }, [msgs, busy])

  const earlier = async () => {
    const el = listRef.current
    const h = el?.scrollHeight ?? 0
    stick.current = false
    const r = await loadMessages(msgs[0]?.id)
    setMsgs((m) => [...r.messages, ...m])
    setMore(r.more)
    requestAnimationFrame(() => {
      if (el) el.scrollTop = el.scrollHeight - h
    })
  }

  const send = async (e: Event) => {
    e.preventDefault()
    const tx = text.trim()
    if (!tx || busy) return
    setText('')
    stick.current = true
    const now = Date.now()
    const day = bahrainDateKey(new Date(now))
    const temp: ChatMessage = { id: -now, at: now, day, role: 'shaikha', lang: 'en', text: tx }
    setMsgs((m) => [...m, temp])
    setBusy(true)
    onThinking(true)
    const r = await sendChat(tx, getState())
    onThinking(false)
    setBusy(false)
    setMsgs((m) => [
      ...m.map((x) => (x.id === temp.id ? { ...x, id: r.ids.user ?? x.id, lang: r.lang } : x)),
      {
        id: r.ids.pearl ?? -now - 1,
        at: r.at + 1,
        day,
        role: 'pearl',
        lang: r.lang,
        text: r.reply,
        memoId: r.memo?.id ?? null,
        taught: r.taught?.term ?? null,
        memoNote: r.memo ? `${t(`memo.${r.memo.kind}` as StrKey)}: ${r.memo.text}${r.memo.due ? ` · ${r.memo.due}` : ''}` : undefined,
      },
    ])
    onReply(r)
  }

  const good = async (id: number) => {
    const g = await toggleGood(id)
    if (g != null) setMsgs((m) => m.map((x) => (x.id === id ? { ...x, good: g } : x)))
  }

  const doSearch = async (e: Event) => {
    e.preventDefault()
    if (!q.trim()) return
    setFound(await searchMessages(q.trim()))
  }

  // 진주의 말 길게 누르기 → 메뉴
  const pressStart = (m: Msg, e: PointerEvent) => {
    if (m.role !== 'pearl') return
    const timer = window.setTimeout(() => {
      press.current = null
      navigator.vibrate?.(10)
      setMenu(m)
    }, 550)
    press.current = { id: m.id, timer, x: e.clientX, y: e.clientY }
  }
  const pressMove = (e: PointerEvent) => {
    const p = press.current
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) pressEnd()
  }
  const pressEnd = () => {
    if (press.current) clearTimeout(press.current.timer)
    press.current = null
  }

  const copy = async (m: Msg) => {
    setMenu(null)
    try {
      await navigator.clipboard.writeText(m.text)
      onToast(t('toast.copied'))
    } catch {
      /* 복사 실패: 그냥 넘어간다 */
    }
  }

  const now = Date.now()
  const today = bahrainDateKey(new Date(now))
  const yesterday = bahrainDateKey(new Date(now - 86400_000))
  const list: Msg[] = found ?? msgs
  const learn = learnMode()
  let lastDay = ''

  return (
    <section class="chat" data-testid="chat" style={{ bottom: `${kb}px` }} onPointerDown={(e) => e.stopPropagation()}>
      <header class="chat-head">
        {searching ? (
          <form class="chat-search" onSubmit={doSearch}>
            <input value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} placeholder={t('chat.search')} enterkeyhint="search" />
            <button
              type="button"
              onClick={() => {
                setSearching(false)
                setFound(null)
                setQ('')
              }}
            >
              {t('chat.cancel')}
            </button>
          </form>
        ) : (
          <>
            <button type="button" aria-label={t('chat.search')} onClick={() => setSearching(true)}>
              🔍
            </button>
            <span class="chat-title">
              <T k="chat.title" />
            </span>
            <button type="button" aria-label={t('chat.close')} data-testid="chat-close" onClick={onClose}>
              ✕
            </button>
          </>
        )}
      </header>
      <div
        class="chat-list"
        ref={listRef}
        onScroll={(e) => {
          pressEnd()
          const el = e.currentTarget as HTMLDivElement
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40
        }}
      >
        {!found && more && (
          <button type="button" class="chat-more" onClick={earlier}>
            {t('chat.more')}
          </button>
        )}
        {found && !found.length && <p class="chat-empty">{t('chat.nothing')}</p>}
        {!found && !msgs.length && (
          <p class="chat-empty">
            <T k="chat.empty" />
          </p>
        )}
        {list.map((m) => {
          const sep = m.day !== lastDay
          lastDay = m.day
          const note = m.memoNote
          return (
            <>
              {sep && <div class="chat-day">{dayLabel(m.day, today, yesterday)}</div>}
              <div class={`msg ${m.role}`} key={m.id} dir="auto">
                {m.role === 'pearl' && (
                  <span class="msg-face" aria-hidden="true">
                    🐈‍⬛
                  </span>
                )}
                <div class="msg-body">
                  <p
                    class="msg-text"
                    dir="auto"
                    data-testid={m.role === 'pearl' ? 'pearl-msg' : undefined}
                    onPointerDown={(e) => pressStart(m, e)}
                    onPointerMove={pressMove}
                    onPointerUp={pressEnd}
                    onPointerCancel={pressEnd}
                    onContextMenu={(e) => {
                      if (m.role === 'pearl') {
                        e.preventDefault()
                        pressEnd()
                        setMenu(m)
                      }
                    }}
                  >
                    {m.text}
                    {learn && m.role === 'pearl' && hasHangul(m.text) && (
                      <small class="msg-rom" dir="ltr">
                        {romanize(m.text)}
                      </small>
                    )}
                  </p>
                  <span class="msg-meta">
                    {formatBahrainHHMM(new Date(m.at))}
                    {m.role === 'pearl' && m.id > 0 && (
                      <button type="button" class={`msg-good ${m.good ? 'on' : ''}`} aria-label={t('chat.good')} onClick={() => good(m.id)}>
                        👍
                      </button>
                    )}
                  </span>
                  {(note || m.memoId) && <span class="msg-memo">📝 {note ?? t('chat.noted')}</span>}
                  {m.taught && (
                    <span class="msg-memo" dir="auto">
                      📚 {t('chat.learned')}: {m.taught}
                    </span>
                  )}
                </div>
              </div>
            </>
          )
        })}
        {busy && (
          <div class="msg pearl thinking">
            🐈‍⬛ <span class="dots">· · ·</span>
          </div>
        )}
      </div>
      {!found && (
        <form class="chat-input" onSubmit={send}>
          <input
            data-testid="chat-input"
            value={text}
            onInput={(e) => setText((e.target as HTMLInputElement).value)}
            placeholder={t('chat.placeholder')}
            dir="auto"
            enterkeyhint="send"
            autocomplete="off"
            maxLength={600}
          />
          <button type="submit" data-testid="chat-send" disabled={busy || !text.trim()} aria-label={t('chat.send')}>
            {getLang() === 'ar' ? '◀' : '➤'}
          </button>
        </form>
      )}

      {menu && (
        <div class="sheet-back" data-testid="msg-menu" onPointerDown={(e) => e.stopPropagation()} onClick={() => setMenu(null)}>
          <div class="msg-menu" onClick={(e) => e.stopPropagation()}>
            <p class="sheet-orig" dir="auto">
              {menu.text}
            </p>
            {/* 말 고쳐 주기는 진주의 아랍어에만 (진주는 아랍어를 배우는 중) */}
            {detectLang(menu.text) === 'ar' && (
              <button
                type="button"
                data-testid="menu-teach"
                onClick={() => {
                  setTeach(menu)
                  setMenu(null)
                }}
              >
                ✏️ {t('chat.teach')}
              </button>
            )}
            <button type="button" data-testid="menu-copy" onClick={() => copy(menu)}>
              📋 {t('chat.copy')}
            </button>
            <button type="button" onClick={() => setMenu(null)}>
              {t('chat.cancel')}
            </button>
          </div>
        </div>
      )}
      {teach && (
        <TeachSheet
          msg={teach}
          onCancel={() => setTeach(null)}
          onDone={(r, term) => {
            const id = teach.id
            setTeach(null)
            setMsgs((l) => l.map((x) => (x.id === id ? { ...x, taught: term } : x)))
            if (r) onTaught(r)
          }}
        />
      )}
    </section>
  )
}
