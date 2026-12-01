// 소리 엔진 (doc/sounds.md). Web Audio로 짧은 효과음과 반복 배경음을 재생한다.
// - iPhone은 사용자가 터치하기 전에는 소리를 못 낸다 → 문 열기 터치에서 unlockAudio()
// - iPhone 무음 스위치를 켜면 소리가 나지 않는다 (진주는 화면만으로도 알 수 있게 만든다)
// - 같은 소리는 변형 중 하나를 무작위로, 바로 전과 다른 것으로 고른다

import soundsJson from '../data/sounds.json'
import { asset } from '../net/asset'

interface SoundFile {
  file: string
  duration: number
}
interface SoundDef {
  kind: 'voice' | 'sfx' | 'loop'
  files: SoundFile[]
}

export const SOUNDS = soundsJson as unknown as Record<string, SoundDef>
export type SoundId = keyof typeof soundsJson

let ctx: AudioContext | null = null
let master: GainNode | null = null
/** 효과음(진주 소리)과 배경음(집 안 소리) 크기. 설정 화면에서 바꾼다 */
let fxBus: GainNode | null = null
let homeBus: GainNode | null = null
const VOL_KEY = 'pearl.vol'

export function getVolumes(): { pearl: number; home: number } {
  try {
    const v = JSON.parse(localStorage.getItem(VOL_KEY) ?? '{}') as { pearl?: number; home?: number }
    return { pearl: v.pearl ?? 1, home: v.home ?? 1 }
  } catch {
    return { pearl: 1, home: 1 }
  }
}

export function setVolumes(v: { pearl: number; home: number }) {
  localStorage.setItem(VOL_KEY, JSON.stringify(v))
  if (ctx && fxBus && homeBus) {
    fxBus.gain.setTargetAtTime(v.pearl, ctx.currentTime, 0.05)
    homeBus.gain.setTargetAtTime(v.home, ctx.currentTime, 0.05)
  }
}
const buffers = new Map<string, Promise<AudioBuffer | null>>()
const lastPick = new Map<string, number>()
let muted = false

function ac(): AudioContext | null {
  if (!ctx) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!C) return null
    ctx = new C()
    master = ctx.createGain()
    master.gain.value = 1
    master.connect(ctx.destination)
    const v = getVolumes()
    fxBus = ctx.createGain()
    fxBus.gain.value = v.pearl
    fxBus.connect(master)
    homeBus = ctx.createGain()
    homeBus.gain.value = v.home
    homeBus.connect(master)
  }
  return ctx
}

/** 터치 이벤트 안에서 부른다 */
export function unlockAudio() {
  const c = ac()
  if (!c) return
  if (c.state !== 'running') c.resume().catch(() => {})
  // iOS: 무음 버퍼를 한 번 재생해야 완전히 열린다
  const b = c.createBuffer(1, 1, 22050)
  const s = c.createBufferSource()
  s.buffer = b
  s.connect(c.destination)
  s.start(0)
}

export function setMuted(m: boolean) {
  muted = m
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.1)
}

/** 앱이 뒤로 가면 소리를 멈추고, 돌아오면 다시 */
export function suspendAudio(s: boolean) {
  if (!ctx) return
  if (s) ctx.suspend().catch(() => {})
  else if (!muted) ctx.resume().catch(() => {})
}

function load(file: string): Promise<AudioBuffer | null> {
  let p = buffers.get(file)
  if (!p) {
    const c = ac()
    if (!c) return Promise.resolve(null)
    p = fetch(asset(`/assets/sounds/${file}`))
      .then((r) => r.arrayBuffer())
      .then(
        (a) =>
          new Promise<AudioBuffer>((res, rej) => {
            // 오래된 Safari는 콜백 방식만 지원
            const ret = c.decodeAudioData(a, res, rej)
            if (ret && typeof ret.then === 'function') ret.then(res, rej)
          }),
      )
      .catch(() => null)
    buffers.set(file, p)
  }
  return p
}

function pick(id: string): SoundFile | null {
  const def = SOUNDS[id]
  if (!def || !def.files.length) return null
  const n = def.files.length
  let i = Math.floor(Math.random() * n)
  if (n > 1 && i === lastPick.get(id)) i = (i + 1) % n
  lastPick.set(id, i)
  return def.files[i]
}

/** 미리 받아 두기 */
export function preload(ids: string[]) {
  for (const id of ids) for (const f of SOUNDS[id]?.files ?? []) load(f.file)
}

export interface PlayOpts {
  volume?: number
  /** -1(왼쪽) ~ 1(오른쪽) */
  pan?: number
  /** 재생 속도 (1 = 그대로). 살짝 바꾸면 같은 소리도 덜 반복적으로 들린다 */
  rate?: number
  /** 특정 변형 (테스트 화면용) */
  variant?: number
}

export async function play(id: string, o: PlayOpts = {}): Promise<void> {
  const c = ac()
  if (!c || c.state === 'closed') return
  const def = SOUNDS[id]
  const f = o.variant != null ? def?.files[o.variant] : pick(id)
  if (!f) return
  const buf = await load(f.file)
  if (!buf || !master) return
  const src = c.createBufferSource()
  src.buffer = buf
  src.playbackRate.value = o.rate ?? 0.96 + Math.random() * 0.08
  const g = c.createGain()
  g.gain.value = o.volume ?? 1
  let node: AudioNode = g
  if (o.pan && c.createStereoPanner) {
    const p = c.createStereoPanner()
    p.pan.value = Math.max(-1, Math.min(1, o.pan))
    g.connect(p)
    node = p
  }
  src.connect(g)
  node.connect(fxBus ?? master)
  src.start()
}

/** 반복 배경음 (에어컨, 새소리 …). 부드럽게 커지고 작아진다 */
export class Loop {
  private src: AudioBufferSourceNode | null = null
  private gain: GainNode | null = null
  private target = 0
  private starting = false

  constructor(private id: string) {}

  async setVolume(v: number) {
    this.target = v
    const c = ac()
    if (!c || !master) return
    if (v > 0 && !this.src && !this.starting) {
      this.starting = true
      const f = pick(this.id)
      const buf = f ? await load(f.file) : null
      this.starting = false
      if (!buf || this.src) return
      const s = c.createBufferSource()
      s.buffer = buf
      s.loop = true
      const g = c.createGain()
      g.gain.value = 0
      s.connect(g)
      g.connect(homeBus ?? master)
      // 같은 위치에서 시작하지 않게
      s.start(0, Math.random() * buf.duration)
      this.src = s
      this.gain = g
    }
    if (this.gain) this.gain.gain.setTargetAtTime(this.target, c.currentTime, 0.6)
    if (this.target === 0 && this.src) {
      const s = this.src
      this.src = null
      this.gain = null
      setTimeout(() => {
        try {
          s.stop()
        } catch {
          /* 이미 멈춤 */
        }
      }, 2500)
    }
  }

  stop() {
    void this.setVolume(0)
  }
}
