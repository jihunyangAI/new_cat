// 앱 화면이 차지하는 상자. 폰에서는 화면 전체, PC·가로로 넓은 화면에서는 가운데 세로 기둥 (style.css #app).
// 좌표 계산은 window 대신 이것을 쓴다 (터치 좌표도 이 상자 기준으로 바꿔서).

export interface Box {
  left: number
  top: number
  width: number
  height: number
}

export function appBox(): Box {
  const el = document.getElementById('app')
  if (!el) return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }
  const r = el.getBoundingClientRect()
  return { left: r.left, top: r.top, width: r.width, height: r.height }
}
