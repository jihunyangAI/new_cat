// 첫 실행 안내 (doc/screens.md 3.0): 처음 한 번만.
// ① 어둠 속 노란 눈 → ② 언어 → ③ 홈 화면에 추가 (홈 화면 앱이면 건너뜀) → ④ 아침 알림 (홈 화면 앱에서만) → ⑤ 진주 방
// ①의 터치가 소리·영상 재생 제한을 푸는 역할도 한다 (문 열기 대신).

import { useState } from 'preact/hooks'
import type { Lang } from '../../shared/lang'
import { play, unlockAudio } from '../audio/sound'
import { getLang, setLang, t, T } from '../i18n'
import { enablePush } from '../net/push'
import { blessVideos } from '../player/videoPool'

export const INTRO_KEY = 'pearl.onboarded'

function standalone(): boolean {
  return (navigator as unknown as { standalone?: boolean }).standalone === true || window.matchMedia?.('(display-mode: standalone)').matches
}

function pushPossible(): boolean {
  return standalone() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

const LANGS: { id: Lang; label: string }[] = [
  { id: 'ar', label: 'العربية' },
  { id: 'en', label: 'English' },
  { id: 'ko', label: '한국어' },
]

type Step = 'hi' | 'lang' | 'home' | 'push'

export function Intro({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<Step>('hi')
  const [, redraw] = useState(0)
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent)

  const finish = () => {
    localStorage.setItem(INTRO_KEY, '1')
    // 진주 방에서 첫마디
    localStorage.setItem('pearl.firstLine', '1')
    onDone()
  }
  const afterLang = () => {
    if (!standalone()) setStep('home')
    else if (pushPossible() && Notification.permission === 'default') setStep('push')
    else finish()
  }

  if (step === 'hi') {
    return (
      <button
        type="button"
        class="intro intro-dark"
        data-testid="intro"
        onClick={() => {
          blessVideos()
          unlockAudio()
          void play('trill', { volume: 0.7 })
          setStep('lang')
        }}
      >
        <div class="lock-eyes" aria-hidden="true">
          <span class="eye" />
          <span class="eye" />
        </div>
        <p class="intro-meow">…mrrp?</p>
        <p class="intro-title">
          <T k="intro.hi" />
        </p>
        <p class="intro-names">لؤلؤة · Pearl · 진주</p>
        <span class="intro-btn">{t('intro.meet')}</span>
      </button>
    )
  }

  if (step === 'lang') {
    return (
      <section class="intro" data-testid="intro-lang">
        <p class="intro-title">
          <T k="intro.lang" />
        </p>
        <div class="intro-langs">
          {LANGS.map((l) => (
            <button
              type="button"
              key={l.id}
              lang={l.id}
              class={getLang() === l.id ? 'on' : ''}
              data-testid={`intro-lang-${l.id}`}
              onClick={() => {
                setLang(l.id)
                redraw((x) => x + 1)
                afterLang()
              }}
            >
              {l.label}
            </button>
          ))}
        </div>
        <p class="intro-sub">{t('intro.langLater')}</p>
      </section>
    )
  }

  if (step === 'home') {
    return (
      <section class="intro" data-testid="intro-home">
        <p class="intro-title">
          <T k="intro.home" />
        </p>
        <div class="intro-card">
          <div class="intro-share" aria-hidden="true">
            {ios ? '⬆️ → ➕' : '⋮ → 📲'}
          </div>
          <p>{ios ? t('intro.homeIos') : t('intro.homeAndroid')}</p>
          <p class="intro-sub">{t('intro.homeCode')}</p>
        </div>
        <div class="intro-row">
          <button type="button" class="intro-btn" data-testid="intro-home-done" onClick={finish}>
            {t('intro.done')}
          </button>
          <button type="button" class="intro-btn ghost" data-testid="intro-home-later" onClick={finish}>
            {t('intro.later')}
          </button>
        </div>
      </section>
    )
  }

  return (
    <section class="intro" data-testid="intro-push">
      <p class="intro-big" aria-hidden="true">
        🔔
      </p>
      <p class="intro-title">
        <T k="intro.push" />
      </p>
      <p class="intro-sub">{t('intro.pushOnce')}</p>
      <div class="intro-row">
        <button
          type="button"
          class="intro-btn"
          onClick={async () => {
            await enablePush(getLang()).catch(() => 'off')
            finish()
          }}
        >
          {t('intro.yes')}
        </button>
        <button type="button" class="intro-btn ghost" onClick={finish}>
          {t('intro.no')}
        </button>
      </div>
    </section>
  )
}
