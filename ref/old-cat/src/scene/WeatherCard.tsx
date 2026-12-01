// 아침 날씨 카드 (doc/screens.md 3.7): 진주의 한마디 + 오늘·내일 숫자 (숫자는 날씨 API 값 그대로)

import type { Lang } from '../../shared/lang'
import { SKY_ICON, type DayWeather, type Today } from '../net/today'

const L: Record<Lang, { today: string; tomorrow: string; thanks: string; place: string; sky: Record<string, string>; sand: string; wind: string; uv: string }> = {
  en: { today: 'Today', tomorrow: 'Tomorrow', thanks: 'Thank you', place: 'Muharraq', sky: { clear: 'Sunny', cloudy: 'Cloudy', rain: 'Rain', sandstorm: 'Dust', fog: 'Fog' }, sand: 'Sandstorm', wind: 'Windy', uv: 'Strong sun' },
  ar: { today: 'اليوم', tomorrow: 'باچر', thanks: 'مشكورة', place: 'المحرق', sky: { clear: 'مشمس', cloudy: 'غايم', rain: 'مطر', sandstorm: 'غبار', fog: 'ضباب' }, sand: 'غبار', wind: 'رياح', uv: 'شمس قوية' },
  ko: { today: '오늘', tomorrow: '내일', thanks: '고마워', place: '무하라크', sky: { clear: '맑음', cloudy: '구름', rain: '비', sandstorm: '먼지', fog: '안개' }, sand: '모래바람', wind: '바람', uv: '강한 햇빛' },
}

function DayBox({ d, title, lang, full }: { d: DayWeather; title: string; lang: Lang; full: boolean }) {
  const t = L[lang]
  return (
    <div class="wx-day">
      <div class="wx-title">{title}</div>
      <div class="wx-sky">
        {SKY_ICON[d.sky]} {t.sky[d.sky]}
      </div>
      <div class="wx-temp">
        {d.max}° <span>/ {d.min}°</span>
      </div>
      <div class="wx-sub">💧 {d.humidity}%</div>
      {(d.shamal || d.dustMax >= 150) && <div class="wx-sub">🌬️ {t.sand}</div>}
      {!d.shamal && d.windy && <div class="wx-sub">🌬️ {t.wind}</div>}
      {full && d.uvHigh && <div class="wx-sub">🔆 {t.uv} ({d.uv})</div>}
    </div>
  )
}

export function WeatherCard({ data, lang, onClose }: { data: Today; lang: Lang; onClose: () => void }) {
  const w = data.weather
  const t = L[lang]
  return (
    <section class="wx" data-testid="weather-card" dir={lang === 'ar' ? 'rtl' : 'ltr'} onPointerDown={(e) => e.stopPropagation()}>
      <p class="wx-line" dir="auto">
        {data.forecast ??
          (lang === 'ar' ? 'اليوم ما أشوف زين من الدريشة. بعدين أشوف لچ.' : lang === 'ko' ? '오늘은 창밖이 잘 안 보여. 나중에 다시 봐 줄게.' : 'I can’t see much from the window today. I’ll check again later.')}
      </p>
      {w?.today && (
        <div class="wx-days">
          <DayBox d={w.today} title={t.today} lang={lang} full />
          {w.tomorrow && <DayBox d={w.tomorrow} title={t.tomorrow} lang={lang} full={false} />}
        </div>
      )}
      <div class="wx-place">📍 {t.place}</div>
      <button type="button" class="wx-ok" data-testid="weather-ok" onClick={onClose}>
        {t.thanks}
      </button>
    </section>
  )
}
