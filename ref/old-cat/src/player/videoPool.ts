// 진주 영상용 <video> 3개를 앱 전체에서 같이 쓴다.
// iPhone 저전력 모드에서는 사용자가 터치하기 전에 영상 재생이 막힐 수 있어서,
// 문 열기 터치 때 한 번씩 재생해 두면(bless) 그 뒤로는 자유롭게 재생된다.

import { clipUrl, WALK_CLIP } from '../data/clips'

let pool: HTMLVideoElement[] | null = null
let holder: HTMLDivElement | null = null

/** 영상은 원래 크기로 두고, 1px 상자로 감춘다.
 *  Safari 계열은 영상 요소를 아주 작게 줄이거나 문서 밖에 두면 WebGL에 검은 프레임을 넘긴다 (WebKit에서 확인). */
function box(): HTMLDivElement {
  if (!holder) {
    holder = document.createElement('div')
    holder.setAttribute('aria-hidden', 'true')
    Object.assign(holder.style, { position: 'fixed', left: '0', top: '0', width: '1px', height: '1px', overflow: 'hidden', opacity: '0.01', pointerEvents: 'none' })
    document.body.appendChild(holder)
  }
  return holder
}

function make(): HTMLVideoElement {
  const v = document.createElement('video')
  v.muted = true
  v.defaultMuted = true
  v.playsInline = true
  v.setAttribute('playsinline', '')
  v.setAttribute('webkit-playsinline', '')
  v.setAttribute('muted', '')
  v.preload = 'auto'
  v.crossOrigin = 'anonymous'
  v.style.display = 'block'
  box().appendChild(v)
  return v
}

export function videoPool(): HTMLVideoElement[] {
  if (!pool) pool = [make(), make(), make()]
  return pool
}

/** 터치 이벤트 안에서 불러야 한다 */
export function blessVideos() {
  for (const v of videoPool()) {
    if (!v.src) v.src = clipUrl(WALK_CLIP)
    const p = v.play()
    if (p) p.then(() => v.pause()).catch(() => {})
  }
}
