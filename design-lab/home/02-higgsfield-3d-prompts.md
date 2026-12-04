# 3D 그림 재료 프롬프트 (힉스필드)

홈 화면의 챌린지 칸에 들어갈 3D 메달을 만드는 프롬프트예요.
힉스필드는 영어 프롬프트가 더 잘 통해서 프롬프트는 영어로 적었어요. 그대로 복사해 붙여 넣으면 돼요.

## 먼저 알아 둘 것
- 한 화면에 3D 그림은 **하나만** 써요. 여러 개를 넣으면 장난감처럼 보여요.
- 모든 그림은 아래 **공통 스타일**을 똑같이 붙여서 만들어요. 한 장씩 따로 만들면 재질과 빛이 제각각이라 AI 티가 나요.
- 실제 장소나 실제 브랜드(나이키 등), 실제 대회 이름은 넣지 않아요.
- 만든 파일은 `assets/` 폴더에 넣어요.

## 1단계: 스타일 테스트 (3장)
같은 메달을 재질만 바꿔 3장 만들고, 앱 화면에 얹어 보고 하나를 골라요.

**공통 부분** (세 프롬프트에 모두 들어가요):

```
A single running medal, round, with a simple embossed outline of a running track oval on its face, no text, no numbers, no logo, short ribbon folded behind it. Centered, three-quarter view tilted 20 degrees, floating, soft shadow directly below. Plain flat light gray background (#F0F1F5), studio lighting from top left, sharp focus, product render, square 1:1.
```

**A. 무광 고무 (추천 후보)**: 공통 부분 뒤에 붙여요.

```
Material: matte black rubber body (#1E1F22) with one thin neon yellow-green accent ring (#EEFF4A). Soft-touch surface, subtle fine grain, no gloss, no metallic reflections.
```

**B. 금속**:

```
Material: brushed dark gunmetal with one thin neon yellow-green enamel ring (#EEFF4A). Fine brushed texture, restrained reflections, no gold, no chrome mirror finish.
```

**C. 반투명**:

```
Material: frosted translucent smoke-gray resin with one neon yellow-green core ring (#EEFF4A) glowing faintly inside. Soft subsurface light, no rainbow refraction, no glass sparkle.
```

**고르는 기준**
- 앱의 검정 · 형광 노랑과 같이 놓았을 때 따로 놀지 않는가
- 80 × 80 정도로 작게 줄여도 무엇인지 알아보이는가
- 장난감이나 게임 아이템처럼 보이지 않는가

## 2단계: 고른 스타일로 메달 세트
1단계에서 고른 재질 문장을 `[고른 재질]` 자리에 넣어요. 메달 얼굴의 무늬만 바꿔요.

```
A single running medal, round, with [무늬] embossed on its face, no text, no numbers, no logo, short ribbon folded behind it. Centered, three-quarter view tilted 20 degrees, floating, soft shadow directly below. Plain flat light gray background (#F0F1F5), studio lighting from top left, sharp focus, product render, square 1:1. [고른 재질]
```

| 파일 이름 | 쓰는 곳 | `[무늬]`에 넣을 말 |
|---|---|---|
| `medal-weekly-best.webp` | 홈 챌린지 칸 (주간 최고기록) | `a simple upward arrow made of three track lanes` |
| `medal-first-run.webp` | 첫 러닝 완료 | `a single running shoe footprint outline` |
| `medal-streak.webp` | 연속으로 달린 날 | `seven small dots in a row, the last one larger` |

**아직 못 받은 메달** (흐린 회색): 같은 프롬프트 끝에 아래를 붙여요.

```
Locked state: entire medal in flat matte light gray (#DFE1E7), no accent color, lower contrast.
```

## 3단계: 메달 받는 순간 (짧은 영상, 선택)
2단계에서 만든 그림을 시작 이미지로 넣고 영상으로 만들어요. 기록을 갱신한 순간 한 번만 재생할 거예요.

```
The medal rotates once around its vertical axis, slow and smooth, then settles back to the starting pose. A single soft highlight sweeps across the accent ring. Camera locked, background unchanged, no particles, no confetti, no lens flare. 3 seconds, seamless start and end frame.
```

## 만든 뒤 확인
- [ ] 배경을 지워서 투명하게 했나 (힉스필드에서 안 되면 피그마의 배경 제거를 써요)
- [ ] 글자나 숫자가 섞여 들어가지 않았나 (AI가 멋대로 넣는 글자는 대부분 깨져 있어요)
- [ ] 세 메달의 빛 방향과 기울기가 같은가
- [ ] 파일 하나가 500KB 안쪽인가
- [ ] 시안의 3D 메달 자리 크기에 맞는가 → 자리 크기: (시안을 받은 뒤 여기에 적기)

## 지도에는 쓰지 않아요
앱의 지도는 실시간으로 움직이는 진짜 지도라서, 고정된 그림을 얹을 수 없어요.
지도의 입체 느낌은 나중에 코드로(지도 기울이기, 경로가 그려지는 움직임) 넣어요.
