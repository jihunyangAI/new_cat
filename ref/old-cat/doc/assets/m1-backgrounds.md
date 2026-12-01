# M1-2. 집 배경 제작 (1차: 진주 방 · 거실 · 샤이카 방)

> 작성일: 2026-11-30
> 관련: [인테리어](../interior.md) · [캐릭터 시트](m1-character-sheet.md)

## ✅ 낮 기준 이미지 선택 (2026-11-30)

| 방 | 후보 job_id | 채택 |
|---|---|---|
| R1 진주의 방 | ⭐`f793e9c6-17f4-4749-8853-2ce3c6ab24b9` (1), `31f91a81-69f5-40b3-9bf7-a379943d8f66` (2), `63d9ffb1-69b6-4031-b847-d472b8ee724e` (3) | **1**: 조개 침대가 중앙, 캣타워·캣워크·창문 해먹이 다 보이고 바닥이 넓다 |
| R2 거실 | `c20d6893-3b38-4d81-b036-e2a5a0947fce` (1), `65468b03-14a8-4b04-827d-9a496c616a8c` (2), ⭐`6ee72c71-9078-4880-a1c2-f0d6338c3625` (3) | **3**: L자 소파, 큰 창, TV가 선명, 대리석 바닥이 넓다 |
| R3 샤이카의 방 | `ef535eb5-a781-4869-b1b0-e32377f522be` (1), ⭐`4e3f60ea-726d-43d8-9628-4d7a1841ad94` (2) | **2**: 화장대(전구 거울), 향수 진열장, 드레스룸, 침대 위 옷이 한 화면에 |

원본: `assets-raw/backgrounds/` (git 제외)

## ✅ 시간대 버전 완성 (2026-11-30)

가구 배치와 구도가 낮 이미지와 **완전히 같게** 유지됐다. 방마다 5개 시간대 (아침·낮·노을·밤·늦은 밤).

| 방 | 아침 | 낮 | 노을 | 밤 | 늦은 밤 |
|---|---|---|---|---|---|
| R1 진주의 방 | `bde2c3b4-76a1-4235-b415-0186a1860946` | `f793e9c6-17f4-4749-8853-2ce3c6ab24b9` | `783cfbe3-bc8b-400d-9815-b7bb5bf44db3` | `a737a90a-3d4a-4211-a3d6-6f49a0d8c7e5` | `065faae3-2680-4ded-95f1-92aa7724fa2e` |
| R2 거실 | `2dc1733c-86e5-4764-a396-13fd2ed8b0d1` | `6ee72c71-9078-4880-a1c2-f0d6338c3625` | `311c0a27-6fd1-4e16-b19b-a2395d78f746` | `92d51896-f4c0-402d-ae1f-f81383a60bf9` | `8a629831-0ada-4e58-83a8-7128258912bf` |
| R3 샤이카의 방 | `877515b8-c44c-4087-846a-1be7a203a593` | `4e3f60ea-726d-43d8-9628-4d7a1841ad94` | `f59f2402-e58f-472d-989c-d082656dc539` | `21cc13b0-dc59-48f4-854c-b448ed75c7d1` | `24d58883-cba7-4708-97d8-a8a080f2f85f` |

파일: `assets-raw/backgrounds/r{1,2,3}-{morning,day,sunset,night,late}-*.png` (채택: 각 시간대 `-1`, 낮은 R1 `day-1`, R2 `day-3`, R3 `day-2`)

> 화면 연출: 기획서의 4개 시간대(아침·낮·노을·밤) 중 **밤**은 시간에 따라 두 장을 쓴다. 18:30~23:00 "밤"(불 켜짐), 23:00~05:30 "늦은 밤"(불 꺼짐, 진주의 노란 눈만 빛남).

## 방식

1. 방마다 **낮(day) 기준 이미지**를 여러 장 만들어 가장 좋은 구도를 고른다.
2. 고른 이미지를 참고 이미지로 넣고 **가구 배치는 그대로, 빛만 바꿔서** 아침·노을·밤 버전을 만든다.
3. 진주는 배경에 넣지 않는다 (빈 방). 진주는 영상 클립으로 위에 합성한다.
4. **세로 9:16** (iPhone 세로 화면). 진주가 지나다닐 **바닥 공간을 화면 아래쪽 1/3에 넉넉하게** 남긴다.

## 공통 스타일 (모든 배경 프롬프트 끝에 붙임)

> photorealistic interior photography of a cozy lived-in modern Gulf family home in Muharraq, Bahrain, warm cream and sand-beige palette with dusty rose and sea-teal accents and champagne-gold details, subtle Bahraini traditional touches (mashrabiya wooden lattice, Sadu-pattern textiles, brass lantern), hidden pearl and seashell motifs, vertical 9:16 smartphone-camera perspective, generous clear floor space in the lower third of the frame, no people, no animals, no cats, no pets, no text, no watermark, no logos, no religious objects

## 방별 프롬프트 (낮)

**R1 진주의 방** (카메라: 바닥 가까이, 고양이 눈높이)
> A small bright cat room, cream walls with sea-teal and pearl-white accents, light oak wooden floor, in the center a large open pearl-oyster-shell shaped cushioned cat bed in pearl white, a tall natural-wood cat tree by the window reaching the ceiling with a hammock on top and a small dhow-boat shaped hideout, wooden wall-mounted cat shelves forming a walkway, a window with sheer white curtain and a clear window-mounted cat hammock, a low wooden feeding stand with two ceramic bowls with a seashell pattern and a small ceramic water fountain, a rattan basket of toys with a feather wand and a toy mouse, a flat cardboard scratcher on the floor, one empty cardboard box, a string of polaroid photos on the wall, a small white split air conditioner high on the wall, a scallop-shaped wooden name plate on the wall, soft natural midday light, camera low near the floor at cat eye level

**R2 거실** (카메라: 소파 맞은편, 앉은 사람 눈높이)
> A spacious family living room, a large L-shaped sand-beige textured fabric sofa with many dusty-rose and sea-teal cushions and a thin knit blanket draped over the backrest, a large flat TV mounted on a cream marble-look wall panel above a long low walnut TV console holding a seashell bowl, a small wooden dhow model and a candle, a round wooden coffee table with a brass tray, two coffee mugs, fashion magazines and a small bowl of dates, a large cream rug with a subtle geometric pattern, a floor-to-ceiling window with sheer chiffon curtains and wooden blinds and a low cushioned window bench, through the window low white rooftops of Muharraq and blue sky, a white split air conditioner on the wall, a tall areca palm in a woven pot, a brass pendant lamp, warm polished cream marble floor, two Sadu-pattern poufs, bright natural midday light

**R3 샤이카의 방** (카메라: 방 입구에서 대각선)
> A feminine, elegant young woman's bedroom in dusty rose, cream and champagne gold, a queen bed with a curved cream upholstered headboard, white duvet, dusty-rose throw and many velvet cushions, a stylish outfit laid out on the bed, warm fairy lights above the headboard; a cream vanity table with a round Hollywood mirror ringed with bulbs, an acrylic holder full of red lipsticks, a mirrored tray of perfume bottles; next to it a gold-framed glass-door display cabinet filled with many perfume bottles, ornate Arabic oud crystal bottles with gold caps and small attar bottles alongside pink and clear Western perfume bottles; an open walk-in dressing area visible at the side with clothes hanging by color, a shelf of handbags, and a few paper shopping bags on the floor; a full-length mirror with a gold arch frame; a small window nook with a round table, one coffee mug and a small vase of pink roses; light wooden floor with a soft cream rug, soft natural midday light

## 시간대 변환 프롬프트 (고른 낮 이미지를 참고 이미지로)

공통 앞부분: `Exact same room, identical furniture, layout, camera angle and framing as the attached image, only the lighting and time of day change:`

| 시간대 | 뒤에 붙일 문구 |
|---|---|
| 아침 | early morning, low warm golden sunlight streaming through the window casting long soft shadows across the floor, fresh and gentle |
| 노을 | sunset, warm orange-pink light through the window, long dramatic shadows, sky outside glowing orange and pink |
| 밤 | night, warm interior lamps on (pendant, floor lamp, fairy lights where present), deep blue night sky outside, cozy pools of warm light and soft darkness in corners |
| 늦은 밤 (추가) | late night with all lights off, the room lit only by faint blue moonlight and distant street light through the window, very dark but readable shapes, quiet |

> "늦은 밤"은 진주의 노란 눈만 빛나는 장면을 위한 추가 버전이다.

## 크레딧 (예상)

| 단계 | 장수 | 크레딧 |
|---|---|---|
| 낮 기준: 3개 방 × 4변형 | 12 | 24 |
| 시간대 변환: 3개 방 × 4시간대 × 2변형 | 24 | 48 |
| **합계** | 36 | **약 72** |

---

# M1-5. 집 배경 2차 (부엌 · 마즐리스 · 2층 복도 · 계단 · 현관 · 옥상)

> 작성일: 2026-11-30 · 방식은 1차와 같다 (낮 2장 중 채택 → 참고 이미지로 4개 시간대 1장씩). 1차 시간대 문구 그대로, 옥상은 하늘 중심 문구.

| 방 | 아침 | 낮 (채택) | 노을 | 밤 | 늦은 밤 |
|---|---|---|---|---|---|
| R4 부엌·커피 바 | `58136073-0a61-4edb-8546-4453540a38c8` | `a03df3d3-2942-4be9-8931-2a162a97ee0e` (2) | `c8a0ddd0-bfcf-41c6-ad92-c6bb4ae81eeb` | `c6c306f7-648a-4eb7-ae86-049bee35fe91` | `c092e19a-d624-49e5-911c-99d0bbfe0187` |
| R5 마즐리스 | `4062d914-209c-400e-838b-a4ae13164feb` | `36145547-f4f1-49fb-a7a9-6e54a838e0b4` (1) | `a7aefcb1-c7bd-41f5-8a86-e6c62edfc13b` | `12ce9b67-b84b-4b97-95e7-fc9cdac09199` | `695b54ec-01ea-4e04-82c5-5ab566ffaa8c` |
| R6 2층 복도 | `b4255d5c-7648-4b74-b1d5-bf715bc3f429` | `50af801d-c604-492b-b6a1-adf69a0104fe` (2) | `a5399e8b-73cd-4d1f-972d-60b66f8d5dd8` | `23678dc4-1e2f-40a9-8d74-5376e8cef831` | `932b2367-2dc4-4e10-af6f-739c9046b21f` |
| R7 계단 | `92127afb-fcb4-4b2c-9b0d-123445fc035a` | `e8cd0a19-1d2e-4c02-882f-ba3bfd4754b6` (1) | `16fe5356-c1f2-493b-aeb9-2a6275f682b0` | `a57abe2d-9934-4f0e-b7d5-7e50c698f4ad` | `0b844be6-9fe7-49fa-a1cc-fc1b181e7a6e` |
| R8 현관 | `812ae616-6edd-4b7e-82f6-e6c28924293a` | `29bfb094-662d-42f8-9f04-55f76d3355c6` (2) | `3b1030f3-c13b-457c-86cb-90571f995dee` | `adec6ac8-b9cd-4887-8215-ffc27a4e00a8` | `ac0e6c53-e098-415d-abeb-7799e18e5dbe` |
| R9 옥상 | `214317cf-4a28-4046-8d0c-94741b398dbc` | `66a2bb2b-1245-4092-81da-e08fc2d0b275` (1) | `057de819-54fe-420b-b175-9874ddb61040` | `ace4d33a-e41a-4b5d-a62a-7c6b58f87dba` | `c9dae19d-dc07-4667-9c07-64a20238c5a3` |

낮 후보(미채택): R4 `d5878bb7…`, R5 `b6d5ae2b…`, R6 `fe073c21…`, R7 `a9fb1fa0…`, R8 `c269a1b7…`, R9 `3a611a3a…`

파일: `assets-raw/backgrounds/r{4..9}-{morning,day,sunset,night,late}-*.png`

**검수 메모**
- 마즐리스 캘리그래피: "أهلاً وسهلاً بضيوفنا الكرام" (어서 오세요, 귀한 손님들) 바르게 써짐. 샤이카가 아랍어 원어민이라 글자가 깨진 후보(2)는 뺐다.
- 복도의 어린 시절 사진 4장: 네 자매의 **뒷모습만** (얼굴 없음 규칙 지킴). 문 3개 장식 각각 다름 (화환 / 메모·스티커 / 걸이 팻말).
- 계단: 중간 층계참 + 청록·골드 스테인드글라스. 옥상: 담장 위 평평한 자리, 물탱크, 빨랫줄 시트, 미나렛, 바다.
- 옥상 밤 = 줄전구 켜짐, 늦은 밤 = 달과 별.
- 마즐리스에 바쿠르 연기가 피어오르는 장면이 있다 → 앱에서 진주가 마즐리스에 있을 땐 연기 없는 쪽을 쓰거나 그대로 두고 "문 앞에서 코 찡긋" 설정과 연결.
- 크레딧: 낮 12장 + 시간대 24장 = 36장 × 2 = 72

---

# 집 전체 그림 (인형의 집 단면도) — 2026-12-01

- 밑그림: 방 9장(낮)을 층별 칸에 붙인 콜라주 (`assets-raw/house/guide.png`) → GPT Image 2.6 (medium, 2k, 1:1)로 한 채의 단면도로 다시 그림.
- 시안 3장 중 **2번 채택** (`d178ca1a-8770-48c9-b1e9-d9ecfc82b169`): 구름·부겐빌레아, 미나렛·글씨 없음.
  미채택: `4c7faf0b-bbed-4568-8c51-a1bb36327f30`, `871b939c-e3ee-4a32-96b3-0c3eb24f7c5f`
- 시간대 (채택본을 참고 이미지로, 구도 같게): 아침 `bd6138ed-ce5a-4aca-833c-aee59c838625`, 노을 `3de3bc5e-d57f-447b-8ab6-1f6ce6d315fd`, 밤 `7009d86f-361c-4aec-b088-11d99a53eaa3`, 늦은 밤 `f86496b9-95b0-41dd-a1a5-f2ac9b8b37cc`
- 파일: `public/assets/house/house-{morning,day,sunset,night,late}.webp` (2048², 원본 `assets-raw/house/`)
- 방 칸·바닥 띠·계단 길 좌표: `src/scene/HouseView.tsx`의 `RAW`, `STAIRS` (1024 기준 px). 그림을 바꾸면 다시 잰다.
- 달리기: 새로 만들지 않고 우다다 클립(a042-zoomies)을 스프라이트로 (`tools/build_house_sprites.py`).
- 크레딧: 이미지 7장 × 1.75 = 약 12 → 잔액 247.7
