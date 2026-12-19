# 런크크 백엔드 API

ERD를 기준으로 만든 서버 API 목록입니다. 주소는 모두 `http://서버주소:8080` 뒤에 붙습니다.

## 내 PC에서 켜 보기 (DB 설치 필요 없음)

```powershell
cd backend
./gradlew bootRun --args='--spring.profiles.active=local'
```

- `local` 프로필로 켜면 H2라는 내장 DB를 써서 `backend/data` 폴더에 파일로 저장됩니다. 폴더를 지우면 처음 상태로 돌아갑니다.
- 처음 켤 때 크루 1개, 게시글 3개가 자동으로 들어갑니다. 코스는 서버와 똑같이 `src/main/resources/courses.json`에 적은 11개가 들어갑니다.
- 예시 계정은 `demo@runkk.app` / `runkk1234`입니다. 크루 "여의도 새벽런"의 크루장입니다.
- 서버(docker-compose)에서는 지금처럼 MySQL을 씁니다. `.env`에 `JWT_SECRET=아무 긴 문자열`을 추가해 주세요. 없으면 서버를 다시 켤 때마다 모두 로그아웃됩니다.

## 로그인 방식

1. 회원가입이나 로그인을 하면 응답에 `accessToken`이 옵니다.
2. 앱은 이 값을 저장해 두고, 이후 요청마다 `Authorization: Bearer <accessToken>` 헤더를 붙입니다.
3. 토큰은 14일 동안 유효합니다. 앱은 열 때마다 `POST /api/auth/refresh`로 새 토큰을 받습니다.

🔓 표시는 로그인 없이 부를 수 있는 API입니다. 로그인한 상태로 부르면 "저장함", "좋아요함" 같은 내 상태가 함께 옵니다.

## 오류 응답 모양

모든 오류는 같은 모양으로 옵니다. `message`는 앱 화면에 그대로 보여 줘도 되는 한국어 문장입니다.

```json
{ "status": 400, "message": "입력값을 다시 확인해 주세요.", "fields": { "password": "비밀번호는 영문과 숫자를 섞어 8자 이상으로 정해 주세요." }, "timestamp": "..." }
```

## 목록 응답 모양

목록은 `?page=0&size=20`으로 나눠 받습니다. 응답은 아래 모양입니다. `hasNext`가 true면 다음 페이지가 있습니다.

```json
{ "content": [...], "page": 0, "size": 20, "totalElements": 42, "hasNext": true }
```

## 회원가입, 로그인 `/api/auth` 🔓

| 방법 | 주소 | 설명 |
|---|---|---|
| POST | `/signup` | `email`, `password`(영문+숫자 8자 이상), `nickname`(2~12자), `agreedTerms`가 필요합니다. `agreedTerms`에는 `["SERVICE","PRIVACY","LOCATION","AGE14"]`가 모두 들어 있어야 합니다. 선택 항목은 `gender`, `birthYear`, `region`, `level`, `heightCm`, `weightKg`입니다. 메일 설정이 켜진 서버는 `/verify-code`로 인증한(30분 안) 이메일만 가입시키고, 아니면 400 "이메일 인증을 먼저 해 주세요."입니다. |
| POST | `/login` | `email`, `password`를 보냅니다. 응답은 `{ accessToken, tokenType, expiresIn, member }`입니다. 같은 곳(IP)에서 같은 이메일로 10분 안에 10번 틀리거나, 같은 곳에서 이메일을 바꿔 가며 50번, 접속한 곳과 상관없이 한 이메일로 100번 틀리면 10분 동안 429 "로그인을 여러 번 틀렸어요. 10분 뒤에 다시 시도해 주세요."입니다(서버 메모리, 서버를 다시 켜면 풀림). |
| POST | `/refresh` | 로그인 연장입니다(이것만 로그인 필요). 지금 토큰을 붙여 보내면 14일짜리 새 토큰을 `/login`과 같은 모양으로 돌려줍니다. 앱이 켤 때 · 다시 열 때마다 불러서, 14일 동안 앱을 안 열어야 로그인이 풀립니다. 이때를 마지막으로 앱을 연 때로 적어 두고, 14일이 지난 사람에게는 푸시를 보내지 않습니다. 토큰이 없거나 끝났거나 탈퇴한 회원이면 401입니다. |
| GET | `/check-email?email=` | `{ available: true/false }`를 돌려줍니다. |
| GET | `/check-nickname?nickname=` | 위와 같습니다. |
| POST | `/send-code` | 이메일 인증 코드 메일을 보냅니다. 본문은 `{ email, purpose: SIGNUP \| RESET }`입니다. 보냈으면 204입니다. 가입용(`SIGNUP`)인데 이미 가입한 이메일이면 409, 비밀번호 찾기용(`RESET`)인데 가입 안 한 이메일이면 404입니다(메일 안 보냄). 다시 받기는 1분 간격 · 하루 10번까지(넘으면 400 + 안내), 메일 보내기가 실패하면 503입니다. 메일 설정(`spring.mail.username`, 서버는 `.env`의 `MAIL_USERNAME`)이 없으면 메일은 보내지 않고 204만 줍니다. |
| POST | `/verify-code` | 이메일 인증 코드 확인입니다. 본문은 `{ email, code }`입니다. 맞으면 204이고, 그 이메일은 30분 동안 인증됨으로 기억합니다. 틀리면 400 "인증 코드가 맞지 않아요.", 5분이 지나면 400 "인증 코드가 만료됐어요. 다시 받아 주세요.", 5번 틀리면 400 "틀린 횟수가 많아요. …"입니다. 메일 설정이 없으면 설정 `runkk.auth.verify-code`(서버는 `.env`의 `AUTH_VERIFY_CODE`, 내 PC `local`은 `000000`) 하나만 통과합니다. |
| POST | `/password-reset` | 비밀번호 찾기입니다. 본문은 `{ email, code, newPassword }`입니다. 가입하지 않은(또는 탈퇴한) 이메일이면 404 "가입되지 않은 이메일이에요.", 코드가 틀리거나 인증하지 않았으면 400, 새 비밀번호는 회원가입과 같은 규칙(영문+숫자 8자 이상)입니다. 성공하면 204입니다. |

## 회원 `/api/members`

| 방법 | 주소 | 설명 |
|---|---|---|
| GET | `/me` | 내 정보입니다. 친구 코드(`friendCode`)도 들어 있습니다. |
| PATCH | `/me` | 프로필을 수정합니다. 보낸 칸만 바뀝니다. 프로필 사진 `profileImageUrl`은 `/api/uploads`로 올린 주소(`/uploads/…`)나 빈 글자(기본 이미지, null로 저장)만 받습니다(다른 주소는 400). 사진을 바꾸거나 지우거나 탈퇴하면 옛 사진 파일도 지웁니다(글이나 다른 회원이 같은 주소를 쓰면 남김). |
| DELETE | `/me` | 회원 탈퇴입니다. 본문은 `{ reason }`이고 생략할 수 있습니다. 이메일 · 닉네임 · 프로필을 지우고, 친구 관계를 지우고, 앞으로 있을 같이 달리기 약속을 취소하고, 가입한 크루에서 뺍니다. 크루장이었으면 가장 먼저 가입한 멤버가 크루장이 되고(알림 감), 혼자였으면 크루를 없앱니다. 러닝 기록 · 달린 경로 · 저장한 코스도 지웁니다(기록을 붙여 둔 글은 남기고 기록만 뗍니다). 글 · 댓글 · 후기는 지우지 않습니다. |
| PATCH | `/me/password` | 비밀번호 변경입니다. 본문은 `{ currentPassword, newPassword }`입니다. 현재 비밀번호가 틀리면 400 "현재 비밀번호가 맞지 않아요."가 오고, 새 비밀번호는 회원가입과 같은 규칙(영문+숫자 8자 이상)입니다. 성공하면 204(내용 없음)입니다. |
| GET / PATCH | `/me/settings` | 알림, 방해 금지 시간, 거리 단위, 음성 안내 설정입니다. 방해 금지를 끄려면 `quietTimeOff: true`를 보냅니다. |
| PUT / DELETE | `/me/push-token` | 이 폰의 푸시 알림 주소(Expo 푸시 토큰)를 저장 · 지웁니다. PUT 본문은 `{ token }`이고, 앱이 로그인할 때 PUT, 로그아웃할 때 DELETE합니다(둘 다 204). 같은 토큰이 다른 계정에 있으면 그 계정에서는 지웁니다. 알림이 만들어지면 서버가 이 토큰으로 푸시를 보내고, 방해 금지 시간에는 푸시 없이 알림 목록에만 쌓습니다. `pushEnabled`가 false면 알림을 아예 만들지 않습니다. |
| GET | `/search?nickname=` | 닉네임으로 회원을 찾습니다. |
| GET | `/{memberId}` 🔓 | 다른 회원의 프로필입니다. 친구 코드는 없습니다(친구 코드는 `/me`에서 본인만 봅니다. 친구 목록 · 친구 요청 · 닉네임 검색 결과에도 없습니다). |

## 친구 `/api/friends`

| 방법 | 주소 | 설명 |
|---|---|---|
| GET | `/` | 친구 목록입니다. |
| GET | `/ranking?period=WEEK\|MONTH` | 나를 포함한 친구들의 달린 거리 순위입니다. |
| POST | `/requests` | 친구 요청을 보냅니다. 본문은 `{ memberId }`나 `{ friendCode: "RKK-XXXX" }` 중 하나입니다. 상대가 이미 나에게 요청을 보낸 상태면 바로 친구가 됩니다. |
| GET | `/requests/received`, `/requests/sent` | 받은 요청과 보낸 요청입니다. |
| PATCH | `/requests/{id}/accept`, `/requests/{id}/reject` | 받은 요청을 수락하거나 거절합니다. |
| DELETE | `/{friendshipId}` | 친구를 끊거나, 내가 보낸 요청을 취소합니다. |
| GET | `/{memberId}/profile` | 친구 상세 보기입니다(`memberId, friendshipId, nickname, profileImageUrl, bio, region, level, totalDistanceKm, runCount, avgPaceSec, muted`). 친구만 볼 수 있고(아니면 403), **친구 코드는 주지 않습니다.** 평균 페이스는 달린 기록이 없으면 null입니다. |
| PUT / DELETE | `/{memberId}/mute` | 이 친구 알림을 끄거나 다시 켭니다(`{ muted }`). 꺼 두면 그 친구의 같이 달리기 신청 · 수락, 달리기 시작 알림을 만들지 않습니다. 약속 자체는 그대로 받습니다. |

## 달리는 중 위치 `/api/live-location`

달리는 중인 친구를 홈 지도에 보여 주는 데 씁니다. 설정 `shareRunLocation`(달리는 중 친구에게 내 위치 보이기, 기본 꺼짐)을 켠 사람의 위치만 저장합니다. 서버는 회원마다 마지막 위치 하나만 가집니다.

| 방법 | 주소 | 설명 |
|---|---|---|
| PUT | `/` | 달리는 중 내 위치를 올립니다. 본문은 `{ lat, lng, distanceM?, elapsedSec? }`입니다(지금까지 달린 거리 m · 시간 초, 없어도 됨). 앱은 10초쯤마다 보냅니다. 위치 공개를 꺼 둔 사람이 보내면 저장하지 않습니다. 달리기를 시작하면(남은 위치가 없거나 2분 넘게 지난 뒤 첫 위치) 친구들에게 `FRIEND_RUN_START` 알림("OO님이 달리기 시작했어요", `targetId` = 달리는 사람 회원 번호)을 보냅니다. 같은 친구에게는 30분에 한 번만, 받는 사람 설정 `notifyRunInvite`가 꺼져 있으면 안 보냅니다. |
| DELETE | `/` | 달리기가 끝나면 내 위치를 지웁니다. |
| GET | `/friends` | 지금 달리는 중인 내 친구 목록입니다(`memberId, nickname, profileImageUrl, lat, lng, distanceM, elapsedSec, updatedAt`. 거리 · 시간은 예전 앱이면 null). 수락된 친구이고, 위치 공개를 켰고, 최근 2분 안에 위치를 보낸 사람만 나옵니다. 차단한 사이는 빠집니다. |

## 코스 `/api/courses`

| 방법 | 주소 | 설명 |
|---|---|---|
| GET | `/?region=&difficulty=BEGINNER\|INTERMEDIATE\|ADVANCED&maxKm=&keyword=` 🔓 | 코스 목록입니다. 별점 평균, 후기 수, 이번 주 러너 수, 저장 여부, 경로(`routeData`: `[[위도, 경도], ...]` JSON 글자), 추천 달(`recommendedMonth`: 예 `"4,5,9,10"`)이 함께 옵니다. |
| GET | `/{courseId}` 🔓 | 코스 상세입니다. 특징 목록, 초보 팁, 경로(`routeData`)가 들어 있습니다. `reviewed`는 내가 이 코스에 후기를 썼는지입니다(로그인 안 했으면 false). |
| POST | `/` | 회원이 코스를 등록합니다. 본문은 `{ name, startPlace, distanceKm(0.5~100), difficulty, loop?, beginnerTip?, region?, features?: [{type, name}], route?: [[위도, 경도], ...] }`입니다. `route`(점 2~1000개)를 보내면 지도 경로(`routeData`)와 출발 좌표로 저장합니다(앱은 내가 뛴 기록에서 고른 길을 보냄). 같은 이름이 있으면 409 "같은 이름의 코스가 이미 있어요."입니다. 목록 · 상세의 `mine`은 내가 등록한 코스인지입니다. |
| DELETE | `/{courseId}` | 내가 등록한 코스를 지웁니다(남의 코스 · 운영자 코스는 403). 후기 · 저장 · 특징은 같이 지워지고, 러닝 기록 · 약속은 남고 코스 연결만 끊깁니다. |
| POST / DELETE | `/{courseId}/save` | 코스를 저장하거나 저장을 취소합니다. |
| GET | `/saved` | 내가 저장한 코스입니다. |
| GET | `/{courseId}/friend-runs` | 이 코스를 달린 내 친구입니다(로그인 필요). 친구마다 한 줄: `memberId, nickname, profileImageUrl, runCount, lastRunAt, bestDurationSec, bestPaceSec`. 최고 기록은 완주(달성률 100%)한 기록 중 가장 빠른 시간이고, 완주한 적이 없으면 null입니다. 가장 최근에 달린 친구가 먼저 옵니다. 차단한 사이는 빠집니다. |
| GET | `/ai-picks` | AI 맞춤 추천입니다(로그인 필요). 내 최근 4주 기록(횟수 · 평균 거리 · 페이스 · 주간 목표)과 코스 목록을 Google Gemini에 보내 `{ source, picks: [{ course, reason }] }`로 코스 3개와 이유 한 줄을 줍니다(`course`는 목록과 같은 모양). 모델은 `runkk.ai.models` 순서대로 시도하고(바쁘면 다음 모델), 모두 실패하거나 키(`GEMINI_API_KEY`)가 없으면 거리 · 지역 · 별점으로 고른 기본 추천을 `source: "BASIC"`으로 줍니다. 같은 날 기록이 그대로면 저장해 둔 결과를 다시 주고, Gemini는 한 사람당 하루 `runkk.ai.daily-limit`번(5번)까지만 부릅니다. 닉네임 · 이메일은 보내지 않습니다. |
| GET | `/{courseId}/reviews` 🔓 | 후기 목록입니다. 로그인했으면 내가 차단한 사람의 후기는 빠집니다. 각 후기에 좋았던 점(`goodPoints`)이 들어 있습니다. |
| POST | `/{courseId}/reviews` | 후기를 씁니다. 본문은 `{ rating: 1~5, content?, goodPoints? }`입니다. `goodPoints`는 좋았던 점 목록이고 `LIGHTS`(가로등이 많아요), `FLAT`(평지라 편해요), `RESTROOM`(화장실이 가까워요), `SCENERY`(경치가 좋아요), `QUIET`(사람이 적어요), `WATER`(급수대가 있어요) 중에서 고릅니다. **한 사람은 한 코스에 후기를 한 번만** 쓸 수 있고, 두 번째는 409 "이미 이 코스에 후기를 남겼어요."입니다(지우면 다시 쓸 수 있음). |
| DELETE | `/reviews/{reviewId}` | 내가 쓴 후기를 지웁니다. |

## 러닝 기록 `/api/runs`

| 방법 | 주소 | 설명 |
|---|---|---|
| POST | `/` | 달리기가 끝나면 기록을 저장합니다. 400m 이상인데 1km를 30초보다 빠르게 달린 기록은 400 "달린 거리와 시간이 맞지 않아서 저장할 수 없어요."입니다. 필수 값은 `distanceKm`, `durationSec`, `startedAt`입니다. 선택 값은 `runType`(FREE/GOAL/COURSE/TOGETHER/CREW), `goalType`(NONE/DISTANCE/TIME/DISTANCE_TIME), `goalValue`(거리 목표는 km, 시간 목표는 분), `courseId`, `inviteId`, `meetupId`, `routePoints: [{lat,lng,recordedAt}]`, `completionRate`(0~100)입니다. 페이스, 칼로리, 달성률은 서버가 계산합니다. 단, 코스 러닝(`COURSE`, 시간 목표만 있는 경우 제외)에 `completionRate`를 보내면 달성률은 그 값을 씁니다. 앱이 "코스를 따라 달린 만큼"으로 계산한 값이라, 모퉁이를 안쪽으로 돌아 달린 거리가 조금 짧아도 끝까지 왔으면 100, 지름길로 건너뛰면 그만큼 빠집니다. 100이면 목표 달성입니다. |
| GET | `/` | 내 기록 목록입니다. 최신 기록이 먼저 옵니다. |
| GET | `/weekly` | 이번 주 요약입니다. 요일별 거리와 주간 목표 달성률(%)이 들어 있습니다. |
| GET / DELETE | `/{recordId}` | 기록 상세(경로 포함)를 보거나 기록을 지웁니다. |

## 함께 달리기 초대 `/api/run-invites`

| 방법 | 주소 | 설명 |
|---|---|---|
| POST | `/` | 친구에게만 보낼 수 있습니다. 본문은 `{ inviteeId, runAt, courseId?, meetingPlace?, meetingLat?, meetingLng?, targetPaceSec? }`입니다. |
| GET | `/received`, `/sent` | 대기 중이거나 수락된 초대입니다. |
| PATCH | `/{id}/accept`, `/{id}/reject` | 받은 사람이 수락하거나 거절합니다. |
| PATCH | `/{id}/cancel` | 보낸 사람이 취소합니다. |

## 크루 `/api/crews`

크루 규칙은 다음과 같습니다.

- 한 사람은 크루 하나에만 가입하거나 가입 신청할 수 있습니다.
- 가입하려면 1km 이상 달린 기록이 5번 필요합니다.
- 크루마다 정한 성별, 나이, 정원 조건을 확인합니다.
- `joinType`이 AUTO면 바로 가입되고, APPROVAL이면 크루장이 승인해야 합니다.

| 방법 | 주소 | 설명 |
|---|---|---|
| GET | `/?region=&keyword=&recruitingOnly=true` 🔓 | 크루 목록입니다. 인원과 태그가 함께 옵니다. |
| GET | `/{crewId}` 🔓 | 크루 상세입니다. 크루장, 다음 모임, 나의 가입 상태(`myStatus`)가 들어 있습니다. |
| GET | `/me` | 내 크루입니다. 없으면 `crew: null`이 옵니다. |
| GET | `/eligibility` | 가입 조건을 채웠는지 알려 줍니다. 응답은 `{ eligible, runCount, required }`입니다. |
| POST | `/` | 크루를 만듭니다. 만든 사람이 크루장이 됩니다. |
| PUT / DELETE | `/{crewId}` | 크루를 수정하거나 해체합니다. 크루장만 할 수 있습니다. |
| POST | `/{crewId}/join` | 가입하거나 가입을 신청합니다. |
| DELETE | `/{crewId}/members/me` | 크루를 탈퇴하거나 가입 신청을 취소합니다. 크루장은 탈퇴할 수 없습니다. |
| GET | `/{crewId}/members?status=PENDING` | 멤버 목록입니다. `status=PENDING`을 붙이면 가입 신청 목록이 오고, 이건 크루장만 볼 수 있습니다. |
| PATCH | `/{crewId}/members/{crewMemberId}/approve`, `/reject` | 가입 신청을 승인하거나 거절합니다. 크루장만 할 수 있습니다. |
| DELETE | `/{crewId}/members/{crewMemberId}` | 멤버를 내보냅니다. 크루장만 할 수 있고 크루장 자신은 안 됩니다. 그 사람의 참석 표시도 지워집니다. |
| PATCH | `/{crewId}/members/{crewMemberId}/leader` | 크루장을 넘깁니다. 넘겨받은 사람이 크루장이 되고 나는 일반 멤버가 됩니다(그 뒤에는 탈퇴할 수 있습니다). |
| GET / POST | `/{crewId}/meetups` | 다가오는 모임을 보거나 모임을 만듭니다. 만드는 건 크루장만 할 수 있습니다. |
| PUT | `/meetups/{meetupId}` | 모임을 고칩니다(본문은 만들 때와 같음). 크루장만 할 수 있습니다. |
| GET | `/meetups/{meetupId}/attendees` | 참석 / 불참을 표시한 사람들입니다(`[{ member, status }]`, 참석이 먼저). 크루 멤버만 볼 수 있습니다. |
| DELETE | `/meetups/{meetupId}` | 모임을 지웁니다. 크루장만 할 수 있습니다. 참석 표시도 같이 지워지고, 그 모임에 이어 둔 러닝 기록은 남습니다. |
| PUT | `/meetups/{meetupId}/attendance` | 참석 여부를 정합니다. 본문은 `{ status: ATTENDING\|ABSENT }`입니다. |
| GET / POST | `/{crewId}/notices` | 공지를 보거나 씁니다. 쓰는 건 크루장만 할 수 있습니다. |
| PUT | `/notices/{noticeId}` | 공지를 고칩니다(본문은 쓸 때와 같음). 크루장만 할 수 있습니다. |
| DELETE | `/notices/{noticeId}` | 공지를 지웁니다. 크루장만 할 수 있습니다. |

## 커뮤니티 `/api/posts`

게시판 종류(`boardType`)는 FREE, TIP, GEAR, INJURY, COURSE_REVIEW, CREW_RECRUIT입니다.

| 방법 | 주소 | 설명 |
|---|---|---|
| GET | `/?board=&keyword=&sort=latest\|popular&period=today\|week\|all` 🔓 | 글 목록입니다. `popular`는 좋아요가 많은 순서입니다. `period`는 쓴 시각으로 거릅니다(`today` 오늘, `week` 이번 주 월요일부터, 없거나 `all`이면 전체. HOT 게시글에 씀). 내가 차단한 사람의 글은 빠집니다. |
| GET | `/{postId}` 🔓 | 글 상세입니다. 부를 때마다 조회수가 1 오릅니다. 크루 모집 글(CREW_RECRUIT)이면 글쓴이가 글을 쓸 때 가입해 있던 크루 번호가 `crewId`로 옵니다(크루가 없었거나 해체됐으면 null). |
| GET | `/me` | 내가 쓴 글입니다. |
| POST | `/` | 글을 씁니다. 본문은 `{ boardType, title, content, runLocation?, recordId?, imageUrls? }`입니다. |
| PUT / DELETE | `/{postId}` | 글을 고치거나 지웁니다. 쓴 사람만 할 수 있습니다. |
| POST / DELETE | `/{postId}/like` | 좋아요를 누르거나 취소합니다. 응답은 `{ liked, likeCount }`입니다. |
| GET / POST | `/{postId}/comments` | 댓글을 보거나 씁니다. 답글은 `parentId`를 함께 보냅니다. 답글에는 다시 답글을 달 수 없습니다. |
| DELETE | `/comments/{commentId}` | 댓글을 지웁니다. 답글이 남아 있을 수 있어서 "삭제된 댓글이에요."로 바꿔 둡니다. |

> 글 사진은 먼저 아래 `/api/uploads`로 올리고, 받은 주소(`/uploads/…`)들을 `imageUrls`에 넣습니다(10장까지). 서버에 올린 사진 주소가 아니면 400입니다. 수정에서 뺀 사진과 지운 글의 사진은 서버가 파일도 지웁니다(다른 글이나 프로필 사진이 같은 주소를 쓰면 남김).

| 방법 | 주소 | 설명 |
|---|---|---|
| POST | `/api/uploads` | 사진 한 장을 올립니다(로그인 필요). 한 사람당 하루 200장까지이고 넘으면 429입니다. 폼 칸 이름은 `file`, JPG · PNG만(파일 앞부분으로 확인), 10MB까지. 응답은 `{ url: "/uploads/무작위이름.jpg" }`입니다. |
| GET | `/uploads/{파일이름}` | 사진을 받습니다(로그인 없이). 앱은 서버 주소를 앞에 붙여서 보여 줍니다. 파일은 `runkk.upload.dir`(서버는 Docker 볼륨 `runkk_uploads`)에 있습니다. |

## 알림, 차단, 신고

| 방법 | 주소 | 설명 |
|---|---|---|
| GET | `/api/notifications` | 알림 목록입니다. 설정에서 끈 종류의 알림은 만들어지지 않습니다. 내 글의 좋아요가 처음으로 10개가 되면 `HOT_POST` 알림이 한 번 옵니다(`targetId` = 글 번호, 설정 `notifyHotPost`). |
| GET | `/api/notifications/unread-count` | 안 읽은 알림 수입니다. 응답은 `{ count }`입니다. |
| PATCH | `/api/notifications/{id}/read`, `/api/notifications/read-all` | 알림을 읽음으로 표시합니다. |
| GET | `/api/blocks` | 내가 차단한 사람 목록입니다. |
| POST / DELETE | `/api/blocks/{memberId}` | 차단하거나 차단을 풉니다. 차단하면 친구 관계도 끊어집니다. |
| POST | `/api/reports` | 신고합니다. 본문은 `{ targetType: MEMBER\|POST\|COMMENT\|COURSE_REVIEW, targetId, reason }`입니다. | 글 · 댓글 · 코스 후기는 서로 다른 사람 4명에게 신고되면 자동으로 가려집니다(목록에서 빠지고, 글은 쓴 사람 말고는 404). |
