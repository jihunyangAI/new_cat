// 시즌 연출 (doc/plan.md 9, roadmap M9): 바레인 국경일, 라마단, 이드, 샤이카의 특별한 날
// - 긍정적인 분위기로만. 종교적인 물건(초승달, 랜턴 등)은 그리지 않고 인사말과 집 분위기만 바꾼다.
// - 라마단·이드 날짜는 달을 보고 정해져서 하루쯤 다를 수 있다 (바레인 발표 기준으로 매년 확인).

import type { Lang } from './lang'

export type SeasonId = 'national' | 'ramadan' | 'eid_fitr' | 'eid_adha' | 'birthday' | 'special'

/** [시작, 끝] (바레인 날짜, 끝 포함) */
const RANGES: { id: SeasonId; from: string; to: string }[] = [
  { id: 'ramadan', from: '2027-02-08', to: '2027-03-09' },
  { id: 'eid_fitr', from: '2027-03-10', to: '2027-03-12' },
  { id: 'eid_adha', from: '2027-05-16', to: '2027-05-19' },
  { id: 'ramadan', from: '2028-01-28', to: '2028-02-26' },
  { id: 'eid_fitr', from: '2028-02-27', to: '2028-02-29' },
  { id: 'eid_adha', from: '2028-05-05', to: '2028-05-08' },
]

export interface SpecialDay {
  /** MM-DD (매년) */
  md: string
  kind: 'birthday' | 'special'
  /** 진주가 할 말 (언어별, 없으면 기본 인사) */
  say?: Partial<Record<Lang, string>>
}

export function seasonOf(day: string, specials: SpecialDay[] = []): SeasonId | null {
  const md = day.slice(5)
  const sp = specials.find((s) => s.md === md)
  if (sp) return sp.kind
  // 바레인 국경일 12월 16~17일
  if (md === '12-16' || md === '12-17') return 'national'
  return RANGES.find((r) => day >= r.from && day <= r.to)?.id ?? null
}

export const SEASON_LINE: Record<SeasonId, Record<Lang, string>> = {
  national: {
    en: 'Happy National Day! The whole street is red and white. I’m wearing my red collar… in my heart.',
    ar: 'عيد وطني سعيد! الفريج كله أحمر وأبيض. وأنا لابسة طوقي الأحمر… في قلبي.',
    ko: '바레인 국경일 축하해! 동네가 온통 빨강 하양이야. 나도 빨간 목걸이 했어… 마음속으로.',
  },
  ramadan: {
    en: 'Ramadan Kareem! The house stays awake late now. So do I.',
    ar: 'رمضان كريم! البيت يسهر للحين. وأنا بعد.',
    ko: '라마단 카림! 요즘은 집이 밤늦게까지 깨어 있어. 나도.',
  },
  eid_fitr: {
    en: 'Eid Mubarak! New clothes, sweets, and so many shopping bags. I claimed the biggest one.',
    ar: 'عيدكم مبارك! ملابس جديدة وحلويات وأكياس وايد. أنا أخذت أكبر كيس.',
    ko: '이드 무바라크! 새 옷이랑 과자랑 쇼핑백이 잔뜩이야. 제일 큰 건 내가 찜했어.',
  },
  eid_adha: {
    en: 'Eid Mubarak! Everyone is visiting today. I will guard the majlis cushions.',
    ar: 'عيدكم مبارك! الكل جاي يزورنا اليوم. أنا بحرس مساند المجلس.',
    ko: '이드 무바라크! 오늘은 손님이 많이 와. 나는 마즐리스 방석을 지킬게.',
  },
  birthday: {
    en: 'Happy birthday, my long-haired human! I didn’t get you a present. I AM the present.',
    ar: 'عيد ميلاد سعيد يا أم الشعر الطويل! ما جبت لچ هدية. أنا الهدية.',
    ko: '생일 축하해, 머리 긴 인간! 선물은 못 샀어. 내가 선물이야.',
  },
  special: {
    en: 'Today is a special day. I can tell. Your perfume is extra nice.',
    ar: 'اليوم يوم مميز. أحس فيه. ريحة عطرچ اليوم أحلى.',
    ko: '오늘은 특별한 날이야. 난 알아. 향수 냄새가 평소보다 더 좋거든.',
  },
}

/** 일기 재료용 한 줄 */
export const SEASON_FACT: Record<SeasonId, string> = {
  national: 'It was Bahrain National Day: red and white flags everywhere outside, a festive mood.',
  ramadan: 'It is Ramadan: the family stays up late at night, the house is lively after sunset, and Pearl stayed up too.',
  eid_fitr: 'It was Eid al-Fitr: new clothes, sweets and many shopping bags in the house; Pearl sat in the biggest bag.',
  eid_adha: 'It was Eid al-Adha: many guests visited the majlis; Pearl watched them from the cushions.',
  birthday: 'It was Shaikha’s birthday! Pearl was extra sweet to her all day.',
  special: 'It was a special day for Shaikha.',
}
