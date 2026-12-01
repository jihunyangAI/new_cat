// 화면 글자: 한국어 / 아랍어 / 영어 (new_plan.md 5.3).
// 문구 하나에 세 언어를 나란히 적는다. 아랍어는 오른쪽에서 왼쪽으로 쓴다.

export type Lang = 'ko' | 'ar' | 'en'

export const LANGS: { id: Lang; label: string }[] = [
  { id: 'ko', label: '한국어' },
  { id: 'ar', label: 'العربية' },
  { id: 'en', label: 'English' },
]

export const STRINGS = {
  'cat.name': { ko: '진주', en: 'Pearl', ar: 'لؤلؤة' },
  'room.follow': { ko: '진주에게 가기', en: 'Go to Pearl', ar: 'روحي عند لؤلؤة' },
  'settings.open': { ko: '설정', en: 'Settings', ar: 'الإعدادات' },
  'settings.language': { ko: '언어', en: 'Language', ar: 'اللغة' },
  'settings.sound': { ko: '소리', en: 'Sound', ar: 'الصوت' },
  'settings.soundOn': { ko: '켜짐', en: 'On', ar: 'شغّال' },
  'settings.soundOff': { ko: '꺼짐', en: 'Off', ar: 'مطفي' },
  'settings.credits': { ko: '소리 출처', en: 'Sound credits', ar: 'مصادر الأصوات' },
  'settings.close': { ko: '닫기', en: 'Close', ar: 'إغلاق' },
  'clock.bahrain': { ko: '바레인 시각', en: 'Bahrain time', ar: 'توقيت البحرين' },
  'slot.morning': { ko: '아침', en: 'Morning', ar: 'الصبح' },
  'slot.day': { ko: '낮', en: 'Daytime', ar: 'الظهر' },
  'slot.sunset': { ko: '해질녘', en: 'Sunset', ar: 'المغرب' },
  'slot.night': { ko: '저녁', en: 'Evening', ar: 'الليل' },
  'slot.late': { ko: '밤', en: 'Late night', ar: 'آخر الليل' },
} satisfies Record<string, Record<Lang, string>>

export type StringKey = keyof typeof STRINGS

const STORE_KEY = 'pearl.lang'

function isLang(v: unknown): v is Lang {
  return v === 'ko' || v === 'ar' || v === 'en'
}

/** 기기 언어에서 고른다: 아랍어 기기면 아랍어, 한국어 기기면 한국어, 그 밖에는 영어 */
export function pickLang(deviceLangs: readonly string[]): Lang {
  for (const l of deviceLangs) {
    const two = l.toLowerCase().slice(0, 2)
    if (isLang(two)) return two
  }
  return 'en'
}

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORE_KEY)
    if (isLang(saved)) return saved
  } catch {
    // 저장소를 못 쓰는 브라우저: 기기 언어로
  }
  return pickLang(typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language])
}

let lang: Lang = initialLang()
const listeners = new Set<() => void>()

export function getLang(): Lang {
  return lang
}

export function setLang(next: Lang) {
  if (next === lang) return
  lang = next
  try {
    localStorage.setItem(STORE_KEY, next)
  } catch {
    // 저장 실패는 무시 (이번 실행 동안만 유지)
  }
  listeners.forEach((fn) => fn())
}

/** 언어가 바뀔 때 부른다. 등록 즉시 한 번 부른다 */
export function onLang(fn: () => void) {
  listeners.add(fn)
  fn()
}

export function t(key: StringKey): string {
  return STRINGS[key][lang]
}

export function dirOf(l: Lang): 'rtl' | 'ltr' {
  return l === 'ar' ? 'rtl' : 'ltr'
}
