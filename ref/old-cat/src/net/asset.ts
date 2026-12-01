// 진주 파일(영상·배경·소리·손 이미지) 주소.
// 서버는 로그인 쿠키로 파일을 지키는데, 일부 Safari는 <video>가 파일을 받을 때 쿠키를 안 보낸다.
// 그래서 파일 전용 열쇠(mt)를 주소에 붙인다. 이 열쇠로는 파일만 받을 수 있고 API는 못 쓴다.

let mediaToken = ''

export function setMediaToken(t: string) {
  mediaToken = t
  try {
    localStorage.setItem('pearl.mt', t)
  } catch {
    /* 무시 */
  }
}

try {
  mediaToken = localStorage.getItem('pearl.mt') ?? ''
} catch {
  mediaToken = ''
}

export function asset(path: string): string {
  return mediaToken ? `${path}?mt=${encodeURIComponent(mediaToken)}` : path
}
