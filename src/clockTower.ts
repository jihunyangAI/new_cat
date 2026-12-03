// 옥상 시계탑: 그린 탑 그림(public/assets/tower.webp) 위에 움직이는 바늘과 바레인 날짜를 얹는다.
// 집 화면에만 있다 (방 화면 옥상에서는 풍경을 가려 뺐다). 좌표는 탑 그림 802 x 2647 기준 (tools/build_tower.py의 CROP).

import type { Lang } from './i18n'
import { BAHRAIN_UTC_OFFSET_MINUTES } from './time'

const W = 802
const H = 2647
/** 시계판의 가운데와 안쪽 반지름 */
const CX = 402
const CY = 1077
const R = 305
/** 날짜판 가운데와 글자가 들어갈 폭 */
const PLATE_Y = 1569
const PLATE_W = 530

/** 바레인 시각의 바늘 각도 (도, 12시에서 시계 방향) */
export function handAngles(now: number): { hour: number; minute: number; second: number } {
  const sec = Math.floor((now / 1000 + BAHRAIN_UTC_OFFSET_MINUTES * 60) % 43200)
  return { hour: sec / 120, minute: (sec % 3600) / 10, second: (sec % 60) * 6 }
}

const LOCALE: Record<Lang, string> = { ko: 'ko-KR', en: 'en-GB', ar: 'ar-BH-u-nu-latn' }

/** 날짜판의 두 줄: 월과 일 / 요일과 해 (바레인 날짜) */
export function towerDate(now: number, lang: Lang): [string, string] {
  const d = new Date(now + BAHRAIN_UTC_OFFSET_MINUTES * 60_000)
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(LOCALE[lang], { timeZone: 'UTC', calendar: 'gregory', ...o }).format(d)
  return [f({ month: 'long', day: 'numeric' }), `${f({ weekday: 'long' })} · ${d.getUTCFullYear()}`]
}

/** parent 안에 탑을 세운다. cls: 어느 화면의 탑인지 (자리는 style.css) */
export function createClockTower(parent: HTMLElement, cls: string) {
  const layer = document.createElement('div')
  layer.className = `tower-layer ${cls}`
  layer.setAttribute('aria-hidden', 'true')
  layer.innerHTML = `<div class="tower">
    <img class="tower-img" src="/assets/tower.webp" alt="" draggable="false">
    <svg viewBox="0 0 ${W} ${H}">
      <circle class="tower-glow" cx="${CX}" cy="${CY}" r="${R}"/>
      <g transform="translate(${CX} ${CY})">
        <g class="hand-hour"><path d="M-9 50 L-13 -90 L0 -185 L13 -90 L9 50 Z"/><circle cy="-112" r="17"/></g>
        <g class="hand-minute"><path d="M-7 62 L-9 -165 L0 -262 L9 -165 L7 62 Z"/></g>
        <g class="hand-second"><path d="M-2.5 72 L-2.5 -252 L2.5 -252 L2.5 72 Z"/><circle cy="72" r="11"/></g>
        <circle class="hand-pin" r="20"/><circle class="hand-pearl" r="11"/>
      </g>
      <text class="tower-date" x="${W / 2}" y="${PLATE_Y + 4}"></text>
      <text class="tower-year" x="${W / 2}" y="${PLATE_Y + 72}"></text>
    </svg></div>`
  parent.append(layer)
  const hands = ['.hand-hour', '.hand-minute', '.hand-second'].map((q) => layer.querySelector<SVGGElement>(q)!)
  const lines = ['.tower-date', '.tower-year'].map((q) => layer.querySelector<SVGTextElement>(q)!)

  /** 글자가 판보다 길면 (언어마다 길이가 다르다) 판에 맞게 줄인다 */
  function fit(text: SVGTextElement) {
    text.style.fontSize = ''
    const w = text.getComputedTextLength()
    if (w > PLATE_W) text.style.fontSize = `${(parseFloat(getComputedStyle(text).fontSize) * PLATE_W) / w}px`
  }

  return {
    layer,
    draw(now: number, lang: Lang) {
      const a = handAngles(now)
      ;[a.hour, a.minute, a.second].forEach((deg, i) => hands[i].setAttribute('transform', `rotate(${deg})`))
      towerDate(now, lang).forEach((s, i) => {
        if (lines[i].textContent === s) return
        lines[i].textContent = s
        lines[i].setAttribute('direction', lang === 'ar' ? 'rtl' : 'ltr')
        fit(lines[i])
      })
    },
  }
}
