// 진주가 알려 주는 한국어 30 (doc/korean.md). 하루에 하나씩.
// 💌 문장은 개발자가 샤이카에게 하고 싶은 말. 30번째("사랑해")는 30일째 특별 연출(M9)에서 따로 전한다.

import type { Lang } from './lang'

/** 배운 뒤 진주가 다시 쓰는 상황 (상황 한국어) */
export type KoreanWhen = 'open' | 'morning' | 'eat' | 'treat' | 'hungry' | 'sleepy' | 'night' | 'play' | 'evening' | 'pet' | 'away'

export interface KoreanLesson {
  n: number
  ko: string
  rom: string
  en: string
  ar: string
  /** 💌 개발자의 메시지 */
  love?: boolean
  /** 진주가 알려 줄 때 하는 말 (*…* 부분은 한국어 발음) */
  say: Record<Lang, string>
  when?: KoreanWhen
}

export const KOREAN: KoreanLesson[] = [
  {
    n: 1, ko: '안녕', rom: 'annyeong', en: 'Hi / Bye', ar: 'هلا / مع السلامة', when: 'open',
    say: {
      en: 'Korean lesson one, from me. Say *annyeong* when you open the door. I’ll pretend I didn’t hear.',
      ar: 'أول درس كوري مني. قولي *annyeong* لما تفتحين الباب. بسوي روحي ما سمعت.',
      ko: '내가 주는 첫 한국어 수업이야. 문 열 때 *안녕* 해 줘. 난 못 들은 척할게.',
    },
  },
  {
    n: 2, ko: '좋은 아침', rom: 'joeun achim', en: 'Good morning', ar: 'صباح الخير', when: 'morning',
    say: {
      en: 'Humans say this before the black water. *Joeun achim.*',
      ar: 'البشر يقولونها قبل الماي الأسود. *Joeun achim.*',
      ko: '사람들은 쓴 검은 물을 마시기 전에 이렇게 말해. *좋은 아침.*',
    },
  },
  {
    n: 3, ko: '맛있어', rom: 'masisseo', en: 'It’s delicious', ar: 'لذيذ', when: 'eat',
    say: {
      en: 'Say this when I eat. Actually, I’ll say it. *Masisseo!*',
      ar: 'قوليها لما آكل. لا، أنا بقولها. *Masisseo!*',
      ko: '내가 밥 먹을 때 하는 말이야. 아니다, 그냥 내가 할게. *맛있어!*',
    },
  },
  {
    n: 4, ko: '고마워', rom: 'gomawo', en: 'Thank you', ar: 'مشكورة', when: 'treat',
    say: {
      en: 'If you give me a treat, I say *gomawo*. That’s the deal.',
      ar: 'إذا عطيتيني شي حلو، أقول *gomawo*. هذا اتفاقنا.',
      ko: '간식 주면 내가 *고마워* 해 줄게. 그게 우리 거래야.',
    },
  },
  {
    n: 5, ko: '배고파', rom: 'baegopa', en: 'I’m hungry', ar: 'جوعانة', when: 'hungry',
    say: {
      en: 'This is the most important Korean word. Learn it. *Baegopa.*',
      ar: 'هذي أهم كلمة كورية. احفظيها. *Baegopa.*',
      ko: '이게 제일 중요한 한국어야. 꼭 기억해. *배고파.*',
    },
  },
  {
    n: 6, ko: '졸려', rom: 'jollyeo', en: 'I’m sleepy', ar: 'نعسانة', when: 'sleepy',
    say: {
      en: '*Jollyeo…* that’s all. Goodnight.',
      ar: '*Jollyeo…* بس. تصبحين على خير.',
      ko: '*졸려…* 끝. 잘 자.',
    },
  },
  {
    n: 7, ko: '잘 자', rom: 'jal ja', en: 'Good night', ar: 'تصبحين على خير', when: 'night',
    say: {
      en: 'Before you sleep, say *jal ja* to me. I’ll blink slowly back.',
      ar: 'قبل لا تنامين، قولي لي *jal ja*. وأنا برمش لچ بشويش.',
      ko: '자기 전에 나한테 *잘 자* 해 줘. 나는 천천히 눈을 깜빡여 줄게.',
    },
  },
  {
    n: 8, ko: '같이 놀자', rom: 'gachi nolja', en: 'Let’s play together', ar: 'خل نلعب سوا', when: 'play',
    say: {
      en: '*Gachi nolja.* Means: get the feather toy. Now.',
      ar: '*Gachi nolja.* يعني: جيبي الريشة. الحين.',
      ko: '*같이 놀자.* 뜻: 깃털 장난감 가져와. 지금.',
    },
  },
  {
    n: 9, ko: '커피 마실래?', rom: 'keopi masillae?', en: 'Want some coffee?', ar: 'تبين قهوة؟', when: 'morning',
    say: {
      en: 'Your morning black water is *keopi* in Korean. Same smell, different word.',
      ar: 'مايچ الأسود الصباحي اسمه *keopi* بالكوري. نفس الريحة، كلمة ثانية.',
      ko: '네가 아침마다 마시는 검은 물, 한국어로는 *커피*야. 냄새는 똑같아.',
    },
  },
  {
    n: 10, ko: '향기 좋다', rom: 'hyanggi jota', en: 'It smells nice', ar: 'ريحتها حلوة',
    say: {
      en: 'Your little flower bottles… *hyanggi jota.* (I still sneeze.)',
      ar: 'قواريرچ الصغيرة اللي فيها ماي الورد… *hyanggi jota.* (بس للحين أعطس.)',
      ko: '네 작은 꽃물 병들… *향기 좋다.* (그래도 나는 재채기가 나.)',
    },
  },
  {
    n: 11, ko: '귀여워', rom: 'gwiyeowo', en: 'So cute', ar: 'كيوت وايد',
    say: {
      en: 'Say this when you look at me. You’ll need it a lot.',
      ar: 'قوليها لما تطالعيني. بتحتاجينها وايد.',
      ko: '나를 볼 때 하는 말이야. *귀여워.* 자주 쓰게 될걸.',
    },
  },
  {
    n: 12, ko: '예뻐', rom: 'yeppeo', en: 'Pretty', ar: 'حلوة',
    say: {
      en: '*Yeppeo.* I use it for you. Sometimes for me.',
      ar: '*Yeppeo.* أقولها لچ. وأحياناً لنفسي.',
      ko: '*예뻐.* 너한테 쓰는 말이야. 가끔은 나한테도 쓰고.',
    },
  },
  {
    n: 13, ko: '오늘도 예쁘다', rom: 'oneuldo yeppeuda', en: 'You’re pretty today too', ar: 'حلوة اليوم بعد', love: true, when: 'morning',
    say: {
      en: 'Someone told me to tell you this every day. *Oneuldo yeppeuda.*',
      ar: 'واحد وصاني أقولها لچ كل يوم. *Oneuldo yeppeuda.*',
      ko: '누가 이 말을 매일 해 주라고 했어. *오늘도 예쁘다.*',
    },
  },
  {
    n: 14, ko: '최고야', rom: 'choegoya', en: 'You’re the best', ar: 'إنتي الأحسن', when: 'treat',
    say: {
      en: 'When you give me chicken, you are *choegoya*.',
      ar: 'لما تعطيني دجاج، إنتي *choegoya*.',
      ko: '나한테 닭고기 주면 넌 *최고야*.',
    },
  },
  {
    n: 15, ko: '괜찮아', rom: 'gwaenchana', en: 'It’s okay', ar: 'عادي، ما عليه',
    say: {
      en: 'When something falls off the table, say *gwaenchana*. Especially when I did it.',
      ar: 'لما شي يطيح من الطاولة، قولي *gwaenchana*. خصوصاً إذا أنا اللي طيحته.',
      ko: '탁자에서 뭐가 떨어지면 *괜찮아* 하는 거야. 특히 내가 떨어뜨렸을 때.',
    },
  },
  {
    n: 16, ko: '힘내', rom: 'himnae', en: 'Cheer up / You can do it', ar: 'قوي قلبچ / تقدرين',
    say: {
      en: '*Himnae.* I’ll sit next to you. That’s cat for “himnae”.',
      ar: '*Himnae.* بقعد جنبچ. هذي *himnae* بلغة القطاوة.',
      ko: '*힘내.* 내가 옆에 앉아 있을게. 그게 고양이식 힘내야.',
    },
  },
  {
    n: 17, ko: '수고했어', rom: 'sugohaesseo', en: 'You worked hard today', ar: 'يعطيچ العافية', when: 'evening',
    say: {
      en: 'Long day? *Sugohaesseo.* Now lie down so I can sit on you.',
      ar: 'يوم طويل؟ *Sugohaesseo.* الحين انسدحي عشان أقعد عليچ.',
      ko: '오늘 길었지? *수고했어.* 이제 누워. 내가 위에 올라가 앉게.',
    },
  },
  {
    n: 18, ko: '걱정 마', rom: 'geokjeong ma', en: 'Don’t worry', ar: 'لا تشيلين هم',
    say: {
      en: '*Geokjeong ma.* I’m watching the house.',
      ar: '*Geokjeong ma.* أنا أحرس البيت.',
      ko: '*걱정 마.* 집은 내가 지키고 있어.',
    },
  },
  {
    n: 19, ko: '웃어 봐', rom: 'useo bwa', en: 'Smile for me', ar: 'ابتسمي',
    say: {
      en: 'Your red lips look better smiling. *Useo bwa.*',
      ar: 'شفايفچ الحمر أحلى وهي تضحك. *Useo bwa.*',
      ko: '빨간 입술은 웃을 때 제일 예뻐. *웃어 봐.*',
    },
  },
  {
    n: 20, ko: '행복해', rom: 'haengbokae', en: 'I’m happy', ar: 'مستانسة', when: 'pet',
    say: {
      en: 'Warm blanket, full belly, you here. *Haengbokae.*',
      ar: 'بطانية دافية، بطن مليان، وإنتي هني. *Haengbokae.*',
      ko: '따뜻한 담요, 부른 배, 그리고 옆에 있는 너. *행복해.*',
    },
  },
  {
    n: 21, ko: '항상 네 편이야', rom: 'hangsang ne pyeoniya', en: 'I’m always on your side', ar: 'دايماً معاچ', love: true,
    say: {
      en: 'This one is from someone far away. *Hangsang ne pyeoniya.* Me too, obviously.',
      ar: 'هذي من واحد بعيد. *Hangsang ne pyeoniya.* وأنا بعد، أكيد.',
      ko: '이건 멀리 있는 누군가가 보낸 말이야. *항상 네 편이야.* 물론 나도 네 편이고.',
    },
  },
  {
    n: 22, ko: '생각나', rom: 'saenggangna', en: 'You’re on my mind', ar: 'على بالي', love: true,
    say: {
      en: 'Big birds fly to a far place called Korea. Someone there says *saenggangna.*',
      ar: 'الطيور الكبيرة تطير لمكان بعيد اسمه كوريا. واحد هناك يقول *saenggangna.*',
      ko: '큰 새들은 한국이라는 먼 곳까지 날아가. 거기 있는 누군가가 네가 *생각나* 래.',
    },
  },
  {
    n: 23, ko: '보고 싶어', rom: 'bogo sipeo', en: 'I miss you', ar: 'وحشتيني', love: true, when: 'away',
    say: {
      en: '*Bogo sipeo.* When you’re not here, I sit by the door. So I understand this word.',
      ar: '*Bogo sipeo.* لما ما تكونين هني، أقعد عند الباب. عشان چذي أفهم هالكلمة.',
      ko: '*보고 싶어.* 네가 없으면 나는 문 앞에 앉아 있어. 그래서 이 말이 무슨 뜻인지 알아.',
    },
  },
  {
    n: 24, ko: '기다릴게', rom: 'gidarilge', en: 'I’ll wait for you', ar: 'بنطرچ', love: true,
    say: {
      en: '*Gidarilge.* Cats are very good at waiting. So is someone else.',
      ar: '*Gidarilge.* القطاوة شاطرين في الانتظار. وواحد ثاني بعد.',
      ko: '*기다릴게.* 고양이는 기다리는 걸 잘해. 멀리 있는 누군가도 그렇고.',
    },
  },
  {
    n: 25, ko: '꿈에서 만나', rom: 'kkumeseo manna', en: 'See you in my dreams', ar: 'نشوفچ في الحلم', love: true, when: 'night',
    say: {
      en: 'Before sleeping: *kkumeseo manna.* I’ll be in your dream too. On your pillow.',
      ar: 'قبل النوم: *kkumeseo manna.* بكون في حلمچ بعد. على مخدتچ.',
      ko: '자기 전에 하는 말: *꿈에서 만나.* 나도 네 꿈에 갈게. 베개 위로.',
    },
  },
  {
    n: 26, ko: '내 사랑', rom: 'nae sarang', en: 'My love', ar: 'حبيبتي', love: true,
    say: {
      en: 'Someone calls you this. *Nae sarang.* I call you “long-haired human”. Same thing.',
      ar: 'في واحد يناديچ چذي. *Nae sarang.* أنا أناديچ “أم الشعر الطويل”. نفس الشي.',
      ko: '누군가는 너를 이렇게 불러. *내 사랑.* 나는 “머리 긴 인간”이라고 부르는데, 뭐 같은 뜻이야.',
    },
  },
  {
    n: 27, ko: '함께라서 좋아', rom: 'hamkkeraseo joa', en: 'I’m happy because we’re together', ar: 'مستانسة لأننا سوا', love: true, when: 'pet',
    say: {
      en: '*Hamkkeraseo joa.* Even from far away, he said. I’m right here though.',
      ar: '*Hamkkeraseo joa.* حتى من بعيد، قال. بس أنا هني جنبچ.',
      ko: '*함께라서 좋아.* 멀리 있어도 그렇대. 나는 바로 옆에 있지만.',
    },
  },
  {
    n: 28, ko: '넌 나의 진주야', rom: 'neon naui jinjuya', en: 'You are my pearl', ar: 'إنتي لؤلؤتي', love: true,
    say: {
      en: 'My name, *Jinju*, means pearl. But someone says *you* are his pearl. *Neon naui jinjuya.* I’ll allow it.',
      ar: 'اسمي *Jinju* يعني لؤلؤة. بس في واحد يقول إنتي لؤلؤته. *Neon naui jinjuya.* بسمح له.',
      ko: '내 이름 *진주*는 바다에서 나는 보석이야. 그런데 누군가는 네가 자기 진주래. *넌 나의 진주야.* 특별히 허락해 줄게.',
    },
  },
  {
    n: 29, ko: '곧 만나', rom: 'got manna', en: 'See you soon', ar: 'نشوفچ قريب', love: true,
    say: {
      en: '*Got manna.* Someone is counting the days. I’m counting treats.',
      ar: '*Got manna.* في واحد يعد الأيام. وأنا أعد الحلويات.',
      ko: '*곧 만나.* 누군가는 만날 날을 세고 있어. 나는 간식을 세고 있고.',
    },
  },
  {
    n: 30, ko: '사랑해', rom: 'saranghae', en: 'I love you', ar: 'أحبچ', love: true,
    say: {
      en: 'Last lesson. The most important word. I didn’t make it up, someone asked me to keep it for day thirty. *Saranghae.*',
      ar: 'آخر درس. أهم كلمة. مو أنا اللي طلعتها، واحد وصاني أخليها لليوم الثلاثين. *Saranghae.*',
      ko: '마지막 수업이야. 제일 중요한 말. 내가 지어낸 거 아니야. 누가 30일째까지 꼭 아껴 두라고 했어. *사랑해.*',
    },
  },
]

/** 하루 한마디로 나눠 주는 마지막 번호. 30번은 30일째 특별 연출(M9)에서 */
export const DAILY_LAST = 29

export function lesson(n: number): KoreanLesson | undefined {
  return KOREAN[n - 1]
}

/** 말풍선용: "맛있어! (masisseo)" */
export function koreanBubble(l: KoreanLesson, lang: Lang): string {
  const meaning = lang === 'ar' ? l.ar : lang === 'ko' ? '' : l.en
  return `${l.ko} (${l.rom})${meaning ? ' = ' + meaning : ''}`
}
