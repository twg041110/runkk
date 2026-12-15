# 런크크 (runkk)

**2030 러닝 입문자를 위한 위치 기반 러닝 소셜 커뮤니티 앱**

혼자 달리다 그만두지 않도록, 러닝 기록 · 코스 추천 · 친구 · 크루 · 커뮤니티를 한 앱에 모았습니다. 학교 팀 프로젝트(팀 MT)입니다.

---

## 주요 기능

| 영역 | 기능 |
|---|---|
| 러닝 | 바로 러닝 · 목표(거리 / 시간) 정하고 달리기 · 코스 따라 달리기, GPS 지도, 코스 이탈 안내, 1km마다 음성 안내, 결과 공유 카드 |
| 기록 | 홈 이번 주 카드(주간 목표 · 날씨), 내 러닝 기록 · 기록 상세(1km 구간), 주간 러닝, 기록 통계(주간 / 월간), 주간 최고기록 챌린지 |
| 코스 | 서울 코스 11개(실제 보행로 경로), 코스 상세 · 저장 · 후기, 코스 등록, Google Gemini를 이용한 AI 코스 추천 |
| 친구 · 크루 | 친구 코드 · 닉네임으로 친구 요청, 같이 달리기 약속, 달리는 중 친구 위치, 크루(모임 · 공지 · 가입 승인) |
| 커뮤니티 | 게시판 6개 · HOT 게시글 · 글쓰기(사진 10장, 러닝 기록 첨부) · 댓글 / 답글 · 신고 · 차단 · 검색 |
| 계정 · 알림 | 이메일 인증 메일로 가입, 로그인 유지, 프로필(사진 포함), 설정, 알림 목록과 푸시 알림 |

---

## 기술 스택

| 구분 | 사용한 것 |
|---|---|
| 앱 | Expo SDK 58 (React Native 0.88, React 19.3), TypeScript, expo-router |
| 서버 | Java 25, Spring Boot 4.1, Spring Data JPA (Hibernate 7), Spring Security + JWT |
| DB | MySQL 8.4 (서버) / H2 (내 PC 개발 · 자동 테스트) |
| 서버 운영 | AWS EC2, Docker Compose, GitHub Actions 자동 배포 |
| 외부 서비스 | Google Gemini (AI 코스 추천), Gmail SMTP (인증 메일), Expo 푸시, Open-Meteo (날씨 · 고도) |

---

## 폴더 구조

```
runkk/
├─ frontend/                      # 앱 (Expo / React Native)
│  └─ src/
│     ├─ app/                     # 화면 (파일 이름 = 주소)
│     ├─ components/              # 화면 부품 (공용 부품은 components/common)
│     ├─ lib/                     # 서버 요청 (api.ts 등)
│     ├─ hooks/  utils/  constants/
├─ backend/                       # 서버 (Spring Boot)
│  ├─ API.md                      # 서버 API 목록
│  └─ src/main/java/com/example/runkk/   # 기능별 패키지 (auth, run, course, crew, post …)
├─ docker-compose.yml             # 서버에서 백엔드 + DB를 띄우는 설정
├─ .github/workflows/deploy.yml   # main에 백엔드가 바뀌면 서버에 자동 배포
└─ AGENTS.md                      # 개발 환경 자세한 설명 (서버 · 배포 · 화면별 상태)
```

---

## 시작하기

### 처음 한 번만 설치

| 하는 일 | 필요한 것 |
|---|---|
| 앱 실행 | Git (또는 GitHub Desktop), Node.js LTS, 휴대폰 **Expo Go** (SDK 58 지원 버전) 또는 Android Studio 에뮬레이터 |
| 백엔드도 실행 | 위 + **JDK 25** (DB 설치는 필요 없음) |

### 앱 실행

1. `frontend` 폴더에 `.env.local` 파일을 만들고 서버 주소를 적습니다. **서버 주소는 보안상 저장소에 적지 않고 팀 카톡으로만 공유합니다.**
   ```
   EXPO_PUBLIC_API_URL=http://(카톡으로 받은 서버 주소):8080
   ```
   - 주소 끝에 `/`는 붙이지 않습니다.
   - `.env.local`은 깃에 올라가지 않습니다. **커밋하지 마세요.**
   - 내 PC 백엔드로 테스트할 때는 에뮬레이터 기준 `http://10.0.2.2:8080`입니다.
2. 실행합니다.
   ```
   cd frontend
   npm install        # 처음, 그리고 pull 받은 뒤 package.json이 바뀌었으면 매번
   npx expo start
   ```
3. 여는 방법
   - **실제 폰**: PC와 폰을 같은 와이파이에 연결하고 Expo Go로 QR 코드를 찍습니다. 와이파이가 다르면 `npx expo start --tunnel`
   - **에뮬레이터**: Android Studio에서 가상 기기를 켜 두고 터미널에서 `a`
4. 터미널에 `서버 연결: ok`가 나오면 서버와 연결된 것입니다.

> 러닝 기능은 폰 위치 권한과 위치(GPS) 켜짐이 필요합니다. 실내에서는 GPS가 약해서 거리가 안 늘 수 있습니다.

### 백엔드 실행 (내 PC에서, DB 설치 없이)

```
cd backend
./gradlew bootRun --args='--spring.profiles.active=local'
```
- `local` 프로필은 내장 DB(H2)를 `backend/data/` 폴더에 파일로 저장합니다. 폴더를 지우면 처음 상태로 돌아갑니다.
- 처음 켤 때 예시 데이터(크루 · 게시글 · 코스)가 들어갑니다. 예시 계정은 `demo@runkk.app` / `runkk1234`입니다.
- 브라우저에서 http://localhost:8080/api/ping 을 열어 `ok`가 나오면 성공입니다.
- 이메일 인증 코드는 메일 대신 `000000`을 입력하면 됩니다(내 PC에서만).

### 검사

- 앱 타입 오류 (커밋 전에 0개): `frontend` 폴더에서 `npx tsc --noEmit`
- 서버 자동 테스트 (main에 합치기 전에 통과): `backend` 폴더에서 `./gradlew test`

---

## 서버와 배포

```
[휴대폰 앱] ──HTTP──▶ [AWS EC2 서버]
                        ├─ Spring Boot 컨테이너 (8080)
                        └─ MySQL 컨테이너 (서버 안에서만 접속)
```
- `main` 브랜치에 `backend/` · `docker-compose.yml`이 바뀐 커밋이 들어가면 GitHub Actions가 서버에서 자동으로 다시 빌드합니다(약 2분). 결과는 저장소 **Actions** 탭에서 봅니다.
- `frontend/`만 바뀌면 배포는 실행되지 않습니다. 앱은 각자 Expo로 실행합니다.
- 서버 접속 · DB 보기 · 자주 나는 문제는 [AGENTS.md](AGENTS.md)에 있습니다.

---

## 문서

| 문서 | 내용 |
|---|---|
| [backend/API.md](backend/API.md) | 서버 API 목록 (주소 · 요청 · 응답 모양) |
| [AGENTS.md](AGENTS.md) | 개발 환경 전체 설명: 서버 · 배포 · DB 규칙 · 화면별 현재 상태 · 절대 하면 안 되는 것 |

---

## 협업 규칙

1. **기능마다 브랜치를 만듭니다.** 이름에 본인 이름을 넣습니다(예: `feature/jinhwan-running`). 완성되면 `main`에 합칩니다.
2. **`main`에 바로 푸시하지 않습니다.** 백엔드 변경은 `./gradlew test`가 통과한 뒤 합칩니다(합치면 바로 서버에 배포됨).
3. **비밀 파일은 커밋하지 않습니다**: `.env`, `.env.local`, `application-secret.yaml`, 키 파일(`*.pem` 등). 비밀번호 · API 키 · 서버 주소는 저장소에 적지 않습니다.
4. **다른 팀원이 맡은 화면 파일은 상의 없이 고치지 않습니다.**
5. **Expo 버전은 혼자 올리지 않습니다.** 지금은 SDK 58입니다(`frontend`에서 `npm ls expo` → `expo@58.x.x`). 패키지는 `npx expo install 패키지명`으로 설치합니다.

---

## 팀

| GitHub | 맡은 일 |
|---|---|
| [twg041110](https://github.com/twg041110) | 서버 · 배포(AWS), 러닝 · 기록 · 통계 · 챌린지, 커뮤니티, 로그인 · 회원가입, 내 정보 · 설정, 알림, AI 코스 추천 |
| [jongseo11123](https://github.com/jongseo11123) | 친구 · 크루 · 코스 추천 탭, 탭 바와 탭 넘기기, 달리는 중 친구 위치, 신고 · 차단 |
| [dhnennne3](https://github.com/dhnennne3) | 일정 · 일정 상세, 내가 쓴 글, 내 정보 첫 화면, 알림 설정 화면 |
