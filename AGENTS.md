# 런크크(runkk) 개발 환경 설명서 — AI 어시스턴트용

> **이 저장소에서 작업하는 AI에게**
> 이 문서는 런크크 팀의 서버, 배포, 개발 환경을 설명합니다. 코드를 바꾸거나 명령어를 알려주기 전에 끝까지 읽어 주세요.
> 앱(`frontend/`) 작업이라면 `frontend/AGENTS.md`의 규칙(Expo v58 문서 먼저 확인)도 함께 지켜 주세요.
> 특히 **9장 "절대 하면 안 되는 것"**은 반드시 지켜야 합니다. 서버 데이터가 지워지거나 비밀번호가 새어 나갈 수 있습니다.
> 이 문서와 실제 코드가 다르면 **코드가 맞습니다.** 다른 점을 사용자에게 알려 주세요.
> (기준: 2026-11-25, `main` 브랜치. 서버는 AWS EC2)

---

## 1. 프로젝트 한눈에 보기

- **런크크**: 러닝 기록, 코스 추천, 친구, 크루, 커뮤니티 기능이 있는 러닝 앱입니다. 학교 팀 프로젝트입니다.
- **저장소**: GitHub `twg041110/runkk` (모노레포)

```
runkk/
├─ frontend/                 # 앱 (Expo / React Native)
├─ backend/                  # 서버 (Spring Boot)
│  └─ API.md                 # 서버 API 목록 (실제 구현 기준)
├─ docker-compose.yml        # AWS 서버에서 백엔드 + DB를 띄우는 설정
└─ .github/workflows/deploy.yml   # main에 푸시하면 AWS 서버에 자동 배포
```

- 저장소 소개 · 실행법은 루트 `README.md`(2026-12-15에 다시 만듦. 예전에 `README.md` · `Readme.md`가 같이 생겨서 둘 다 지웠던 적이 있어 대문자 `README.md` 하나만 둠), 백엔드 실행법과 API는 `backend/API.md`에 있습니다.

---

## 2. 전체 구조

```
[휴대폰 Expo Go / 에뮬레이터]
        │  HTTP  http://(서버 고정 IP):8080   ← 주소는 팀 카톡 공지
        ▼
[AWS EC2 서버 (Ubuntu 24.04, Arm, 시드니 리전)]
   ├─ 보안 그룹(방화벽): 22(SSH), 8080(백엔드)만 열림
   ├─ Docker Compose (프로젝트 이름: runkk)
   │    ├─ backend 컨테이너 (runkk-backend-1): Spring Boot, 서버 0.0.0.0:8080
   │    └─ db 컨테이너 (runkk-db-1): MySQL 8.4, 서버 127.0.0.1:3307 → 컨테이너 3306
   │         └─ 데이터는 Docker 볼륨 runkk_db-data에 저장
   └─ GitHub Actions self-hosted runner (~/actions-runner, 라벨 aws, 서비스로 상시 실행)
        └─ main에 backend 변경이 푸시되면 자동으로 다시 빌드하고 켬
```

핵심 사실은 다음과 같습니다.
- 서버는 **AWS EC2 한 대**입니다(2026-11-25에 옮김). 예전에는 팀원 노트북(Windows)을 서버로 썼고 Tailscale Funnel로 공개했지만, **지금은 둘 다 쓰지 않습니다.**
- 앱은 **고정 IP(탄력적 IP)의 8080 포트로 HTTP 접속**합니다. HTTPS가 아니라서 **로그인 비밀번호가 암호화 없이 전송됩니다.** 팀원들에게 실제로 쓰는 비밀번호로 가입하지 말라고 안내했습니다.
- DB(3307)는 서버 안(`127.0.0.1`)에서만 열려 있고, 보안 그룹에서도 열지 않았습니다.
- 서버 DB는 이전할 때 **새로 만들었습니다**(노트북 데이터는 옮기지 않음). 테이블은 백엔드가 자동으로 만들지만(5-3), 회원·크루 같은 **데이터는 비어 있습니다.** 예시 데이터는 `local` 프로필에서만 들어갑니다.
  - 예외: **코스**는 `backend/src/main/resources/courses.json`에 적은 것이 서버가 켜질 때 자동으로 들어갑니다(`course/CourseSeedData.java`, 같은 이름은 건너뜀). 코스를 추가하려면 이 파일에 한 칸을 더 쓰고 main에 합칩니다. 앱의 코스 정하기 화면은 서버에서 코스를 받아서, 앱을 고치지 않아도 새 코스가 바로 보입니다.
    - 지금 11개: 암사동 · 여의도 · 뚝섬 · 청계천(청계광장 ~ 배오개다리) · 양재천(영동1교 ~ 영동3교) · 남산 북측순환로(국립극장 쪽 입구 ~ 서쪽 끝)는 왕복, 석촌호수 · 올림픽공원 · 서울숲 · 보라매공원 · 평화의공원은 한 바퀴. 경로는 오픈스트리트맵 걷기 길찾기로 그린 [위도, 경도] 점들이고, 출발점에서 끝납니다(왕복은 같은 길로 돌아옴)
    - `loop`는 **왕복이면 false, 한 바퀴(순환)면 true**로 씁니다. AI 추천(`CourseAiService`)과 코스 추천 탭 목록이 이 값으로 왕복 / 순환을 말합니다. 앱 코스 상세의 왕복 · 순환 배지는 `loop`를 보지 않고 경로 모양으로 정합니다(6-3)
    - 이미 서버에 들어간 코스는 `courses.json`을 고쳐도 DB가 바뀌지 않습니다(같은 이름은 건너뜀). 2026-12-08에 암사동 코스만 `loop`가 true로 잘못 들어가 있어서, `courses.json`을 고치고 서버 DB는 그 한 줄의 `isLoop`만 0으로 직접 바꿨습니다(지우지 않음: 후기 · 저장 · 러닝 기록 · 초대가 코스 번호를 가리킴)

---

## 3. AWS 서버 상세

| 항목 | 값 |
|---|---|
| 계정 | AWS **무료 플랜**(크레딧 방식). 2027-05-25에 끝나거나 크레딧을 다 쓰면 계정이 닫힘 |
| 리전 | 아시아 태평양(시드니) `ap-southeast-2` (프로젝트 지역에 고정돼 있어 서울 선택 불가) |
| 인스턴스 | 이름 `runkk-server`, `t4g.small`(2 vCPU, 메모리 2GB) + 스왑 2GB, 디스크 20GB gp3 |
| OS | Ubuntu Server 24.04 LTS (arm64), 사용자 `ubuntu` |
| 고정 IP | 탄력적 IP 1개 연결. 주소는 **팀 카톡 공지에서만** 공유 |
| 보안 그룹 | 인바운드 22(SSH), 8080(백엔드)만 허용 |
| 비밀 설정 파일 | `/home/ubuntu/runkk/.env` (깃에 없음, 서버에만 있음, 권한 600) |
| `.env`에 들어 있는 키 이름 | `DB_USER`, `DB_PASSWORD`, `DB_ROOT_PASSWORD`, `JWT_SECRET`, `AUTH_VERIFY_CODE`(메일 설정이 없을 때만 쓰는 인증 코드, 6-3 참고), `MAIL_USERNAME` · `MAIL_PASSWORD`(인증 코드 메일을 보내는 Gmail 주소 · 앱 비밀번호 16자리, 6-3 참고), `GEMINI_API_KEY`(AI 코스 추천, 6-3 참고) (값은 절대 공유 금지) |
| Docker Compose 프로젝트 이름 | `runkk` (`docker compose -p runkk ...`) |
| 컨테이너 | `runkk-backend-1`, `runkk-db-1` |
| DB | MySQL 8.4, DB 이름 `runkk`, 시간대 Asia/Seoul |
| DB 데이터 볼륨 | `runkk_db-data` (**지우면 서버 데이터 전부 사라짐**) |
| 글 사진 볼륨 | `runkk_uploads` (컨테이너 `/app/uploads`, `UPLOAD_DIR`). 커뮤니티 글 사진 파일. **지우면 글 사진이 전부 사라짐** |
| 배포 러너 | `~/actions-runner`, 라벨 `aws`, `svc.sh`로 서비스 등록(재부팅해도 자동 실행) |
| 접속 방법 | EC2 콘솔 → 인스턴스 → **연결 → EC2 인스턴스 연결**(브라우저 터미널), 또는 키 파일 `runkk-key.pem`으로 SSH (키는 담당자만 보관, 공유 금지) |

### 3-1. 서버 상태 확인 (AWS 서버 터미널)

```bash
docker ps                                  # runkk-backend-1, runkk-db-1이 Up이어야 정상
docker logs --tail 100 runkk-backend-1     # 백엔드 오류 로그 보기
docker restart runkk-backend-1             # 백엔드만 다시 켜기 (DB 데이터 유지)
cd ~/actions-runner && sudo ./svc.sh status   # 배포 러너가 active (running)인지 (러너 폴더 안에서 실행)
free -h                                    # 메모리·스왑 사용량
```

브라우저에서 `http://(서버 IP):8080/api/ping`을 열었을 때 `ok`가 나오면 서버가 정상입니다.

### 3-2. DB 직접 보기

- **서버 터미널에서** (가장 간단):
  ```bash
  docker exec -it runkk-db-1 mysql -u root -p runkk
  ```
  비밀번호는 `.env`의 `DB_ROOT_PASSWORD`입니다. 조회만 할 때는 `-u (DB_USER 값)`과 `DB_PASSWORD`를 쓰는 게 안전합니다.
- **내 PC의 HeidiSQL에서**: DB 포트는 인터넷에 열려 있지 않으므로 SSH 터널을 씁니다. 키 파일이 있는 PC의 명령 프롬프트에서 아래를 실행해 둔 채로, HeidiSQL에서 호스트 `127.0.0.1`, 포트 `3307`로 접속합니다.
  ```
  ssh -i runkk-key.pem -N -L 3307:127.0.0.1:3307 ubuntu@(서버 IP)
  ```
- **보안 그룹에 3306/3307을 여는 방법은 쓰지 않습니다.** DB가 인터넷에 공개됩니다.

### 3-3. 비용과 기간 (무료 플랜)

- 서버, 고정 IP, 디스크 요금은 **크레딧에서 차감**되고 카드로 청구되지 않습니다. 한 달에 약 21달러가 차감되는 것으로 예상합니다.
- 무료 플랜은 **6개월이 지나거나 크레딧을 다 쓰면** 계정이 닫히고, 90일 뒤 **서버와 DB가 영구 삭제**됩니다. 끝나기 전에 DB를 백업해야 합니다.
- 콘솔의 **"플랜 업그레이드"**를 누르거나 AWS Organizations에 가입하면 유료 플랜이 되어 카드로 청구될 수 있습니다. 사용자 확인 없이 하지 않습니다.
- 인스턴스를 **종료(Terminate)**하면 서버가 통째로 삭제됩니다. 잠시 끄려면 **중지(Stop)**를 씁니다. 서버를 지울 때는 탄력적 IP도 **릴리스**해야 요금이 멈춥니다.

---

## 4. 자동 배포 (GitHub Actions)

`.github/workflows/deploy.yml`의 동작입니다.
- **언제 실행되나**: `main` 브랜치에 아래 경로가 바뀐 커밋이 푸시될 때만 실행됩니다.
  - `backend/**`, `docker-compose.yml`, `.github/workflows/deploy.yml`
  - **`frontend/`만 바뀌면 배포가 실행되지 않습니다.** 앱은 각자 Expo로 실행하기 때문입니다.
- **어디서 실행되나**: `runs-on: [self-hosted, aws]`, 즉 AWS 서버의 러너에서 실행됩니다.
- **무엇을 하나**:
  ```
  docker compose -p runkk --env-file /home/ubuntu/runkk/.env up -d --build
  docker image prune -f
  ```
  백엔드 이미지를 새로 빌드하고(`backend/Dockerfile`: JDK 25로 `bootJar` → JRE 25로 실행), 컨테이너를 교체합니다. DB 볼륨은 그대로 남습니다. 빌드는 2분 정도 걸립니다.
- **배포가 `Queued`에서 안 움직이면**: AWS 서버가 꺼졌거나 러너 서비스가 멈춘 것입니다. 서버 터미널에서 `cd ~/actions-runner` 후 `sudo ./svc.sh status`로 확인하고, 멈췄으면 `sudo ./svc.sh start`로 켭니다(`svc.sh`는 러너 폴더 안에서 실행해야 함).
- 배포 결과는 GitHub 저장소의 **Actions** 탭에서 봅니다(초록 체크 = 성공). 러너가 `Idle`로 돌아온 것만으로는 성공인지 알 수 없습니다.

---

## 5. 백엔드 (`backend/`)

| 항목 | 값 |
|---|---|
| 언어/프레임워크 | Java 25, Spring Boot 4.1.1, Gradle(wrapper 포함) |
| 주요 의존성 | Spring Data JPA(Hibernate 7), Web MVC, Validation, OAuth2 Resource Server(JWT), Lombok |
| DB 드라이버 | MariaDB 드라이버(`jdbc:mariadb://`)로 MySQL 8.4에 접속 (호환됨) |
| 패키지 | `com.example.runkk` 아래 기능별: `auth`, `member`, `run`, `course`, `crew`, `friend`, `post`, `notification`, `safety`, `common` |
| API 목록 | `backend/API.md` (실제 구현 기준) |

### 5-1. 설정 파일과 프로필

- `application.yaml`: 기본 설정입니다. `spring.profiles.include: secret`으로 `application-secret.yaml`을 함께 읽습니다.
  - `application-secret.yaml`은 `.gitignore`에 있어서 **저장소에 없습니다.** 파일이 없어도 오류는 나지 않습니다.
  - 서버(Docker)에서는 이 파일 대신 `docker-compose.yml`의 환경 변수(`SPRING_DATASOURCE_*`, `JWT_SECRET`)로 DB와 JWT 값을 넣습니다.
- `application-local.yaml`(`local` 프로필): **DB 설치 없이 내 PC에서 켜는 설정**입니다.
  - H2 파일 DB(`backend/data/`, MySQL 모드)를 씁니다. 폴더를 지우면 처음 상태로 돌아갑니다.
  - `runkk.seed: true`라서 처음 켤 때 예시 데이터(크루, 게시글, 예시 계정)가 들어갑니다(`common/LocalSeedData.java`). 코스는 서버와 똑같이 `courses.json`으로 들어갑니다. 예시 계정은 `backend/API.md`에 있습니다.
- JWT: `runkk.jwt.secret`(서버에서는 `.env`의 `JWT_SECRET`), 만료 14일(앱을 열 때마다 POST /api/auth/refresh로 새로 받아서, 14일 동안 앱을 안 열어야 끝남). 값이 비어 있으면 임시 키를 써서, 서버를 다시 켤 때마다 모두 로그아웃됩니다.

### 5-2. 내 PC에서 백엔드 켜기

```powershell
cd backend
./gradlew bootRun --args='--spring.profiles.active=local'
# 확인: http://localhost:8080/api/ping → ok
```
JDK 25가 필요합니다. 테스트는 `./gradlew test`(H2 메모리 DB)로 돌립니다.

### 5-3. DB 스키마 규칙 (중요)

- **`ddl-auto: update`**: 엔티티(`@Entity`) 클래스를 바꾸면 서버가 켜질 때 테이블이 자동으로 만들어지거나 컬럼이 추가됩니다. SQL 파일로 테이블을 따로 만들지 않습니다.
  - 컬럼 **추가**는 자동입니다. 하지만 컬럼 **이름 변경, 삭제, 타입 변경은 자동으로 되지 않습니다.** 옛 컬럼이 남아서 오류가 날 수 있습니다.
  - 서버는 `docker-compose.yml`의 `SPRING_JPA_DATABASE_PLATFORM`으로 **MySQL 방언을 고정**합니다. 이 줄이 없으면 MariaDB 드라이버 때문에 Hibernate가 DB를 MariaDB로 착각해서, MySQL이 모르는 `alter table if exists`로 컬럼 추가 · 외래 키 추가를 하다가 **조용히 실패**합니다(경고 로그만 남고 서버는 켜짐). 2026-12-04까지 실제로 이랬고, 후기 `goodPoints` 칸이 안 생겨 후기 저장이 500이었습니다. 새 칸이 서버에 안 생긴 것 같으면 `docker logs runkk-backend-1 | grep "Error executing DDL"`로 확인합니다.
  - MySQL에서는 enum 컬럼(`modify column ... enum(...)`)을 켤 때마다 다시 적용하는 로그가 나옵니다. 값이 같아서 데이터는 바뀌지 않습니다.
- **`globally_quoted_identifiers: true`**: 테이블과 컬럼 이름을 따옴표로 감쌉니다. 그래서 **컬럼 이름이 자바 필드 이름 그대로 camelCase**입니다(예: `memberId`, snake_case 아님).
- **과거 사고 사례**: 서버에 옛 snake_case로 만든 `member` 테이블이 남아 있어서 `Unknown column 'm1_0.memberId'` 500 오류가 났습니다. 당시 서버 노트북 담당자가 해당 테이블을 지우고 백엔드를 재시작해서 해결했습니다(지금 AWS 서버는 새 DB라 이 문제가 없음). 비슷한 오류가 나면 **AI가 마음대로 DB를 지우지 말고** 담당자에게 알려야 합니다.

### 5-4. 코드 관례

- 오류는 `common/ApiException`(`badRequest`, `unauthorized`, `conflict` 등)으로 던지면 `GlobalExceptionHandler`가 JSON으로 바꿔 줍니다. 메시지는 한국어로, 사용자에게 보여줄 문장으로 씁니다.
- 로그인한 사용자 정보는 `auth/CurrentUser`로 꺼냅니다.
- 테스트 메서드 이름은 영어로 쓰고, 한국어 설명은 `@DisplayName`에 넣습니다. 한글 메서드 이름은 테스트 리포트 생성이 깨집니다.

---

## 6. 프론트엔드 (`frontend/`)

| 항목 | 값 |
|---|---|
| 프레임워크 | **Expo SDK 58**, React Native 0.88.1, React 19.3, TypeScript(strict) |
| 라우팅 | expo-router, 화면 파일은 `src/app/` (파일 이름 = 주소) |
| 기타 | React Compiler 켜짐, typedRoutes 켜짐, 경로 별칭 `@/` = `src/` |
| 색상 | `src/constants/theme.ts`의 `Palette` (Figma 색 그대로, accent는 형광 노랑 `#EEFF4A`) |
| 공용 부품 | `src/components/common/` (ConfirmDialog, Toast, ScreenHeader, icons 등) |

### 6-1. 반드시 지킬 규칙

- `frontend/AGENTS.md`: **"Expo HAS CHANGED"**. 코드를 쓰기 전에 Expo **v58** 문서(https://docs.expo.dev/versions/v58.0.0/)를 확인하세요. 예전 Expo 지식으로 쓰면 틀릴 수 있습니다.
- 패키지 설치는 `npx expo install 패키지명`으로 합니다. SDK 58에 맞는 버전이 설치됩니다.
  - `expo install`이 네트워크 문제로 안 되면 `node -e "console.log(require('expo/bundledNativeModules.json')['패키지명'])"`로 맞는 버전을 확인한 뒤 `npm install 패키지명@그버전`으로 설치합니다.
- 패키지를 추가하면 **`package.json`과 `package-lock.json`을 둘 다 커밋**합니다.
- **`SafeAreaView`는 `react-native`가 아니라 `react-native-safe-area-context` 것을 씁니다.** `react-native` 것은 안드로이드에서 아무 일도 안 해서 화면 위(상태 표시줄)와 아래(내비게이션 바)가 잘립니다(2026-12-08에 일정 · 일정 상세 · 주간 목표에서 실제로 잘림). 스크롤 화면은 맨 아래 여백에 `insets.bottom`을 더합니다.
- 코드 주석은 **한국어로, 초보자도 이해할 수 있게** 씁니다. 팀 공통 스타일입니다.

### 6-2. 서버 주소

- 앱은 서버 주소를 `frontend/.env.local`의 `EXPO_PUBLIC_API_URL`에서 읽습니다(`src/constants/api.ts`).
  ```
  EXPO_PUBLIC_API_URL=http://(팀 카톡으로 받은 서버 IP):8080
  ```
- `.env.local`은 `.gitignore`에 있어서 저장소에 없습니다. **각자 만들어야 하고, 커밋하면 안 됩니다.**
- 앱이 켜질 때 `/api/ping`을 호출해서 결과를 `npx expo start` 터미널에 `서버 연결: ok`로 보여줍니다. `.env.local`이 없으면 경고가 뜹니다.

### 6-3. 현재 상태 (중요: 대부분 가짜 데이터)

- **로그인 · 회원가입은 서버와 연결돼 있습니다.** 서버 요청은 `src/lib/api.ts`의 `api()`로 하고, 로그인하면 `setToken()`으로 넣은 토큰이 이후 요청에 붙습니다. **로그인은 항상 유지됩니다**(2026-12-08에 로그인 화면의 "로그인 유지" 체크를 없앰): 로그인 · 가입하면 토큰을 폰에 저장해서(`src/lib/token-store.ts`, expo-secure-store) 앱을 다시 켜도 바로 홈으로 갑니다. 앱을 열 때마다(켤 때 + 다른 앱에 갔다 돌아올 때) POST /api/auth/refresh로 14일짜리 새 토큰을 받아 바꿔 넣어서(`app/_layout.tsx`), **14일 동안 앱을 한 번도 안 열면** 토큰이 끝나 로그아웃되고 다시 로그인합니다. 서버도 이때를 `Member.lastLoginAt`에 적어 두고, 14일이 지난 사람에게는 푸시를 보내지 않습니다(알림 목록에는 쌓임). 로그아웃하거나 서버가 401(로그인 풀림)을 주면 저장된 토큰도 지웁니다. "계정 없이 시작하기"는 토큰 없이 들어갑니다.
  - **이메일 인증 코드(회원가입 1단계, 비밀번호 찾기)는 서버가 메일로 보냅니다**(2026-12-08). "인증 요청" · "재설정 코드 보내기"를 누르면 POST /api/auth/send-code `{ email, purpose: SIGNUP | RESET }` → 서버가 무작위 6자리 코드를 Gmail로 보냄(보내는 사람 "런크크", 제목 "[런크크] 인증 코드: 123456"). 코드는 5분 · 5번까지, 다시 받기는 1분 간격 · 하루 10번까지, 서버 메모리에만 둠(DB 안 씀). 맞히면(POST /api/auth/verify-code) 30분 동안 인증됨 → **서버가 인증한 이메일만 회원가입 · 비밀번호 바꾸기를 받아 줌**(`auth/EmailCodeService.java`). 가입용인데 이미 가입한 이메일이면 409, 비밀번호 찾기용인데 가입 안 한 이메일이면 404(메일 안 보냄). 앱은 코드를 받은 뒤 "메일이 안 보이면 스팸함을 확인해 주세요"를 보여 줌(`components/auth/form.tsx`의 `CodeField`, 상태는 `hooks/use-email-code.ts`, 5분 타이머 · 5번)
    - 메일 설정: 서버 `.env`의 `MAIL_USERNAME`(보내는 Gmail) · `MAIL_PASSWORD`(그 계정의 **앱 비밀번호** 16자리, 2단계 인증을 켜야 만들 수 있음). 값은 저장소 · 노션 · 채팅에 적지 않음. `.env`를 바꾼 뒤에는 `docker restart`로는 새 값이 안 들어가고, 배포(`docker compose ... up -d`)가 다시 읽음. 앱 비밀번호에 띄어쓰기가 들어가 있어도 서버가 빼고 씀. 메일을 못 보내면 `docker logs runkk-backend-1 | grep "인증 메일"`에 Gmail이 알려 준 이유(예: 535 아이디 · 비밀번호 틀림)가 남음. 서버 로그에 SQL은 찍지 않음(`show-sql: false`)
    - **메일 설정이 없는 서버(내 PC `local`, 자동 테스트)는 메일을 보내지 않고 예전처럼** 설정 `runkk.auth.verify-code` 하나만 통과하고(내 PC는 `000000`, `.env`의 `AUTH_VERIFY_CODE`), 가입할 때 인증 확인도 하지 않음
  - 비밀번호 찾기: 로그인 화면 "비밀번호를 잊으셨나요?" → `(auth)/password-reset`(이메일 → 인증 코드 + 새 비밀번호 → 완료). POST /api/auth/password-reset
- 화면 대부분이 가짜 데이터로 그려집니다. 서버와 연결할 곳은 코드에 **`TODO(API)`** 주석으로 표시돼 있습니다.
- 화면 구성:
  - `(auth)/login`: 로그인, `(auth)/signup`: 회원가입 (이메일 인증 · 비밀번호 · 프로필 · 주간 목표 4단계), `(auth)/password-reset`: 비밀번호 찾기. 입력 부품은 `components/auth/form.tsx`
  - `(tabs)`: 홈, 커뮤니티, 코스, 친구, 크루 (탭 바는 `components/common/app-tabs.tsx`)
    - 친구 · 크루 · 코스 추천 탭은 서버와 연결돼 있습니다. 서버 요청은 `lib/friends.ts` · `lib/crews.ts` · `lib/course-tab.ts`, 탭에 들어올 때마다 다시 받는 부품은 `hooks/use-server-data.ts`. 친구 · 크루는 계정 없이 들어오면 "로그인이 필요해요"만 보이고, 코스 추천은 읽기만 됩니다
    - 친구: 친구 코드 · 닉네임으로 요청, 받은 · 보낸 요청, 함께 달리기 약속(/api/run-invites), 친구 끊기 내 친구 코드 옆 복사 아이콘 버튼(`CopyIcon`, expo-clipboard. 누르면 2초 동안 체크 표시). 친구 줄(사진 · 이름 쪽)을 누르면 친구 상세 보기(`app/friend/[id].tsx`, `lib/friend-profile.ts`, 서버 GET /api/friends/{회원 번호}/profile): 프로필(친구 코드는 안 보여 줌. 서버 `MemberDto.Profile`에서 아예 빼서 친구 줄 · 받은 요청 · 닉네임 검색 · 다른 회원 프로필 어디에도 상대 코드가 안 옴. 본인 코드는 GET /api/members/me에만. 친구 요청을 보내면 안내는 "친구 요청을 보냈어요"만) · 누적 총 거리 · 러닝 횟수 · 평균 페이스 · 이 친구 알림 끄기(PUT · DELETE /api/friends/{회원 번호}/mute, 서버 `FriendMute`. 꺼 두면 그 친구의 같이 달리기 신청 · 수락 · 달리기 시작 알림을 안 만듦) · 신고하기(POST /api/reports, MEMBER) · 친구 끊기 · 친구 차단하기. "같이 달리기 약속" 줄의 글자 쪽을 누르면 일정 상세(`app/schedule-detail.tsx`, 넘길 값은 `lib/invite-schedule.ts`)
    - 달리는 중 친구 위치: 설정 "달리는 중 친구에게 내 위치 보이기"(기본 꺼짐)를 켜면 러닝 중 화면이 10초마다 내 위치를 서버에 올리고(`components/run/share-live-location.tsx`, PUT /api/live-location), 러닝이 끝나면 지웁니다. 홈 지도에는 달리는 중인 친구가 프로필 마커로 보입니다(`components/home/friend-markers.tsx`, 10초마다 GET /api/live-location/friends). 서버는 마지막 위치 하나만 가지고, 2분 동안 소식이 없으면 안 보여 줍니다. Expo Go에서는 화면을 끄면 위치가 안 올라갑니다. 위치와 함께 지금까지 달린 거리 · 시간도 올려서, 마커를 누르면 검은 네모 말풍선(`friend-markers.tsx`의 `RunBubble`, 지도 `Callout tooltip`)에 닉네임 + 거리 · 시간 · 페이스 세 칸이 뜹니다. 러닝 중 화면 지도에도 친구 마커가 보입니다(`RunMap`의 `showFriends`). 친구가 화면 밖이면 홈 지도 가장자리에 프로필 동그라미 + 방향 화살표가 뜨고 누르면 그 친구 위치로 지도가 움직입니다(`components/home/friend-edge-markers.tsx`, 아래쪽은 주소 카드 위에 뜸). 친구가 아닌 회원의 프로필은 `app/member/[id].tsx`(`lib/member-profile.ts`, GET /api/members/{회원 번호}: 닉네임 · 사진 · 레벨 · 지역 · 소개만 + 친구 요청 보내기 · 신고 · 차단. 이미 친구면 친구 상세로 바꿔 열고, 나 자신이면 버튼 없음). 들어오는 곳: 크루 멤버 줄 · 모임 참석자 줄 · 받은 / 보낸 친구 요청 줄 · 글쓴이 · 댓글 쓴 사람. 친구 탭 내 친구 코드 아래 "지금 달리는 중" 줄(`components/friend/running-friends.tsx`)을 누르면 홈 탭으로 가서 그 친구 위치로 지도가 움직입니다. 친구가 달리기를 시작하면 "OO님이 달리기 시작했어요" 알림이 옵니다(서버 `FRIEND_RUN_START`, 30분에 한 번, 같이 달리기 알림 설정을 따름)
    - 크루: 가입 전(목록 · 가입 신청 · 만들기) / 승인 대기 / 가입 후(모임 · 참석 · 공지, 크루장은 신청 승인 · 수정 · 해체). 가입 후 화면에서 누르면 상세로: 맨 위 검은 크루 칸 → 크루 상세(`app/crew/info.tsx`, 주소 /crew/info. `index.tsx`로 하면 크루 탭 주소 /crew와 겹쳐서 오류: 정보 + 멤버 목록 GET /api/crews/{id}/members + 내 크루면 맨 아래 "크루 해체하기"(크루장) · "크루 탈퇴하기"(크루원) 버튼, 확인 팝업 뒤 크루 탭으로 돌아감. 2026-12-11에 크루 탭 맨 아래에서 여기로 옮김), 모임 줄 → 모임 상세(`app/crew/meetup/[id].tsx`: D-day · 날짜 · 장소 · 참석 수 · 참석 / 불참 · 참석 / 불참을 표시한 사람 이름 목록(GET /api/crews/meetups/{id}/attendees, 크루 멤버만)), 공지 칸 → 공지 상세(`app/crew/notice/[id].tsx`: 전체 글 · 쓴 사람, 크루장은 고치기 · 지우기. 탭에서는 글 두 줄까지만). 크루장은 모임 상세 · 공지 상세에서 "고치기"(시트 `components/crew/edit-sheets.tsx`, 서버 PUT /api/crews/meetups/{id} · PUT /api/crews/notices/{id}). 크루 상세 멤버 줄을 누르면 그 사람 프로필, 크루장에게는 멤버 줄 오른쪽 "관리" → 크루장 넘기기(PATCH /api/crews/{id}/members/{crewMemberId}/leader, 넘기면 나는 일반 멤버가 돼서 탈퇴할 수 있음) · 내보내기(DELETE /api/crews/{id}/members/{crewMemberId}, 그 사람 참석 표시도 지움). 가입 전에도 "멤버를 모집하는 크루" 줄을 누르면 같은 크루 상세가 열리고(/crew/info?id=크루번호, GET /api/crews/{id}) 아래에 가입 버튼. 모임 상세에서도 크루장은 "모임 지우기"(서버 DELETE /api/crews/meetups/{id}: 참석 표시도 같이 지우고 러닝 기록은 남김). 지우기는 상세 화면에서만 하고 탭의 공지 "지우기" 글자 버튼은 없앰. 탭의 "다가오는 모임" · "공지" 제목 줄은 화살표(> 접힘, ∨ 펼침)로 접었다 펴고, 접으면 가장 가까운 모임 · 가장 최근 공지 하나만 보임(처음엔 접힘, 하나 이하면 화살표 없음). 상세 화면들은 크루 탭과 같은 `fetchCrewScreen`으로 받아 번호로 골라 보여 줌(`lib/crew-detail.ts`, `components/crew/detail-parts.tsx`)
    - 코스 추천: 서버 코스 목록, 저장, 후기, 코스 등록(POST /api/courses) · 내가 등록한 코스 지우기. 코스를 누르면 **코스 상세 화면 하나**(`saved-courses/[id].tsx`)가 열림(2026-12-08에 탭의 상세 시트를 없애고 합침. 러닝 흐름의 `run/course-detail.tsx`는 "그냥 완주 / 목표 시간"을 고르는 단계라 따로 둠): 지도 · 고도 · 저장 · 후기 2개 · 후기 쓰기(`components/course/review-write-sheet.tsx`, 한 코스에 한 번) · 내가 등록한 코스면 맨 아래 "코스 지우기" · [친구와 함께] · [이 코스로 달리기]. 내 후기 지우기는 코스 후기 화면에서(별점만 남긴 내 후기도 보임). 코스 등록할 때 "내가 뛴 코스에서 고르기"(`components/course/my-run-picker.tsx`)로 러닝 기록을 고르면 그 길이 지도 경로로 저장돼서 러닝 시작 > 코스 정하기에도 나오고 따라 달릴 수 있음. 경로 없이 등록한 코스는 코스 정하기에 안 나오고, 상세에서 지도 대신 안내가 보이고 [이 코스로 달리기]가 없음(`lib/courses.ts`의 `fetchCourseInfo`)
    - 코스 추천 탭 맨 위 "AI 코스추천" 카드(AI 배지 + "코스추천")(`components/course/ai-picks.tsx`, `lib/ai-picks.ts`, 진환 담당. 팀원 탭 파일에는 카드를 넣는 줄만 있음): 서버 GET /api/courses/ai-picks가 최근 4주 기록과 코스 목록을 **Google Gemini**에 보내 코스 3개 + 이유 한 줄을 받음(`course/CourseAiService.java` · `GeminiClient.java`). 누르면 그 코스 상세 화면(`saved-courses/[id].tsx`). 로그인한 사람만(계정 없이는 안내 + 로그인 시트). 고르는 데 5~20초 걸려서 그동안 "AI가 코스를 고르고 있어요"
      - 키는 서버 `.env`의 `GEMINI_API_KEY`(값은 저장소 · 노션 · 앱에 적지 않음. 앱 `.env.local`에 넣으면 앱 파일 안에 그대로 들어감). 키가 없거나 Gemini가 실패하면 기본 추천(거리 · 지역 · 별점)을 따로 표시 없이 그대로 보여 줌(2026-12-11에 "지금은 AI가 바빠서…" 문구를 뺌)
      - 모델은 `application.yaml`의 `runkk.ai.models` 순서대로: `gemini-4-hydrogen` → 바쁘면(503) `gemini-3.5-flash-lite`(2026-12-08 확인: hydrogen은 계속 503이라 실제로는 flash-lite가 답함, `gemini-2.5-flash`는 새 사용자에게 막힘). 같은 날 기록이 그대로면 저장해 둔 결과(서버 메모리, 서버를 다시 켜면 지워짐), Gemini는 한 사람당 하루 5번까지(`runkk.ai.daily-limit`). 닉네임 · 이메일은 보내지 않음
      - 회원 레벨은 앱에서 고르는 곳이 없어 거의 모두 초급이라 추천에 쓰지 않음
  - `profile`: 내 정보 (탭이 아니라 홈 오른쪽 위 버튼으로 들어감, Figma 내 정보). 서버와 연결돼 있습니다. 내 정보 서버 요청은 `lib/me.ts`
    - 프로필 카드(닉네임 첫 글자 동그라미 · 닉네임 · 레벨 · 소개 · 친구 코드 "복사"(expo-clipboard)), 누적 기록(총 거리 · 횟수 · 평균 페이스, `fetchMyRuns`), 주간 목표, 메뉴(내 러닝 기록 · 기록 통계 · 저장한 코스 · 일정 · 내가 쓴 글 · 설정). 화면이 보일 때마다 새로 받음
    - 일정(`schedule.tsx` · `schedule-detail.tsx`)과 내가 쓴 글(`my-posts.tsx`)은 팀원(dhnennne3) 화면. 앱에 "아직 준비 중" 안내가 남은 곳은 없음(2026-12-08). 저장한 코스 수는 서버 GET /api/courses/saved, 내가 쓴 글 수는 GET /api/posts/me
    - 저장한 코스(`saved-courses/index.tsx`, Figma 저장한 코스 · 저장 취소 · 빈 화면): "N개의 코스" + 카드(작은 경로 그림 · 이름 · 거리 · 난이도 · 예상 시간 · 첫 특징 태그). 노란 북마크를 누르면 저장 취소(카드는 화면을 나갈 때까지 남고 "저장한 코스에서 뺐어요 · 되돌리기" 바), 빈 화면의 "코스 둘러보기" → 코스 추천 탭. 카드 → 저장한 코스 상세(`saved-courses/[id].tsx`, Figma 저장한 코스 - 코스 상세): 북마크, 지도, 난이도 · 별점(후기 수), 거리 · 예상 시간 · 고도(서버 값이 없으면 앱이 Open-Meteo 고도 API로 "올라가는 높이 합"을 계산, `lib/elevation.ts`, 경로 점 100개까지, 못 받으면 "-"), 코스 특징 + 초보 팁, 이 코스를 달린 친구(친구마다 달린 횟수 · 최근 날짜 · 완주 최고 기록, `components/course/course-friends.tsx`, GET /api/courses/{id}/friend-runs), 코스 후기(글이 있는 최근 2개). 후기 더보기 → 코스 후기 화면(`course-reviews/[id].tsx`, Figma 코스 추천 - 코스 후기: 별점 평균 · 별 · "후기 N개" + 5~1점 막대, 최신순 · 별점 높은순 · 별점 낮은순(같은 별점은 최근 먼저), 후기 줄(첫 글자 동그라미 · 닉네임 · 별점 · "4일 전"/"2주 전" · 글). 서버가 최신순만 주고 별점별 개수를 안 줘서 후기를 50개씩 전부 받아 앱에서 셈(`fetchAllCourseReviews`). 별점만 남긴 후기는 평균 · 막대 · 개수에만 넣고 목록에서는 뺌. 남의 후기 오른쪽 "신고"(COURSE_REVIEW, 이 화면에서만. 코스 상세의 후기 2개에는 없음). Figma의 레벨 배지는 서버가 안 주고 거의 다 초급이라 뺌). 아래 [친구와 함께] · [이 코스로 달리기]는 두 화면이 같이 씀(`components/course/course-cta.tsx`), [친구와 함께](→ 친구 초대 시트 `components/course/friend-invite-sheet.tsx`, Figma 저장한 코스 - 친구와 함께 · 시간 정하기 · 초대 보냄: 내 친구 목록 + [초대], 이 코스로 이미 초대해서 답을 기다리는 친구는 "초대함" → 날짜(달력, 지난 날은 못 고름, 두 달 뒤까지. 달력은 일주일씩 한 줄에 flex로 7칸 — 퍼센트 너비로 나누면 아이폰에서 토요일이 다음 줄로 밀림. 시트가 화면보다 길면 시트 안을 굴림) · 시간(오전/오후 · 시 · 10분 단위 휠, 처음 오후 7시) · 만나는 곳(처음 값은 코스 출발하는 곳) · 목표 페이스(오른쪽 아래 칸을 누르면 시간 휠과 자리를 바꿔 가운데 휠이 분 · 초(5초 단위) 페이스 휠이 되고, 칸에는 "시간 오후 7:00". 다시 누르면 원래대로. Reanimated FadeInDown · FadeInUp으로 휠은 아래에서, 칸은 위에서 미끄러져 들어옴. 누를 수 있는 칸이라는 걸 알 수 있게 흰 배경 + 테두리 + ⇅ `SwapIcon`이고, 시간 정하기 화면이 열리고 0.5초 뒤 아이콘이 한 번만 반 바퀴 돎) → POST /api/run-invites에 **코스 번호도 같이**(`lib/course-invite.ts`, 팀원 `lib/friends.ts`는 그대로) → "OO님에게 초대를 보냈어요". 친구가 없으면 "아직 친구가 없어요" + 친구 찾으러 가기(친구 탭). Figma 친구 줄의 "이 코스 최고 · 최근 러닝"은 서버가 친구 기록을 주지 않아서 뺌) · [이 코스로 달리기](→ 러닝 코스 상세. 러닝 상태가 run/ 묶음 안에만 있어서). 코스 저장은 러닝 시작 → 코스 정하기 → 코스 상세 오른쪽 위 북마크(계정 없이는 로그인 시트). 서버 POST · DELETE /api/courses/{id}/save
    - 계정 없이 들어오면 기록은 폰 기록으로 셈. 프로필 수정 · 주간 목표 · 저장한 코스 · 일정 · 내가 쓴 글은 로그인 시트(`useLoginGate`). 로그인 시트로 로그인 · 가입하면 보던 화면으로 돌아옴(`lib/return-to.ts`, 다시 여는 곳은 `app/_layout.tsx`. 러닝 · 검색 화면은 빼고. 주소 뒤 값(`/crew/info?id=3`의 id)도 같이 기억)
    - 내가 쓴 글(`my-posts.tsx`)은 커뮤니티의 내가 쓴 글과 같은 부품(`components/community/parts.tsx`)으로 그림. 일정(`schedule.tsx`)에서 크루 모임을 누르면 크루 모임 상세(`crew/meetup/[id].tsx`), 친구 약속을 누르면 일정 상세. 일정 상세의 "코스" 칸은 코스를 골라 보낸 약속이면 코스 이름(누르면 코스 상세), 아니면 "정하지 않았어요"
    - 주간 목표(`weekly-goal.tsx`, Figma 주간 목표 설정): − / + · 5~30km 칩, 추천 카드(최근 4주 일주일 평균보다 조금 높은 5km 단위, 기록이 없으면 숨김, 누르면 그 값), 저장하기 → PATCH /api/members/me → 내 정보에 "주간 목표를 Nkm로 저장했어요"
    - 프로필 수정(`profile-edit.tsx`, Figma 프로필 수정): 닉네임(2~12자, 바꾸면 중복 확인) · 한 줄 소개(30자) · 활동 지역 · 키 · 몸무게, 오른쪽 위 "저장" → 내 정보로 돌아가 "프로필을 저장했어요" 안내. 프로필 사진(Figma 프로필 수정 - 사진 변경): 동그라미를 누르면 "프로필 사진" 시트 → 앨범에서 선택 · 사진 찍기(카메라 권한) · 기본 이미지로 변경, 정사각형으로 자름. 고른 사진은 "저장"할 때 긴 쪽 400px로 줄여서(`PROFILE_SIDE`, 글 사진은 1080px) 글 사진과 같은 POST /api/uploads로 올려 `profileImageUrl`에 저장(`lib/photos.ts`의 `pickProfilePhoto`). 사진은 내 정보 카드 · 커뮤니티 글쓴이 · 댓글 동그라미(`Avatar`의 `photo`) · 친구 · 크루 · 지도 마커 등 `profileImageUrl`을 그리는 곳에 보임(서버 주소는 `/uploads/…`라 모두 `photoUrl()`로 감쌈). 레벨 고르기는 없음. 키 · 몸무게는 칼로리 계산에만 쓰고(러닝 중 · 결과 화면 칼로리 카드는 `run-stats.tsx`가 내 정보 몸무게로, 서버 저장 칼로리는 서버가 같은 식으로. 몸무게가 없으면 65kg), 다른 사람이 보는 프로필(GET /api/members/{id})에는 서버가 넣지 않음
    - 활동 지역(`profile-region.tsx`, Figma 활동 지역 선택): 시 · 도 → 구 · 시 · 군(`constants/regions.ts`, 인천은 2026-07 개편 기준), 구 · 시 · 군 이름 검색(동 이름 목록은 없어서 동으로는 못 찾음), 현재 위치로 찾기(expo-location 새 주소 기능 `expo-location/next`의 한 줄 주소로 구까지 찾음. 아이폰 예전 주소 기능은 구 칸을 비워 줘서 안 씀. 그래도 구를 못 찾으면 시 · 도만 골라 두고 "구를 골라 주세요")
  - 홈(`(tabs)/index.tsx`) · 챌린지(`challenge.tsx`) · 기록 통계(`record-stats.tsx`) · 내 러닝 기록(`my-records.tsx`): 2026-12-05부터 진환 담당(원래 dhnennne3). 기록은 모두 `lib/runs.ts`의 `fetchMyRuns()`로 읽습니다. 로그인했으면 서버(GET /api/runs, 50개씩 이어 받기), 계정 없이면 폰(`utils/runStorage.ts`)에서 같은 모양(`RunItem`)으로 받아요. 로그인한 사람은 서버 기록만 보여 줍니다(폰 기록은 "옮길까요?"로 옮기면 보임). 서버에 연결되지 않으면 빈 기록으로 보여요. 홈 "이번 주 러닝" 카드는 로그인했으면 서버 이번 주 요약(GET /api/runs/weekly)으로 이번 주 거리 · 회원가입 때 정한 주간 목표 · 달린 요일을 그려요(목표를 안 정했으면 거리만, 목표를 채우면 "N km 남았어요" 대신 "목표 달성!"(러닝 시작 화면 카드도 같음), 오늘은 달렸어도 흰 동그라미). 계정 없이면 폰 기록과 폰 목표(없으면 15km). 카드 오른쪽 위 날씨는 지금 위치의 날씨 아이콘 + 기온(`lib/weather.ts`, Open-Meteo. 키가 필요 없어 앱이 바로 부르고, 30분 동안은 받아 둔 값을 씀). 날씨 종류는 맑음(밤엔 달) · 구름 조금 · 흐림(안개) · 비(소나기 · 천둥) · 눈. 위치 권한이 없거나 못 받으면 날씨 칸을 숨김. 카드 아래 챌린지 바는 이번 주 거리 / 지난주까지의 주간 최고기록, 이번 주가 넘으면 "최고기록 갱신" 배지(Figma 챌린지 바)
  - 알림(`notifications.tsx`, Figma 알림 / 전체): 홈 오른쪽 위 종 버튼으로 들어감(계정 없이면 로그인 시트). 종 버튼 빨간 점은 서버 안 읽은 알림 수(GET /api/notifications/unread-count). 서버 알림(GET /api/notifications)을 `lib/notifications.ts`가 Figma 문장으로 바꿈(서버 문구가 짧아서): 카테고리 전체 · 친구(친구 요청 · 같이 달리기) · 크루 · 커뮤니티(댓글 · 좋아요 · HOT 게시글), **러닝 알림은 없음**(2026-12-07 결정). HOT 게시글 알림은 내 글의 좋아요가 처음으로 10개(`HOT_MIN_LIKES`, 서버 `PostService`와 앱 `constants/community.ts`가 같은 값)가 될 때 서버가 한 번만 보냄(취소했다 다시 10개가 돼도 또 안 보냄) → "내 글이 HOT 게시글에 올랐어요". 같은 글 좋아요는 "내 글에 좋아요 N개가 달렸어요"로 묶음(같은 사람이 취소했다 다시 눌러도 서버가 좋아요 알림을 또 보내지 않음), 묶음은 오늘 · 이번 주(월요일부터) · 이전, 시간은 "10분 전" · "어제" · "2일 전". 누르면 읽음(PATCH /{id}/read)이 되고 그 알림이 말하는 곳까지 감: 커뮤니티 → 그 글, 크루 모임 → 모임 상세, 크루 공지 → 공지 상세(서버가 2026-12-09부터 알림에 공지 번호를 넣음. 그 전 알림은 크루 번호라 크루 탭으로), 아직 답하지 않은 친구 요청 → 보낸 사람 프로필, 친구가 달리기 시작 → 홈 지도의 그 친구 위치(이미 끝났으면 "지금은 달리고 있지 않아요"), 그 밖의 친구 알림은 친구 탭, 크루 알림은 크루 탭. 알림 안 버튼은 서버에 바로 답함: 친구 요청 수락 · 거절, 같이 달리기 참여하기 · 거절, 크루 모임 참석하기(팀원 `lib/friends.ts` · `lib/crews.ts` 함수를 씀). 버튼은 아직 답하지 않은 것에만 보임(알림에는 답했는지가 없어서 받은 친구 요청 · 받은 약속 · 내 크루 모임을 따로 받아 비교, `fetchOpenTargets`). 다른 탭이나 화면에서 탭으로 갈 때는 `router.dismissTo`를 씀(`navigate`는 탭 화면을 하나 더 쌓아서 뒤에 화면이 남음). 오른쪽 위 모두 읽음(PATCH /read-all). 알림 설정은 내 정보 → 설정
    - **푸시 알림**(2026-12-08): 서버가 알림을 만들면 폰에도 푸시를 보냄(`notification/ExpoPushClient.java` → Expo 푸시 서버, 키 필요 없음). 앱은 계정으로 로그인하면 알림 권한을 묻고 이 폰의 Expo 푸시 토큰을 PUT /api/members/me/push-token으로 저장, 로그아웃하면 DELETE(`lib/push.ts`, `_layout.tsx`). 한 폰은 한 계정만(같은 토큰은 예전 계정에서 지움). 푸시를 누르면 알림 화면. **방해 금지 시간에는 푸시 없이 알림 목록에만 쌓여서 종 버튼 빨간 점만 뜸**(자정을 넘기는 22:00 ~ 07:00도 됨, 서울 시각). "푸시 알림 받기"를 끄면 알림을 아예 만들지 않음(화면 설명 "끄면 모든 알림을 받지 않아요"대로)
      - 푸시가 실제로 오려면: ① app.json에 EAS 프로젝트 번호(`extra.eas.projectId`)가 있어야 함. Expo 계정으로 `npx eas init`을 한 번 하면 들어감(비밀 값 아님, 커밋해도 됨). 없으면 앱은 조용히 넘어가고 알림 목록만 씀 ② **안드로이드 Expo Go에서는 푸시를 못 받음**(SDK 53부터). 안드로이드는 개발 빌드 · APK + Firebase 설정(`google-services.json`)이 필요. 아이폰 Expo Go는 됨 ③ 진짜 폰만(에뮬레이터 · 웹은 안 됨)
  - 챌린지(`challenge.tsx`, Figma 챌린지 상세 · 최고기록 갱신 · 첫 주): 홈 챌린지 바를 누르면 들어감. 주간 최고기록 챌린지 하나뿐(커뮤니티 챌린지는 없앰). 계산은 `lib/best-week.ts`(서버 작업 없이 `fetchMyRuns`로 앱에서): 월요일 0시 ~ 일요일, **한 번에 1km 이상 달린 기록만** 더함(그래서 홈 "이번 주 러닝" 카드 거리와 다를 수 있음), 지난주까지의 최고보다 많으면 갱신(같으면 아님), 이번 주도 달리는 대로 바로 셈. 검은 카드(이번 주 / 지난 최고, 남은 거리 · 남은 날, 갱신하면 "최고기록 갱신!", 지난 기록이 없으면 첫 주 안내), 나의 주간 최고기록(몇 월 몇 주차에 세웠는지), 최근 8주 막대(최고 주는 검정 + "최고", 이번 주는 노랑), 최고기록 갱신 기록(현재 최고기록 · 첫 기록), 진행 방법. 예전에 폰에 따로 저장하던 최고기록 값(`BEST_WEEK_KM`)은 없앰
  - 주간 러닝(`weekly-run.tsx`, Figma 주간 러닝 · 지난 주 · 목표 달성 · 빈 화면): 홈 "이번 주 러닝" 카드를 누르면 들어감. **이번 주만** 보여 줌(주 넘기기 · 주 고르기는 기록 통계 주간 탭에서만: 이번 주보다 뒤로는 못 감, 가운데 "12월 1주차"를 누르면 년 · 월 · 주차 휠 시트로 바로 고름. 휠은 2026년부터, 미래 주는 없고, 그 달에 없는 주를 골라 두면 마지막 주로 맞춤), 주차 이름은 그 주 목요일이 있는 달 기준("10.26 ~ 11.1" → 10월 5주차), 제목은 이번 주 · 지난 주 · 그 전은 "11월 3주차". 검은 카드(거리 / 주간 목표, "남았어요" · 지난 주들은 "부족했어요" · "목표 달성!", 달린 요일), 횟수 · 총 시간 · 평균 페이스, 요일별 거리 막대, 그 주 기록(누르면 기록 상세), 주간 목표 수정(→ `weekly-goal.tsx`, 계정 없이는 로그인 시트). 서버 작업 없이 `fetchMyRuns`로 앱에서 계산. 서버에는 지금 주간 목표 하나만 있어서 지난 주들도 지금 목표로 비교함
  - 기록 통계(`record-stats.tsx`, Figma 기록 통계 / 주간 · 월간): 내 정보 → 기록 통계. 맨 위 [주간 | 월간] 버튼. 주간은 주간 러닝과 같은 내용(`components/records/weekly-view.tsx`를 같이 씀), 월간은 `components/records/monthly-view.tsx`: 달 넘기기 · "2026년 10월"을 누르면 년 · 월 휠, 그 달 거리 + "지난달보다 +4.3km"(같으면 "지난달과 같아요"), 횟수 · 총 시간 · 평균 페이스, 주차별 거리(그 달 기록만 주차로 나눔. 다른 달 주에 걸친 날은 1주 · 마지막 주로 넣어서 막대 합 = 그 달 거리), 최근 6개월 거리. 그 달 기록 목록은 없음(내 러닝 기록에 있음). 공용 부품(기간 넘기기 · 숫자 카드 · 막대그래프 · 휠 시트 모양 · 주차 계산)은 `components/records/parts.tsx`
  - 내 러닝 기록(`my-records.tsx`, Figma 내 러닝 기록 · 빈 화면): 달 넘기기(이번 달보다 뒤로는 못 감), 그 달 거리 · 횟수 · 평균 페이스, 기록 줄(이름: 코스 이름 · "목표 거리 2km" · "목표 시간 30분" · "바로 러닝"). 입구는 내 정보 화면의 "내 러닝 기록"
  - 러닝 기록 상세(`records/[id].tsx`, Figma 러닝 기록 상세 · 기록 삭제 확인): 날짜 · 목표 칩 · 성공/실패 칩(서버 기록의 목표 · 코스 러닝만), 지도, 시간 · 평균 페이스 · 칼로리 · 최고 페이스(케이던스 · 고도는 재지 않아서 뺌), 구간 기록(경로 점 시각으로 1km마다, `utils/run-splits.ts`. 시각이 없는 폰 기록은 숨김), 공유(결과 화면 공유 시트 그대로), 기록 삭제(DELETE /api/runs/{id}, 계정 없이면 폰에서) → 목록으로 돌아가 "기록을 삭제했어요"
  - 커뮤니티: 서버와 연결돼 있습니다. 글 · 댓글 서버 요청은 `lib/posts.ts`, 20개씩 받는 목록은 `hooks/use-posts.ts`(`usePostPages`, 아래 "더 보기"), 공용 부품은 `components/community/parts.tsx`
    - HOT 게시글은 좋아요 10개 이상(`constants/community.ts`의 `HOT_MIN_LIKES`)인 글만, 좋아요 많은 순(같으면 최근 글 먼저). 서버가 좋아요 순으로 주니까 앱에서 기준 미만을 빼요
    - 메인 `(tabs)/community/index.tsx`(HOT 2개 + 게시판 6개와 게시판별 최근 글 제목), 게시판 `community/board/[board].tsx`(최신순 · 인기순, 인기순이면 오른쪽 드롭다운으로 이번 주 · 전체), HOT `community/hot.tsx`(오늘 · 이번 주 · 전체, 서버 `period`), 내가 쓴 글 `community/mine.tsx`(GET /api/posts/me, 인기순은 앱에서 줄 세움)
    - 글 상세 `posts/[id].tsx`: 좋아요, 댓글 · 답글(한 단계) · 내 댓글 삭제 · 남의 댓글 신고(POST /api/reports, COMMENT. 이유 시트는 `components/common/report-sheet.tsx`의 `useReport`, 요청은 `lib/report.ts`), ··· 메뉴(내 글: 수정 · 삭제 / 남의 글: 신고(이유 고르기, POST /api/reports) · 차단(POST /api/blocks)). 크루 모집 글은 "크루 가입하러 가기" → 글쓴이의 크루 상세(/crew/info?id=, 가입 버튼 있음). 서버가 크루 모집 글을 쓸 때 글쓴이가 가입한 크루 번호를 글에 같이 적어 두고(`Post.crewId`) 글 상세에 `crewId`로 줌. 글쓴이가 크루가 없었거나 크루가 해체됐으면 null이라 크루 탭을 엶(2026-12-08 전에 쓴 글도 null)
    - 글쓰기 · 수정 `posts/write.tsx`(주소에 `id`가 있으면 수정): 러닝 기록 첨부는 내 기록(GET /api/runs)에서 고름. 사진 추가는 폰 사진 고르기 창(expo-image-picker)에서 여러 장(10장까지), 아래에 작은 네모로 보이고 X로 뺌. 등록할 때 새 사진만 긴 쪽 1080px JPG로 줄여서(expo-image-manipulator) POST /api/uploads로 올리고, 받은 주소들을 글 `imageUrls`로 저장(`lib/photos.ts`). 글 상세는 본문 아래 사진을 옆으로 밀어 넘김(4:3, 오른쪽 위 "1/3"), 글 목록(게시판 · HOT · 내가 쓴 글 · 검색)은 사진 있는 글 오른쪽에 첫 사진을 작게. 사진을 누르면 화면 가득 크게 보기(`components/community/photo-viewer.tsx`: 검은 화면 · "2/3" · 옆으로 밀어 넘기기 · 두 손가락 확대 4배까지(아이폰 · 안드로이드) · 확대한 채 끌기 · 두 번 톡톡 2배 ↔ 원래 · X 닫기. react-native-gesture-handler 3, 넘기기도 같은 손짓으로 직접 함: 가로 목록을 쓰면 목록이 두 손가락 손짓을 가져가 확대가 안 됨. Figma에는 없는 화면. 종서 님이 먼저 만든 `components/common/photo-viewer.tsx`(아이폰만 확대)는 2026-12-08 진환 것으로 쓰기로 정해서 지금은 안 씀). 서버는 글 사진으로 서버에 올린 사진 주소(`/uploads/…`)만 받고(바깥 주소는 400), 앱도 받은 글 사진은 `serverPhotoUrl()`로 `/uploads/…`일 때만 서버 주소를 붙여 보여 줌(바깥 주소면 안 보여 줌. 보는 사람 폰이 그 주소에 접속하지 않게)
    - 검색 `search/index.tsx`: GET /api/posts?keyword=. 최근 검색어는 폰에만 저장(AsyncStorage, 8개). 인기 검색어는 없앰
    - 탭 넘기기: 커뮤니티 안 화면(게시판 · HOT · 내가 쓴 글)에서도 옆으로 밀면 옆 탭으로 넘어감. 단 왼쪽 끝 40px에서 시작한 손짓은 아이폰 "뒤로 가기"에 맡김(`components/common/tab-swipe.tsx`의 `BACK_EDGE_PX`). 다른 탭에 다녀오면(밀어서든 탭 바로든) 커뮤니티는 메인부터 보임(`resetOnFocus`, `app-tabs.tsx` · `tab-swipe.tsx`. 팀원 jongseo 탭 파일에 몇 줄만 더함). 참고: 웹에서는 터치 시작 위치(`pageX`)가 비어서 밀기 자체가 동작하지 않음(폰과는 상관없음)
    - 계정 없이 들어오면 읽기 · 검색만 됩니다. 글쓰기 · 내가 쓴 글 · 좋아요 · 댓글 · ··· 메뉴는 "로그인이 필요해요" 시트(`components/common/login-sheet.tsx`, `useLoginGate`)가 뜹니다
    - 커뮤니티 "이번 주 챌린지" 배너는 없앴습니다(홈 주간 최고기록 챌린지와 겹쳐서, 2026-12-07 결정). Figma에는 남아 있지만 쓰지 않습니다
  - `settings/*`: 설정 화면들. 서버와 연결돼 있습니다
    - 설정 값(알림 · 방해 금지 · 거리 단위 · 음성 안내 · 자동 일시정지 · 화면 켜짐)은 `hooks/use-settings.tsx`가 로그인할 때 서버(GET /api/members/me/settings)에서 받고, 바꾸면 PATCH로 저장합니다(실패하면 원래 값 + 안내). 계정 없이 들어오면 폰 안에서만 바뀝니다. 방해 금지는 "방해 금지 시간" 줄을 누르면 뜨는 창에서 켜고 끄고 시간을 정하고, 처음엔 꺼짐(서버 시각 null)입니다. 알림 설정 화면(`settings/notifications.tsx`)의 "러닝" 칸(최고기록 갱신 · 주간 목표 알림)은 서버에 그런 알림이 없어서 2026-12-08에 뺌(서버 `MemberSettings`의 두 칸은 남아 있지만 안 씀)
    - 회원 탈퇴를 하면 서버가 친구 관계 삭제 · 앞으로의 같이 달리기 약속 취소 · 크루에서 빼기까지 함(`member/MemberWithdrawnEvent` → `friend/WithdrawCleanup` · `CrewService.onMemberWithdrawn`). 크루장이었으면 가장 먼저 가입한 멤버에게 넘기고, 혼자였으면 크루를 없앰. 러닝 기록 · 달린 경로 · 저장한 코스도 지움(약관의 "탈퇴 시 지체 없이 파기"에 맞춤. 기록을 붙여 둔 글은 남기고 기록만 뗌). 글 · 댓글 · 후기는 지우지 않음. 2026-12-08 전에 탈퇴한 회원의 기록은 서버 DB에 그대로 남아 있음
    - 신고 자동 숨김: 글 · 댓글 · 코스 후기가 서로 다른 사람 4명에게 신고되면 목록에서 빠지고, 글은 쓴 사람 말고는 열 수 없음(404)(`safety/ReportedContent.java`의 `HIDE_AT`). 지우는 게 아니라 안 보여 주는 것이라 DB에서 그 신고들의 `status`를 REJECTED로 바꾸면 다시 보임. 회원 신고(MEMBER)는 자동으로 가리지 않음
    - 로그인은 같은 곳(IP)에서 같은 이메일로 10분 안에 10번 틀리면 10분 동안 막힘(같은 곳에서 이메일을 바꿔 가며 50번 틀려도 막힘. `auth/LoginAttempts.java`, 서버 메모리. 이메일만으로 세지 않는 건 남이 일부러 틀려서 내 계정을 잠그지 못하게). 사진 올리기는 한 사람당 하루 200장(`common/DailyLimit.java`). 차단한 사람의 코스 후기는 목록에서 빠짐(글 · 댓글과 같음)
    - 계정 관리(내 이메일 · 차단한 친구 수), 비밀번호 변경(PATCH /me/password, "비밀번호가 기억나지 않나요?" → 비밀번호 찾기), 회원 탈퇴(DELETE /me, 안내 문구는 서버가 실제로 하는 일에 맞춤), 차단한 친구(GET · DELETE /api/blocks)
    - 계정 없이 들어오면 계정 관리에는 "로그인하지 않았어요"와 "로그인하기"만 보입니다
    - 설정 화면의 안내(Toast)는 `settings/_layout.tsx`가 한 곳에서 띄웁니다(`settings.notice`)
  - `run/*`: 바로 러닝 흐름 (시작 → 위치 권한 → 카운트다운 → 러닝 중 → 결과, main에 합쳐짐). 러닝 화면의 X는 홈 버튼으로 열었으면 원이 줄어들며 홈으로, 다른 곳(내 러닝 기록 · 코스 상세 등)에서 열었으면 흐려지며 열기 전 화면으로 돌아감(`components/run/run-close.tsx`). 러닝 상태는 `hooks/use-run-session.tsx`, 지도는 `components/run/run-map.tsx`(폰) · `run-map.web.tsx`(웹은 격자 그림)
    - 목표 정하고 달리기: `run/goal.tsx`(거리 · 시간 휠, 거리 휠은 1km부터), 진행 막대 `components/run/goal-progress.tsx`, 달성 계산 `utils/run-goal.ts`
    - 코스 정하고 달리기: `run/course.tsx`(목록) → `run/course-detail.tsx` → `run/course-time.tsx`(목표 시간). 코스는 서버에서 받습니다(GET /api/courses, `lib/courses.ts` · `hooks/use-courses.ts`). 완주 · 진행률은 달린 거리가 아니라 **코스를 따라 달린 만큼**(`courseDoneM`)으로 정합니다. 위치마다 코스 위 어디쯤인지 찾고(`utils/geo.ts`의 `locateOnRoute`, 코스에서 50m 넘게 벗어나면 안 셈), 앞으로 간 만큼 더하되 실제로 움직인 거리 + 15m까지만 더해서 지름길로 건너뛴 부분은 빠집니다. 코스가 30m 남으면 완주입니다(`hooks/use-run-session.tsx`). 그래서 모퉁이를 안쪽으로 돌아 달린 거리가 조금 짧아도 끝까지 오면 완주이고, 왕복 코스는 반환점을 돌아야 합니다. 결과 화면은 이 비율을 `completionRate`로 서버에 보냅니다. 왕복 · 순환 배지는 서버 `loop` 값이 아니라 경로 모양으로 계산하고(같은 길로 돌아오면 왕복, 다른 길로 출발점에 오면 순환, 출발점으로 안 돌아오면 배지 없음. 저장한 코스 상세 글자도 같음), 난이도는 서버 difficulty, "추천" 배지는 이번 달이 그 코스의 추천 달(`recommendedMonth`)일 때 뜹니다. 코스 이탈 안내는 `utils/geo.ts`
    - 칼로리: 러닝 중 · 결과 화면 칼로리는 몸무게 65kg으로 놓고 계산(`utils/run-format.ts`의 `estimateCalories`. 프로필 몸무게로 바꿨다가 2026-12-08에 되돌림). 서버는 기록을 저장할 때 프로필 몸무게(없으면 65kg)로 계산해서, 몸무게를 적은 사람은 러닝 화면과 기록 상세의 칼로리가 다를 수 있음
    - 서버는 말이 안 되는 기록을 거절: 400m 이상인데 1km를 30초보다 빠르게 달린 기록은 400(`RunService`의 `MIN_SEC_PER_KM`. GPS가 크게 튀었거나 지어낸 숫자만 거름)
    - 기록 저장: **1km 미만 러닝은 저장하지 않습니다**(서버 · 폰 모두, 앱에서만 막음. `lib/best-week.ts`의 `MIN_RUN_KM`). 결과 화면 완료 버튼 위에 "1km 미만 기록은 저장되지 않아요"가 뜨고, 완료를 누르면 저장 없이 홈으로 갑니다. 목표 달성 · 최고기록 팝업도 안 뜹니다. 그 전에 저장된 1km 미만 기록은 그대로 둬서 내 러닝 기록 등에 보입니다(2026-12-07 결정). 결과 화면의 "완료"를 누르면 서버에 저장합니다(POST /api/runs, 경로 포함). 실패하면 안내가 뜨고 결과 화면에 남아서 다시 누를 수 있습니다. 코스 러닝은 서버 코스 번호(`courseId`)도 같이 저장합니다
    - 계정 없이 시작한 사람의 기록은 폰에 저장합니다(팀원 `utils/runStorage.ts`의 `saveRunRecord`, 홈 화면이 읽음. 서버로 옮길 때 쓰는 러닝 종류 · 목표 · 코스 번호 칸을 더함). 회원가입 · 로그인하면 "이 폰에 저장된 러닝 기록 N개를 내 계정으로 옮길까요?" 팝업(`components/common/guest-runs-move.tsx`)이 뜨고, "옮기기"를 누르면 하나씩 서버에 올리고 폰에서 지웁니다(`lib/guest-runs.ts`). "나중에"나 실패하면 폰에 남고 다음 로그인 때 다시 물어봅니다
    - 러닝 시작 화면의 "이번 주 러닝" 카드는 서버 요약(GET /api/runs/weekly)으로 그립니다(이번 주 거리 / 주간 목표, 달린 요일, 오늘 추천). 계정 없이 들어오면 0km입니다
    - 결과 화면: 이번 러닝(1km 이상)으로 처음 주간 최고기록을 넘으면 목표 달성 팝업 안에 "주간 최고기록 15.2km 갱신" 칩, 목표 달성이 아니면 같은 모양 "주간 최고기록 갱신!" 팝업(확인 버튼만). 계정 없이도 폰 기록으로 띄움
    - 결과 화면의 "이번 주 목표 달성!" 팝업은 서버 이번 주 요약 + 이번 러닝으로 판단합니다(이번 러닝으로 처음 목표를 넘을 때만). 버튼은 "확인" 하나(Figma의 "주간 러닝 보기"는 결과 화면에서 기록이 아직 저장 전이라 뺌, 2026-12-07)
    - 화면 켜짐 유지: 설정 "러닝 중 화면 켜짐 유지"가 켜져 있으면 카운트다운 ~ 러닝 중(일시정지 · 잠금 포함) 동안 화면이 저절로 꺼지지 않습니다(`components/run/keep-screen-on.tsx`, expo-keep-awake). 결과 화면부터는 원래대로. 전원 버튼으로 끄는 것은 막지 않습니다
    - 화면을 끄면(전원 · 홈 버튼): Expo Go에서는 앱이 화면 밖에 있는 동안 GPS가 멈춥니다(백그라운드 위치는 Expo Go에서 안드로이드는 아예 안 되고, 아이폰은 시뮬레이터에서만 됨). 시간은 계속 흐르고, 돌아오면 마지막 위치와 지금 위치를 직선으로 이어 거리를 더합니다. 그래서 달리는 중에 5초 넘게 나갔다 오면 "화면이 꺼진 3분 동안은 거리를 직선으로 계산해요" 안내를 띄우고, 첫 러닝 때 한 번 "잠금 버튼을 써 주세요" 안내를 띄웁니다(`run/active.tsx`)
    - 코스 평가 · 후기: 코스를 완주했고(코스 거리에 도착) 로그인했으면 결과 화면에 "이 코스 평가하기" 버튼이 보입니다. 누르면 별점 시트(`components/run/course-rating.tsx`) → "별점만 남기기"(바로 저장) 또는 "후기 쓰기"(`run/review.tsx`: 좋았던 점은 4~5점일 때만, 글 300자). POST /api/courses/{id}/reviews. 한 코스에 한 번만 쓸 수 있어서, 이미 썼으면 "평가 완료"로 바뀝니다(서버 상세의 `reviewed`). 여기서 쓴 후기는 코스 추천 탭에도 보입니다(같은 서버 후기)
    - 결과 공유: 결과 화면 "공유하기" → 공유 시트(`components/run/share-sheet.tsx`, Figma 공유하기). 검은 공유 카드(RUNKK · 날짜 · 지도 · 제목 · 거리 · 시간 · 페이스)를 그림으로 찍어서(react-native-view-shot) "이미지 저장"(expo-media-library, 저장만 권한) 또는 "공유하기"(expo-sharing, 폰 공유 창에서 카톡 · 인스타 고름). 카드 지도는 결과 화면 지도를 사진으로 찍어 넣고(`RunMap`의 `snapshot`), 못 찍으면(웹 등) 경로 선만 그립니다. Figma의 인스타 스토리 · 카카오톡 버튼은 Expo Go에서 바로 열 수 없어서 버튼 2개로 했습니다. 웹은 카드를 그림으로 못 찍어서(html2canvas-pro 없음) 저장 · 공유 대신 안내만 뜹니다
    - 음성 안내: 설정 "음성 안내"가 켜져 있으면 러닝 중 1km(거리 단위가 마일이면 1마일)를 새로 넘을 때마다 "5킬로미터 통과. 시간 31분 10초, 평균 페이스 6분 14초."를 한국어로 말함(`components/run/voice-guide.tsx`, 문장 계산 `utils/voice-guide.ts`, expo-speech `language: 'ko-KR'`). 평균 페이스는 처음부터 지금까지. 말하는 속도는 보통보다 조금 느리게(0.85배), 소리는 최대(1.0, 더 크게는 폰 미디어 볼륨). 폰에 한국어 목소리가 없으면 말하지 않음. 아이폰은 음악을 듣는 중이면 음악 소리를 잠깐 줄이고 말함(`useApplicationAudioSession: false`). Expo Go에서 화면이 꺼져 있으면 말하지 않음(GPS와 같음)
    - 아직 안 된 것: 화면을 꺼도 GPS 기록 계속하기(개발 빌드 · APK에서만 가능. expo-task-manager + 백그라운드 위치, 나중에)
- 러닝 입구: 홈에서 가운데 "러닝 시작" 버튼을 누르면 러닝 시작 화면이 열립니다(다른 탭에서 누르면 홈으로 감).

### 6-4. 실행

```powershell
cd frontend
npm install            # 처음, 그리고 pull 받은 뒤 package.json이 바뀌었으면 매번
npx expo start         # 휴대폰 Expo Go로 QR 스캔, 또는 a 키로 안드로이드 에뮬레이터
npx tsc --noEmit       # 타입 오류 확인 (커밋 전에 0개여야 함)
```
- 휴대폰 Expo Go 앱이 **SDK 58을 지원하는 버전**이어야 합니다.
- 러닝 기능(`expo-location`, `react-native-maps`)은 폰 위치 권한과 **폰 위치(GPS) 켜짐**이 필요합니다. 실내에서는 GPS가 약해서 거리가 안 늘 수 있습니다.
- 지도는 Expo Go에서는 키 없이 됩니다. APK · 앱스토어용으로 빌드할 때는 **구글 지도 API 키**가 필요합니다(키는 깃에 올리지 않음).
- 새로 받은 직후 `npx tsc`에서 `animated-icon.module.css` 오류가 나면, `npx expo start`를 한 번 실행하세요. Expo가 `expo-env.d.ts`(깃에 없음)를 만들어 주면 사라집니다.

---

## 7. 팀원 PC에 필요한 것

| 하는 일 | 필요한 것 |
|---|---|
| 앱만 개발 | Node.js, Git(또는 GitHub Desktop), `frontend/.env.local`, 휴대폰 Expo Go 또는 Android Studio 에뮬레이터 |
| 백엔드도 개발 | 위 + **JDK 25**. DB 설치는 필요 없음(`local` 프로필 사용) |
| 서버 담당 | AWS 콘솔 계정, 키 파일 `runkk-key.pem` (서버 안에 Docker, `.env`, 러너가 설치돼 있음) |

저장소에 **없어서 따로 받아야 하는 것**은 다음과 같습니다.
- `frontend/.env.local`: 서버 주소. 팀 카톡에서 받습니다.
- `/home/ubuntu/runkk/.env`: AWS 서버에만 있습니다. 다른 팀원은 필요 없습니다.
- `backend/src/main/resources/application-secret.yaml`: 선택입니다. 각자 로컬 DB를 쓸 때만 직접 만듭니다. 보통은 `local` 프로필이라 필요 없습니다.

---

## 8. Git 작업 방식

- **기능마다 브랜치를 만듭니다.** 이름에 본인 이름을 넣습니다(예: `feature/jinhwan-running`).
- 완성되면 `main`에 합칩니다(GitHub Desktop의 merge 또는 GitHub Pull Request).
- **`main`에 `backend/`가 바뀐 커밋이 들어가면 곧바로 서버에 배포됩니다.** 백엔드 변경은 `./gradlew test`가 통과한 뒤 합칩니다.
- 다른 팀원이 맡은 화면 파일은 그 사람과 상의 없이 고치지 않습니다. 공용 파일(`_layout.tsx`, `components/common/*`)은 꼭 필요한 줄만 바꿉니다.
- 합쳐진 브랜치는 지워도 됩니다.

---

## 9. 절대 하면 안 되는 것 (AI 포함 모두)

1. **비밀 파일을 커밋하지 않습니다**: `.env`, `.env.local`, `application-secret.yaml`, 키 파일(`*.pem`, `*.jks`, `*.p12`, `*.key` 등).
2. **비밀번호, 토큰, API 키, 서버 IP 주소를 저장소, 노션, 문서에 적지 않습니다.** 서버 주소는 팀 카톡으로만 공유합니다.
3. **`docker compose down -v`, `docker volume rm runkk_db-data` · `runkk_uploads`를 실행하지 않습니다.** `-v`는 DB 데이터와 글 사진을 통째로 지웁니다. 재시작이 필요하면 `docker restart runkk-backend-1`을 씁니다.
4. **DB 포트(3306/3307)를 인터넷에 열지 않습니다.** AWS 보안 그룹에 추가하지 말고, `docker-compose.yml`의 DB 포트 `127.0.0.1:3307:3306`에서 `127.0.0.1:`을 지우지 않습니다. 보안 그룹은 22, 8080만 엽니다.
5. **AWS 콘솔에서 사용자 확인 없이** 인스턴스 종료(Terminate), 탄력적 IP 릴리스, 플랜 업그레이드, AWS Organizations 가입을 하지 않습니다. 서버가 삭제되거나 요금이 청구될 수 있습니다.
6. 서버 DB의 테이블이나 데이터를 지우는 명령(`DROP`, `DELETE`, `TRUNCATE`)을 **사용자 확인 없이 제안하거나 실행하지 않습니다.**
7. 사용자가 요청하지 않았으면 `main`에 직접 푸시하지 않습니다.

---

## 10. 자주 나는 문제

| 증상 | 원인과 해결 |
|---|---|
| 앱 터미널에 `서버 연결 실패` | `.env.local` 주소 오류(예전 Tailscale 주소 그대로인지 확인), AWS 서버가 꺼졌거나 크레딧 소진. 서버 담당자에게 확인 |
| `EXPO_PUBLIC_API_URL이 없어요` 경고 | `frontend/.env.local`이 없음. 만든 뒤 `npx expo start`를 다시 실행 |
| 서버 500, `Unknown column ...` | 옛 테이블 구조가 남은 것(5-3 참고). 서버 담당자에게 알림. DB를 함부로 지우지 않음 |
| GitHub Actions 배포가 `Queued`에서 멈춤 | AWS 서버가 꺼졌거나 러너 서비스가 멈춤(4장 참고) |
| 배포 중 빌드가 멈추거나 `Killed` | 서버 메모리 부족. 스왑이 켜져 있는지 `free -h`로 확인 |
| pull 받은 뒤 앱이 빨간 오류 (모듈 없음) | `npm install`을 안 함 |
| `Location request failed due to unsatisfied device settings` | 폰의 위치(GPS) 스위치가 꺼짐. 빠른 설정에서 위치를 켬 (러닝 시작 화면에서 "위치가 꺼져 있어요" 팝업으로 안내함) |
| Expo Go에서 프로젝트가 안 열림 | Expo Go 버전이 SDK 58과 안 맞음. 앱 업데이트 |
| 백엔드 테스트 리포트 생성 오류 | 테스트 메서드 이름이 한글임. 영어 이름 + `@DisplayName` |
