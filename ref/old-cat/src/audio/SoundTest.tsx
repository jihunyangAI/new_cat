// 소리 듣기 화면 (개발자 확인용): 주소 끝에 ?sounds
// 소리마다 변형을 하나씩 눌러 들어 보고, 어색한 것을 골라낸다.

import { useState } from 'preact/hooks'
import { play, SOUNDS, unlockAudio } from './sound'

const LABEL: Record<string, string> = {
  'meow-greet': '인사 야옹 (V1)',
  'meow-answer': '대답 야옹 (V5)',
  'meow-beg': '조르기 야옹 (V3)',
  trill: '트릴 브르릉 (V2)',
  grumble: '투덜 야옹 (V6)',
  chatter: '채터링 (V10)',
  hiss: '하악 (V11)',
  purr: '골골송 (V8)',
  yawn: '하품 (B1)',
  sneeze: '재채기 (B2)',
  sniff: '킁킁 (B4)',
  eat: '사료 먹기 (B5)',
  drink: '물 마시기 (B7)',
  groom: '그루밍 (B8)',
  'step-wood': '발소리 원목 (B10)',
  'step-marble': '발소리 대리석 (B10)',
  scratcher: '스크래처 (A1)',
  'drop-small': '작은 물건 떨어짐 (A4)',
  'kibble-pour': '사료 붓기 (P1)',
  'wand-swish': '낚싯대 휙 (P3)',
  'amb-ac': '에어컨 (E1)',
  'amb-birds': '새소리 (E3)',
  'amb-night': '밤의 고요 (E10)',
  plane: '비행기 (E4)',
}

export function SoundTest() {
  const [last, setLast] = useState('')
  return (
    <main class="sound-test">
      <h1>Pearl · 소리 듣기</h1>
      <p>iPhone 무음 스위치를 끄고 들어 주세요. 어색한 소리는 이름과 번호를 알려 주시면 빼거나 바꿀게요.</p>
      {Object.entries(SOUNDS).map(([id, def]) => (
        <section key={id}>
          <h2>{LABEL[id] ?? id}</h2>
          <div class="sound-row">
            {def.files.map((f, i) => {
              const key = `${id}-${i + 1}`
              const src = (f as unknown as { license?: string }).license ?? ''
              return (
                <button
                  type="button"
                  key={key}
                  class={last === key ? 'on' : ''}
                  onClick={() => {
                    unlockAudio()
                    setLast(key)
                    void play(id, { variant: i, rate: 1, volume: 1 })
                  }}
                >
                  {i + 1}
                  <small>
                    {f.duration.toFixed(1)}s · {src.startsWith('generated') ? 'AI' : '녹음'}
                  </small>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </main>
  )
}
