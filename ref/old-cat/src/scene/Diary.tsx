// 진주의 책장과 일기장 (doc/screens.md 3.8, 3.9)

import { useEffect, useRef, useState } from 'preact/hooks'
import type { Lang } from '../../shared/lang'
import { bahrainDateKey } from '../../shared/time'
import { diaryDays, diaryOf, SKY_ICON, type Diary } from '../net/today'
import { t, T } from '../i18n'
import type { StrKey } from '../i18n/strings'

export interface ShelfStats {
  days: number | null
  level: number
  korean: number
}

export function Bookshelf({
  newDiary,
  todayCount,
  stats,
  onDiary,
  onNotebook,
  onSettings,
  onClose,
}: {
  newDiary: boolean
  todayCount: number
  stats: ShelfStats
  onDiary: () => void
  onNotebook: () => void
  onSettings: () => void
  onClose: () => void
}) {
  return (
    <section class="shelf" data-testid="shelf" onPointerDown={(e) => e.stopPropagation()}>
      <header class="nb-head">
        <button type="button" aria-label={t('shelf.close')} onClick={onClose}>
          ✕
        </button>
        <span class="nb-title">
          <T k="shelf.title" />
        </span>
        <span style={{ width: '40px' }} />
      </header>
      <div class="shelf-grid">
        <button type="button" class="shelf-item" data-testid="shelf-diary" onClick={onDiary}>
          <span class="shelf-icon">📔</span>
          <T k="shelf.diary" />
          {newDiary && (
            <span class="shelf-badge">
              <T k="shelf.new" />
            </span>
          )}
        </button>
        <button type="button" class="shelf-item" data-testid="shelf-notebook" onClick={onNotebook}>
          <span class="shelf-icon">📝</span>
          <T k="shelf.notebook" />
          {todayCount > 0 && <span class="shelf-badge">{t('shelf.todayN', { n: todayCount })}</span>}
        </button>
        <button type="button" class="shelf-item" data-testid="shelf-settings" onClick={onSettings}>
          <span class="shelf-icon">⚙️</span>
          <T k="shelf.settings" />
        </button>
      </div>
      <div class="shelf-stats" data-testid="shelf-stats">
        {stats.days != null && <p>{t('shelf.days', { n: stats.days })}</p>}
        <p>{t('shelf.arabic', { level: t(`level.${Math.min(4, Math.max(1, stats.level))}` as StrKey) })}</p>
        <p>{t('shelf.korean', { n: stats.korean })}</p>
      </div>
    </section>
  )
}

const LANGS: { id: Lang; label: string }[] = [
  { id: 'ar', label: 'ع' },
  { id: 'en', label: 'EN' },
  { id: 'ko', label: '한' },
]

const LOCALE: Record<Lang, string> = { ar: 'ar-BH', ko: 'ko-KR', en: 'en-GB' }
const WEEK: Record<Lang, string[]> = {
  en: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
  ar: ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'],
  ko: ['일', '월', '화', '수', '목', '금', '토'],
}

function fmtDay(day: string, lang: Lang) {
  const [y, m, d] = day.split('-').map(Number)
  const date = new Date(Date.UTC(y, m - 1, d))
  const loc = lang === 'ar' ? 'ar-BH' : lang === 'ko' ? 'ko-KR' : 'en-GB'
  return date.toLocaleDateString(loc, { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short', timeZone: 'UTC' })
}

function Calendar({ days, current, lang, onPick }: { days: Set<string>; current: string; lang: Lang; onPick: (d: string) => void }) {
  const [ym, setYm] = useState(current.slice(0, 7))
  const [y, m] = ym.split('-').map(Number)
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay()
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const cells: (string | null)[] = [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`)]
  const shift = (k: number) => {
    const d = new Date(Date.UTC(y, m - 1 + k, 1))
    setYm(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`)
  }
  return (
    <div class="cal" data-testid="calendar">
      <div class="cal-head" dir="ltr">
        <button type="button" onClick={() => shift(-1)}>
          ‹
        </button>
        <span>{new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(LOCALE[lang], { month: 'long', year: 'numeric', timeZone: 'UTC' })}</span>
        <button type="button" onClick={() => shift(1)}>
          ›
        </button>
      </div>
      <div class="cal-grid">
        {WEEK[lang].map((w, i) => (
          <span class="cal-w" key={'w' + i}>
            {w}
          </span>
        ))}
        {cells.map((c, i) =>
          c ? (
            <button type="button" key={c} class={`cal-d ${days.has(c) ? 'has' : ''} ${c === current ? 'cur' : ''}`} disabled={!days.has(c)} onClick={() => onPick(c)}>
              {Number(c.slice(8))}
              {days.has(c) && <i>🐾</i>}
            </button>
          ) : (
            <span key={'e' + i} />
          ),
        )}
      </div>
    </div>
  )
}

export function DiaryBook({ initialLang, onClose, onSeen }: { initialLang: Lang; onClose: () => void; onSeen: (day: string) => void }) {
  const [days, setDays] = useState<string[] | null>(null)
  const [day, setDay] = useState<string | null>(null)
  const [entry, setEntry] = useState<Diary | null>(null)
  const [lang, setLang] = useState<Lang>(initialLang)
  const [cal, setCal] = useState(false)
  const [turn, setTurn] = useState<'' | 'left' | 'right'>('')
  const touch = useRef<{ x: number; t: number } | null>(null)

  useEffect(() => {
    void diaryDays().then((d) => {
      setDays(d)
      if (d.length) setDay(d[0])
    })
  }, [])

  useEffect(() => {
    if (!day) return
    void diaryOf(day).then((e) => {
      setEntry(e)
      if (e) onSeen(e.day)
    })
  }, [day])

  const go = (to: string | null, dir: 'left' | 'right') => {
    if (!to) return
    setTurn(dir)
    setTimeout(() => {
      setDay(to)
      setTurn('')
    }, 180)
  }
  // 아랍어로 볼 때는 책장 넘기는 방향이 반대
  const rtl = lang === 'ar'
  const older = () => go(entry?.prev ?? null, rtl ? 'left' : 'right')
  const newer = () => go(entry?.next ?? null, rtl ? 'right' : 'left')

  const text = entry ? entry[lang] : ''
  const w = entry?.weather

  return (
    <section
      class="diary"
      data-testid="diary"
      onPointerDown={(e) => {
        e.stopPropagation()
        touch.current = { x: e.clientX, t: performance.now() }
      }}
      onPointerUp={(e) => {
        const s = touch.current
        touch.current = null
        if (!s || performance.now() - s.t > 800) return
        const dx = e.clientX - s.x
        if (Math.abs(dx) < 60) return
        // 왼쪽→오른쪽으로 밀면 이전 날 (아랍어는 반대)
        if (dx > 0 !== rtl) older()
        else newer()
      }}
    >
      <header class="nb-head">
        <button type="button" aria-label={t('diary.close')} data-testid="diary-close" onClick={onClose}>
          {document.documentElement.dir === 'rtl' ? '→' : '←'}
        </button>
        <span class="nb-title" dir="auto">
          {day ? fmtDay(day, lang) : t('diary.title')}
        </span>
        <button type="button" aria-label={t('diary.calendar')} onClick={() => setCal((c) => !c)}>
          📅
        </button>
      </header>
      {cal && days && (
        <Calendar
          lang={lang}
          days={new Set(days)}
          current={day ?? bahrainDateKey(new Date())}
          onPick={(d) => {
            setCal(false)
            setDay(d)
          }}
        />
      )}
      <div class={`diary-page ${turn} ${lang === 'ar' ? 'rtl' : ''}`}>
        <span class="diary-paw" aria-hidden="true">
          🐾
        </span>
        <h2 class="diary-h" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
          {t('diary.title', undefined, lang)}
        </h2>
        {days && !days.length && (
          <p class="diary-text" data-testid="diary-empty">
            {lang === 'ar' ? 'ما كتبت شي للحين. الليلة بكتب أول صفحة.' : lang === 'ko' ? '아직 쓴 일기가 없어. 오늘 밤에 첫 장을 쓸게.' : 'No diary yet. I’ll write my first page tonight.'}
          </p>
        )}
        {text && (
          <p class="diary-text" dir={lang === 'ar' ? 'rtl' : 'ltr'} data-testid="diary-text">
            {text}
          </p>
        )}
        {w && w.max != null && (
          <p class="diary-wx">
            {SKY_ICON[w.sky] ?? ''} {w.max}° / {w.min}°{w.shamal || w.dustMax >= 150 ? ' 🌬️' : ''}
          </p>
        )}
      </div>
      <nav class="diary-nav" dir="ltr">
        <button type="button" onClick={rtl ? newer : older} disabled={!(rtl ? entry?.next : entry?.prev)} data-testid="diary-left">
          ◀
        </button>
        <div class="diary-langs">
          {LANGS.map((l) => (
            <button type="button" key={l.id} class={lang === l.id ? 'on' : ''} onClick={() => setLang(l.id)}>
              {l.label}
            </button>
          ))}
        </div>
        <button type="button" onClick={rtl ? older : newer} disabled={!(rtl ? entry?.prev : entry?.next)} data-testid="diary-right">
          ▶
        </button>
      </nav>
    </section>
  )
}
