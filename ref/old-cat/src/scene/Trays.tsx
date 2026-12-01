// 하단 독과 돌봄·놀이 트레이 (doc/screens.md 3.2, 3.4, 3.5)
// 진주가 원하는 것에만 작은 발자국이 살짝 반짝인다. 숫자나 경고는 없다.

import type { Want } from '../../shared/sim/pearl'
import { T } from '../i18n'
import type { StrKey } from '../i18n/strings'

export type CareKind = 'kibble' | 'fish' | 'churu' | 'water' | 'brush' | 'litter'
export type PlayKind = 'wand' | 'laser' | 'mouse' | 'box'
export type Tray = 'care' | 'play' | 'chat' | 'book' | 'shelf' | 'diary' | 'settings' | null

const CARE: { kind: CareKind; icon: string; want?: Want }[] = [
  { kind: 'kibble', icon: '🥣', want: 'food' },
  { kind: 'fish', icon: '🐟' },
  { kind: 'churu', icon: '🍬' },
  { kind: 'water', icon: '💧', want: 'water' },
  { kind: 'brush', icon: '🪮', want: 'brush' },
  { kind: 'litter', icon: '🧺', want: 'litter' },
]

const PLAY: { kind: PlayKind; icon: string }[] = [
  { kind: 'wand', icon: '🪶' },
  { kind: 'laser', icon: '🔴' },
  { kind: 'mouse', icon: '🐭' },
  { kind: 'box', icon: '📦' },
]

const CARE_WANTS: Want[] = ['food', 'water', 'brush', 'litter']

export function Dock({
  want,
  tray,
  onTray,
  todayCount = 0,
  newDiary = false,
}: {
  want: Want | null
  tray: Tray
  onTray: (t: Tray) => void
  todayCount?: number
  newDiary?: boolean
}) {
  return (
    <nav class="dock" data-testid="dock">
      <button
        type="button"
        class={tray === 'care' ? 'on' : ''}
        data-testid="dock-care"
        onClick={() => onTray(tray === 'care' ? null : 'care')}
      >
        <span class="dock-icon">🍽️</span>
        <T k="dock.care" />
        {want && CARE_WANTS.includes(want) && <span class="paw" aria-hidden="true">🐾</span>}
      </button>
      <button
        type="button"
        class={tray === 'play' ? 'on' : ''}
        data-testid="dock-play"
        onClick={() => onTray(tray === 'play' ? null : 'play')}
      >
        <span class="dock-icon">🪶</span>
        <T k="dock.play" />
        {want === 'play' && <span class="paw" aria-hidden="true">🐾</span>}
      </button>
      <button type="button" data-testid="dock-chat" onClick={() => onTray('chat')}>
        <span class="dock-icon">💬</span>
        <T k="dock.talk" />
      </button>
      <button type="button" data-testid="dock-book" onClick={() => onTray('shelf')}>
        <span class="dock-icon">📖</span>
        <T k="dock.books" />
        {(todayCount > 0 || newDiary) && <span class="dot-red" aria-hidden="true" />}
      </button>
    </nav>
  )
}

export function CareTray({ want, treatsLeft, onPick }: { want: Want | null; treatsLeft: number; onPick: (k: CareKind) => void }) {
  return (
    <section class="tray" data-testid="tray-care">
      {CARE.map((c) => {
        const out = (c.kind === 'fish' || c.kind === 'churu') && treatsLeft <= 0
        return (
          <button type="button" key={c.kind} data-testid={`care-${c.kind}`} disabled={out} onClick={() => onPick(c.kind)}>
            <span class="tray-icon">{c.icon}</span>
            <T k={`care.${c.kind}` as StrKey} />
            {c.want && c.want === want && <span class="paw" aria-hidden="true">🐾</span>}
          </button>
        )
      })}
    </section>
  )
}

export function PlayTray({ onPick }: { onPick: (k: PlayKind) => void }) {
  return (
    <section class="tray" data-testid="tray-play">
      {PLAY.map((p) => (
        <button type="button" key={p.kind} data-testid={`play-${p.kind}`} onClick={() => onPick(p.kind)}>
          <span class="tray-icon">{p.icon}</span>
          <T k={`play.${p.kind}` as StrKey} />
        </button>
      ))}
    </section>
  )
}
