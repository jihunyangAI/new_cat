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
  'care.food': { ko: '밥', en: 'Food', ar: 'أكل' },
  'care.water': { ko: '물', en: 'Water', ar: 'ماي' },
  'care.treat': { ko: '간식', en: 'Treat', ar: 'تشورو' },
  'care.play': { ko: '놀기', en: 'Play', ar: 'لعب' },
  'care.brush': { ko: '빗질', en: 'Brush', ar: 'مشط' },
  'care.bath': { ko: '목욕', en: 'Bath', ar: 'حمّام' },
  'hint.bathSoap': { ko: '문질러서 거품을 내 줘', en: 'Rub Pearl to make foam', ar: 'افركي لؤلؤة بالصابون' },
  'hint.bathRinse': { ko: '이제 물로 헹궈 줘', en: 'Now rinse her with water', ar: 'الحين غسليها بالماي' },
  'toast.bathDone': { ko: '다 됐다! 뽀송뽀송 ✨', en: 'All done! Squeaky clean ✨', ar: 'خلصنا! نظيفة ✨' },
  'care.run': { ko: '운동', en: 'Exercise', ar: 'رياضة' },
  'toast.run': { ko: '진주야, 달려! 🐾', en: 'Run, Pearl, run! 🐾', ar: 'اركضي يا لؤلؤة! 🐾' },
  'care.picnic': { ko: '소풍', en: 'Picnic', ar: 'كشتة' },
  'picnic.home': { ko: '집으로 돌아가기', en: 'Go home', ar: 'نرجع البيت' },
  'toast.picnic': { ko: '소풍 왔다! 🦋', en: 'Picnic time! 🦋', ar: 'طلعنا كشتة! 🦋' },
  'toast.home': { ko: '집에 왔다. 즐거웠어! 💗', en: 'Home again. That was fun! 💗', ar: 'وصلنا البيت. وناسة! 💗' },
  'care.done': { ko: '그만하기', en: 'Done', ar: 'خلاص' },
  'toy.feather': { ko: '깃털', en: 'Feather', ar: 'ريشة' },
  'toy.laser': { ko: '레이저', en: 'Laser', ar: 'ليزر' },
  'toy.ball': { ko: '공', en: 'Ball', ar: 'كورة' },
  'need.food': { ko: '배부름', en: 'Tummy', ar: 'الشبع' },
  'need.energy': { ko: '기운', en: 'Energy', ar: 'النشاط' },
  'need.fun': { ko: '즐거움', en: 'Fun', ar: 'الوناسة' },
  'need.clean': { ko: '깨끗함', en: 'Clean', ar: 'النظافة' },
  'toast.bowlFood': { ko: '밥그릇을 채웠어', en: 'Food bowl filled', ar: 'عبّيت صحن الأكل' },
  'toast.bowlWater': { ko: '물그릇을 채웠어', en: 'Water bowl filled', ar: 'عبّيت صحن الماي' },
  'toast.sleeping': { ko: '진주는 자는 중… 💤', en: 'Pearl is sleeping… 💤', ar: 'لؤلؤة نايمة… 💤' },
  'toast.woke': { ko: '진주가 깼어 🥱', en: 'Pearl woke up 🥱', ar: 'لؤلؤة قعدت من النوم 🥱' },
  'hint.wake': { ko: '진주는 자는 중… 💤 계속 쓰다듬으면 깨어나', en: 'Pearl is sleeping… 💤 Keep petting to wake her', ar: 'لؤلؤة نايمة… 💤 كملي تمسحين عليها عشان تقعد' },
  'toast.tired': { ko: '진주가 너무 피곤해서 못 놀아', en: 'Pearl is too tired to play', ar: 'لؤلؤة تعبانة، ما تبي تلعب' },
  'toast.notHere': { ko: '진주가 이 방에 없어', en: 'Pearl is not in this room', ar: 'لؤلؤة مو في هالغرفة' },
  'hint.brush': { ko: '진주를 살살 빗어 줘', en: 'Brush Pearl gently', ar: 'مشطي لؤلؤة بشويش' },
  'hint.toy': { ko: '움직여서 놀아 줘', en: 'Move it around to play', ar: 'حركيها عشان تلعب' },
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
export const DEFAULT_LANG: Lang = 'ar'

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
    // 저장소를 못 쓰는 브라우저: 기본 언어로
  }
  // 기본은 바레인 아랍어 (2026-12-04 사용자 요청). 설정에서 고른 언어가 있으면 그 언어
  return DEFAULT_LANG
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
