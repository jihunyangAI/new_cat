import { useEffect, useState } from 'preact/hooks'
import { bahrainLightSlot } from '../shared/time'
import { unlockAudio } from './audio/sound'
import { SoundTest } from './audio/SoundTest'
import { checkSession, login, syncDown, type LoginResult } from './net/api'
import { blessVideos } from './player/videoPool'
import { RoomScreen } from './scene/RoomScreen'
import { nowMs } from './state/clock'
import { t, useLang } from './i18n'
import { Intro, INTRO_KEY } from './scene/Intro'

/** 문 열기 화면 (doc/screens.md 3.1). 첫 터치로 소리·영상 재생 제한을 푸는 역할도 한다. */
function DoorScreen({ onOpen }: { onOpen: () => void }) {
  const slot = bahrainLightSlot(new Date(nowMs()))
  const dark = slot === 'night' || slot === 'late'
  return (
    <button type="button" class="door-screen" data-testid="door" onClick={onOpen} aria-label="Open the door">
      <div class="door">
        <div class="door-plate" dir="auto">
          لؤلؤة
          <br />
          Pearl · 진주
        </div>
        <div class="door-knob" />
        <div class="door-gap" aria-hidden="true">
          {dark && (
            <>
              <span class="eye" />
              <span class="eye" />
            </>
          )}
        </div>
      </div>
      <span class="door-hint">{t('door.open')}</span>
    </button>
  )
}

/** 등록되지 않은 기기: 코드 입력 (홈 화면 앱 첫 실행, 폰을 바꿨을 때) */
function LockScreen({ onUnlock, first }: { onUnlock: () => void; first: LoginResult | null }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<LoginResult | null>(first)
  const submit = async (e: Event) => {
    e.preventDefault()
    if (!code.trim() || busy) return
    setBusy(true)
    const r = await login('code', code)
    setBusy(false)
    if (r === 'ok') onUnlock()
    else setMsg(r)
  }
  return (
    <form class="lock-screen" data-testid="lock" onSubmit={submit}>
      <div class="lock-eyes" aria-hidden="true">
        <span class="eye" />
        <span class="eye" />
      </div>
      <p class="lock-title">{t('lock.title')}</p>
      <input
        class="lock-input"
        data-testid="lock-code"
        value={code}
        onInput={(e) => setCode((e.target as HTMLInputElement).value)}
        placeholder={t('lock.code')}
        autocomplete="one-time-code"
        autocapitalize="characters"
        spellcheck={false}
        enterkeyhint="go"
      />
      <button type="submit" class="lock-go" disabled={busy}>
        {busy ? '…' : t('lock.go')}
      </button>
      {msg && msg !== 'ok' && (
        <p class="lock-msg" data-testid="lock-msg">
          {msg === 'wrong' ? t('lock.wrong') : msg === 'too_many' ? t('lock.tooMany') : t('lock.offline')}
        </p>
      )}
    </form>
  )
}

type Phase = 'boot' | 'lock' | 'intro' | 'door' | 'room'

/** 처음이면 안내부터, 아니면 문 */
const afterUnlock = (): Phase => (localStorage.getItem(INTRO_KEY) ? 'door' : 'intro')

export function App() {
  const [phase, setPhase] = useState<Phase>('boot')
  const [linkResult, setLinkResult] = useState<LoginResult | null>(null)
  useLang()
  const soundTest = new URLSearchParams(location.search).has('sounds')

  useEffect(() => {
    // 안전장치: 서버가 8초 안에 답하지 않으면 그냥 시작한다 (등록된 기기면 문, 아니면 코드 입력)
    const guard = setTimeout(() => {
      setPhase((ph) => (ph === 'boot' ? (localStorage.getItem('pearl.registered') ? afterUnlock() : 'lock') : ph))
    }, 8000)
    void (async () => {
      // 개인 링크(?key=)로 들어오면 이 기기를 등록하고 주소에서 키를 지운다
      const url = new URL(location.href)
      const key = url.searchParams.get('key')
      if (key) {
        const r = await login('link', key)
        if (r !== 'ok') setLinkResult(r)
        url.searchParams.delete('key')
        history.replaceState(null, '', url.pathname + (url.search || '') + url.hash)
      }
      const s = await checkSession()
      if (s === 'locked') {
        setPhase((ph) => (ph === 'boot' ? 'lock' : ph))
        return
      }
      await syncDown()
      setPhase((ph) => (ph === 'boot' ? afterUnlock() : ph))
    })().finally(() => clearTimeout(guard))
    return () => clearTimeout(guard)
  }, [])

  if (phase === 'boot') return <div class="boot" />
  if (soundTest && phase !== 'lock') return <SoundTest />
  if (phase === 'lock')
    return (
      <LockScreen
        first={linkResult}
        onUnlock={() => {
          // 세션 확인 (파일 전용 열쇠 받기) → 서버의 진주 받기 → 문
          void checkSession()
            .then(() => syncDown())
            .then(() => setPhase(afterUnlock()))
        }}
      />
    )
  if (phase === 'intro') return <Intro onDone={() => setPhase('room')} />
  if (phase === 'room') return <RoomScreen />
  return (
    <DoorScreen
      onOpen={() => {
        blessVideos()
        unlockAudio()
        setPhase('room')
      }}
    />
  )
}
