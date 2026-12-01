// 메인 방 화면 (doc/screens.md 3.2): 실사 배경 + 진주 영상 + 상단 바 + 좌우 넘기기

import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import {
  advance,
  BOND_UNLOCK,
  cleanLitter,
  callPearl,
  command,
  currentWant,
  endPlay,
  fallAsleep,
  feed,
  frontSpot,
  giveTreat,
  giveWater,
  maybeSulk,
  playPounce,
  talked,
  treatsLeft,
  unsulk,
  wakeUp,
  wantsToPlay,
  canFollow,
  follow,
  type PearlState,
} from '../../shared/sim/pearl'
import { FLOORS, ROOMS, sideRoom, spotOf, stairsRoom, type RoomId } from '../../shared/sim/rooms'
import { HouseView } from './HouseView'
import { SEASON_LINE } from '../../shared/season'
import { bahrainClock, formatBahrainHHMM, lightSlot, type LightSlot } from '../../shared/time'
import { Ambience, ClipSounds } from '../audio/cues'
import { play, preload, suspendAudio } from '../audio/sound'
import { Director, type ImageLayout, type Target } from '../player/director'
import { videoPool } from '../player/videoPool'
import { addDebugOffset, isDebug, nowMs, resetDebugOffset } from '../state/clock'
import { flush, logEvent, pushState } from '../net/api'
import { asset } from '../net/asset'
import { appBox } from '../ui/appBox'
import { loadMemos, type ChatResult } from '../net/chat'
import { detectLang } from '../../shared/lang'
import { praiseLine, reminderLine } from '../../shared/lines'
import { bahrainDateKey } from '../../shared/time'
import { ChatSheet } from './ChatSheet'
import { Bookshelf, DiaryBook, type ShelfStats } from './Diary'
import { WeatherCard } from './WeatherCard'
import { fetchToday, SKY_ICON, type Today } from '../net/today'
import { getLang, isRtl, setFixes, t as tr, useLang } from '../i18n'
import { fetchLangInfo, nextKorean, type LangInfo, type Letter, type TeachResult } from '../net/lang'
import { KOREAN, lesson as koreanLesson, type KoreanWhen } from '../../shared/korean'
import type { StrKey } from '../i18n/strings'
import { FixText } from './FixText'
import { KoreanCard } from './KoreanCard'
import { Settings } from './Settings'
import { disablePush, enablePush, pushState as getPushState, registerSW, setBadge, type PushState } from '../net/push'
import { bahrainClock as clockOf } from '../../shared/time'
import { Notebook } from './Notebook'
import { clearPearl, loadPearl, savePearl } from '../state/pearlStore'
import { Interact, type Mode } from './interact'
import { CareTray, Dock, PlayTray, type CareKind, type PlayKind, type Tray } from './Trays'

const BG_W = 1080
const BG_H = 1910

const SLOT_ICON: Record<LightSlot, string> = { morning: '🌅', day: '☀️', sunset: '🌇', night: '🌙', late: '🌙' }

/** 시간대별 진주 색감 (배경 조명에 맞춤) */
const TINT: Record<LightSlot, [number, number, number]> = {
  morning: [1.06, 0.97, 0.88],
  day: [1, 1, 1],
  sunset: [1.1, 0.88, 0.78],
  night: [0.86, 0.8, 0.74],
  late: [0.42, 0.45, 0.58],
}

export function bgUrl(room: RoomId, slot: LightSlot) {
  return asset(`/assets/bg/${room}-${slot}.webp`)
}

export function targetFor(p: PearlState, view: RoomId): Target {
  const walking = p.activity === 'walk'
  const crossRoom = walking && !!p.from && p.from.room !== p.room
  const activity = walking ? (p.next?.activity ?? 'sit') : (p.activity as Target['activity'])
  const here = p.room === view
  // 방을 옮기는 중이면: 떠난 방에서는 걸어 나가고, 도착할 방에서는 바로 걸어 들어온다
  return {
    room: view,
    visible: here,
    arriving: here && crossRoom,
    activity,
    spot: spotOf(view, here ? p.spot : ROOMS[view].spots[0].id),
    exitSide: ROOMS[view].exitSide,
  }
}

function layoutFor(w: number, h: number): ImageLayout {
  const s = Math.max(w / BG_W, h / BG_H)
  const imgW = BG_W * s
  const imgH = BG_H * s
  return { offX: (w - imgW) / 2, offY: (h - imgH) / 2, imgW, imgH }
}

function useTicker(ms: number) {
  const [, set] = useState(0)
  useEffect(() => {
    const id = setInterval(() => set((x) => x + 1), ms)
    return () => clearInterval(id)
  }, [ms])
}

/** 배경 두 장을 겹쳐 부드럽게 바꾼다 */
function Background({ src }: { src: string }) {
  const [stack, setStack] = useState<string[]>([src])
  useEffect(() => {
    setStack((s) => (s[s.length - 1] === src ? s : [...s.slice(-1), src]))
  }, [src])
  return (
    <div class="bg-stack" aria-hidden="true">
      {stack.map((s, i) => (
        <img key={s} src={s} class={i === stack.length - 1 && stack.length > 1 ? 'bg fade-in' : 'bg'} alt="" draggable={false} />
      ))}
    </div>
  )
}

export function RoomScreen() {
  const [pearl, setPearl] = useState<PearlState>(() => {
    const t = nowMs()
    const loaded = loadPearl(t)
    const s = maybeSulk(loaded, t)
    logEvent('open', { room: s.room, activity: s.activity }, t)
    if (s !== loaded) logEvent('sulk', {}, t)
    return s
  })
  const [view, setView] = useState<RoomId>(() => pearl.room)
  const [barAwake, setBarAwake] = useState(true)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const directorRef = useRef<Director | null>(null)
  const clipSoundsRef = useRef<ClipSounds | null>(null)
  const ambienceRef = useRef<Ambience | null>(null)
  const viewRef = useRef<RoomId>(view)
  viewRef.current = view
  const pearlRef = useRef(pearl)
  pearlRef.current = pearl
  const [glError, setGlError] = useState(false)
  const [tray, setTray] = useState<Tray>(null)
  const [mode, setModeState] = useState<Mode>('normal')
  const [toast, setToast] = useState('')
  const roomRef = useRef<HTMLDivElement>(null)
  const bubbleRef = useRef<HTMLDivElement>(null)
  const [bubble, setBubble] = useState<{ text: string; key: number } | null>(null)
  const [shift, setShift] = useState(0)
  const shiftRef = useRef(0)
  shiftRef.current = shift
  const [todayCount, setTodayCount] = useState(0)
  const [today, setToday] = useState<Today | null>(null)
  const [showWx, setShowWx] = useState(false)
  const [newDiary, setNewDiary] = useState(false)
  const [push, setPush] = useState<PushState>('unsupported')
  const lang = useLang()
  const [langInfo, setLangInfo] = useState<LangInfo | null>(null)
  const [koLesson, setKoLesson] = useState<number | null>(null)
  const [koLetter, setKoLetter] = useState<Letter | null>(null)
  const learnedRef = useRef<Set<number>>(new Set())
  const lastKoreanSay = useRef(0)
  const handRef = useRef<HTMLImageElement>(null)
  const toolRef = useRef<HTMLImageElement>(null)
  const laserRef = useRef<HTMLDivElement>(null)
  const blinkRef = useRef<HTMLDivElement>(null)
  /** 방을 옮긴 뒤 진주에게 시킬 반응 (방을 바꾸면 연출이 처음부터라서) */
  const afterReset = useRef<((d: Director) => void) | null>(null)
  const interactRef = useRef<Interact | null>(null)
  const onEventRef = useRef<((w: KoreanWhen) => void) | null>(null)
  if (!interactRef.current) {
    interactRef.current = new Interact({
      director: () => directorRef.current,
      pearl: () => pearlRef.current,
      setPearl: (f) => setPearl(f),
      els: () =>
        roomRef.current && handRef.current && toolRef.current && laserRef.current && blinkRef.current
          ? { room: roomRef.current, hand: handRef.current, tool: toolRef.current, laser: laserRef.current, blink: blinkRef.current }
          : null,
      now: nowMs,
      log: (type, data) => {
        logEvent(type, data, nowMs())
        if (type === 'pet' && Number((data as { secs?: number }).secs ?? 0) >= 4) onEventRef.current?.('pet')
      },
    })
  }
  const interact = interactRef.current
  const debug = isDebug()
  useTicker(debug ? 1000 : 15_000)

  const now = nowMs()
  const slot = lightSlot(bahrainClock(new Date(now)).minuteOfDay)
  const hot = !!today?.weather?.today?.hot
  const target = useMemo(() => ({ ...targetFor(pearl, view), hot }), [pearl, view, hot])

  // 진주의 시간 흐르기: 다음 일이 바뀌는 순간에 다시 계산
  useEffect(() => {
    const ms = Math.max(300, pearl.until - nowMs() + 50)
    const id = setTimeout(() => setPearl((p) => advance(p, nowMs())), Math.min(ms, 60_000))
    savePearl(pearl)
    pushState(pearl)
    return () => clearTimeout(id)
  }, [pearl])

  // 언니들이 대신 챙겨 준 일도 일기 재료로 남긴다
  const sistersSeen = useRef(pearl.care.sistersAt)
  useEffect(() => {
    if (pearl.care.sistersAt > sistersSeen.current) {
      logEvent('sisters_cared', {}, pearl.care.sistersAt)
      sistersSeen.current = pearl.care.sistersAt
    }
  }, [pearl.care.sistersAt])

  // 영상 연출 준비
  useEffect(() => {
    const canvas = canvasRef.current!
    let d: Director
    try {
      d = new Director(canvas, videoPool())
    } catch {
      setGlError(true)
      return
    }
    directorRef.current = d
    const clipSounds = new ClipSounds()
    clipSoundsRef.current = clipSounds
    d.onClip = (clip, kind, duration) => {
      const r = d.catRect
      const pan = r ? ((r.x + r.w / 2) / appBox().width - 0.5) * 0.8 : 0
      clipSounds.onClip(clip, kind, duration, viewRef.current, pan)
    }
    preload(['meow-greet', 'trill', 'eat', 'drink', 'groom', 'step-wood', 'step-marble', 'yawn'])
    if (isDebug()) (window as unknown as { __director: Director }).__director = d
    const onResize = () => {
      const { width: w, height: h } = appBox()
      d.setLayout(layoutFor(w, h), w, h)
    }
    onResize()
    window.addEventListener('resize', onResize)
    d.start()
    const onVis = () => {
      if (document.hidden) {
        d.stop()
        clipSounds.clear()
        suspendAudio(true)
        void flush(true)
      } else {
        suspendAudio(false)
        setPearl((p) => advance(p, nowMs()))
        if (!showMapRef.current) d.start()
      }
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVis)
      d.stop()
      clipSounds.clear()
      interactRef.current?.dispose()
      directorRef.current = null
    }
  }, [])

  // 집 안 소리 (시간대별)
  useEffect(() => {
    const a = new Ambience()
    ambienceRef.current = a
    return () => a.stop()
  }, [])
  useEffect(() => {
    ambienceRef.current?.setSlot(slot)
  }, [slot])
  useEffect(() => {
    ambienceRef.current?.setRoom(view)
  }, [view])

  // 따라다니기: 샤이카가 다른 방에 한동안 있으면 진주가 걸어서 따라온다 (유대감이 쌓이면, 반반 확률)
  useEffect(() => {
    if (!canFollow(pearlRef.current, view) || Math.random() < 0.5) return
    const id = window.setTimeout(() => {
      if (!canFollow(pearlRef.current, view)) return
      setPearl((s) => follow(s, nowMs(), view))
      logEvent('follow', { room: view }, nowMs())
    }, 6000 + Math.random() * 8000)
    return () => clearTimeout(id)
  }, [view])

  // 첫 실행 안내 뒤 진주의 첫마디 (이때는 수첩 알림 같은 다른 말을 하지 않는다)
  const firstVisit = useRef(!!localStorage.getItem('pearl.firstLine'))
  useEffect(() => {
    if (!firstVisit.current) return
    localStorage.removeItem('pearl.firstLine')
    const id = setTimeout(() => {
      say(tr('intro.first'))
      directorRef.current?.perform(['a012-stare'])
    }, 2500)
    return () => clearTimeout(id)
  }, [])

  // 문을 열면: 진주가 깨어 있으면 반갑게 한마디
  useEffect(() => {
    const p = pearlRef.current
    if (p.activity === 'sleep') return
    const id = setTimeout(() => void play(Math.random() < 0.5 ? 'trill' : 'meow-greet', { volume: 0.7 }), 1500)
    return () => clearTimeout(id)
  }, [])

  useEffect(() => {
    directorRef.current?.setTint(TINT[slot])
  }, [slot])

  // 방을 바꾸면 처음부터, 같은 방이면 진주가 자연스럽게 이어서
  const lastView = useRef<RoomId | null>(null)
  useEffect(() => {
    const d = directorRef.current
    if (!d) return
    if (lastView.current !== view) {
      clipSoundsRef.current?.clear()
      d.reset(target)
      lastView.current = view
      const after = afterReset.current
      afterReset.current = null
      after?.(d)
    } else {
      d.setTarget(target)
    }
  }, [target, view])

  // 상단 바는 몇 초 뒤 흐려진다
  useEffect(() => {
    if (!barAwake) return
    const id = setTimeout(() => setBarAwake(false), 4000)
    return () => clearTimeout(id)
  }, [barAwake])

  // 좌우 넘기기 (같은 층), 위아래 넘기기 (계단으로 다른 층), 두 손가락 오므리기 (집 지도)
  const swipe = useRef<{ x: number; y: number; t: number } | null>(null)
  const go = (dir: number) => {
    const r = sideRoom(view, dir > 0 ? 1 : -1)
    if (r) setView(r)
  }
  const goFloor = (d: 'up' | 'down') => {
    const r = stairsRoom(view, d)
    if (r) setView(r)
  }
  // 집 전체 화면: 앱을 열면 여기서 시작 (첫 방문의 첫마디는 방에서)
  const [showMap, setShowMap] = useState(() => !localStorage.getItem('pearl.startRoom') && !localStorage.getItem('pearl.firstLine'))
  const [houseFrom, setHouseFrom] = useState<RoomId | null>(null)
  const showMapRef = useRef(showMap)
  showMapRef.current = showMap
  const openHouse = () => {
    setHouseFrom(viewRef.current)
    setShowMap(true)
  }
  // 집 전체 화면이 떠 있는 동안 방 영상은 멈춘다 (배터리)
  useEffect(() => {
    const d = directorRef.current
    if (!d) return
    if (showMap) d.stop()
    else d.start()
  }, [showMap])

  const touches = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchStart = useRef(0)
  const spread = () => {
    const p = [...touches.current.values()]
    return p.length >= 2 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0
  }
  const handled = useRef(false)
  const onPointerDown = (e: PointerEvent) => {
    setBarAwake(true)
    if ((e.target as HTMLElement).closest('button, .tray, .debug')) return
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (touches.current.size === 2 && tray === null && mode === 'normal') {
      // 두 번째 손가락: 지도 열기 동작 시작 (쓰다듬기·넘기기는 취소)
      pinchStart.current = spread()
      swipe.current = null
      if (handled.current) interact.pointerUp()
      handled.current = false
      return
    }
    const b = appBox()
    handled.current = interact.pointerDown(e.clientX - b.left, e.clientY - b.top + shiftRef.current)
    if (handled.current) {
      ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
      swipe.current = null
      return
    }
    if (tray === 'care' || tray === 'play') setTray(null)
    if (tray === 'chat' || tray === 'book' || tray === 'shelf' || tray === 'diary' || tray === 'settings') return
    swipe.current = { x: e.clientX, y: e.clientY, t: performance.now() }
  }
  const onPointerMove = (e: PointerEvent) => {
    if (touches.current.has(e.pointerId)) touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinchStart.current && touches.current.size >= 2 && spread() < pinchStart.current * 0.65) {
      pinchStart.current = 0
      openHouse()
    }
    if (handled.current) {
      const b = appBox()
      interact.pointerMove(e.clientX - b.left, e.clientY - b.top + shiftRef.current)
    }
  }
  const onPointerUp = (e: PointerEvent) => {
    touches.current.delete(e.pointerId)
    if (touches.current.size < 2) pinchStart.current = 0
    if (handled.current) {
      handled.current = false
      interact.pointerUp()
      return
    }
    const s = swipe.current
    swipe.current = null
    if (!s || mode !== 'normal') return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (performance.now() - s.t > 1200) return
    // 아랍어(오른쪽→왼쪽)에서는 넘기는 방향이 반대
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) go((dx < 0 ? 1 : -1) * (isRtl() ? -1 : 1))
    // 손가락을 위로 밀면 위층, 아래로 밀면 아래층
    else if (Math.abs(dy) > 70 && Math.abs(dy) > Math.abs(dx) * 1.5) goFloor(dy < 0 ? 'up' : 'down')
  }

  // ── 돌봄과 놀이 ──
  const showToast = (t: string) => {
    setToast(t)
    window.setTimeout(() => setToast(''), 2200)
  }
  /** 진주가 있는 방으로 가서 (이미 있으면 바로) 할 일 */
  const withPearl = (fn?: (d: Director) => void) => {
    const room = pearlRef.current.room
    if (room !== view) {
      afterReset.current = fn ?? null
      setView(room)
    } else if (fn && directorRef.current) {
      fn(directorRef.current)
    }
  }
  const setMode = (m: Mode) => {
    interact.setMode(m)
    setModeState(m)
  }
  const onCare = (k: CareKind) => {
    setTray(null)
    const t = nowMs()
    const before = pearlRef.current
    logEvent('care', { kind: k, food: Math.round(before.needs.food * 100) / 100, activity: before.activity }, t)
    switch (k) {
      case 'kibble':
        void play('kibble-pour', { volume: 0.8 })
        setPearl((s) => feed(s, t))
        setView('r1')
        window.setTimeout(() => sayKorean('eat', 0.5), 6000)
        break
      case 'water':
        setPearl((s) => giveWater(s, t))
        setView('r1')
        break
      case 'fish':
      case 'churu': {
        if (treatsLeft(pearlRef.current, t) <= 0) return
        setPearl((s) => giveTreat(s, t))
        const clips = k === 'churu' ? ['a032-churu', 'a028-lick-lips'] : [{ clip: 'a027-eat', scale: 0.82 }, 'a028-lick-lips']
        withPearl((d) => d.perform(clips))
        window.setTimeout(() => sayKorean('treat', 0.6), 4000)
        break
      }
      case 'brush':
        setPearl((s) => unsulk(s, t))
        withPearl()
        setMode('brush')
        break
      case 'litter':
        setPearl((s) => cleanLitter(unsulk(s, t), t))
        showToast(tr('toast.litter'))
        break
    }
  }
  const onPlay = (k: PlayKind) => {
    setTray(null)
    const t = nowMs()
    const p = pearlRef.current
    logEvent('play', { kind: k, willing: wantsToPlay(p) }, t)
    if (!wantsToPlay(p)) {
      withPearl()
      showToast(p.activity === 'sleep' ? tr('toast.sleeping') : tr('toast.tired'))
      return
    }
    // 진주가 화면 가까운 바닥으로 나온다
    setPearl((s) => command(unsulk(s, t), t, { activity: 'play', room: s.room, spot: frontSpot(s.room), minutes: 15 }))
    sayKorean('play', 0.3)
    if (k === 'wand' || k === 'laser') {
      withPearl()
      setMode(k)
      return
    }
    const clips =
      k === 'box'
        ? ['a044-box', 'a045-box-periscope', 'a045-box-periscope']
        : ['a035-pounce', p.bond >= BOND_UNLOCK.fetch ? 'a040-fetch-drop' : 'a041-bunny-kick']
    withPearl((d) => d.perform(clips, false))
    setPearl((s) => playPounce(playPounce(s, t), t))
  }
  const endMode = () => {
    if (mode === 'wand' || mode === 'laser') setPearl((s) => endPlay(s, nowMs()))
    setMode('normal')
  }
  const want = currentWant(pearl)

  // ── 진주의 말풍선 (진주 머리 위) ──
  const say = (text: string) => setBubble({ text, key: Date.now() })

  /** 상황 한국어: 배운 한국어를 진주가 상황에 맞게 다시 쓴다 (10분에 한 번까지) */
  const sayKorean = (when: KoreanWhen, chance: number): boolean => {
    if (Date.now() - lastKoreanSay.current < 10 * 60_000 || Math.random() > chance) return false
    const options = KOREAN.filter((l) => l.when === when && learnedRef.current.has(l.n))
    if (!options.length) return false
    const l = options[Math.floor(Math.random() * options.length)]
    lastKoreanSay.current = Date.now()
    say(`${l.ko}! (${l.rom})`)
    return true
  }
  onEventRef.current = (w) => sayKorean(w, 0.35)
  useEffect(() => {
    if (!bubble) return
    const ms = Math.min(10_000, 2600 + bubble.text.length * 70)
    const id = setTimeout(() => setBubble(null), ms)
    let raf = 0
    const place = () => {
      raf = requestAnimationFrame(place)
      const el = bubbleRef.current
      const r = directorRef.current?.bodyRect()
      if (!el) return
      if (!r) {
        el.style.opacity = '0'
        return
      }
      const w = el.offsetWidth
      const x = Math.min(appBox().width - w - 10, Math.max(10, r.x + r.w / 2 - w / 2))
      const y = Math.max(60 + shiftRef.current, r.y - el.offsetHeight - 10)
      el.style.transform = `translate(${x}px, ${y}px)`
      el.style.opacity = '1'
    }
    place()
    return () => {
      clearTimeout(id)
      cancelAnimationFrame(raf)
    }
  }, [bubble])

  // ── 대화창이 열리면 진주가 위쪽 절반에 보이도록 방을 올린다 ──
  useEffect(() => {
    if (tray !== 'chat') {
      setShift(0)
      return
    }
    const calc = () => {
      const r = directorRef.current?.catRect
      if (!r) return
      const H = appBox().height
      const sheetTop = H * 0.5
      const need = r.y + r.h * 0.95 - (sheetTop - 12)
      setShift(Math.round(Math.min(H * 0.42, Math.max(0, need))))
    }
    calc()
    const id = setInterval(calc, 1500)
    return () => clearInterval(id)
  }, [tray])

  const openTray = (t: Tray) => {
    if (t === 'chat') withPearl()
    setTray(t)
  }

  const onThinking = (on: boolean) => {
    const d = directorRef.current
    if (!d || pearlRef.current.activity === 'sleep') return
    // 생각 중: 귀 쫑긋 (말줄임 점 대신)
    d.hold(on ? 'a009-ear-radar' : null, on)
  }

  const onReply = (r: ChatResult) => {
    const t = nowMs()
    logEvent('chat', { lang: r.lang, memo: r.memo?.kind ?? null, source: r.source }, t)
    if (r.sleep) setPearl((s) => fallAsleep(s, t))
    else if (r.wake) setPearl((s) => wakeUp(talked(s, t), t))
    else if (!r.asleep) setPearl((s) => talked(s, t))
    say(r.reply)
    if (r.asleep) return
    if (r.taught) onTaught({ ...r.taught, id: 0, count: 1, total: 0 }, false)
    if (r.koreanUsed) {
      // 샤이카가 배운 한국어를 썼다! 크게 기뻐한다
      directorRef.current?.perform([r.clip === 'a064-chin-up' ? 'a059-slow-blink' : r.clip, 'a064-chin-up'])
      void play('trill', { volume: 0.8 })
      window.setTimeout(() => void play('purr', { volume: 0.5 }), 900)
      showToast(tr('toast.koreanUsed'))
      return
    }
    directorRef.current?.perform([r.clip])
    const happy = r.mood === 'happy' || r.mood === 'affectionate' || r.mood === 'proud'
    void play(r.mood === 'sleepy' ? 'yawn' : happy ? 'trill' : 'meow-answer', { volume: 0.6 })
  }

  // ── 날씨·일기 (M6) ──
  useEffect(() => {
    void registerSW()
    void getPushState().then(setPush)
    const check = (t: Today | null) => {
      if (!t) return
      setToday(t)
      const seen = localStorage.getItem('pearl.diarySeen') ?? ''
      const isNew = !!t.latestDiary && t.latestDiary > seen
      setNewDiary(isNew)
      setBadge(isNew ? 1 : 0)
      if (isNew && localStorage.getItem('pearl.diaryToast') !== t.latestDiary) {
        localStorage.setItem('pearl.diaryToast', t.latestDiary!)
        showToast(tr('toast.diary'))
      }
    }
    void fetchToday(getLang()).then((t) => {
      check(t)
      // 시즌 인사 (국경일, 라마단, 이드, 생일): 그날 처음 열 때 한 번
      const sk = `pearl.season.${bahrainDateKey(new Date(nowMs()))}`
      if (t?.season && !localStorage.getItem(sk)) {
        localStorage.setItem(sk, '1')
        const season = t.season
        window.setTimeout(() => {
          withPearl((d) => d.perform(['a064-chin-up']))
          say(SEASON_LINE[season][getLang()])
          void play('trill', { volume: 0.7 })
        }, 5000)
      }
      // 아침 5시 이후 처음 열면 진주가 날씨를 알려 준다 (하루 한 번)
      const c = clockOf(new Date(nowMs()))
      const key = `pearl.wx.${bahrainDateKey(new Date(nowMs()))}`
      if (t?.weather && c.hour >= 5 && !localStorage.getItem(key)) {
        localStorage.setItem(key, '1')
        window.setTimeout(() => setShowWx(true), 1200)
      }
    })
    // 어젯밤 일기를 뒤에서 쓰는 중일 수 있어서 조금 뒤 한 번 더 확인
    const id = window.setTimeout(() => void fetchToday(getLang(), false).then(check), 25_000)
    return () => clearTimeout(id)
  }, [])

  // ── 언어 (M7) ──
  const reloadLang = () =>
    void fetchLangInfo().then((info) => {
      if (!info) return
      setLangInfo(info)
      setFixes(info.fixes)
      learnedRef.current = new Set(info.korean.map((k) => k.n))
    })
  useEffect(() => {
    reloadLang()
    // 오늘의 한국어: 앱을 열고 조금 뒤 (하루 한 번)
    const koKey = `pearl.ko.${bahrainDateKey(new Date(nowMs()))}`
    const id = window.setTimeout(async () => {
      if (localStorage.getItem(koKey)) return
      const r = await nextKorean()
      if (r) localStorage.setItem(koKey, '1')
      if (r?.lesson) {
        learnedRef.current.add(r.lesson)
        setKoLetter(r.letter ?? null)
        setKoLesson(r.lesson)
        reloadLang()
      }
    }, 3500)
    // 문을 열었을 때 배운 인사말
    const hi = window.setTimeout(() => {
      // 첫 실행 안내 뒤에는 진주의 첫마디가 먼저 (한국어 인사가 덮어쓰지 않게)
      if (firstVisit.current || pearlRef.current.activity === 'sleep') return
      const h = clockOf(new Date(nowMs())).hour
      if (h >= 5 && h < 11) sayKorean('morning', 0.4)
      else if (h >= 17 && h < 23) sayKorean('evening', 0.4) || sayKorean('open', 0.3)
      else sayKorean('open', 0.3)
    }, 2600)
    return () => {
      clearTimeout(id)
      clearTimeout(hi)
    }
  }, [])

  // 언어를 바꾸면: 날씨 한마디를 새 언어로, 아침 알림도 새 언어로
  const firstLang = useRef(lang)
  useEffect(() => {
    if (lang === firstLang.current) return
    firstLang.current = lang
    void fetchToday(lang).then((x) => x && setToday(x))
    if (push === 'on') void enablePush(lang)
  }, [lang])

  /** 진주가 아랍어를 배웠을 때 (말 고쳐 주기 또는 대화) */
  function onTaught(r: TeachResult, speak = true) {
    if (speak) {
      say(tr('teach.thanks', { term: r.term }))
      directorRef.current?.perform(['a064-chin-up'])
      void play('trill', { volume: 0.7 })
    }
    showToast(r.leveledUp ? '🎉 ' + tr('toast.levelUp', { level: tr(`level.${r.level}` as StrKey) }) : tr('toast.learned', { term: r.term }))
    reloadLang()
  }

  const stats: ShelfStats = {
    days: langInfo?.since ? Math.max(1, Math.round((Date.parse(bahrainDateKey(new Date(nowMs()))) - Date.parse(bahrainDateKey(new Date(langInfo.since)))) / 86400_000) + 1) : null,
    level: langInfo?.level ?? 1,
    korean: langInfo?.korean.length ?? 0,
  }

  useEffect(() => {
    ambienceRef.current?.setWeather(today?.weather?.current.sky ?? null)
  }, [today])

  const togglePush = async () => {
    setPush(push === 'on' ? await disablePush() : await enablePush(getLang()))
  }

  // ── 오늘 할 일·일정 알림: 앱을 열고 조금 뒤 진주가 말해 준다 ──
  useEffect(() => {
    if (firstVisit.current) return
    const id = setTimeout(async () => {
      const memos = await loadMemos()
      const today = bahrainDateKey(new Date(nowMs()))
      const due = memos.filter((m) => m.due === today && !m.done && m.kind !== 'memory')
      setTodayCount(due.length)
      const key = `pearl.reminded.${today}`
      const done = new Set<number>(JSON.parse(localStorage.getItem(key) ?? '[]') as number[])
      const next = due.find((m) => !done.has(m.id))
      if (!next) return
      done.add(next.id)
      localStorage.setItem(key, JSON.stringify([...done]))
      say(reminderLine(next.kind, next.text, detectLang(next.text)))
      void play('meow-answer', { volume: 0.6 })
      logEvent('reminder', { memo: next.id }, nowMs())
    }, 4000)
    return () => clearTimeout(id)
  }, [])

  const onTodoDone = (lang: 'en' | 'ar' | 'ko') => {
    setTray(null)
    say(praiseLine(lang))
    logEvent('todo_done', {}, nowMs())
    directorRef.current?.perform(['a064-chin-up'])
    void play('trill', { volume: 0.6 })
  }

  const pearlRoom = pearl.room
  const pearlHere = pearlRoom === view
  const rtl = lang === 'ar'
  // 화면 왼쪽 화살표 = 같은 층 왼쪽 방 (아랍어는 반대)
  const leftRoom = sideRoom(view, rtl ? 1 : -1)
  const rightRoom = sideRoom(view, rtl ? -1 : 1)
  const upRoom = stairsRoom(view, 'up')
  const downRoom = stairsRoom(view, 'down')
  const floorName = FLOORS.find((f) => f.id === ROOMS[view].floor)!.name[lang]

  return (
    <main
      class={`room slot-${slot}`}
      data-testid="room"
      data-time={slot === 'late' ? 'night' : slot}
      data-slot={slot}
      data-room={view}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={(e) => {
        touches.current.delete(e.pointerId)
        pinchStart.current = 0
        swipe.current = null
        if (handled.current) interact.pointerUp()
        handled.current = false
      }}
    >
      <div class="stage" ref={roomRef} style={{ transform: shift ? `translateY(${-shift}px)` : undefined }}>
        <Background src={bgUrl(view, slot)} />
        {today?.weather?.current.sky === 'sandstorm' && <div class="fx-haze" aria-hidden="true" />}
        {today?.weather?.current.sky === 'rain' && <div class="fx-rain" aria-hidden="true" />}
        {today?.season && ['national', 'eid_fitr', 'eid_adha', 'birthday'].includes(today.season) && (
          <div class={`fx-bunting ${today.season}`} data-testid="bunting" aria-hidden="true" />
        )}
        <canvas ref={canvasRef} class="pearl-canvas" data-testid="pearl-canvas" />
        <img ref={handRef} class="hand" src={asset('/assets/ui/hand.png')} alt="" draggable={false} />
        <img ref={toolRef} class="tool" src={asset(mode === 'brush' ? '/assets/ui/brush.png' : '/assets/ui/feather.png')} alt="" draggable={false} />
        <div ref={laserRef} class="laser" />
        {bubble && (
          <div ref={bubbleRef} class="bubble" key={bubble.key} dir="auto" data-testid="bubble">
            {bubble.text}
          </div>
        )}
      </div>
      <div ref={blinkRef} class="blink" aria-hidden="true" />

      <header class={`top-bar ${barAwake ? 'awake' : ''}`}>
        <span data-testid="bahrain-time">
          {SLOT_ICON[slot]} {formatBahrainHHMM(new Date(now))}
        </span>
        {today?.weather && (
          <button
            type="button"
            class="top-wx"
            data-testid="top-weather"
            onClick={(e) => {
              e.stopPropagation()
              setShowWx(true)
            }}
          >
            {SKY_ICON[today.weather.current.sky]} {today.weather.current.temp}°
          </button>
        )}
        <button
          type="button"
          class="room-name"
          data-testid="room-name"
          aria-label={tr('top.map')}
          onClick={(e) => {
            e.stopPropagation()
            openHouse()
          }}
        >
          {ROOMS[view].name[lang]}
          <small>
            {floorName} · 🏠
          </small>
        </button>
        <button
          type="button"
          class="go-pearl"
          data-testid="go-pearl"
          aria-label={tr('top.goPearl')}
          onClick={(e) => {
            e.stopPropagation()
            setView(pearlRoom)
          }}
        >
          🐾{!pearlHere && <span class="dot" />}
        </button>
      </header>

      {mode === 'normal' && leftRoom && (
        <button type="button" class="nav nav-left" dir="ltr" aria-label={rtl ? tr('top.next') : tr('top.prev')} onClick={() => setView(leftRoom)}>
          ‹
        </button>
      )}
      {mode === 'normal' && rightRoom && (
        <button type="button" class="nav nav-right" dir="ltr" aria-label={rtl ? tr('top.prev') : tr('top.next')} onClick={() => setView(rightRoom)}>
          ›
        </button>
      )}
      {mode === 'normal' && tray === null && (upRoom || downRoom) && (
        <div class="stairs-nav" dir="ltr">
          {upRoom && (
            <button type="button" data-testid="go-up" aria-label={tr('top.up')} onClick={() => goFloor('up')}>
              ▲ <span>{ROOMS[upRoom].icon}</span>
            </button>
          )}
          {downRoom && (
            <button type="button" data-testid="go-down" aria-label={tr('top.down')} onClick={() => goFloor('down')}>
              ▼ <span>{ROOMS[downRoom].icon}</span>
            </button>
          )}
        </div>
      )}
      {showMap && (
        <HouseView
          view={view}
          pearl={pearl}
          slot={slot}
          zoomFrom={houseFrom}
          onPick={(r) => {
            setView(r)
            directorRef.current?.start()
          }}
          onMove={(m) => {
            // 집 화면에서 진주가 다른 방으로: 터치로 불렀거나 혼자 놀러 감
            const now = nowMs()
            const p = pearlRef.current
            if (p.activity === 'sulk' || p.activity === 'eat' || p.activity === 'drink') return false
            if (m.why === 'roam' && p.activity === 'sleep') return false
            const keep = p.activity === 'walk' ? (p.next?.activity ?? 'sit') : p.activity
            const activity = m.why === 'tap' ? 'attention' : (['sit', 'loaf', 'groom', 'window', 'attention', 'play', 'stretch'].includes(keep) ? keep : 'sit')
            setPearl((s) =>
              m.why === 'tap' ? callPearl(s, now, m.room, m.spot) : command(s, now, { activity: activity as 'sit', room: m.room, spot: m.spot, minutes: 8 }),
            )
            if (m.why === 'tap') logEvent('house_call', { room: m.room }, now)
            return true
          }}
          onClose={() => setShowMap(false)}
        />
      )}

      {glError && <p class="room-center">{tr('room.hiding')}</p>}

      {tray === 'chat' && (
        <ChatSheet
          getState={() => {
            const p = pearlRef.current
            return { activity: p.activity === 'walk' ? (p.next?.activity ?? 'walk') : p.activity, needs: p.needs as unknown as Record<string, number>, bond: p.bond, room: p.room }
          }}
          onThinking={onThinking}
          onReply={onReply}
          onTaught={(r) => onTaught(r)}
          onToast={showToast}
          onClose={() => setTray(null)}
        />
      )}
      {tray === 'book' && <Notebook info={langInfo} onClose={() => setTray('shelf')} onDone={onTodoDone} onChanged={reloadLang} />}
      {tray === 'settings' && <Settings push={push} onPush={togglePush} onClose={() => setTray('shelf')} />}
      {tray === 'shelf' && (
        <Bookshelf
          newDiary={newDiary}
          todayCount={todayCount}
          stats={stats}
          onDiary={() => setTray('diary')}
          onNotebook={() => setTray('book')}
          onSettings={() => setTray('settings')}
          onClose={() => setTray(null)}
        />
      )}
      {tray === 'diary' && (
        <DiaryBook
          initialLang={lang}
          onClose={() => setTray('shelf')}
          onSeen={(day) => {
            if (day >= (localStorage.getItem('pearl.diarySeen') ?? '')) {
              localStorage.setItem('pearl.diarySeen', day)
              if (today?.latestDiary && day >= today.latestDiary) {
                setNewDiary(false)
                setBadge(0)
              }
            }
          }}
        />
      )}
      {showWx && today && tray === null && mode === 'normal' && (
        <WeatherCard
          data={today}
          lang={lang}
          onClose={() => {
            setShowWx(false)
            directorRef.current?.perform(['a064-chin-up'])
          }}
        />
      )}
      {koLesson && !showWx && tray === null && mode === 'normal' && koreanLesson(koLesson) && (
        <KoreanCard
          lesson={koreanLesson(koLesson)!}
          letter={koLetter}
          onOpenNote={() => {
            // "사랑해": 느린 눈 깜빡임
            withPearl((d) => d.perform(['a059-slow-blink', 'a063-purr-pet']))
            say('사랑해 (saranghae) 💕')
            void play('purr', { volume: 0.6 })
          }}
          onClose={() => {
            setKoLesson(null)
            withPearl((d) => d.perform(['a059-slow-blink']))
            void play('trill', { volume: 0.6 })
          }}
        />
      )}
      <FixText onSaved={() => showToast(tr('toast.fixed'))} />
      {mode === 'normal' ? (
        tray !== 'chat' &&
        tray !== 'book' &&
        tray !== 'shelf' &&
        tray !== 'settings' &&
        tray !== 'diary' && (
          <div class="bottom">
            {tray === 'care' && <CareTray want={want} treatsLeft={treatsLeft(pearl, now)} onPick={onCare} />}
            {tray === 'play' && <PlayTray onPick={onPlay} />}
            {!showWx && !(koLesson && tray === null) && <Dock want={want} tray={tray} onTray={openTray} todayCount={todayCount} newDiary={newDiary} />}
          </div>
        )
      ) : (
        <button type="button" class="mode-done" data-testid="mode-done" onClick={endMode}>
          {tr('mode.done')}
        </button>
      )}
      {mode !== 'normal' && (
        <p class="mode-hint">{mode === 'brush' ? tr('hint.brush') : mode === 'laser' ? tr('hint.laser') : tr('hint.wand')}</p>
      )}
      {toast && <p class="toast">{toast}</p>}

      {debug && (
        <DebugPanel
          pearl={pearl}
          onSkip={(ms) => {
            addDebugOffset(ms)
            setPearl((p) => advance(p, nowMs()))
          }}
          onReset={() => {
            resetDebugOffset()
            clearPearl()
            location.reload()
          }}
        />
      )}
    </main>
  )
}

function DebugPanel({ pearl, onSkip, onReset }: { pearl: PearlState; onSkip: (ms: number) => void; onReset: () => void }) {
  const n = pearl.needs
  const left = Math.max(0, Math.round((pearl.until - nowMs()) / 1000))
  return (
    <div class="debug" data-testid="debug" onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <div>
        {pearl.activity}
        {pearl.next ? ` → ${pearl.next.activity}` : ''} @ {pearl.room}/{pearl.spot} · {left}s
      </div>
      <div>
        food {n.food.toFixed(2)} · energy {n.energy.toFixed(2)} · fun {n.fun.toFixed(2)} · love {n.affection.toFixed(2)}
      </div>
      <div>
        water {n.water.toFixed(2)} · coat {n.coat.toFixed(2)} · litter {n.litter.toFixed(2)} · bond {pearl.bond.toFixed(1)}
      </div>
      <div class="debug-buttons">
        <button type="button" onClick={() => onSkip(10 * 60_000)}>
          +10m
        </button>
        <button type="button" onClick={() => onSkip(60 * 60_000)}>
          +1h
        </button>
        <button type="button" onClick={() => onSkip(4 * 60 * 60_000)}>
          +4h
        </button>
        <button type="button" onClick={onReset}>
          reset
        </button>
      </div>
    </div>
  )
}
