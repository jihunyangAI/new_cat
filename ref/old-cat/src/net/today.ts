// 날씨·일기 (M6)

import type { Lang } from '../../shared/lang'
import { serverMode } from './api'

export type Sky = 'clear' | 'cloudy' | 'rain' | 'sandstorm' | 'fog'

export interface DayWeather {
  date: string
  sky: Sky
  max: number
  min: number
  humidity: number
  gustMax: number
  uv: number
  dustMax: number
  hot: boolean
  cool: boolean
  humid: boolean
  windy: boolean
  shamal: boolean
  uvHigh: boolean
}

export interface Today {
  weather: { current: { temp: number; humidity: number; sky: Sky; isDay: boolean }; today: DayWeather | null; tomorrow: DayWeather | null } | null
  forecast: string | null
  latestDiary: string | null
  season?: import('../../shared/season').SeasonId | null
}

export interface Diary {
  day: string
  en: string
  ar: string
  ko: string
  weather: DayWeather | null
  prev: string | null
  next: string | null
}

async function get<T>(path: string, ms = 15_000): Promise<T | null> {
  if (serverMode() !== 'ok') return null
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  try {
    const r = await fetch(path, { credentials: 'same-origin', signal: ctrl.signal })
    return r.ok ? ((await r.json()) as T) : null
  } catch {
    return null
  } finally {
    clearTimeout(t)
  }
}

export function fetchToday(lang: Lang, forecast = true) {
  return get<Today>(`/api/today?lang=${lang}${forecast ? '' : '&forecast=0'}`)
}

export async function diaryDays(): Promise<string[]> {
  return (await get<{ days: string[] }>('/api/diaries'))?.days ?? []
}

export async function diaryOf(day: string): Promise<Diary | null> {
  if (serverMode() !== 'ok') return null
  try {
    const r = await fetch(`/api/diaries/${day}`, { credentials: 'same-origin' })
    if (r.status === 404) return null
    return r.ok ? ((await r.json()) as Diary) : null
  } catch {
    return null
  }
}

export const SKY_ICON: Record<Sky, string> = { clear: '☀️', cloudy: '⛅', rain: '🌧️', sandstorm: '🌪️', fog: '🌫️' }
