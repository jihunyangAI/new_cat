// 진주의 혼잣말 (말풍선). 가끔 날씨, 바레인의 요즘 이야기, 샤이카에게 하고 싶은 말을 한다.
// 날씨는 마나마의 실제 날씨(open-meteo, 열쇠 없이 쓰는 공개 날씨 정보)를 받아 쓴다. 받지 못하면 계절 이야기로 대신한다.
// 바레인 이야기는 실제 뉴스가 아니라 달력에 맞춘 이야기다 (국경일, 라마단과 이드, 계절, 대추야자 철 …).
// 이 파일의 고르는 부분은 화면을 모르는 순수 계산이다 (chatter.test.ts).

import type { Lang } from './i18n'

export type Line = Record<Lang, string>

export interface Weather {
  /** 기온 (°C) */
  temp: number
  /** 습도 (%) */
  humidity: number
  /** 바람 (km/h) */
  wind: number
  /** WMO 날씨 코드 */
  code: number
}

export interface ChatContext {
  /** 바레인 날짜와 시각 */
  year: number
  month: number
  day: number
  hour: number
  /** 이슬람력 (움 알쿠라) 달과 날. 알 수 없으면 0 */
  hMonth: number
  hDay: number
  weather: Weather | null
  picnic: boolean
}

type Rng = () => number

// ---- 날씨 ----

function weatherLines(w: Weather): Line[] {
  const t = Math.round(w.temp)
  const out: Line[] = []
  const rain = (w.code >= 51 && w.code <= 67) || (w.code >= 80 && w.code <= 82)
  const thunder = w.code >= 95
  const fog = w.code === 45 || w.code === 48
  if (thunder) out.push({ ko: '우르릉… 천둥 소리 무서워. 샤이카 옆에 꼭 붙어 있을래 ⛈️', en: 'Rumble… thunder is scary. I’m staying close to Shaikha ⛈️', ar: 'رعد… أخاف منه. بلصق في شيخة ⛈️' })
  if (rain) {
    out.push({ ko: '밖에 비 온다! 바레인에 비라니, 오늘 특별한 날이다 🌧️', en: 'It’s raining! Rain in Bahrain — today is special 🌧️', ar: 'تمطر برا! مطر في البحرين، اليوم يوم مميز 🌧️' })
    out.push({ ko: '빗소리 들으면서 낮잠 자고 싶다… 💤', en: 'I want to nap to the sound of rain… 💤', ar: 'ودّي أنام على صوت المطر… 💤' })
  }
  if (fog) out.push({ ko: '오늘 아침은 안개가 자욱해. 창밖이 하얘 🌫️', en: 'So foggy out there. The window is all white 🌫️', ar: 'في ضباب اليوم، الدريشة كلها بيضا 🌫️' })
  if (w.wind >= 30) out.push({ ko: `바람이 세게 분다 (${Math.round(w.wind)}km/h). 샤말인가 봐. 창문 꼭 닫아 🌬️`, en: `Windy out there (${Math.round(w.wind)} km/h). Must be the shamal. Keep the windows shut 🌬️`, ar: `هوا قوي برا (${Math.round(w.wind)} كم/س). يمكن شمال. سكّري الدرايش 🌬️` })
  if (t >= 40) {
    out.push({ ko: `지금 마나마 ${t}도래. 너무 더워! 오늘은 에어컨 앞이 내 자리야 🥵`, en: `It’s ${t}°C in Manama. Way too hot! My spot today: right by the AC 🥵`, ar: `الحرارة ${t} في المنامة. حر وايد! مكاني اليوم جدام المكيّف 🥵` })
    out.push({ ko: '이렇게 더운 날엔 밖에 오래 있지 마, 샤이카. 물 많이 마셔 💧', en: 'Don’t stay outside long on a day this hot, Shaikha. Drink lots of water 💧', ar: 'لا تطولين برا في هالحر يا شيخة. اشربي ماي وايد 💧' })
  } else if (t >= 33) {
    out.push({ ko: `밖은 ${t}도. 시원한 바닥에 배 깔고 누워 있을래 😮‍💨`, en: `${t}°C outside. I’ll lie belly-down on the cool floor 😮‍💨`, ar: `${t} درجة برا. بنبطح على الأرض الباردة 😮‍💨` })
  } else if (t >= 25) {
    out.push({ ko: `오늘 바깥은 ${t}도래. 적당히 따뜻해서 좋다 ☀️`, en: `${t}°C outside today. Nice and warm ☀️`, ar: `اليوم ${t} درجة. الجو دافي وحلو ☀️` })
  } else if (t >= 18) {
    out.push({ ko: `${t}도, 바레인에서 제일 좋은 날씨야. 산책 가고 싶다 🍃`, en: `${t}°C — the best Bahrain weather. I want to go out 🍃`, ar: `${t} درجة، أحلى جو في البحرين. ودّي أطلع 🍃` })
    out.push({ ko: '이런 날씨엔 카페 테라스에 앉아 커피 마시기 딱이지, 샤이카? ☕', en: 'Perfect weather for coffee on a café terrace, right Shaikha? ☕', ar: 'جو يبيله قهوة في جلسة الكافيه البرّا، صح يا شيخة؟ ☕' })
  } else {
    out.push({ ko: `${t}도라니, 바레인치고 쌀쌀해. 담요 속으로 들어갈래 🧣`, en: `${t}°C? Chilly for Bahrain. I’m getting under the blanket 🧣`, ar: `${t} درجة؟ برد على البحرين. بدخل تحت البطانية 🧣` })
  }
  if (w.humidity >= 75 && t >= 28) out.push({ ko: `습도가 ${Math.round(w.humidity)}%야. 털이 눅눅해… 😿`, en: `Humidity is ${Math.round(w.humidity)}%. My fur feels damp… 😿`, ar: `الرطوبة ${Math.round(w.humidity)}٪. فروتي صارت رطبة… 😿` })
  if (w.code === 0 && t < 33) out.push({ ko: '하늘이 맑고 파래. 창가에서 햇볕 쬘래 🌤️', en: 'Clear blue sky. Sunbathing by the window for me 🌤️', ar: 'السما صافية وزرقا. بتشمّس عند الدريشة 🌤️' })
  return out
}

/** 날씨를 받지 못했을 때: 달에 맞춘 날씨 이야기 */
function seasonWeather(month: number): Line[] {
  if (month >= 6 && month <= 9) return [{ ko: '바레인 여름은 정말 덥고 습해. 집 안에 있는 게 최고야 🥵', en: 'Bahrain summers are so hot and humid. Indoors is best 🥵', ar: 'صيف البحرين حر ورطوبة. البيت أحسن مكان 🥵' }]
  if (month === 12 || month <= 2) return [{ ko: '요즘 날씨 선선하고 좋다. 일 년 중 제일 좋은 때야 🍃', en: 'The weather is cool and lovely these days. Best time of year 🍃', ar: 'الجو هالأيام بارد وحلو. أحلى وقت في السنة 🍃' }]
  return [{ ko: '요즘 낮에는 점점 따뜻해지네 ☀️', en: 'The days are getting warmer ☀️', ar: 'النهار قاعد يدفى ☀️' }]
}

// ---- 바레인 달력 이야기 ----

function bahrainLines(c: ChatContext): Line[] {
  const out: Line[] = []
  const { month: m, day: d, hMonth: hm, hDay: hd } = c
  // 국경일 (12월 16~17일)
  if (m === 12 && d >= 10 && d <= 17) {
    out.push({ ko: '곧 바레인 국경일이야! 거리마다 빨간색 하얀색 깃발이 걸렸어 🇧🇭', en: 'Bahrain National Day is coming! Red and white flags everywhere 🇧🇭', ar: 'العيد الوطني قرّب! الأعلام الحمرا والبيضا في كل مكان 🇧🇭' })
    out.push({ ko: '국경일 밤엔 불꽃놀이 하겠지? 펑 소리는 좀 무섭지만 예쁠 거야 🎆', en: 'Fireworks on National Day night? The booms scare me, but they’re pretty 🎆', ar: 'بيكون في ألعاب نارية ليلة العيد الوطني؟ صوتها يخوف بس حلوة 🎆' })
  }
  if (m === 12 && (d === 16 || d === 17)) out.push({ ko: '오늘은 바레인 국경일! 나도 빨간 리본 매고 싶다 🇧🇭', en: 'Happy Bahrain National Day! I want a red ribbon too 🇧🇭', ar: 'عيد وطني سعيد! ودّي شريطة حمرا بعد 🇧🇭' })
  if (m === 1 && d === 1) out.push({ ko: '새해 복 많이 받아, 샤이카! 올해도 같이 있자 🎉', en: 'Happy New Year, Shaikha! Let’s spend this year together too 🎉', ar: 'سنة سعيدة يا شيخة! خلّينا مع بعض هالسنة بعد 🎉' })
  // 이슬람력
  if (hm === 8 && hd >= 20) out.push({ ko: '라마단이 얼마 안 남았대. 집집마다 준비하느라 바쁘겠다 🌙', en: 'Ramadan is almost here. Everyone’s getting ready 🌙', ar: 'رمضان قرّب. الكل يتجهز 🌙' })
  if (hm === 9) {
    out.push({ ko: '라마단 카림! 해 지면 이프타르 먹는 시간이지? 나는 냄새만 맡을게 🌙', en: 'Ramadan Kareem! Iftar at sunset, right? I’ll just sniff 🌙', ar: 'رمضان كريم! الفطور عند المغرب صح؟ أنا بس بشمّ 🌙' })
    out.push({ ko: '라마단 밤에는 다들 늦게까지 깨어 있어서 집이 북적북적해 ✨', en: 'Ramadan nights are lively — everyone stays up late ✨', ar: 'ليالي رمضان فيها حياة، الكل سهران ✨' })
    if (hd >= 12 && hd <= 15) out.push({ ko: '곧 가르가운 밤이야! 아이들이 노래 부르며 사탕 받으러 다니는 날 🍬', en: 'Gergaoon night is near! Kids go around singing for sweets 🍬', ar: 'قرقاعون قرّب! اليهال يدورون يغنّون ويجمعون حلاوة 🍬' })
  }
  if (hm === 10 && hd <= 3) out.push({ ko: '이드 무바라크! 새 옷 입고 언니들이랑 맛있는 거 많이 먹어 🎉', en: 'Eid Mubarak! New clothes, and lots of good food with your sisters 🎉', ar: 'عيدكم مبارك! لبس جديد وأكل حلو مع خواتك 🎉' })
  if (hm === 12 && hd >= 9 && hd <= 13) out.push({ ko: '이드 알아드하야. 가족들 모이는 날이지? 즐거운 이드 보내 🐑', en: 'It’s Eid al-Adha — family time. Have a happy Eid 🐑', ar: 'عيد الأضحى، يوم العايلة. عيدك مبارك 🐑' })
  if (hm === 1 && hd <= 2) out.push({ ko: '이슬람 새해래. 새해에도 좋은 일만 있길 🌙', en: 'It’s the Islamic New Year. Wishing you only good things 🌙', ar: 'رأس السنة الهجرية. الله يجعلها سنة خير 🌙' })
  // 계절
  if (m === 11 || m === 12 || m <= 2) out.push({ ko: '요즘은 사막 캠핑 철이래. 사키르에 텐트가 잔뜩 섰대 ⛺', en: 'It’s desert camping season. Tents all over Sakhir ⛺', ar: 'موسم المخيمات. الخيام مالية الصخير ⛺' })
  if (m === 3 || m === 4) out.push({ ko: '봄이면 사키르에서 F1 경기가 열리지? 부릉부릉 소리 여기까지 들릴까? 🏎️', en: 'Spring means F1 at Sakhir! Can we hear the vroom from here? 🏎️', ar: 'الربيع يعني فورمولا ١ في الصخير! بنسمع الصوت من هني؟ 🏎️' })
  if (m >= 6 && m <= 8) out.push({ ko: '대추야자가 익는 철이야. 루탑(생 대추) 달콤하겠다 🌴', en: 'Date season! Fresh rutab must be so sweet 🌴', ar: 'موسم الرطب! أكيد حلو وايد 🌴' })
  if (m >= 7 && m <= 9) out.push({ ko: '여름이라 다들 몰에 가서 더위를 피한대. 나는 집에서 피할게 😺', en: 'In summer everyone escapes the heat at the mall. I’ll escape at home 😺', ar: 'بالصيف الكل يهرب من الحر للمجمعات. أنا بهرب في البيت 😺' })
  out.push({ ko: '바닷바람 냄새 좋다. 바레인은 옛날부터 진주로 유명했대. 나처럼! 🦪', en: 'The sea breeze is lovely. Bahrain was famous for pearls — like me! 🦪', ar: 'نسمة البحر حلوة. البحرين مشهورة باللولو… مثلي! 🦪' })
  return out
}

// ---- 샤이카에게 ----

function shaikhaLines(c: ChatContext): Line[] {
  const out: Line[] = [
    { ko: '샤이카, 오늘은 어떤 향수 뿌렸어? 나도 냄새 맡아 볼래 👃', en: 'Shaikha, which perfume today? Let me sniff! 👃', ar: 'شيخة، شو العطر اللي حاطته اليوم؟ خليني أشمّ 👃' },
    { ko: '샤이카한테선 늘 좋은 냄새가 나. 그 향수 나도 좋아 🌸', en: 'You always smell so nice, Shaikha. I love that perfume 🌸', ar: 'ريحتك دايمًا حلوة يا شيخة. أحب هالعطر 🌸' },
    { ko: '새 향수 사면 나한테 제일 먼저 맡게 해 줘 🌷', en: 'If you get a new perfume, let me smell it first 🌷', ar: 'إذا شريتي عطر جديد، خليني أول وحدة تشمّه 🌷' },
    { ko: '드립커피 내릴 때 그 냄새… 나도 옆에 앉아 있을래 ☕', en: 'That drip coffee smell… I’ll sit right next to you ☕', ar: 'ريحة القهوة المقطّرة… بقعد جنبك ☕' },
    { ko: '물 천천히 부어, 샤이카. 맛있는 커피는 기다려야 한대 ☕', en: 'Pour slowly, Shaikha. Good coffee is worth the wait ☕', ar: 'صبّي على مهلك يا شيخة. القهوة الحلوة تبيلها صبر ☕' },
    { ko: '오늘 카페 가? 다녀와서 무슨 커피 마셨는지 얘기해 줘 ☕', en: 'Going to the café today? Tell me what you had! ☕', ar: 'بتروحين الكافيه اليوم؟ قوليلي شو شربتي ☕' },
    { ko: '카페 다녀오면 옷에서 커피 냄새가 나. 킁킁 😽', en: 'You come back from the café smelling like coffee. Sniff sniff 😽', ar: 'ترجعين من الكافيه وريحتك قهوة. شمّ شمّ 😽' },
    { ko: '언니들이랑 수다 떨 때 나도 끼워 줘. 나도 할 말 많아 😺', en: 'Let me join when you chat with your sisters. I have lots to say 😺', ar: 'لما تسولفين مع خواتك خلّيني معاكم، عندي سوالف وايد 😺' },
    { ko: '언니들한테 내 안부도 전해 줘 💗', en: 'Say hi to your sisters for me 💗', ar: 'سلّمي لي على خواتك 💗' },
    { ko: '드라마 볼 거야? 무릎 위는 내 자리야 📺', en: 'Watching a drama? Your lap is my seat 📺', ar: 'بتشوفين مسلسل؟ حضنك مكاني 📺' },
    { ko: '어제 드라마 어떻게 됐어? 주인공 둘이 잘 됐어? 📺', en: 'What happened in the drama? Did they end up together? 📺', ar: 'شو صار في المسلسل؟ صاروا مع بعض؟ 📺' },
    { ko: '샤이카가 웃으면 나도 기분이 좋아 😸', en: 'When you smile, I’m happy too 😸', ar: 'لما تضحكين أنا أفرح 😸' },
    { ko: '힘든 날엔 나 쓰다듬어. 그럼 괜찮아질 거야 🐾', en: 'On hard days, pet me. It helps, I promise 🐾', ar: 'إذا يومك صعب، مسّحي عليّ. بيصير أحسن، أوعدك 🐾' },
    { ko: '나는 샤이카가 제일 좋아. 비밀이야 🤫', en: 'You’re my favorite, Shaikha. It’s a secret 🤫', ar: 'أنتِ أغلى وحدة عندي يا شيخة. سر بيننا 🤫' },
    { ko: '물 많이 마셔, 샤이카. 나만 마시라고 하지 말고 💧', en: 'Drink water too, Shaikha — not just me 💧', ar: 'اشربي ماي بعد يا شيخة، مو بس أنا 💧' },
  ]
  if (c.hour >= 5 && c.hour < 11) out.push({ ko: '좋은 아침, 샤이카! 오늘 첫 커피는 뭐야? ☀️', en: 'Good morning, Shaikha! What’s your first coffee? ☀️', ar: 'صباح الخير يا شيخة! شو أول قهوة اليوم؟ ☀️' })
  if (c.hour >= 15 && c.hour < 19) out.push({ ko: '오후엔 커피 한 잔 더? 나는 낮잠 한 번 더 😴', en: 'Another coffee this afternoon? Another nap for me 😴', ar: 'قهوة ثانية العصر؟ وأنا قيلولة ثانية 😴' })
  if (c.hour >= 21 || c.hour < 2) {
    out.push({ ko: '밤에 커피 너무 마시면 잠 안 와. 나랑 같이 자자 🌙', en: 'Too much coffee at night and you won’t sleep. Sleep with me 🌙', ar: 'لا تكثرين قهوة بالليل، ما بتنامين. نامي معاي 🌙' })
    out.push({ ko: '오늘 하루 수고했어, 샤이카. 골골송 불러 줄게 💤', en: 'You did great today, Shaikha. I’ll purr you to sleep 💤', ar: 'تعبتي اليوم يا شيخة. بخرخر لك لين تنامين 💤' })
  }
  if (c.picnic) {
    out.push({ ko: '샤이카랑 소풍 오니까 너무 좋다. 풀 냄새 최고야 🌿', en: 'A picnic with Shaikha is the best. The grass smells amazing 🌿', ar: 'الكشتة مع شيخة أحلى شي. ريحة العشب تجنن 🌿' })
    out.push({ ko: '여기 보온병에 든 거 커피지? 나 몰래 마시면 안 돼 ☕', en: 'Is that coffee in the thermos? No sneaky sips without me ☕', ar: 'اللي في الترمس قهوة صح؟ لا تشربين من وراي ☕' })
  }
  return out
}

/** 혼잣말 하나를 고른다. 날씨 30%, 바레인 이야기 25%, 샤이카에게 45%. recent에 있는 말은 되도록 다시 하지 않는다 */
export function pickLine(c: ChatContext, rng: Rng, recent: string[] = []): Line {
  const r = rng()
  const weather = c.weather ? weatherLines(c.weather) : seasonWeather(c.month)
  const bahrain = bahrainLines(c)
  const shaikha = shaikhaLines(c)
  const order = r < 0.3 ? [weather, bahrain, shaikha] : r < 0.55 ? [bahrain, weather, shaikha] : [shaikha, bahrain, weather]
  // 고른 갈래의 말을 최근에 다 했으면 다른 갈래에서 고른다
  for (const pool of order) {
    const fresh = pool.filter((l) => !recent.includes(l.en))
    if (fresh.length) return fresh[Math.floor(rng() * fresh.length)]
  }
  return order[0][Math.floor(rng() * order[0].length)]
}

/** 이슬람력 (움 알쿠라) 달과 날. 브라우저가 모르면 0 */
export function hijri(date: Date): { hMonth: number; hDay: number } {
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', day: 'numeric', timeZone: 'Asia/Bahrain' }).formatToParts(date)
    const n = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
    return { hMonth: n('month'), hDay: n('day') }
  } catch {
    return { hMonth: 0, hDay: 0 }
  }
}

// ---- 마나마 날씨 받기 ----

const WEATHER_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=26.2235&longitude=50.5876&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&timezone=Asia%2FBahrain'
const WEATHER_EVERY = 30 * 60_000

let weather: Weather | null = null
let weatherAt = 0

/** 마지막으로 받은 날씨. 30분이 지났으면 새로 받아 둔다 (받는 동안은 앞의 날씨를 쓴다) */
export function currentWeather(): Weather | null {
  if (Date.now() - weatherAt > WEATHER_EVERY) {
    weatherAt = Date.now()
    fetch(WEATHER_URL)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        const c = j?.current
        if (c && typeof c.temperature_2m === 'number') weather = { temp: c.temperature_2m, humidity: c.relative_humidity_2m ?? 50, wind: c.wind_speed_10m ?? 0, code: c.weather_code ?? 0 }
      })
      .catch(() => {})
  }
  return weather
}
