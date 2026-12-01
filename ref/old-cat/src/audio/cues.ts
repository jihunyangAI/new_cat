// 클립에 맞춰 나는 소리 (클립 시작부터 몇 초 뒤에 어떤 소리) + 시간대별 집 안 소리

import type { LightSlot } from '../../shared/time'
import type { RoomId } from '../../shared/sim/rooms'
import { Loop, play } from './sound'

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
  'a073-hiss': [{ at: 1.0, id: 'hiss', vol: 0.6 }],
  'a049-push-off': [{ at: 3.0, id: 'drop-small', vol: 0.7 }],
  // M8: 새 동작 (시각은 클립 움직임이 큰 순간)
  'a050-cup-tap': [
    { at: 1.0, id: 'glass-clink', vol: 0.5 },
    { at: 2.5, id: 'glass-clink', vol: 0.45 },
  ],
  'a055-jump-fail': [
    { at: 1.2, id: 'land-thump', vol: 0.6 },
    { at: 1.6, id: 'grumble', vol: 0.45 },
  ],
  'a036-jump-catch': [{ at: 2.2, id: 'land-thump', vol: 0.5 }],
  'a079-perfume-pat': [{ at: 0.6, id: 'drop-small', vol: 0.55 }],
  'a078-perfume-sniff': [
    { at: 0.8, id: 'sniff', vol: 0.5 },
    { at: 3.4, id: 'sneeze', vol: 0.5 },
  ],
  'a044-box': [{ at: 0.5, id: 'box-hop', vol: 0.6 }],
  'a083-shopping-bag': [{ at: 2.3, id: 'paper-rustle', vol: 0.55 }],
  'a084-bag-peek': [{ at: 0.4, id: 'paper-rustle', vol: 0.35 }],
  'a046-paper-bag': [{ at: 0.6, id: 'paper-rustle', vol: 0.55 }],
  'a039-ball-dribble': [
    { at: 2.0, id: 'bell-ball', vol: 0.5 },
    { at: 3.5, id: 'bell-ball', vol: 0.45 },
  ],
  'a089-bean-rustle': [{ at: 1.1, id: 'bean-rustle', vol: 0.5 }],
  'a090-mug-sniff': [{ at: 1.0, id: 'sniff', vol: 0.45 }],
  'a067-sniff-screen': [{ at: 0.8, id: 'sniff', vol: 0.6 }],
  'a052-sofa-scratch-freeze': [{ at: 0.4, id: 'scratcher', vol: 0.3 }],
  'a061-body-rub': [{ at: 0.5, id: 'purr', vol: 0.4 }],
  'a060-head-bump': [{ at: 0.6, id: 'trill', vol: 0.5 }],
}

/** 바닥 재질별 발소리 */
const FLOOR_STEP: Record<RoomId, string> = {
  r1: 'step-wood',
  r2: 'step-marble',
  r3: 'step-wood',
  r4: 'step-marble',
  r5: 'step-marble',
  r6: 'step-marble',
  r7: 'step-marble',
  r8: 'step-marble',
  r9: 'step-marble',
}

export class ClipSounds {
  private timers: number[] = []
  private steps: Loop | null = null

  /** 새 클립이 화면에 나타났을 때 */
  onClip(clip: string, kind: 'clip' | 'walk', duration: number, room: RoomId, pan: number) {
    this.clear()
    if (kind === 'walk') {
      this.steps = new Loop(FLOOR_STEP[room])
      void this.steps.setVolume(0.3)
      const s = this.steps
      this.timers.push(window.setTimeout(() => s.stop(), Math.max(300, duration * 1000 - 200)))
      return
    }
    for (const c of CLIP_CUES[clip] ?? []) {
      this.timers.push(window.setTimeout(() => void play(c.id, { volume: c.vol ?? 0.7, pan }), c.at * 1000))
    }
  }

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

export class Ambience {
  private ac = new Loop('amb-ac')
  private birds = new Loop('amb-birds')
  private night = new Loop('amb-night')
  private rain = new Loop('amb-rain')
  private wind = new Loop('amb-wind')
  // M8: 방마다 다른 집 안 소리
  private coffee = new Loop('amb-coffee')
  private sisters = new Loop('amb-sisters')
  private roof = new Loop('amb-roof')
  private clock = new Loop('amb-clock')
  private planeTimer = 0
  private slot: LightSlot = 'day'
  private room: RoomId = 'r1'

  /** 옥상은 바깥: 에어컨 소리 없이 새소리·밤 소리가 더 크다 (M8) */
  setRoom(room: RoomId) {
    this.room = room
    this.setSlot(this.slot)
  }

  /** 날씨 (M6): 비 오는 날 빗소리, 모래바람 부는 날 바람 소리 */
  setWeather(sky: string | null) {
    void this.rain.setVolume(sky === 'rain' ? 0.35 : 0)
    void this.wind.setVolume(sky === 'sandstorm' ? 0.3 : 0)
  }

  setSlot(slot: LightSlot) {
    this.slot = slot
    const a = AMBIENCE[slot]
    const out = this.room === 'r9'
    void this.ac.setVolume(out ? 0 : a.ac)
    void this.birds.setVolume(out && a.birds ? Math.min(0.6, a.birds * 2 + 0.05) : a.birds)
    void this.night.setVolume(out ? a.night * 1.6 : a.night)
    const r = this.room
    // 아침 부엌: 드립커피 / 저녁 2층 복도: 언니들 방 / 옥상: 바람·빨래·먼 동네 / 거실: 벽시계
    void this.coffee.setVolume(r === 'r4' && slot === 'morning' ? 0.16 : 0)
    void this.sisters.setVolume(r === 'r6' && (slot === 'sunset' || slot === 'night') ? 0.12 : 0)
    void this.roof.setVolume(out ? (slot === 'late' || slot === 'night' ? 0.12 : 0.28) : 0)
    void this.clock.setVolume(r === 'r2' ? (slot === 'late' ? 0.09 : 0.05) : 0)
    if (!this.planeTimer) this.schedulePlane()
  }

  /** 무하라크에는 공항이 있어서 가끔 비행기가 지나간다 (늦은 밤 빼고) */
  private schedulePlane() {
    const wait = (6 + Math.random() * 10) * 60_000
    this.planeTimer = window.setTimeout(() => {
      if (this.slot !== 'late') void play('plane', { volume: this.room === 'r9' ? 0.45 : 0.22, pan: Math.random() - 0.5 })
      this.schedulePlane()
    }, wait)
  }

  stop() {
    this.ac.stop()
    this.birds.stop()
    this.night.stop()
    this.rain.stop()
    this.wind.stop()
    this.coffee.stop()
    this.sisters.stop()
    this.roof.stop()
    this.clock.stop()
    clearTimeout(this.planeTimer)
    this.planeTimer = 0
  }
}
