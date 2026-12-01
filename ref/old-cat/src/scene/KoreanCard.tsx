// 오늘의 한국어 (doc/plan.md 7.9.2): 하루에 한 번 진주가 한국어 한마디를 알려 준다.
// 외우거나 맞히는 것 없음. 한글 + 로마자 발음 + 뜻 + 진주의 말. 🔊로 소리 내어 듣기.

import { useState } from 'preact/hooks'
import type { KoreanLesson } from '../../shared/korean'
import { getLang, t, T } from '../i18n'
import { speakKorean, type Letter } from '../net/lang'

/** *…* 부분(한국어 발음)을 굵게 */
function rich(s: string) {
  return s.split(/\*([^*]+)\*/g).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part))
}

export function KoreanCard({ lesson, letter, onOpenNote, onClose }: { lesson: KoreanLesson; letter?: Letter | null; onOpenNote?: () => void; onClose: () => void }) {
  const lang = getLang()
  // 30일째: 진주가 쪽지를 물고 온다 → 누르면 "사랑해" + 편지
  const [opened, setOpened] = useState(lesson.n !== 30)
  if (!opened) {
    return (
      <section class="wx ko-card ko-note" data-testid="korean-note" onPointerDown={(e) => e.stopPropagation()}>
        <button
          type="button"
          class="ko-envelope"
          data-testid="korean-note-open"
          onClick={() => {
            setOpened(true)
            onOpenNote?.()
          }}
        >
          💌
        </button>
        <p class="wx-line">{t('ko.note')}</p>
      </section>
    )
  }
  return (
    <section class="wx ko-card" data-testid="korean-card" onPointerDown={(e) => e.stopPropagation()}>
      <div class="ko-card-head">
        <T k="ko.today" /> · {lesson.n}/30
      </div>
      <button type="button" class="ko-big" lang="ko" onClick={() => speakKorean(lesson.ko)} data-testid="korean-word">
        {lesson.ko}
      </button>
      <div class="ko-rom" dir="ltr">
        {lesson.rom}
      </div>
      <div class="ko-mean" dir="auto">
        {lang === 'ar' ? lesson.ar : lesson.en}
      </div>
      {lesson.love && (
        <div class="ko-love">
          <T k="ko.love" />
        </div>
      )}
      <p class="wx-line" dir="auto">
        🐈‍⬛ {rich(lesson.say[lang])}
      </p>
      {lesson.n === 30 && letter && (letter.ko || letter.en) && (
        <div class="ko-letter" data-testid="korean-letter">
          {letter.ko && (
            <p lang="ko" dir="ltr">
              {letter.ko}
            </p>
          )}
          {lang === 'ar' && letter.ar ? (
            <p dir="rtl">{letter.ar}</p>
          ) : (
            letter.en && <p dir="ltr">{letter.en}</p>
          )}
        </div>
      )}
      <div class="ko-buttons">
        <button type="button" class="wx-ok ghost" onClick={() => speakKorean(lesson.ko)}>
          {t('ko.listen')}
        </button>
        <button type="button" class="wx-ok" data-testid="korean-ok" onClick={onClose}>
          {t('ko.ok')}
        </button>
      </div>
    </section>
  )
}
