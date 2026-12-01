# M1-4. 진주 동작 클립 제작 (P1 동작)

> 작성일: 2026-11-30
> 관련: [동작 목록](../actions.md) · [영상 모델 시험](m1-video-test.md) · [캐릭터 시트](m1-character-sheet.md)

## 방식

- 모델: **MiniMax H3 Max** (768p, 3:4, 5초, 12.5 크레딧)
- 시작 이미지 = 끝 이미지 = 기준 자세 → 같은 자세끼리 클립을 이어 붙일 수 있다.
- 흰 배경 → `tools/matte.py`로 알파 패킹 MP4 (위: 색, 아래: 알파)
  - 소품(밥그릇, 박스, 스크래처, 쇼핑백, 손)이 있는 클립은 `--props`: 첫 프레임의 소품을 고정 불투명 마스크로 쓴다.
- 일괄 처리: `bash tools/fetch_and_matte.sh 목록.txt` (`PROPS=1`이면 소품 모드)
- 검수: `python tools/strip.py 출력.png 클립...` (프레임 6장), `python tools/check_alpha.py 클립...` (가장자리 잘림·얼룩)
- 파일: `assets-raw/clips/{raw,packed,preview}/` (git 제외)

### 교훈

- 고양이가 화면을 꽉 채우면 큰 동작(점프, 기지개, 꼬리)에서 **화면 밖으로 잘린다** → 기준 이미지에 흰 여백을 붙여 고양이를 작게 만든 **pad 버전**을 올려서 쓴다.
- "카메라가 따라간다"고 쓰면 흰 배경 위에서 **제자리 걷기(러닝머신)** 클립이 된다 → 앱에서 진주를 옮기며 재생하면 걷기.
- "invisible hand"라고 쓰면 진짜 손이 나온다 → "no people, no hands"로 막는다.
- "물줄기"를 쓰면 화면에 물줄기가 그려진다 → 보이지 않는 대상은 언급하지 않는다.
- 입을 벌리는 "pink mouth" 류 문구가 NSFW 오탐을 낸 적 있다 → 표현을 바꿔 재시도.
- Higgsfield 이미지 배경 제거도 소품(흰 그릇)을 지워 버려서 못 쓴다.

## 기준 자세 (검은 털, 흰 배경, 3:4)

| 자세 | job_id / media_id | 파일 (`assets-raw/pearl/poses/`) |
|---|---|---|
| 정면 앉기 | `c9fbf040-89ad-4d2a-906d-d256e289de2f` | sit.png |
| 정면 앉기 pad | `85104cfc-7bd6-4f7b-a8b4-234af11cf9e0` (업로드) | pad-sit.png |
| 식빵 | `3ef1936f-1776-4929-a733-cd93caabf06b` | loaf-b.png |
| 서기 정면 | `d46359b4-859b-42d9-909c-2b91cc93186b` | stand-a.png |
| 서기 정면 pad | `bc0f5626-5755-4a97-8363-48576c560ca9` | pad-stand-a.png |
| 옆모습 서기 | `05efe0f4-343a-41f0-9442-101bf08542a7` | side-a.png |
| 옆모습 서기 pad | `48762f40-8bf5-4377-ad8b-005bee3d931a` | pad-side-a.png |
| 옆으로 눕기 | `870bd2bc-3b03-4e21-8b47-7a83856f2cb8` | lie-a.png |
| 뒷모습 앉기 | `5912677b-3744-485c-aefd-a851d35d8238` | back-a.png |
| 사냥 자세 | `e2cf59c7-9c0d-41d1-bcc4-4f2e3f026814` | crouch-a.png |
| 사냥 자세 pad | `85fb5de5-5bd2-4a88-9891-89d29770d3fc` | pad-crouch-a.png |
| 도넛 잠 | `085cc6e8-ba4c-43cb-9317-27da8efd8fe6` | (캐릭터 시트) |
| 밥 먹기 + 그릇 | `b1d7462f-2fa7-42b9-acd6-6569f9c9150c` | eat-a.png |
| 물 마시기 + 그릇 | `1b96a7e0-f7d8-44ee-b5ea-3bcd756111a3` | drink-a.png |
| 박스 | `49c8dc39-43e0-44a6-924a-4163eca025aa` | box.png |
| 쇼핑백 | `d9d7536a-7dcf-43b1-b53c-50f479468183` | bag.png |
| 스크래처 | `570bbfa3-02d3-4155-8412-5e7cbec81bb9` | scratch.png |
| 츄르 (빨간 손톱 손) | `f47cccb3-7925-48ea-bb47-1cc46f0ee0f5` | churu.png |

## 완성 클립 (✅ 채택 · ⚠️ 다시 만들기)

| # | 동작 | 클립 이름 | job_id | 상태 |
|---|---|---|---|---|
| 1 | 하품 | a001-yawn | `acdf221e` (시험) | ✅ |
| 2 | 앞으로 기지개 | a002-stretch | `5c534c90-c003-43a6-8ac0-0f473e59f528` | ✅ (pad) |
| 4 | 세수 | a004-face-wash | `bcad1bb7-b67c-4e08-8a1d-619e7db42b55` | ✅ |
| 6 | 식빵 굽기 | a006-loaf | `cdccbf05-b754-45ec-a4c9-26b018ce42f4` | ✅ |
| 8 | 두리번거리기 | a008-look-around | `213285a1` (시험) | ✅ |
| 9 | 귀 레이더 | a009-ear-radar | `cb57f695-0b15-485c-b8a7-e273fbd2e3b8` | ✅ |
| 15 | 물 마시기 | a015-drink | `47675aa5-f08a-47a8-a17b-b8dd55619735` | ✅ (props) |
| 16 | 도넛 잠 | a016-donut-sleep | `f3cf6b23-fec6-4387-a203-dff50c6c5576` | ✅ |
| 21 | 에어컨 앞 녹아내리기 | a021-ac-melt | `1e55544f-79e2-42fc-a26c-6b97812d1d09` | ✅ |
| 27 | 밥 먹기 | a027-eat | `2059622b-e0a6-4ff3-9fc0-4f13adf1c291` | ✅ (props) |
| 28 | 입맛 다시기 | a028-lick-lips | `56eabcdc-87cb-4827-9cec-ae52b9f8296f` | ✅ |
| 29 | 밥 달라고 울기 | a029-meow-food | `50d702f0-82b2-4296-8440-4f5282e0027a` | ✅ |
| 34 | 엉덩이 씰룩 | a034-butt-wiggle | `00988063-de70-4f69-b948-44198d818892` | ✅ (pad) |
| 35 | 덮치기 | a035-pounce | `fb73b503-d9c5-4f2d-8f15-80362b785828` | ✅ (pad) |
| 36 | 점프 캐치 | a036-jump-catch | `71d30c57-b1ba-4851-b3f1-68f8a472f360` | ✅ (pad-sit-small `cd2cb743-4f5b-4ef1-9b6c-5d45d36dd509`, 정점에서 0.3초 귀가 위에 닿음) |
| 44 | 박스 입장 | a044-box | `3ea2bfde-3f2a-44b1-96d8-515b6a164320` | ✅ (props, 박스 밑 흰 줄 다듬기) |
| 51 | 스크래처 긁기 | a051-scratcher | `91464bc2-1669-46c2-ab9f-8e6160b73545` | ✅ (props) |
| 59 | 느린 눈 깜빡임 | a059-slow-blink | `6dbcf947-7564-4379-9ab3-ace1e11b3d94` | ✅ |
| 60 | 머리 박치기 | a060-head-bump | `316539cf-071f-4a8b-ba05-609410939f62` | ✅ 화면 가까이 오는 클로즈업 연출 |
| 62 | 꾹꾹이 | a062-knead | `d7e992ac-70f3-4c9f-aefd-62b6fd626dae` | ✅ |
| 63 | 골골 눈 감기 | a063-purr-pet | `4d0e021d-9d0a-41ec-bae6-89f6273dc339` | ✅ |
| 64 | 턱 들기 | a064-chin-up | `971ead13-edbf-476d-aa27-05de62211d2a` | ✅ |
| 67 | 화면 킁킁 | a067-sniff-screen | `a189b5a7-ec64-4b39-9ce3-65262cb0d383` | ✅ 클로즈업 연출 |
| 68 | 마중 (걷기) | a068-walk | `c1b86162-098b-426e-9e72-8c02dfaec308` | ✅ 제자리 걷기 |
| 70 | 삐짐 등 돌리기 | a070-sulk | `61843e11-cd07-4989-9062-02b2bf69b169` | ✅ |
| 72 | 꼬리 탁탁 | a072-tail-thump | `e9853b95-feb5-4386-9680-4e1760e14508` | ✅ |
| 76 | 채터링 | a076-chatter | `dfeff17a-f6cb-442d-8d1c-c7eef0a2875a` | ✅ |
| 80 | 향수 재채기 | a080-sneeze | `b65296fa-6b72-4fc2-8794-321daa000da4` | ✅ |
| 32 | 츄르 핥기 | a032-churu | `0ef74864-bc4d-4183-b4ad-02ec2276d95d` | ✅ (props, 빨간 손톱 손이 화면 오른쪽 위에서 들어옴 → 앱에서 화면 가장자리에 붙여 배치) |
| 37 | 레이저 쫓기 | a037-laser | `0f5a46b2-8cc6-4c4b-9f46-0fb59297f257` | ✅ (제자리에서 툭툭) |
| 42 | 우다다 | a042-zoomies | `38fd3784-656f-4ced-988b-ad724a0443c0` | ✅ 제자리 달리기 (앱에서 이동) |
| 26 | 밥그릇으로 달려오기 | (a042/a068 재사용) | | ✅ 앱에서 달리기·걷기 클립을 밥그릇 쪽으로 이동 |
| 49 | 눈 맞추고 밀어 떨어뜨리기 | a049-push-off | `b609d76f-410a-4df8-a6f7-452df77bb98e` | ✅ (`--props-dynamic`, 끝 프레임엔 립스틱 없음) |
| 61 | 몸 비비기 | a061-body-rub | `860490cd-5c48-4e6e-b28b-c408762f689d` | ✅ 화면에 볼 비비기 클로즈업 |
| 65 | 배 함정 냥펀치 | a065-belly-trap | `f4bcf9af-3537-4716-b36d-c61ba1d27f62` | ✅ |
| 78 | 향수병 냄새 맡기 | a078-perfume-sniff | `013c0909-1a24-4830-936b-25fd5694dc79` | ✅ (props, 화장대 상판이 좌우 끝까지 닿음 → 화장대 장면은 화면 폭 전체로 배치) |
| 83 | 쇼핑백 입장 | a083-shopping-bag | `cefa89c2-84b4-45e6-898c-e66b98c289f6` | ✅ (props) |
| 88 | 드립커피 구경 | a088-coffee-watch | `9024a538-b3c3-4752-8706-12066308bff8` | ✅ |
| 92 | 비행기 눈으로 쫓기 | a092-plane-watch | `1b2ab0c2-1c7d-4dc5-9486-38ba47ffe481` | ✅ (귀가 0.5초 위에 닿음) |

화장대 기준 이미지: `aa26adaf-3e35-4885-a1ab-53911de4a82e` (vanity-a.png)

## 결과 요약 (2026-11-30)

- **P1 40개 중 40개 확보** (26번은 달리기·걷기 클립 재사용)
- 영상 47편 생성 (다시 만들기 9편 포함), 이미지 26장, 사용 약 620 크레딧 → **잔액 501.1**
- 다듬을 것: 박스 밑 흰 줄, 점프 정점 0.3초 귀 닿음, 비행기 0.5초 귀 닿음


## M1-6. P2 동작 (2026-11-30)

방식은 P1과 같다. 뒷모습 클립은 꼬리가 왼쪽 끝에 닿아서 `pad-back`(`04d655ec-f6c7-4708-814b-c2ffcadfa455`)으로 다시 만들었다.

| # | 동작 | 클립 이름 | job_id | 상태 |
|---|---|---|---|---|
| 5 | 첼로 자세 그루밍 | a005-cello-groom | `1674ccfe-4b79-4968-aff6-39af21149c8d` | ✅ |
| 10 | 부르르 털기 | a010-shake | `60816e29-5538-4ef5-af82-4338cfabbb77` | ✅ (pad-stand, 흔들림은 약한 편) |
| 11 | 블렙 | a011-blep | `95723589-3ac1-4dbf-b0e6-0a080707bb2f` | ✅ |
| 12 | 허공 응시 | a012-stare | `1a8e2138-f0c9-4c02-80e9-395766860892` | ✅ |
| 18 | 눈 가리고 잠 | a018-cover-eyes | `fe2da504-0161-4fbc-a93d-ad44065bd0e9` | ✅ |
| 19 | 꿈꾸기 | a019-dream | `a139ea2e-5de9-4d62-ba7d-f41283010a08` | ✅ |
| 22 | 타일 바닥 쭉 뻗기 | a022-tile-stretch-v2 | `8611d967-f871-487c-94df-1e880b908876` | ✅ (pad-lie `6f4706a5`, v1 `43065e23` 뒷발 잘림) |
| 31 | 모래 덮는 시늉 | a031-pretend-bury | `7a447c60-1a48-4fb3-bacc-7b8e5282f56a` | ✅ (props) |
| 33 | 냉장고 앞 대기 | a033-fridge-wait | `8e405f8d-33bf-4592-a949-d22dac3461ab` | ✅ |
| 38 | 레이저 어디 갔지 | a038-laser-where | `7656f9bb-f4b6-4354-953a-8270bf466dae` | ✅ (pad-crouch) |
| 45 | 박스 잠망경 | a045-box-periscope | `531927dd-6b2e-4395-b10e-1f953efb6bf8` | ✅ (props) |
| 52 | 소파 몰래 긁기 | a052-sofa-scratch-freeze | `9750f4ab-5dc3-4f16-90a7-a7d8398c48da` | ✅ (props, 꼬리가 0.6초 오른쪽 끝에 닿음) |
| 53 | 문 열어 줘 → 안 들어감 | a053-door-no-go | `61a55e62-bedd-4cb0-bef1-d70829155b8c` | ✅ (pad-back) |
| 71 | 화면 톡 | a071-screen-tap | `af183918-cb63-4d20-960b-15171db94c7c` | ✅ (pad-sit) |
| 73 | 귀 젖히고 하악 | a073-hiss | `f0070b5d-37c7-4c5d-b445-640c08a6a00e` | ✅ (입은 거의 안 벌림, 귀 젖히기 위주) |
| 74 | 할로윈 자세 | a074-halloween | `d21e7eaf-67fc-4842-a549-ece66bc2ef57` | ✅ (pad-side) |
| 77 | 으엑 표정 | a077-flehmen | `a1cab751-3cae-42bf-9b39-2248eef178bd` | ✅ (하품에 가까운 큰 입) |
| 79 | 향수병 툭 | a079-perfume-pat | `c1d25454-9cec-40f3-bb4c-593f53a472f5` | ✅ (props, 화장대 상판 전체 폭) |
| 84 | 핸드백 속 빼꼼 | a084-bag-peek | `30b61ae4-c207-4c9e-b5f6-e07ee07fe9b9` | ✅ (props, 쇼핑백 기준 이미지) |
| 89 | 원두 봉지 소리 반응 | a089-bean-rustle | `985c8630-4f61-4add-807d-1b48ec0da9d2` | ✅ (첫 시도 NSFW 오탐 → 문장 바꿈) |
| 93 | 비행기 소리 귀 쫑긋 | a093-plane-ear | `2ba88712-d44b-4aab-9bf9-e0ed6a3184e7` | ✅ |
| 95 | 마즐리스 손님 놀이 | a095-majlis-guest | `7534c8fd-5a91-4c42-a39a-6363c6f42421` | ✅ |
| 97 | 노을 바라보기 (P3) | a097-sunset-watch-v2 | `d38f7adf-aa2b-4d17-af6f-532bb8b128b0` | ✅ (pad-back, v1 `a9c6d76d` 꼬리 잘림) |
| 98 | 언니 방 앞 대기 | a098-door-wait-v2 | `27d6db24-fb7a-47f9-acbe-f9d380419cc3` | ✅ (pad-back, v1 `03f4bf4c` 꼬리 잘림) |

- 계단 오르내리기: 따로 만들지 않고 앱에서 걷기 클립(a068)을 계단 경로를 따라 옮겨 재생한다.
- 결과: P2 22개 + P3 1개 확보, 영상 26편, 약 325 크레딧 → **잔액 104.1**
- (아래 M1-7에서 나머지 20개를 모두 만들었다)

## M1-7. 나머지 P2 동작 (2026-11-30, 충전 후)

새 기준 이미지 18장 (`assets-raw/pearl/poses/`, 흰 배경 3:4):

| 파일 | job_id | 쓰임 |
|---|---|---|
| belly.png | `adab74c3-c017-40d3-9104-c2319c6c207f` | 발라당 잠, 배 허락 |
| tower.png | `09b0a45b-c4e7-4932-a1eb-1d4612944473` | 캣타워 잠 (기둥이 화면 아래 끝까지 → 앱에서 타워 아래 부분과 이어 배치) |
| clothes.png | `d3ddf235-a541-4a6b-b4f8-11235a205e56` | 옷 위 잠 |
| emptybowl.png | `61964e66-2890-45f8-baae-b9de26c4360b` | 빈 그릇 |
| ball.png | `2b82a5ca-b736-40df-b215-3d2f069b7eca` | 공 |
| toymouse.png | `a4a5c32f-8133-4bbe-b2f4-388dd82217ac` | 물어 오기 |
| kicker.png | `15a48eb8-0436-47bd-913a-6adcd492ae7c` | 토끼 킥 |
| paperbag.png | `9086f0b7-1bda-4ee9-88b2-f466712a34f2` | 종이봉투 |
| cup.png | `465c8679-e8f5-440f-b30a-ec9daf7322c0` | 찻잔 톡톡 |
| doorpaw.png | `bfffac8f-63f1-4e84-9a24-f99237610bbb` | 문틈 앞발 (문 아래쪽 클로즈업, 화면 폭 전체) |
| cabinet.png / pad-cabinet.png | `26740c23-...` / `2e53b50c-cf39-47e2-96c3-b30e10563394` (업로드) | 점프 실패 |
| gift.png | `4198f997-4225-4767-9cba-7ad1e0ebc200` | 선물 배달 |
| mirror.png | `6ec28016-0f66-47e3-b1fb-67c38842c587` | 거울 |
| wardrobe.png | `6f603766-72e4-4514-92e6-3329f79ba940` | 옷장 (드레스가 위 끝까지, 클로즈업) |
| mug.png | `3e3fd895-9084-4e57-a18a-9851b98d1085` | 머그 |
| blinds.png | `44c0886f-e069-4846-af05-6b4e1acfbaf1` | 블라인드 (클로즈업, 화면 폭 전체) |
| pad-lie.png | `6f4706a5-e3d6-4795-ba58-9e8361170cce` | 타일 쭉 뻗기 |

`matte.py --shadow` (`SHADOW=1`) 추가: 흰 소품이 없는 클립에서 소품 밑 회색 그림자를 흰 얼룩 대신 반투명 그림자로 남긴다. 흰 그릇·크림색 옷·밝은 사이잘 기둥이 있으면 구멍이 나므로 쓰지 않는다.

| # | 동작 | 클립 이름 | job_id | 상태 |
|---|---|---|---|---|
| 3 | 뒷다리 기지개 | a003-hind-stretch | `aad29af6-f789-4ea4-931b-58423624292b` | ✅ (pad-side) |
| 14 | 민망함 그루밍 | (a004 재사용) | | ✅ 점프 실패 뒤 세수 클립 |
| 17 | 발라당 잠 | a017-belly-sleep | `86de8e85-dbc1-43f1-8697-d7a0ef2167c8` | ✅ |
| 23 | 캣타워 꼭대기 잠 | a023-tower-sleep | `e4ccbb83-854b-4f18-8594-e32f5552c4d3` | ✅ (props) |
| 25 | 샤이카 옷 위 잠 | a025-clothes-sleep | `4334342e-eaba-4df8-8ce8-96221214173d` | ✅ (props, 꾹꾹이 포함) |
| 30 | 빈 그릇 툭툭 | a030-empty-bowl | `c4ece6e0-eb8f-4241-ad50-8b2184e8800e` | ✅ (props) |
| 39 | 공 드리블 | a039-ball-dribble | `3bbbd8e9-227b-46b8-abd6-eff9cd9fca28` | ✅ (props-dynamic + shadow) |
| 40 | 물어 오기 | a040-fetch-drop | `383bd6a7-21c3-4f89-aedb-33963e4e3c53` | ✅ 걷기 클립으로 다가온 뒤 재생 |
| 41 | 토끼 킥 | a041-bunny-kick | `011a1891-705f-46f7-932e-348491553cf5` | ✅ (발차기는 약함. v2 `7a15ab79`는 격하지만 꼬리가 1.2초 오른쪽 끝에 닿아 보류) |
| 46 | 종이봉투 숨기 | a046-paper-bag | `c192f202-6c25-4bd4-87a2-889ca1a57e2e` | ✅ |
| 50 | 컵 톡톡 | a050-cup-tap | `ef7e6df9-23c6-4aa7-b1f7-8ac56b0be3ea` | ✅ (아랍 찻잔, 유리는 반투명으로 나옴) |
| 54 | 문틈 앞발 | a054-door-paw | `77bfd9ee-2749-489e-b268-803a719785b4` | ✅ 클로즈업 연출 |
| 55 | 점프 실패 | a055-jump-fail-v2 | `1201bb22-8b36-4648-8a25-1c0bef907de3` | ✅ (pad-cabinet, v1 `ba3eba95` 꼬리 잘림) |
| 58 | 선물 배달 | a058-gift | `c0393c76-f5cb-46c4-9fef-8683d8899ddf` | ✅ (빨간 머리끈 + 병뚜껑) |
| 66 | 배 허락 | a066-belly-pet | `7aecff0c-57d1-47bf-9132-e6a4f1a187b0` | ✅ (빨간 손톱 손이 오른쪽에서 들어옴, props-dynamic) |
| 69 | 따라다니기 | (a068 재사용) | | ✅ 걷기 클립 |
| 75 | 거울 속 고양이 | a075-mirror | `1932197e-62b9-4102-8dce-f931b3a1d74f` | ✅ (props-dynamic) |
| 85 | 옷장 탐험 | a085-wardrobe | `cccaeb1a-a793-4434-b154-0968a438cb5e` | ✅ 클로즈업 연출 |
| 90 | 머그잔 킁킁 | a090-mug-sniff | `b7bf4178-4a29-451a-a9c5-93daa51deda2` | ✅ |
| 94 | 블라인드 사이 얼굴 | a094-blinds | `ac374e80-1342-4565-bce9-1aedf79fef51` | ✅ 클로즈업 연출 |

- 결과: **P2 43개 전부 확보** (재사용 4개 포함). 이번 단계 사용 약 299 크레딧 (영상 22편, 이미지 18장) → **잔액 305.6**
