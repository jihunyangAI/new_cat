// 방 화면 + 집 전체 화면, 바레인 시각에 맞는 그림, 언어 전환, 집 화면의 작은 진주 (new_plan.md 3, 4, 5.3)

import './style.css'
import { LANGS, dirOf, getLang, onLang, setLang, t } from './i18n'
import { createHouseCat } from './houseCat'
import { createRoomCat } from './roomCat'
import { Ambience, ClipSounds } from './cues'
import { SOUNDS, play, setMuted, suspendAudio, unlockAudio } from './sound'
import { ROOMS, ROOM_IDS, START_ROOM, type RoomId } from './rooms'
import { advance, initCat, whereNow } from './sim'
import { bahrainClock, lightSlot, type LightSlot } from './time'

// ---- 상태 ----

/** 방 화면이 보여 주는 방 */
let viewRoom: RoomId = START_ROOM
let slot: LightSlot | null = null
/** 세로 화면에서 방 그림의 어느 높이를 가운데에 둘지 (0 위 ~ 1 아래). 진주가 보이면 진주를 따라간다 */
const FOCUS_EMPTY = 0.68
let focusY = FOCUS_EMPTY

/** 방 화면이 진주를 따라다니는가. 집 화면에서 방을 고르면 꺼지고, "진주에게 가기"로 다시 켠다 */
let follow = true

// 게임 시각. 보통은 실제 시각 그대로다.
// 확인용: 주소에 ?at=21:30 을 붙이면 그 바레인 시각에서 시작하고, ?speed=30 을 붙이면 30배로 흐른다.
const params = new URLSearchParams(location.search)
const startedAt = Date.now()
const speed = Math.min(600, Math.max(1, Number(params.get('speed')) || 1))

function debugOffset(): number {
  const m = /^(\d{1,2}):(\d{2})$/.exec(params.get('at') ?? '')
  if (!m) return 0
  const want = Number(m[1]) * 60 + Number(m[2])
  if (want >= 24 * 60) return 0
  return (want - bahrainClock(new Date(startedAt)).minuteOfDay) * 60_000
}
const offset = debugOffset()

function gameNow(): number {
  return startedAt + offset + (Date.now() - startedAt) * speed
}

function nowMinute(): number {
  return bahrainClock(new Date(gameNow())).minuteOfDay
}

let cat = initCat(gameNow(), (Math.random() * 0xffffffff) >>> 0)

// ---- 화면 만들기 ----

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, parent?: HTMLElement): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  parent?.append(e)
  return e
}

const app = document.getElementById('app')!
const stage = el('main', 'stage', app)

// 방 화면
const roomView = el('section', 'room-view', stage)
// 방 그림과 진주를 함께 움직이는 판 (세로 화면에서는 위아래로 밀어 진주 주변을 보여 준다)
const roomBoard = el('div', 'room-board', roomView)
const roomImg = el('img', 'room-img', roomBoard)
roomImg.alt = ''
roomImg.draggable = false
const roomCanvas = el('canvas', 'room-canvas', roomBoard)
const videoHolder = el('div', 'video-holder', app)
videoHolder.setAttribute('aria-hidden', 'true')
const roomCat = createRoomCat(roomCanvas, videoHolder)

// 소리: 방 화면에 나온 클립의 소리, 집 안 소리
const clipSounds = new ClipSounds()
const ambience = new Ambience()
roomCat.onClip = (clip, kind, pos) => {
  if (clip && pos) clipSounds.onClip(clip, kind, viewRoom, pos.x * 2 - 1)
  else clipSounds.clear()
}
let soundOn = localStorage.getItem('pearl.sound') !== 'off'
let audioOpen = false
// 브라우저는 첫 터치 뒤에야 소리를 낼 수 있다
addEventListener(
  'pointerdown',
  () => {
    audioOpen = true
    unlockAudio()
    setMuted(!soundOn)
    if (slot) ambience.set(viewRoom, slot)
  },
  { once: true },
)
document.addEventListener('visibilitychange', () => suspendAudio(document.hidden))
const roomTag = el('div', 'room-tag', roomView)
const followBtn = el('button', 'follow-btn', roomView)
followBtn.type = 'button'
followBtn.addEventListener('click', () => {
  follow = true
  showRoom(whereNow(cat, gameNow()).room)
})

// 집 전체 화면
const houseView = el('section', 'house-view', stage)
const houseImg = el('img', 'house-img', houseView)
houseImg.alt = ''
houseImg.draggable = false
const roomButtons = new Map<RoomId, HTMLButtonElement>()
for (const id of ROOM_IDS) {
  const r = ROOMS[id].rect
  const b = el('button', 'house-room', houseView)
  b.type = 'button'
  b.style.left = `${r.x * 100}%`
  b.style.top = `${r.y * 100}%`
  b.style.width = `${r.w * 100}%`
  b.style.height = `${r.h * 100}%`
  b.addEventListener('click', () => {
    follow = false
    showRoom(id)
  })
  roomButtons.set(id, b)
}
const houseCat = createHouseCat(houseView)

// 아래 줄: 제목, 바레인 시각, 설정
const bar = el('footer', 'bar', app)
const title = el('div', 'bar-title', bar)
const clock = el('div', 'bar-clock', bar)
const clockLabel = el('span', 'clock-label', clock)
const clockTime = el('span', 'clock-time', clock)
clockTime.dir = 'ltr'
const clockSlot = el('span', 'clock-slot', clock)
const gear = el('button', 'bar-gear', bar)
gear.type = 'button'
gear.textContent = '⚙'

// 설정 창
const sheet = el('dialog', 'sheet', app)
const sheetTitle = el('h2', '', sheet)
const langRow = el('div', 'lang-row', sheet)
const langButtons = LANGS.map(({ id, label }) => {
  const b = el('button', 'lang-btn', langRow)
  b.type = 'button'
  b.textContent = label
  b.lang = id
  b.addEventListener('click', () => setLang(id))
  return { id, b }
})
const soundTitle = el('h2', '', sheet)
const soundBtn = el('button', 'lang-btn', sheet)
soundBtn.type = 'button'
soundBtn.addEventListener('click', () => {
  soundOn = !soundOn
  localStorage.setItem('pearl.sound', soundOn ? 'on' : 'off')
  setMuted(!soundOn)
  drawTexts()
})
const credits = el('details', 'credits', sheet)
const creditsTitle = el('summary', '', credits)
const creditsList = el('ul', '', credits)
creditsList.dir = 'ltr'
{
  // 출처를 밝혀야 하는 소리 (CC BY-SA 등). 이 게임을 위해 만든 소리는 적지 않는다
  const seen = new Set<string>()
  for (const def of Object.values(SOUNDS)) {
    for (const f of def.files as { source?: string; license?: string; page?: string }[]) {
      if (!f.page || !f.source || seen.has(f.page)) continue
      seen.add(f.page)
      const li = el('li', '', creditsList)
      const a = el('a', '', li)
      a.href = f.page
      a.target = '_blank'
      a.rel = 'noopener'
      a.textContent = `${f.source} (${f.license})`
    }
  }
}
const sheetClose = el('button', 'sheet-close', sheet)
sheetClose.type = 'button'
sheetClose.addEventListener('click', () => sheet.close())
gear.addEventListener('click', () => sheet.showModal())
// 창 바깥을 누르면 닫는다
sheet.addEventListener('click', (e) => {
  if (e.target === sheet) sheet.close()
})

// ---- 그리기 ----

function showRoom(id: RoomId) {
  viewRoom = id
  clipSounds.clear()
  if (audioOpen && slot) ambience.set(viewRoom, slot)
  drawRoom()
}

// 가끔 야옹: 깨어 있을 때 몇 분에 한 번. 다른 방에 있으면 멀리서 작게 들린다
let nextMeowAt = performance.now() + 20_000 + Math.random() * 40_000
function maybeMeow(ts: number, awake: boolean, inView: boolean) {
  if (ts < nextMeowAt) return
  nextMeowAt = ts + 50_000 + Math.random() * 130_000
  if (!awake) return
  houseCat.say('💬', 1800)
  if (audioOpen) void play(Math.random() < 0.3 ? 'trill' : 'meow-greet', { volume: inView ? 0.6 : 0.22 })
}

/** 매 프레임: 진주의 시간을 흘려보내고 두 화면에 그린다 */
function tick(ts: number) {
  requestAnimationFrame(tick)
  const now = gameNow()
  cat = advance(cat, now)
  const w = whereNow(cat, now)
  houseCat.draw(w, ts, houseView.clientWidth)
  if (follow && w.room !== viewRoom) showRoom(w.room)
  const pos = roomCat.draw(cat, now, viewRoom, ts)
  maybeMeow(ts, cat.act !== 'sleep', w.room === viewRoom)
  // 세로 화면: 진주의 몸 가운데쯤을 화면 가운데로 천천히 옮긴다
  const want = pos ? pos.y - pos.size * 0.45 : FOCUS_EMPTY
  if (Math.abs(want - focusY) > 0.002) {
    focusY += (want - focusY) * 0.06
    placeRoom()
  }
  if (followBtn.hidden !== follow) followBtn.hidden = follow
}

function drawRoom() {
  if (slot) setSrc(roomImg, `/assets/bg/${viewRoom}-${slot}.webp`)
  roomTag.textContent = ROOMS[viewRoom].name[getLang()]
  for (const [id, b] of roomButtons) {
    b.classList.toggle('is-viewing', id === viewRoom)
    b.setAttribute('aria-pressed', String(id === viewRoom))
  }
}

/** 그림 주소가 바뀔 때만 바꾼다 (같은 그림을 다시 받지 않게) */
function setSrc(img: HTMLImageElement, src: string) {
  if (img.dataset.src === src) return
  img.dataset.src = src
  img.src = src
}

function drawClock() {
  const minute = nowMinute()
  const hh = String(Math.floor(minute / 60)).padStart(2, '0')
  const mm = String(minute % 60).padStart(2, '0')
  clockTime.textContent = `${hh}:${mm}`
  const next = lightSlot(minute)
  if (next !== slot) {
    slot = next
    setSrc(houseImg, `/assets/house/house-${slot}.webp`)
    document.documentElement.dataset.slot = slot
    roomCat.setSlot(slot)
    if (audioOpen) ambience.set(viewRoom, slot)
    drawRoom()
  }
  clockSlot.textContent = t(`slot.${slot}`)
}

function drawTexts() {
  const lang = getLang()
  document.documentElement.lang = lang
  document.documentElement.dir = dirOf(lang)
  title.textContent = t('cat.name')
  followBtn.textContent = `🐾 ${t('room.follow')}`
  clockLabel.textContent = t('clock.bahrain')
  gear.setAttribute('aria-label', t('settings.open'))
  sheetTitle.textContent = t('settings.language')
  sheetClose.textContent = t('settings.close')
  soundTitle.textContent = t('settings.sound')
  soundBtn.textContent = soundOn ? `🔊 ${t('settings.soundOn')}` : `🔇 ${t('settings.soundOff')}`
  soundBtn.classList.toggle('is-on', soundOn)
  creditsTitle.textContent = t('settings.credits')
  for (const { id, b } of langButtons) b.classList.toggle('is-on', id === lang)
  for (const [id, b] of roomButtons) b.setAttribute('aria-label', ROOMS[id].name[lang])
  if (slot) clockSlot.textContent = t(`slot.${slot}`)
  drawRoom()
}

/** 방 그림(세로 9:16)을 방 칸에 놓는다. 칸이 그림보다 낮으면(세로 화면) focusY 높이를 가운데에 둔다 */
function placeRoom() {
  const viewH = roomView.clientHeight
  const imgH = (roomView.clientWidth * 16) / 9
  const top = Math.min(0, Math.max(viewH - imgH, viewH / 2 - focusY * imgH))
  roomBoard.style.transform = `translateY(${top}px)`
  roomCat.resize(roomView.clientWidth, imgH)
}

new ResizeObserver(placeRoom).observe(roomView)
onLang(drawTexts)
drawClock()
setInterval(drawClock, speed > 1 ? 500 : 15_000)
requestAnimationFrame(tick)
