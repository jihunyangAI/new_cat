// 글의 언어 알아보기 (영어·아랍어·한국어). 진주는 샤이카가 쓴 언어로 대답한다.

export type Lang = 'en' | 'ar' | 'ko'

export function detectLang(text: string): Lang {
  const ar = (text.match(/[؀-ۿ]/g) ?? []).length
  const ko = (text.match(/[가-힯㄰-㆏]/g) ?? []).length
  const lat = (text.match(/[A-Za-z]/g) ?? []).length
  if (ar > 0 && ar >= ko && ar >= lat * 0.5) return 'ar'
  if (ko > 0 && ko >= lat * 0.5) return 'ko'
  return 'en'
}
