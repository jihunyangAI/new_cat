# M1-1. 진주 캐릭터 시트 제작 계획

> 작성일: 2026-11-30
> 상태: ✅ **1차 생성 완료** (16장, 32 크레딧 사용, 잔액 1,357.1) → 개발자 선택 대기

## 결과 (2026-11-30)

- Higgsfield 레퍼런스 업로드 media_id: `f9c806c6-074f-4eda-9a06-43cb46953f69`
- 원본 파일: `assets-raw/pearl/character-sheet/` (git 제외, 용량이 커서)
- 아래 job_id는 이후 영상·합성 생성에서 **참고 이미지로 그대로 재사용**할 수 있다.

| 장면 | a (job_id) | b (job_id) | Claude 추천 |
|---|---|---|---|
| CS1 턴어라운드 | `4dfb479a-cec7-4dea-9624-29aded43f6e7` | `7a3f786b-b72e-4fb9-a6c7-5ae371e7e973` | b (앉은 자세가 더 통통하고 레퍼런스와 비슷) |
| CS2 얼굴 | `8fd00cd4-ef56-4d80-87ac-f56aadc90ca0` | `bd5358e4-e432-4e5e-a4e7-902a88067ab4` | a (털 색이 더 검고 시크한 표정) |
| CS3 정면 앉기 | `7218c5a0-d73b-4948-997a-02aea3ab00f0` | `b93d70db-2ac4-438c-b4a5-2781cd7aba76` | b |
| CS4 식빵 | `68dbab71-9ab9-4a29-8db4-b9258c9eda30` | `c76dd068-3b02-43e5-b2ba-bc49fed587cc` | b |
| CS5 도넛 잠 | `3481ac18-ed4a-452e-9764-ba44da625bd6` | `16413a83-d271-4093-809b-9a7bb31e244a` | b (둘 다 너무 완벽한 공 모양 → 다시 만들기 후보) |
| CS6 걷기 | `a1b0035b-22ab-4ca0-bc8e-789262c09848` | `991310c3-462b-49d0-a9bd-ba7872b3c644` | a |
| CS7 표정 4컷 | `9e7e34f7-5a66-498c-ad8b-251b1f4796b5` | `7929f016-f98f-468f-a9ba-382d3900481a` | a |
| CS8 소파 포즈 | `4b6e8874-cdfb-4698-8833-d2edac09b0e2` | `f1fcaf4a-1498-4480-a039-fff3e41bd2f8` | a |

**검수 메모**
- ✅ 16장 모두 같은 고양이로 보인다: 동글납작한 얼굴, 짧은 코, 작고 낮은 귀, 호박색 눈, 통통한 몸, 시크한 표정.
- ⚠️ 털 색이 레퍼런스보다 **약간 갈색(초콜릿) 쪽**으로 기울었다. 레퍼런스는 더 새까맣고 빛 받은 곳이 차콜·스모키 그레이. → 다음 생성부터 "jet black, cool charcoal-grey sheen, not brown" 쪽으로 조정.
- ⚠️ CS8 발바닥 젤리가 회색·분홍빛. 레퍼런스는 까맣다. → "pure black paw pads" 강조.
- ⚠️ CS5 도넛 잠이 지나치게 완벽한 공 모양이라 부자연스럽다. → 다시 만들기.

### ✅ 털 색 수정판 = 최종 기준 이미지 (2026-11-30, 개발자 승인 "이 정도면 좋아")

털을 **순수한 검정 + 차가운 차콜 광택**으로, 발바닥 젤리를 **검정**으로 고친 최종 기준. 이후 모든 생성은 아래 이미지를 참고 이미지로 쓴다.

| 용도 | 채택 job_id | 파일 |
|---|---|---|
| ⭐ 얼굴 기준 | `a5fab2e2-14a0-40c1-ba4f-d975886d089c` | fix-face-a.png |
| ⭐ 정면 앉기 (기본 자세) | `c9fbf040-89ad-4d2a-906d-d256e289de2f` | fix-sit-a.png |
| ⭐ 잠 (자연스러운 초승달 자세) | `085cc6e8-ba4c-43cb-9317-27da8efd8fe6` | fix-sleep-a.png |
| ⭐ 소파 포즈 (검은 젤리) | `41b4aec7-0dee-47f2-8b59-11352415bf98` | fix-sofa-a.png |
| 각도 기준 (턴어라운드) | `7a3f786b-b72e-4fb9-a6c7-5ae371e7e973` | cs1-b.png (털 색은 수정판 기준으로 볼 것) |
| 표정 기준 | `9e7e34f7-5a66-498c-ad8b-251b1f4796b5` | cs7-a.png |
| 걷기 기준 | `a1b0035b-22ab-4ca0-bc8e-789262c09848` | cs6-a.png |

**진주 묘사 고정 문구 (이후 모든 프롬프트)**
> the same adult female cat shown in the attached reference images, an Exotic Shorthair type: round flat face with full cheeks, short nose, small rounded low-set ears, large round copper-amber eyes, chubby cobby round body, short thick legs, thick tail, calm aloof expression; pure jet black fur with a cool smoky charcoal-grey sheen, NOT brown, pure black paw pads

---

## 원래 계획
> 관련: [기획서 6.0 외형](../plan.md) · [레퍼런스 사진](../ref/pearl.png) · [개발 계획 M1](../roadmap.md)

## 목적

이후 만들 **모든 배경 합성과 영상의 기준이 되는 진주 이미지**를 만든다.
AI가 같은 고양이를 계속 똑같이 그리게 하려면, 먼저 "이게 진주다"라는 기준 이미지 세트가 있어야 한다.

## 도구와 설정

| 항목 | 값 |
|---|---|
| 서비스 | Higgsfield (Plus, 남은 크레딧 1,389.1) |
| 모델 | **GPT Image 2.6** (사진 수준 실사, 참고 이미지 사용 가능) |
| 품질 | high, 2K |
| 참고 이미지 | `doc/ref/pearl.png`를 Higgsfield에 업로드해서 모든 생성에 첨부 (업로드는 무료) |
| 변형 수 | 장면마다 **2장**씩 만들어서 더 진주 같은 쪽을 고른다 |
| 배경 | 흰색 또는 연한 크림색 단색 (나중에 배경 제거, 영상 시작 프레임으로 쓰기 쉽게) |

## 진주 묘사 (모든 프롬프트 공통)

레퍼런스 사진에서 뽑은 특징. 모든 문구에 똑같이 넣어서 진주의 생김새를 고정한다.

> the same adult female black cat from the attached reference photo, an Exotic Shorthair / British Shorthair type: round flat face with full cheeks and a short (not extreme) nose, small rounded ears set wide and low on the head, large perfectly round copper-amber eyes with a slight gold-green tint, a calm, slightly sleepy and aloof expression, very dense plush short coat that is solid jet black with a subtle warm charcoal-brown sheen where light hits it, chubby cobby round body, short thick legs, black paw pads, thick medium-length tail, no white markings anywhere

## 만들 이미지 (8장면 × 2변형 = 16장)

| # | 장면 | 비율 | 용도 |
|---|---|---|---|
| CS1 | **턴어라운드 시트**: 정면 앉기 / 3/4 / 옆모습 / 뒷모습 4컷 | 16:9 | 모든 각도의 기준 |
| CS2 | **얼굴 클로즈업 정면** (눈, 코, 귀, 수염) | 3:4 | 얼굴 기준. 대화 아이콘, 앱 아이콘 후보 |
| CS3 | **정면 앉기 (꼬리 감고)** 전신 | 3:4 | 기본 대기 자세 (동작 7번), 영상 시작 프레임 |
| CS4 | **식빵 자세** 3/4 측면 | 3:4 | 동작 6번 |
| CS5 | **도넛 잠** (동그랗게 말고 꼬리로 코 덮기) | 3:4 | 동작 16번 |
| CS6 | **걷기 옆모습** (꼬리 세움) | 16:9 | 이동 클립, 마중 (68번) |
| CS7 | **표정 시트**: 무심(기본) / 기분 좋음(눈 가늘게) / 놀람(동공 큼) / 졸림 4컷 | 16:9 | 감정 표현 기준 |
| CS8 | **소파 포즈**: 레퍼런스 사진처럼 앞발을 쭉 내밀고 기대 앉기 | 3:4 | 거실 대표 포즈 |

### 프롬프트 (영어로 생성, 공통 묘사는 `[PEARL]`로 표시)

**CS1 턴어라운드**
> Character turnaround reference sheet of a real cat, four consistent full-body views in a row evenly spaced — front view sitting, three-quarter view sitting, side profile standing, back view sitting — [PEARL], identical cat with identical proportions and coat in every view, seamless pure white studio background, soft diffused studio lighting, photorealistic pet photography, sharp focus on fur texture, natural anatomy, no text, no watermark, no labels, no frame borders, no other animals, no props

**CS2 얼굴 클로즈업**
> Close-up portrait photo of the face of [PEARL], looking straight at the camera, eyes fully open showing the round copper-amber irises with naturally muted catchlights, whiskers and ear fur visible, seamless warm cream background, soft diffused window light, photorealistic macro pet photography, sharp focus on eyes and fur texture, no text, no watermark

**CS3 정면 앉기**
> Full-body photo of [PEARL] sitting upright facing the camera with the tail neatly wrapped around the front paws, calm elegant posture, whole cat in frame with space around it, seamless pure white studio background, soft even studio lighting, photorealistic pet photography, sharp fur detail, no text, no watermark, no props

**CS4 식빵 자세**
> Full-body three-quarter view photo of [PEARL] in a relaxed "loaf" pose with all paws tucked under the round body, eyes half closed and content, seamless pure white studio background, soft even studio lighting, photorealistic pet photography, no text, no watermark, no props

**CS5 도넛 잠**
> Top-down three-quarter photo of [PEARL] fast asleep curled into a tight round ball with the thick tail covering the nose, peaceful, seamless pure white studio background, soft even lighting, photorealistic pet photography, no text, no watermark, no props

**CS6 걷기 옆모습**
> Full-body side profile photo of [PEARL] walking from left to right mid-stride with the tail held straight up and the tip slightly curved, friendly greeting posture, whole cat in frame, seamless pure white studio background, soft even studio lighting, photorealistic pet photography, no text, no watermark, no props

**CS7 표정 시트**
> Expression reference sheet of a real cat, four head-and-shoulders photos of the same cat in a row — neutral aloof expression, happy content expression with eyes narrowed in a slow blink, surprised alert expression with wide dilated pupils and ears forward, sleepy expression with heavy half-closed eyes — [PEARL], identical cat in every panel, seamless warm cream background, soft diffused lighting, photorealistic pet photography, no text, no watermark, no labels, no frame borders

**CS8 소파 포즈**
> Photo of [PEARL] lounging on a beige textured fabric sofa against a soft cushion, one front leg stretched straight forward showing the black paw pads, the other paw tucked, slightly sleepy aloof gaze toward the camera, warm cozy evening indoor light, photorealistic pet photography in the style of a casual phone photo but sharp, no text, no watermark

## 예상 크레딧

| 항목 | 계산 | 크레딧 |
|---|---|---|
| 8장면 × 2변형 | 16장 × 2 | **32** |
| 다시 만들기 여유 (진주와 안 닮은 장면만) | 최대 약 10장 × 2 | 최대 **20** |
| **합계** | | **약 32~52** (남은 크레딧 1,389.1 중) |

## 검수 기준

각 이미지가 아래를 만족해야 "진주"로 채택한다.

- [ ] 얼굴이 **동글납작**하고 코가 짧다 (너무 납작한 페르시안처럼 되지 않게)
- [ ] 눈이 **크고 동그랗고 호박색**이다
- [ ] 귀가 **작고 둥글고 낮게** 붙어 있다
- [ ] 털이 **완전한 검정**이고 흰 무늬가 없다. 빛 받은 곳에 은은한 차콜·갈색 기운
- [ ] 몸이 **통통하고 동그랗다**
- [ ] 발바닥 젤리가 **까맣다** (보이는 경우)
- [ ] 여러 장을 나란히 놓았을 때 **같은 고양이로 보인다**

## 진행 순서

1. 레퍼런스 사진을 Higgsfield에 업로드 (무료)
2. 16장 한 번에 생성 (32 크레딧)
3. 결과를 개발자에게 보여 주고 장면마다 더 나은 쪽 고르기
4. 안 닮은 장면만 다시 만들기
5. 채택된 이미지를 `assets-src/pearl/character-sheet/`에 저장하고 이 문서에 기록
