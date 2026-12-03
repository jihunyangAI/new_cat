// 방 화면 + 집 전체 화면, 바레인 시각에 맞는 그림, 언어 전환, 집 화면의 작은 진주 (new_plan.md 3, 4, 5.3)

import './style.css'
import { LANGS, dirOf, getLang, onLang, setLang, t } from './i18n'
import { createClockTower } from './clockTower'
import { FLOOR_Y as SHAIKHA_FLOOR, HEIGHT as SHAIKHA_H, createShaikha, shaikhaAt } from './shaikha'
import { createHouseCat } from './houseCat'
import { createRoomCat } from './roomCat'
import { Ambience, ClipSounds } from './cues'
import { Loop, SOUNDS, play, setMuted, suspendAudio, unlockAudio } from './sound'
import { createButterflies } from './picnic'
import { currentWeather, hijri, pickLine, type Line } from './chatter'
import { PICNIC, ROOMS, ROOM_IDS, START_ROOM, type RoomId } from './rooms'
import {
  advance,
  bathing,
  call,
  endPicnic,
  exercise,
  feed,
  giveTreat,
  giveWater,
  initCat,
  needsAt,
  pet,
  reviveCat,
  rinseBath,
  scrubBath,
  startBath,
  startPicnic,
  startZoom,
  startToy,
  stopBath,
  stopToy,
  tubPlace,
  walkTo,
  whereNow,
  setPicnicSpan,
  getPicnicSpan,
  type Cat,
  type Needs,
  type Toy,
} from './sim'
import { createFx } from './fx'
import type { Place } from './house'
import { bahrainClock, lightSlot, type LightSlot } from './time'

// ---- 상태 ----

/** 방 화면이 보여 주는 방 */
let viewRoom: RoomId = START_ROOM
let slot: LightSlot | null = null
/** 세로 화면에서 방 그림의 어느 높이를 가운데에 둘지 (0 위 ~ 1 아래). 진주가 보이면 진주를 따라간다 */
const FOCUS_EMPTY = 0.68
let focusY = FOCUS_EMPTY
/** 손으로 방을 밀어 본 뒤 이때(화면 시각)까지는 진주를 따라가지 않고 그 자리를 보여 준다 */
let panUntil = 0
const PAN_HOLD = 8000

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

/** 확인용 주소(?at, ?speed)로 열었는가. 그때는 저장한 진주를 쓰지도 덮어쓰지도 않는다 */
const debugRun = params.has('at') || params.has('speed')
const SAVE_KEY = 'pearl.cat'

function loadCat(): Cat {
  if (!debugRun) {
    try {
      const saved = reviveCat(JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null'))
      // 소풍 나갔다가 창을 닫았으면 집에서 시작한다
      if (saved) return endPicnic(advance(saved, gameNow()), gameNow())
    } catch {
      // 저장한 것이 깨졌으면 새로 시작한다
    }
  }
  return initCat(gameNow(), (Math.random() * 0xffffffff) >>> 0)
}

let cat = loadCat()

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
// 소풍 풀밭: 방 칸 전체를 덮는 넓은 그림 (가운데 9:16이 방 그림 자리)
const meadow = el('img', 'meadow', roomView)
meadow.alt = ''
meadow.draggable = false
// 소풍의 샤이카: 풀밭 위, 진주 뒤 (shaikha.ts)
const shaikhaShadow = el('div', 'shaikha-shadow', roomView)
shaikhaShadow.hidden = true
const shaikhaCanvas = el('canvas', 'shaikha-canvas', roomView)
// 방 그림과 진주를 함께 움직이는 판 (세로 화면에서는 위아래로 밀어 진주 주변을 보여 준다)
const roomBoard = el('div', 'room-board', roomView)
// 방이 바뀔 때 앞 방 그림을 밑에 깔아 두고 새 그림을 그 위에 서서히 올린다
const roomImgOld = el('img', 'room-img', roomBoard)
roomImgOld.alt = ''
roomImgOld.draggable = false
const roomImg = el('img', 'room-img is-top', roomBoard)
roomImg.alt = ''
roomImg.draggable = false
roomImg.addEventListener('load', () => roomImg.classList.remove('is-loading'))
const roomCanvas = el('canvas', 'room-canvas', roomBoard)
// 진주 앞을 가리는 물건 (욕조 앞벽): 방 그림을 그 모양으로 오려 진주 위에 한 번 더 그린다
const roomFront = el('img', 'room-img room-front', roomBoard)
roomFront.alt = ''
roomFront.draggable = false
roomFront.hidden = true
// 거품과 물줄기 (진주 위에 그린다)
const fxCanvas = el('canvas', 'room-canvas', roomBoard)
const fx = createFx(fxCanvas)
// 진주의 혼잣말 말풍선 (chatter.ts). 진주 머리 위를 따라다닌다
const bubble = el('div', 'bubble', roomBoard)
bubble.hidden = true
// 나비와 반딧불
const butterflyCanvas = el('canvas', 'butterflies', roomView)
const butterflies = createButterflies(butterflyCanvas)
const videoHolder = el('div', 'video-holder', app)
videoHolder.setAttribute('aria-hidden', 'true')
const roomCat = createRoomCat(roomCanvas, videoHolder)
const shaikha = createShaikha(shaikhaCanvas, shaikhaShadow, videoHolder)
/** 풀밭 그림이 화면(방 칸)에 놓인 자리 (CSS px) */
const meadowAt = { x: 0, y: 0, w: 1, h: 1 }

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
  panUntil = 0
  showRoom(whereNow(cat, gameNow()).room)
})

// 집 전체 화면
const houseView = el('section', 'house-view', stage)
const houseImg = el('img', 'house-img', houseView)
houseImg.alt = ''
houseImg.draggable = false
const houseTower = createClockTower(houseView, 'house-tower')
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
// 집 그림의 계단 난간: 진주가 계단을 다니는 동안 진주 위에 한 번 더 그린다
const houseRail = el('img', 'house-img house-rail', houseView)
houseRail.alt = ''
houseRail.draggable = false
houseRail.hidden = true

// 아래 줄: 제목, 바레인 시각, 설정
const bar = el('footer', 'bar', app)
const title = el('div', 'bar-title', bar)

// 돌봄 버튼 (new_plan.md 5장)
const careRow = el('div', 'care', bar)
type CareId = 'food' | 'water' | 'treat' | 'play' | 'run' | 'brush' | 'bath' | 'picnic'
const CARE_ICON: Record<CareId, string> = { food: '🍚', water: '💧', treat: '🐟', play: '🪶', run: '🐾', brush: '🪮', bath: '🛁', picnic: '🧺' }
const careButtons = {} as Record<CareId, HTMLButtonElement>
for (const id of Object.keys(CARE_ICON) as CareId[]) {
  const b = el('button', 'care-btn', careRow)
  b.type = 'button'
  b.dataset.care = id
  el('span', 'care-icon', b).textContent = CARE_ICON[id]
  el('span', 'care-label', b)
  careButtons[id] = b
}
// 소풍에서 돌아오기 (소풍 중에는 돌봄 버튼 대신 이것만 보인다)
const homeBtn = el('button', 'home-btn', bar)
homeBtn.type = 'button'
careRow.after(homeBtn)
// 소풍을 오갈 때 화면을 잠깐 덮는 막
const curtain = el('div', 'curtain', app)
// 장난감 고르기
const toyMenu = el('div', 'toy-menu', app)
toyMenu.hidden = true
const TOY_ICON: Record<Toy, string> = { feather: '🪶', laser: '🔴', ball: '🥎' }
const toyButtons = (Object.keys(TOY_ICON) as Toy[]).map((id) => {
  const b = el('button', 'care-btn', toyMenu)
  b.type = 'button'
  el('span', 'care-icon', b).textContent = TOY_ICON[id]
  el('span', 'care-label', b)
  b.addEventListener('click', () => {
    toyMenu.hidden = true
    beginToy(id)
  })
  return { id, b }
})

// 상태 값 4칸
const meterRow = el('div', 'meters', bar)
const NEED_ICON: Record<keyof Needs, string> = { food: '🍚', energy: '⚡', fun: '🧶', clean: '✨' }
const meters = (Object.keys(NEED_ICON) as (keyof Needs)[]).map((id) => {
  const m = el('div', 'meter', meterRow)
  m.setAttribute('role', 'meter')
  m.setAttribute('aria-valuemin', '0')
  m.setAttribute('aria-valuemax', '100')
  el('span', 'meter-icon', m).textContent = NEED_ICON[id]
  const fill = el('i', '', el('span', 'meter-bar', m))
  return { id, m, fill }
})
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
  if (id !== viewRoom) panUntil = 0
  viewRoom = id
  clipSounds.clear()
  if (audioOpen && slot) ambience.set(viewRoom, slot)
  drawRoom()
}

// ---- 돌보기 (new_plan.md 5장) ----

/** 지금 손에 든 것: 장난감, 빗, 목욕 도구 */
type Mode = Toy | 'brush' | 'bath' | null
let mode: Mode = null
const tool = el('div', 'tool', roomView)
tool.hidden = true
const toast = el('div', 'toast', roomView)
toast.hidden = true
let toastTimer = 0
/** 목욕 진행 막대 (거품 → 헹굼) */
const bathBar = el('div', 'bath-bar', roomView)
bathBar.hidden = true
const bathFill = el('i', '', bathBar)

function isToy(m: Mode): m is Toy {
  return m === 'feather' || m === 'laser' || m === 'ball'
}

function showToast(text: string, ms = 2200) {
  toast.textContent = text
  toast.hidden = false
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => (toast.hidden = true), ms)
}

function setMode(next: Mode) {
  mode = next
  panUntil = 0
  tool.hidden = true
  tool.dataset.tool = next === 'bath' ? 'sponge' : (next ?? '')
  roomView.dataset.mode = next ?? ''
  careButtons.play.classList.toggle('is-on', isToy(next))
  careButtons.brush.classList.toggle('is-on', next === 'brush')
  careButtons.bath.classList.toggle('is-on', next === 'bath')
  bathBar.hidden = next !== 'bath'
  if (next !== 'bath') void shower.setVolume(0)
  drawCareLabels()
}

/** 하던 놀이나 목욕을 끝낸다 */
function endMode() {
  const now = gameNow()
  if (isToy(mode)) cat = stopToy(cat, now)
  if (mode === 'bath') cat = stopBath(cat, now)
  setMode(null)
}

function beginToy(toy: Toy) {
  endMode()
  const r = startToy(cat, gameNow(), viewRoom, toy)
  cat = r.cat
  if (r.reply === 'woke') return woke()
  if (r.reply === 'tired') return showToast(t('toast.tired'))
  if (r.reply !== 'ok') return
  follow = true
  setMode(toy)
  showToast(t('hint.toy'))
}

careButtons.food.addEventListener('click', () => {
  cat = feed(cat, gameNow())
  if (audioOpen) void play('kibble-pour', { volume: 0.7 })
  showToast(cat.act === 'sleep' ? `${t('toast.bowlFood')} · ${t('toast.sleeping')}` : t('toast.bowlFood'))
})
careButtons.water.addEventListener('click', () => {
  cat = giveWater(cat, gameNow())
  showToast(t('toast.bowlWater'))
})
careButtons.treat.addEventListener('click', () => {
  endMode()
  cat = giveTreat(cat, gameNow(), viewRoom)
  follow = true
})
careButtons.play.addEventListener('click', () => {
  if (isToy(mode)) return endMode()
  toyMenu.hidden = !toyMenu.hidden
})
// 운동: 집 안 곳곳(소풍 중이면 풀밭)을 뛰어다닌다
careButtons.run.addEventListener('click', () => {
  toyMenu.hidden = true
  endMode()
  const r = exercise(cat, gameNow())
  cat = r.cat
  if (r.reply === 'woke') return woke()
  if (r.reply === 'tired') return showToast(t('toast.tired'))
  if (r.reply !== 'ok') return
  follow = true
  showToast(t('toast.run'))
})
careButtons.brush.addEventListener('click', () => {
  toyMenu.hidden = true
  if (mode === 'brush') return setMode(null)
  endMode()
  setMode('brush')
  showToast(t('hint.brush'))
})

// 목욕 (new_plan.md 5.1): 욕조가 있는 방이 있어야 한다.
// 확인용: 주소에 ?bath=1 을 붙이면 욕실 그림 없이 진주 방 바닥에서 해 볼 수 있다.
const bathAt: Place | null = tubPlace() ?? (params.has('bath') ? { room: 'r1', x: 0.52, y: 0.82, spot: 'floor-c' } : null)
careButtons.bath.hidden = bathAt === null
const shower = new Loop('amb-rain')
let bathPhase: 'go' | 'soap' | 'rinse' = 'go'
careButtons.bath.addEventListener('click', () => {
  toyMenu.hidden = true
  if (mode === 'bath') return endMode()
  endMode()
  const r = startBath(cat, gameNow(), bathAt)
  cat = r.cat
  if (r.reply === 'woke') return woke()
  if (r.reply !== 'ok') return
  follow = true
  bathPhase = 'go'
  fx.clear()
  setMode('bath')
})

// 소풍 (new_plan.md 5.2)
let travelling = false

/** 막을 내리고, 그사이에 change를 하고, 풀밭 그림이 준비되면 막을 걷는다 */
async function travel(change: () => void, toast: string) {
  if (travelling) return
  travelling = true
  endMode()
  toyMenu.hidden = true
  curtain.classList.add('is-on')
  await new Promise((r) => setTimeout(r, 450))
  change()
  follow = true
  showRoom(whereNow(cat, gameNow()).room)
  const ready = viewRoom === PICNIC ? meadow.decode().catch(() => {}) : Promise.resolve()
  await Promise.race([ready, new Promise((r) => setTimeout(r, 5000))])
  await new Promise((r) => setTimeout(r, 250))
  curtain.classList.remove('is-on')
  showToast(toast)
  travelling = false
}
careButtons.picnic.addEventListener('click', () => void travel(() => (cat = startPicnic(cat, gameNow())), t('toast.picnic')))
homeBtn.addEventListener('click', () => void travel(() => (cat = endPicnic(advance(cat, gameNow()), gameNow())), t('toast.home')))

/** 목욕의 단계가 바뀌면 안내와 도구를 바꾼다. 목욕이 끝났으면 도구를 내려놓는다 */
function drawBath() {
  if (mode !== 'bath') return
  if (!bathing(cat)) {
    // 한참 기다리다 진주가 스스로 나갔다
    fx.clear()
    return setMode(null)
  }
  if (cat.act === 'shake') {
    // 다 헹궜다 (또는 그만뒀다): 몸을 턴다
    fx.burst(roomCat.body())
    if (needsAt(cat, gameNow()).clean > 0.98) showToast(t('toast.bathDone'))
    return setMode(null)
  }
  const b = cat.bath
  const phase = !b ? 'go' : b.soap < 1 ? 'soap' : 'rinse'
  bathFill.style.width = `${b ? (b.soap * 50 + b.rinse * 50).toFixed(0) : 0}%`
  if (phase === bathPhase) return
  bathPhase = phase
  tool.dataset.tool = phase === 'rinse' ? 'shower' : 'sponge'
  if (phase === 'soap') {
    showToast(t('hint.bathSoap'), 3500)
    if (audioOpen) void play('grumble', { volume: 0.5 })
  }
  if (phase === 'rinse') showToast(t('hint.bathRinse'), 3500)
}

/** 자던 진주가 깨어났을 때 */
function woke() {
  follow = true
  showToast(t('toast.woke'))
}

/** 화면의 점 → 방 그림 위의 점 (CSS px와 비율) */
function boardPoint(e: PointerEvent) {
  const r = roomBoard.getBoundingClientRect()
  const x = e.clientX - r.left
  const y = e.clientY - r.top
  return { x, y, fx: x / r.width, fy: y / r.height }
}

let pressed = false
let lastStrokeAt = 0
let lastSwishAt = 0
let lastWashAt = 0

/** 쓰다듬기나 빗질 한 번 */
function stroke() {
  const ts = performance.now()
  if (ts - lastStrokeAt < 700) return
  lastStrokeAt = ts
  const r = pet(cat, gameNow(), mode === 'brush')
  cat = r.cat
  if (r.reply === 'asleep') {
    // 한두 번은 골골거리며 계속 잔다. 이어서 쓰다듬으면 깬다
    if (audioOpen) void play('purr', { volume: 0.35 })
    showToast(t('hint.wake'), 2000)
  }
  if (r.reply === 'woke') woke()
}

/** 목욕 중 누른 채 움직일 때: 거품 단계면 문지르기, 헹굼 단계면 물 뿌리기 */
function wash(e: PointerEvent) {
  const body = roomCat.body()
  if (cat.act !== 'bath' || !cat.bath || !body) return
  const ts = performance.now()
  if (ts - lastWashAt < 70) return
  lastWashAt = ts
  const p = boardPoint(e)
  const now = gameNow()
  if (cat.bath.soap < 1) {
    if (!roomCat.hit(p.x, p.y)) return
    fx.addFoam((p.x - body.x) / body.w, (p.y - body.y) / body.h)
    cat = scrubBath(cat, now, 0.016)
  } else {
    // 샤워기는 진주 위쪽에서 뿌려야 물이 닿는다
    const over = p.x > body.x - 20 && p.x < body.x + body.w + 20 && p.y < body.y + body.h
    fx.spray(p.x, p.y, over ? body : null)
    if (over) cat = rinseBath(cat, now, 0.012)
  }
}

function moveTool(e: PointerEvent) {
  if (!mode) return
  const v = roomView.getBoundingClientRect()
  tool.hidden = false
  tool.style.transform = `translate(${e.clientX - v.left}px, ${e.clientY - v.top}px)`
  if (!isToy(mode)) return
  const p = boardPoint(e)
  const w = whereNow(cat, gameNow())
  if (w.room === viewRoom) roomCat.lookAt(p.fx, cat.walk?.dest.x ?? cat.place.x)
  const ts = performance.now()
  if (mode === 'feather' && audioOpen && ts - lastSwishAt > 900 && Math.abs(e.movementX) + Math.abs(e.movementY) > 18) {
    lastSwishAt = ts
    void play('wand-swish', { volume: 0.35, pan: p.fx * 2 - 1 })
  }
}

/** 샤워기 물소리: 헹굼 단계에서 누르고 있는 동안만 */
function drawShowerSound() {
  const on = pressed && mode === 'bath' && cat.act === 'bath' && (cat.bath?.soap ?? 0) >= 1
  if (audioOpen) void shower.setVolume(on ? 0.4 : 0)
}

/** 진주가 아닌 곳을 누르고 있는 손가락: 떼면 부르기, 위아래로 밀면 방의 안 보이는 곳을 본다 (세로 화면) */
let drag: { id: number; y: number; focus: number; panning: boolean } | null = null

/** 방 그림(세로 9:16)의 높이 (CSS px). 소풍에서는 넓은 풀밭 그림이 화면을 다 덮는 크기에 맞춘다 */
function boardHeight() {
  if (viewRoom === PICNIC) return Math.max(roomView.clientHeight, (roomView.clientWidth * 9) / 16)
  return (roomView.clientWidth * 16) / 9
}

/** 방 그림이 칸보다 커서 위아래가 잘리는가 */
function canPan() {
  return boardHeight() > roomView.clientHeight + 2
}

function panTo(y: number) {
  const imgH = boardHeight()
  const half = roomView.clientHeight / 2 / imgH
  focusY = Math.min(1 - half, Math.max(half, y))
  placeRoom()
}

/** 바닥을 누르면 진주를 그리로 부른다 */
function callTo(e: PointerEvent) {
  const p = boardPoint(e)
  if (p.fy < 0.58) return
  // 풀밭에서는 화면에 보이는 풀밭 어디로든 부를 수 있다
  const [lo, hi] = viewRoom === PICNIC ? getPicnicSpan() : [0.2, 0.8]
  const r = call(cat, gameNow(), { room: viewRoom, x: Math.min(hi, Math.max(lo, p.fx)), y: Math.min(0.9, Math.max(viewRoom === PICNIC ? 0.67 : 0.62, p.fy)) })
  cat = r.cat
  if (r.reply === 'woke') woke()
  ping.style.left = `${p.x}px`
  ping.style.top = `${p.y}px`
  ping.classList.remove('is-on')
  void ping.offsetWidth
  ping.classList.add('is-on')
}

roomView.addEventListener('pointerdown', (e) => {
  if (e.target instanceof HTMLButtonElement) return
  toyMenu.hidden = true
  pressed = true
  moveTool(e)
  drawShowerSound()
  if (isToy(mode)) return
  if (mode === 'bath') return wash(e)
  const p = boardPoint(e)
  if (roomCat.hit(p.x, p.y)) return stroke()
  if (mode === 'brush' || drag) return
  // 지금 보이는 자리에서 밀기 시작한다 (그림 끝에서는 focusY가 끝을 넘어 있을 수 있다)
  const imgH = boardHeight()
  const half = roomView.clientHeight / 2 / imgH
  drag = { id: e.pointerId, y: e.clientY, focus: Math.min(1 - half, Math.max(half, focusY)), panning: false }
})
roomView.addEventListener('pointermove', (e) => {
  moveTool(e)
  if (drag) {
    if (e.pointerId !== drag.id) return
    const dy = e.clientY - drag.y
    if (!drag.panning && canPan() && Math.abs(dy) > 8) {
      drag.panning = true
      roomView.setPointerCapture(e.pointerId)
    }
    if (drag.panning) {
      panUntil = Infinity
      panTo(drag.focus - dy / boardHeight())
      return
    }
  }
  if (!pressed || isToy(mode)) return
  if (mode === 'bath') return wash(e)
  const p = boardPoint(e)
  if (roomCat.hit(p.x, p.y)) stroke()
})
for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) {
  roomView.addEventListener(type, (e) => {
    pressed = false
    if (drag?.id === e.pointerId) {
      const d = drag
      drag = null
      if (d.panning) panUntil = performance.now() + PAN_HOLD
      else if (type === 'pointerup' && Math.abs(e.clientY - d.y) < 12) callTo(e)
    }
    drawShowerSound()
    // 손가락을 떼면 도구를 숨긴다 (마우스는 방 화면을 벗어날 때만)
    if (e.pointerType !== 'mouse' || type === 'pointerleave') tool.hidden = true
  })
}
/** 부른 자리 표시 */
const ping = el('div', 'ping', roomBoard)

function drawMeters() {
  const n = needsAt(cat, gameNow())
  for (const { id, m, fill } of meters) {
    const pct = Math.round(n[id] * 100)
    fill.style.width = `${pct}%`
    m.classList.toggle('is-low', n[id] < 0.3)
    m.setAttribute('aria-valuenow', String(pct))
  }
  careButtons.food.style.setProperty('--level', String(cat.bowl.food))
  careButtons.water.style.setProperty('--level', String(cat.bowl.water))
  // 진주가 지쳐서 놀이를 그만뒀으면 장난감을 내려놓는다
  if (isToy(mode) && cat.act !== 'toy' && cat.walk?.then !== 'toy') setMode(null)
}

function drawCareLabels() {
  const label: Record<CareId, string> = {
    food: t('care.food'),
    water: t('care.water'),
    treat: t('care.treat'),
    play: isToy(mode) ? t('care.done') : t('care.play'),
    brush: mode === 'brush' ? t('care.done') : t('care.brush'),
    bath: mode === 'bath' ? t('care.done') : t('care.bath'),
    run: t('care.run'),
    picnic: t('care.picnic'),
  }
  for (const id of Object.keys(careButtons) as CareId[]) {
    careButtons[id].querySelector('.care-label')!.textContent = label[id]
    careButtons[id].setAttribute('aria-label', label[id])
  }
  for (const { id, b } of toyButtons) b.querySelector('.care-label')!.textContent = t(`toy.${id}`)
  for (const { id, m } of meters) {
    m.setAttribute('aria-label', t(`need.${id}`))
    m.title = t(`need.${id}`)
  }
}

// ---- 저장: 진주의 상태를 브라우저에 남긴다 (확인용 주소로 열었을 때는 저장하지 않는다) ----

function saveCat() {
  if (debugRun) return
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(cat))
  } catch {
    // 저장소가 가득 찼거나 막혀 있으면 이번 실행 동안만 유지
  }
}
setInterval(saveCat, 5000)
addEventListener('pagehide', saveCat)
document.addEventListener('visibilitychange', () => document.hidden && saveCat())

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
  // 우다다와 운동 중에는 방이 자주 바뀐다 (운동은 다른 층으로도 간다)
  if (cat.zoom) preloadRooms(cat.zoom.wide ? null : ROOMS[w.room].row)
  if (follow && w.room !== viewRoom) showRoom(w.room)
  const pos = roomCat.draw(cat, now, viewRoom, ts)
  // 욕조 앞벽은 진주가 욕조 안에 있을 때만 진주를 가린다 (욕조 앞 바닥을 지날 때는 가리면 안 된다)
  // 난간은 진주가 계단을 다닐 때만 가린다
  const onStair = w.stair === '2-1'
  if (houseRail.hidden === onStair) houseRail.hidden = !onStair
  const behind = !!pos && (ROOMS[viewRoom].rail ? onStair : !!ROOMS[viewRoom].front && pos.y < 0.52)
  if (roomFront.hidden === behind) roomFront.hidden = !behind
  maybeMeow(ts, cat.act !== 'sleep', w.room === viewRoom)
  drawBath()
  fx.draw(roomCat.body(), ts)
  if (viewRoom === PICNIC && slot) {
    const b = roomCat.body()
    const at = roomBoard.getBoundingClientRect()
    const v = roomView.getBoundingClientRect()
    butterflies.draw(ts, slot, b && { x: b.x + at.left - v.left, y: b.y + at.top - v.top, w: b.w, h: b.h }, cat.act === 'play')
  }
  shaikha.draw(viewRoom === PICNIC && cat.picnic && slot ? shaikhaAt(cat.picnic.since, now) : null, meadowAt, slot ?? 'day')
  drawBubble(now, w.room === viewRoom)
  // 확인용 주소로 열었을 때: 움직임을 밖에서 기록할 수 있게 지금 상태를 내놓는다
  if (debugRun) (window as unknown as { __pearl: unknown }).__pearl = {
    // 확인용: 진주를 그 방의 그 자리로 걸어가게 한다
    // 확인용: 지금 있는 자리에서 바로 잠든다
    say: () => {
      nextChat = 0
    },
    nap: () => {
      const at = gameNow()
      cat = { ...advance(cat, at), act: 'sleep', walk: undefined, since: at, until: at + 30 * 60_000 }
    },
    // 확인용: 바로 우다다를 시작한다
    zoom: () => {
      cat = startZoom(cat, gameNow())
      follow = true
    },
    go: (room: RoomId, x: number, y: number, spot?: string) => {
      cat = walkTo(cat, gameNow(), { room, x, y, spot })
      follow = true
    }, act: cat.act, walking: !!cat.walk, room: w.room, view: viewRoom, u: w.u, v: w.v, body: roomCat.body(), clip: document.querySelector<HTMLElement>('.room-canvas')!.dataset.clip, dbg: roomCat.debug(), shaikha: cat.picnic ? shaikhaAt(cat.picnic.since, now) : null }
  // 세로 화면: 진주의 몸 가운데쯤을 화면 가운데로 천천히 옮긴다
  const want = pos ? pos.y - pos.size * 0.45 : FOCUS_EMPTY
  if (ts > panUntil && Math.abs(want - focusY) > 0.002) {
    focusY += (want - focusY) * 0.06
    placeRoom()
  }
  if (followBtn.hidden !== follow) followBtn.hidden = follow
}

/** 우다다 중에는 방이 1~2초마다 바뀐다: 그 층의 방 그림을 미리 받아 둔다 */
const preloaded = new Set<string>()
function preloadRooms(row: number | null) {
  for (const id of ROOM_IDS) {
    const src = `/assets/bg/${id}-${slot}.webp`
    if ((row !== null && ROOMS[id].row !== row) || preloaded.has(src)) continue
    preloaded.add(src)
    new Image().src = src
  }
}

function drawRoom() {
  const out = viewRoom === PICNIC
  if (stage.classList.contains('is-picnic') !== out) {
    stage.classList.toggle('is-picnic', out)
    bar.classList.toggle('is-picnic', out)
    placeRoom()
  }
  if (out && slot) setSrc(meadow, `/assets/bg/r11-${slot}.webp`)
  if (slot && !out) {
    const src = `/assets/bg/${viewRoom}-${slot}.webp`
    if (roomImg.dataset.src && roomImg.dataset.src !== src) {
      setSrc(roomImgOld, roomImg.dataset.src)
      // 새 그림은 투명하게 시작해서 다 받으면 서서히 나타난다
      roomImg.classList.add('is-loading')
    }
    setSrc(roomImg, src)
    const front = ROOMS[viewRoom].front
    const rail = ROOMS[viewRoom].rail
    const mask = rail ? `url(${rail})` : 'none'
    roomFront.style.maskImage = mask
    roomFront.style.setProperty('-webkit-mask-image', mask)
    if (rail) {
      setSrc(roomFront, src)
      roomFront.style.clipPath = 'none'
    } else if (front) {
      setSrc(roomFront, src)
      roomFront.style.clipPath = `polygon(${front.map(([x, y]) => `${x * 100}% ${y * 100}%`).join(', ')})`
    } else {
      roomFront.hidden = true
    }
  }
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
    setSrc(houseRail, `/assets/house/house-${slot}.webp`)
    document.documentElement.dataset.slot = slot
    roomCat.setSlot(slot)
    if (audioOpen) ambience.set(viewRoom, slot)
    drawRoom()
  }
  clockSlot.textContent = t(`slot.${slot}`)
}

function drawTowers() {
  houseTower.draw(gameNow(), getLang())
}

function drawTexts() {
  const lang = getLang()
  drawTowers()
  document.documentElement.lang = lang
  document.documentElement.dir = dirOf(lang)
  title.textContent = t('cat.name')
  homeBtn.textContent = `🏠 ${t('picnic.home')}`
  followBtn.textContent = `🐾 ${t('room.follow')}`
  clockLabel.textContent = t('clock.bahrain')
  gear.setAttribute('aria-label', t('settings.open'))
  sheetTitle.textContent = t('settings.language')
  sheetClose.textContent = t('settings.close')
  soundTitle.textContent = t('settings.sound')
  soundBtn.textContent = soundOn ? `🔊 ${t('settings.soundOn')}` : `🔇 ${t('settings.soundOff')}`
  soundBtn.classList.toggle('is-on', soundOn)
  creditsTitle.textContent = t('settings.credits')
  drawCareLabels()
  for (const { id, b } of langButtons) b.classList.toggle('is-on', id === lang)
  for (const [id, b] of roomButtons) b.setAttribute('aria-label', ROOMS[id].name[lang])
  if (slot) clockSlot.textContent = t(`slot.${slot}`)
  drawRoom()
}

let lastButterfly = ''

/** 방 그림(세로 9:16)을 방 칸에 놓는다. 칸이 그림보다 낮으면(세로 화면) focusY 높이를 가운데에 둔다 */
function placeRoom() {
  const viewH = roomView.clientHeight
  const viewW = roomView.clientWidth
  const imgH = boardHeight()
  const out = viewRoom === PICNIC
  const boardW = out ? (imgH * 9) / 16 : viewW
  roomBoard.style.width = out ? `${boardW}px` : ''
  roomBoard.style.left = out ? `${(viewW - boardW) / 2}px` : ''
  const SHAIKHA_HEAD = SHAIKHA_FLOOR - SHAIKHA_H
  let top = Math.min(0, Math.max(viewH - imgH, viewH / 2 - focusY * imgH))
  // 소풍: 넓고 낮은 화면(가로로 든 휴대폰)에서 아래로 밀다가 샤이카의 머리가 화면 위로 잘리지 않게
  if (out) top = Math.max(top, Math.min(0, -(SHAIKHA_HEAD - 0.03) * imgH))
  roomBoard.style.transform = `translateY(${top}px)`
  const boardLeft = (viewW - boardW) / 2
  if (out) {
    const margin = (0.06 * viewW) / boardW
    setPicnicSpan(Math.max(-0.85, -boardLeft / boardW + margin), Math.min(1.85, (viewW - boardLeft) / boardW - margin))
    meadow.style.width = `${(imgH * 16) / 9}px`
    meadow.style.height = `${imgH}px`
    meadow.style.left = `${(viewW - (imgH * 16) / 9) / 2}px`
    meadow.style.transform = `translateY(${top}px)`
    Object.assign(meadowAt, { x: (viewW - (imgH * 16) / 9) / 2, y: top, w: (imgH * 16) / 9, h: imgH })
    shaikha.resize(viewW, viewH)
    if (lastButterfly !== `${viewW}x${viewH}`) {
      lastButterfly = `${viewW}x${viewH}`
      butterflies.resize(viewW, viewH)
    }
  }
  // 소풍에서는 진주 캔버스를 화면 폭 전체로 넓혀 가운데 9:16 밖의 풀밭에서도 달릴 수 있게 한다
  if (out) roomCat.resize(boardW, imgH, viewW, boardLeft)
  else roomCat.resize(boardW, imgH)
  fx.resize(boardW, imgH)
}

// ---- 혼잣말 ----
// 가끔(1~3분에 한 번) 진주가 가만히 있을 때 머리 위에 말풍선을 띄운다. 자거나 먹거나 목욕 중에는 말하지 않는다
const QUIET: string[] = ['sleep', 'eat', 'drink', 'treat', 'bath', 'shake', 'toy', 'beg', 'wake']
const BUBBLE_MS = 7000
let bubbleLine: Line | null = null
let bubbleUntil = 0
let nextChat = Date.now() + 25_000 * (debugRun ? 0.2 : 1)
const recentLines: string[] = []

function drawBubble(now: number, here: boolean) {
  const t0 = Date.now()
  if (bubbleLine && t0 > bubbleUntil) {
    bubbleLine = null
    bubble.classList.remove('is-on')
  }
  const calm = here && !cat.walk && !QUIET.includes(cat.act)
  if (!bubbleLine && calm && t0 > nextChat && !document.hidden) {
    const c = bahrainClock(new Date(now))
    const line = pickLine({ year: c.year, month: c.month, day: c.day, hour: c.hour, ...hijri(new Date(now)), weather: currentWeather(), picnic: !!cat.picnic }, Math.random, recentLines)
    recentLines.push(line.en)
    if (recentLines.length > 12) recentLines.shift()
    bubbleLine = line
    bubbleUntil = t0 + BUBBLE_MS
    nextChat = t0 + (60 + Math.random() * 120) * 1000
    bubble.textContent = line[getLang()]
    bubble.hidden = false
    bubble.classList.add('is-on')
  }
  if (!bubbleLine) {
    if (!bubble.classList.contains('is-on') && !bubble.hidden && t0 > bubbleUntil + 400) bubble.hidden = true
    return
  }
  const b = roomCat.body()
  if (!b || !here) {
    bubble.classList.remove('is-on')
    bubbleLine = null
    return
  }
  // 화면 밖으로 나가지 않게 말풍선을 옆으로 민다. 꼬리는 진주 머리를 가리킨다
  const at = roomBoard.getBoundingClientRect()
  const v = roomView.getBoundingClientRect()
  const cx = b.x + b.w / 2
  const half = bubble.offsetWidth / 2
  const lo = v.left - at.left + half + 8
  const hi = v.right - at.left - half - 8
  const x = lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, cx))
  bubble.style.left = `${x}px`
  bubble.style.top = `${Math.max(v.top - at.top + bubble.offsetHeight + 12, b.y + b.h * 0.12)}px`
  bubble.style.setProperty('--tail', `${Math.min(half - 14, Math.max(14 - half, cx - x))}px`)
}
onLang(() => {
  if (bubbleLine) bubble.textContent = bubbleLine[getLang()]
})
// 날씨는 미리 받아 둔다
currentWeather()

new ResizeObserver(placeRoom).observe(roomView)
onLang(drawTexts)
drawMeters()
setInterval(drawMeters, 500)
drawClock()
setInterval(drawClock, speed > 1 ? 500 : 15_000)
setInterval(drawTowers, 250)
requestAnimationFrame(tick)
