// 클립에 맞춰 나는 소리 (클립 시작부터 몇 초 뒤에 어떤 소리) + 시간대별 집 안 소리 (new_plan.md M3)

import type { RoomId } from './rooms'
import { Loop, play } from './sound'
import type { LightSlot } from './time'

interface Cue {
  at: number
  id: string
  vol?: number
}

/** 클립 id → 소리. 시각은 클립을 보고 맞춘 대략값 */
export const CLIP_CUES: Record<string, Cue[]> = {
  'a027-eat': [
    { at: 0.2, id: 'eat', vol: 0.8 },
    { at: 2.4, id: 'eat', vol: 0.7 },
  ],
  'a015-drink': [
    { at: 0.6, id: 'drink', vol: 0.7 },
    { at: 2.8, id: 'drink', vol: 0.6 },
  ],
  'a004-face-wash': [{ at: 0.8, id: 'groom', vol: 0.45 }],
  'a005-cello-groom': [
    { at: 0.5, id: 'groom', vol: 0.45 },
    { at: 2.8, id: 'groom', vol: 0.4 },
  ],
  'a028-lick-lips': [{ at: 1.0, id: 'groom', vol: 0.35 }],
  'a001-yawn': [{ at: 1.5, id: 'yawn', vol: 0.6 }],
  'a051-scratcher': [
    { at: 0.2, id: 'scratcher', vol: 0.7 },
    { at: 2.4, id: 'scratcher', vol: 0.6 },
  ],
  'a092-plane-watch': [{ at: 0, id: 'plane', vol: 0.45 }],
  'a093-plane-ear': [{ at: 0, id: 'plane', vol: 0.3 }],
  'a076-chatter': [{ at: 0.8, id: 'chatter', vol: 0.6 }],
  'a029-meow-food': [
    { at: 0.8, id: 'meow-beg', vol: 0.8 },
    { at: 3.0, id: 'meow-beg', vol: 0.7 },
  ],
  'a080-sneeze': [{ at: 2.0, id: 'sneeze', vol: 0.7 }],
  'a050-cup-tap': [
    { at: 1.0, id: 'glass-clink', vol: 0.5 },
    { at: 2.5, id: 'glass-clink', vol: 0.45 },
  ],
  'a036-jump-catch': [{ at: 2.2, id: 'land-thump', vol: 0.5 }],
  'a044-box': [{ at: 0.5, id: 'box-hop', vol: 0.6 }],
  'a046-paper-bag': [{ at: 0.6, id: 'paper-rustle', vol: 0.55 }],
  'a039-ball-dribble': [
    { at: 2.0, id: 'bell-ball', vol: 0.5 },
    { at: 3.5, id: 'bell-ball', vol: 0.45 },
  ],
  'a089-bean-rustle': [{ at: 1.1, id: 'bean-rustle', vol: 0.5 }],
  'a061-body-rub': [{ at: 0.5, id: 'purr', vol: 0.4 }],
  'a060-head-bump': [{ at: 0.6, id: 'trill', vol: 0.5 }],
  'a063-purr-pet': [{ at: 0.2, id: 'purr', vol: 0.6 }],
  'a062-knead': [{ at: 0.4, id: 'purr', vol: 0.45 }],
  'a101-sniff-grass': [{ at: 1.4, id: 'sniff', vol: 0.5 }],
  'a032-churu': [{ at: 0.6, id: 'eat', vol: 0.5 }],
}

/** 바닥 재질별 발소리: 2층 방은 원목, 나머지는 대리석 */
const FLOOR_STEP: Partial<Record<RoomId, string>> = {
  r1: 'step-wood',
  r2: 'step-marble',
  r3: 'step-wood',
  r4: 'step-marble',
  r5: 'step-marble',
  r6: 'step-marble',
  r7: 'step-marble',
  r8: 'step-marble',
  r9: 'step-marble',
  r10: 'step-marble',
}

/** 방 화면에 나온 클립의 소리 */
export class ClipSounds {
  private timers: number[] = []
  private steps: Loop | null = null

  /** 새 클립이 화면에 나타났을 때. pan: 화면에서의 좌우 위치 (-1 ~ 1) */
  onClip(clip: string, kind: 'still' | 'walk' | 'run', room: RoomId, pan: number) {
    this.clear()
    if (kind !== 'still') {
      // 풀밭에서는 발소리가 나지 않는다
      const step = FLOOR_STEP[room]
      if (!step) return
      this.steps = new Loop(step)
      void this.steps.setVolume(kind === 'run' ? 0.4 : 0.3)
      return
    }
    for (const c of CLIP_CUES[clip] ?? []) {
      this.timers.push(window.setTimeout(() => void play(c.id, { volume: c.vol ?? 0.7, pan }), c.at * 1000))
    }
  }

  /** 진주가 화면에서 사라졌거나 다른 방을 볼 때 */
  clear() {
    for (const t of this.timers) clearTimeout(t)
    this.timers = []
    this.steps?.stop()
    this.steps = null
  }
}

/** 시간대별 집 안 소리 크기 */
const AMBIENCE: Record<LightSlot, { ac: number; birds: number; night: number }> = {
  morning: { ac: 0.06, birds: 0.35, night: 0 },
  day: { ac: 0.16, birds: 0.15, night: 0 },
  sunset: { ac: 0.12, birds: 0.05, night: 0 },
  night: { ac: 0.1, birds: 0, night: 0.12 },
  late: { ac: 0.05, birds: 0, night: 0.3 },
}

/** 보고 있는 방과 바레인 시각에 맞는 집 안 소리 */
export class Ambience {
  private ac = new Loop('amb-ac')
  private birds = new Loop('amb-birds')
  private night = new Loop('amb-night')
  private coffee = new Loop('amb-coffee')
  private roof = new Loop('amb-roof')
  private clock = new Loop('amb-clock')
  private planeTimer = 0
  private slot: LightSlot = 'day'
  private room: RoomId = 'r1'

  set(room: RoomId, slot: LightSlot) {
    this.room = room
    this.slot = slot
    const a = AMBIENCE[slot]
    // 옥상은 바깥: 에어컨 소리 없이 새소리와 밤 소리가 더 크다
    const out = room === 'r9' || room === 'r11'
    void this.ac.setVolume(out ? 0 : a.ac)
    void this.birds.setVolume(out && a.birds ? Math.min(0.6, a.birds * 2 + 0.05) : a.birds)
    void this.night.setVolume(out ? a.night * 1.6 : a.night)
    // 아침 부엌: 드립커피 / 옥상: 바람과 먼 동네 / 거실: 벽시계
    void this.coffee.setVolume(room === 'r4' && slot === 'morning' ? 0.16 : 0)
    void this.roof.setVolume(out ? (slot === 'late' || slot === 'night' ? 0.12 : 0.28) : 0)
    void this.clock.setVolume(room === 'r2' ? (slot === 'late' ? 0.09 : 0.05) : 0)
    if (!this.planeTimer) this.schedulePlane()
  }

  /** 집 근처에 공항이 있어서 가끔 비행기가 지나간다 (늦은 밤 빼고) */
  private schedulePlane() {
    const wait = (6 + Math.random() * 10) * 60_000
    this.planeTimer = window.setTimeout(() => {
      if (this.slot !== 'late') void play('plane', { volume: this.room === 'r9' ? 0.45 : 0.22, pan: Math.random() - 0.5 })
      this.schedulePlane()
    }, wait)
  }
}
