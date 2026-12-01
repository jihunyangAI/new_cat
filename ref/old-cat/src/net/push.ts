// 아침 알림 켜기/끄기 (M6) + 홈 화면 아이콘 배지
// iPhone은 홈 화면에 추가한 앱에서만 알림을 받을 수 있다 (iOS 16.4+).

import type { Lang } from '../../shared/lang'
import { serverMode } from './api'

export type PushState = 'on' | 'off' | 'unsupported' | 'denied'

function supported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

let reg: Promise<ServiceWorkerRegistration | null> | null = null

export function registerSW(): Promise<ServiceWorkerRegistration | null> {
  if (!reg) {
    reg = 'serviceWorker' in navigator ? navigator.serviceWorker.register('/sw.js').catch(() => null) : Promise.resolve(null)
  }
  return reg
}

export async function pushState(): Promise<PushState> {
  if (!supported() || serverMode() !== 'ok') return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  const r = await registerSW()
  const sub = await r?.pushManager.getSubscription().catch(() => null)
  return sub && Notification.permission === 'granted' ? 'on' : 'off'
}

function keyBytes(b64: string): Uint8Array {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

/** 버튼을 누른 순간(터치 이벤트 안)에 불러야 한다 */
export async function enablePush(lang: Lang): Promise<PushState> {
  if (!supported()) return 'unsupported'
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off'
  const r = await registerSW()
  if (!r) return 'unsupported'
  const kr = await fetch('/api/push/key', { credentials: 'same-origin' })
  const { key } = (await kr.json()) as { key: string | null }
  if (!key) return 'unsupported'
  const sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) as BufferSource })
  await fetch('/api/push/subscribe', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ subscription: sub.toJSON(), lang }),
  })
  return 'on'
}

export async function disablePush(): Promise<PushState> {
  const r = await registerSW()
  const sub = await r?.pushManager.getSubscription()
  if (sub) {
    await fetch('/api/push/subscribe', {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => {})
    await sub.unsubscribe().catch(() => {})
  }
  return 'off'
}

/** 홈 화면 아이콘 배지 (새 일기가 있을 때 1) */
export function setBadge(n: number) {
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> }
  try {
    if (n > 0) void nav.setAppBadge?.(n)?.catch(() => {})
    else void nav.clearAppBadge?.()?.catch(() => {})
  } catch {
    /* 미지원 */
  }
}
