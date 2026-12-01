// 진주가 미리 써 둔 말 (AI가 안 될 때, 자고 있을 때, 한도에 닿았을 때, 수첩 알림)
import type { Lang } from './lang'

/** AI가 안 될 때, 자고 있을 때, 한도에 닿았을 때 진주의 말 */
export const CANNED: Record<'fallback' | 'asleep' | 'limit' | 'sleepyWarn', Record<Lang, string[]>> = {
  fallback: {
    en: ['Mrrp? …I was thinking about fish. Say that again?', '*blinks slowly at you* …Meow.', 'Hmm. My whiskers didn’t catch that. Again?'],
    ar: ['مررر؟ …كنت أفكر في السمك. عيدي؟', '*ترمش لچ ببطء* …مياو.', 'همم، شواربي ما لقطت الكلام. مرة ثانية؟'],
    ko: ['므르? …생선 생각하고 있었어. 다시 말해 줄래?', '*천천히 눈을 깜빡인다* …야옹.', '음, 수염이 못 들었어. 한 번 더?'],
  },
  asleep: {
    en: ['…zzz (later)', '*one ear twitches* …zzz'],
    ar: ['…خخخ (بعدين)', '*تتحرك أذن وحدة* …خخخ'],
    ko: ['…쿨쿨 (이따가 말해)', '*귀만 쫑긋* …쿨쿨'],
  },
  limit: {
    en: ['*big yawn* We talked so much today… I’m going to sleep. Tomorrow, okay?'],
    ar: ['*تثاوب كبير* سولفنا وايد اليوم… بنام الحين. باچر، زين؟'],
    ko: ['*크게 하품* 오늘 너무 많이 얘기했어… 이제 잘래. 내일 또 해, 알았지?'],
  },
  sleepyWarn: {
    en: ['…my eyes are getting heavy.'],
    ar: ['…عيوني بدت تثقل.'],
    ko: ['…눈꺼풀이 무거워지고 있어.'],
  },
}

export function canned(kind: keyof typeof CANNED, lang: Lang): string {
  const list = CANNED[kind][lang]
  return list[Math.floor(Math.random() * list.length)]
}

/** 오늘 할 일·일정 알림 (수첩, doc/plan.md 7.8) */
export function reminderLine(kind: string, text: string, lang: Lang): string {
  if (kind === 'event') {
    return lang === 'ar'
      ? `اليوم عندچ: ${text}. ردي لي ريحة حلوة 🐾`
      : lang === 'ko'
        ? `오늘 ${text} 있는 날이지? 좋은 냄새 묻혀 와.`
        : `Today you have: ${text}. Bring me back a nice smell.`
  }
  return lang === 'ar'
    ? `لا تنسين اليوم: ${text}. أنا أراقبچ.`
    : lang === 'ko'
      ? `오늘 할 일: ${text}. 잊지 마, 내가 보고 있어.`
      : `Don’t forget today: ${text}. I’m watching you.`
}

/** 할 일을 끝냈을 때 칭찬 */
export function praiseLine(lang: Lang): string {
  return lang === 'ar' ? 'زين سويتي. مكافأة: تقدرين تمسحين على راسي.' : lang === 'ko' ? '잘했어. 상으로 쓰다듬게 해 줄게.' : 'Good job. As a reward, you may pet me.'
}
