// M0 뼈대: 방 화면 + 집 전체 화면, 바레인 시각에 맞는 그림, 언어 전환 (new_plan.md 3, 4.4, 5.3)

import './style.css'
import { LANGS, dirOf, getLang, onLang, setLang, t } from './i18n'
import { ROOMS, ROOM_IDS, START_ROOM, type RoomId } from './rooms'
import { bahrainClock, lightSlot, type LightSlot } from './time'

// ---- 상태 ----

/** 방 화면이 보여 주는 방 */
let viewRoom: RoomId = START_ROOM
let slot: LightSlot | null = null
/** 세로 화면에서 방 그림의 어느 높이를 가운데에 둘지 (0 위 ~ 1 아래). 진주가 생기면 진주를 따라간다 */
const focusY = 0.68

/** 확인용: 주소에 ?at=21:30 을 붙이면 그 바레인 시각으로 본다 */
function debugMinute(): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(new URLSearchParams(location.search).get('at') ?? '')
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  return h < 24 && min < 60 ? h * 60 + min : null
}
const fixedMinute = debugMinute()

function nowMinute(): number {
  return fixedMinute ?? bahrainClock().minuteOfDay
}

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
const roomImg = el('img', 'room-img', roomView)
roomImg.alt = ''
roomImg.draggable = false
const roomTag = el('div', 'room-tag', roomView)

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
  b.addEventListener('click', () => showRoom(id))
  roomButtons.set(id, b)
}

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
  drawRoom()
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
    drawRoom()
  }
  clockSlot.textContent = t(`slot.${slot}`)
}

function drawTexts() {
  const lang = getLang()
  document.documentElement.lang = lang
  document.documentElement.dir = dirOf(lang)
  title.textContent = t('cat.name')
  clockLabel.textContent = t('clock.bahrain')
  gear.setAttribute('aria-label', t('settings.open'))
  sheetTitle.textContent = t('settings.language')
  sheetClose.textContent = t('settings.close')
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
  roomImg.style.transform = `translateY(${top}px)`
}

new ResizeObserver(placeRoom).observe(roomView)
onLang(drawTexts)
drawClock()
setInterval(drawClock, 15_000)
