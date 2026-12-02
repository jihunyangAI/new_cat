// 집 전체 화면의 작은 진주: 시뮬레이션이 알려 주는 위치에 걷기/앉기/잠 그림을 그린다 (new_plan.md 3.2).
// 그림은 한 줄짜리 스프라이트 (public/assets/house/<이름>.webp, 크기 정보는 data/houseSprites.json).

import spritesJson from './data/houseSprites.json'
import { GAIT } from './clips'
import type { Act, Where } from './sim'

type SpriteId = 'walk' | 'run' | 'front' | 'back' | 'sit' | 'loaf' | 'sleep' | 'groom' | 'play' | 'window' | 'eat'

interface SpriteInfo {
  frames: number
  fps: number
  /** 한 장의 크기 (px) */
  w: number
  h: number
  /** 발이 닿는 높이, 몸 가운데, 몸 폭 (한 장 크기 대비 비율) */
  footY: number
  centerX: number
  bodyW: number
}

const SPRITES = spritesJson as Record<SpriteId, SpriteInfo>

const SPRITE_OF: Record<Act, SpriteId> = {
  walk: 'walk',
  run: 'run',
  sit: 'sit',
  loaf: 'loaf',
  sleep: 'sleep',
  groom: 'groom',
  window: 'window',
  play: 'play',
  eat: 'eat',
  drink: 'eat',
  treat: 'eat',
  beg: 'sit',
  pet: 'sit',
  toy: 'play',
  bath: 'sit',
  shake: 'sit',
  wake: 'sit',
}

/** 몸 폭 (집 그림 한 변 대비). 앉은 모습은 앞에서 본 폭이라 걷는 옆모습보다 좁다 */
const BODY: Record<SpriteId, number> = {
  // 걷기와 달리기 그림은 꼬리까지 들어간 폭이다
  walk: 0.07,
  run: 0.078,
  // 앞모습과 뒷모습은 옆모습과 키가 같게
  front: 0.033,
  back: 0.0325,
  sit: 0.034,
  groom: 0.034,
  window: 0.034,
  loaf: 0.048,
  sleep: 0.048,
  play: 0.048,
  eat: 0.048,
}

/** 머리 위 말풍선 (지금 하는 일) */
const BUBBLE: Partial<Record<Act, string>> = { sleep: '💤', window: '🐦', play: '🧶', toy: '🧶', beg: '🍚', pet: '💗', bath: '🛁', wake: '🥱' }

export function createHouseCat(parent: HTMLElement) {
  const el = document.createElement('div')
  el.className = 'house-cat'
  const body = document.createElement('div')
  body.className = 'house-cat-body'
  const bubble = document.createElement('div')
  bubble.className = 'house-cat-bubble'
  el.append(body, bubble)
  parent.append(el)

  // 그림을 미리 받아 둔다 (행동이 바뀔 때 깜빡이지 않게)
  for (const id of Object.keys(SPRITES)) new Image().src = `/assets/house/${id}.webp`

  let cur: SpriteId | null = null
  let curAct: Act | null = null
  /** 잠깐 띄우는 말풍선 (야옹)과 그것이 끝나는 화면 시각 */
  let said = ''
  let saidUntil = 0
  let frame = 0
  let lastFrameAt = 0
  /** 걸음을 이동 속도에 맞추기 위한 지난 위치 */
  let lastAt: { u: number; v: number; ts: number } | null = null
  let pace = 1

  /** 매 프레임 부른다. ts: 화면 시각 (ms), side: 집 그림 한 변 (px) */
  function draw(w: Where, ts: number, side: number) {
    // 계단은 화면 안쪽으로 올라간다 (옆으로 난 윗계단은 옆모습으로 간다): 오를 때는 뒷모습, 내려올 때는 앞모습
    // 뛰어가는 중이어도 계단은 걸어서 오르내린다
    // 높은 자리를 오르내리는 동안에는 제자리에 앉은 모습 (작은 그림에는 뛰는 모습이 없다)
    const id: SpriteId = w.hop ? 'sit' : w.climb !== 0 ? (w.slope !== 0 ? 'walk' : w.climb < 0 ? 'back' : 'front') : SPRITE_OF[w.act]
    const info = SPRITES[id]
    if (cur !== id) {
      cur = id
      frame = 0
      lastFrameAt = ts
      body.style.backgroundImage = `url(/assets/house/${id}.webp)`
    }
    if (curAct !== w.act) {
      curAct = w.act
      el.dataset.act = w.act
    }
    // 걷는 그림은 실제로 옮겨 가는 속도에 맞춰 넘긴다 (빨리 넘기면 제자리걸음, 느리면 미끄러진다)
    if (id === 'walk' || id === 'run') {
      if (lastAt && ts > lastAt.ts) {
        const speed = (Math.hypot(w.u - lastAt.u, w.v - lastAt.v) * 1000) / (ts - lastAt.ts)
        const want = Math.min(1.8, Math.max(0.3, speed / (GAIT[id].perSec * BODY[id])))
        pace += (want - pace) * 0.1
      }
      lastAt = { u: w.u, v: w.v, ts }
    } else {
      lastAt = null
      pace = 1
    }
    el.style.opacity = w.hidden ? '0' : '1'
    if (ts - lastFrameAt > 1000 / (info.fps * pace)) {
      lastFrameAt = ts
      frame = (frame + 1) % info.frames
    }
    // 계단은 화면 안쪽으로 올라간다: 올라갈수록 작아진다. 복도는 깊어서 (stairF 0.43이 복도 끝) 더 작아진다
    const far = w.stair === '2-1' ? 1 - 0.4 * Math.min(1, w.stairF / 0.45) : w.stair === '1-0' ? 1 - 0.74 * Math.min(1, w.stairF / 0.43) : 1
    const width = (BODY[id] * far * side) / info.bodyW
    const height = (width * info.h) / info.w
    body.style.width = `${width}px`
    body.style.height = `${height}px`
    body.style.backgroundSize = `${width * info.frames}px ${height}px`
    body.style.backgroundPosition = `${-frame * width}px 0`
    body.style.transformOrigin = `${info.centerX * 100}% ${info.footY * 100}%`
    body.style.transform = (w.slope ? `rotate(${w.slope}rad) ` : '') + (w.left && id !== 'front' && id !== 'back' ? 'scaleX(-1)' : '')
    el.style.transform = `translate(${w.u * side - info.centerX * width}px, ${w.v * side - info.footY * height}px)`
    el.dataset.room = w.room
    const text = ts < saidUntil ? said : (curAct && BUBBLE[curAct]) || ''
    if (bubble.textContent !== text) bubble.textContent = text
  }

  /** 머리 위에 잠깐 띄운다 */
  function say(text: string, ms: number) {
    said = text
    saidUntil = performance.now() + ms
  }

  return { draw, say }
}
