/**
 * 커뮤니티 예시 데이터 (Figma: 4. 커뮤니티의 글 · 댓글 · 챌린지 · 검색어)
 *
 * TODO(API): 서버 연결 때 바꿀 곳
 * - 글 목록: GET /api/posts?board=&sort=latest|popular, 내가 쓴 글: GET /api/posts/me
 * - 글 상세: GET /api/posts/{id}, 댓글: GET · POST /api/posts/{id}/comments, 좋아요: POST · DELETE /api/posts/{id}/like
 * - 글쓰기: POST /api/posts
 * - 챌린지 · 인기 검색어 · 최근 검색어는 서버에 아직 없어요.
 */

// 게시판 4개. key는 서버의 boardType과 같아요 (FREE, TIP, GEAR, INJURY)
export const BOARDS = [
  { key: 'FREE', name: '자유', short: '자', color: '#F0FF00', latest: '오늘 한강 바람 진짜 시원하네요' },
  { key: 'TIP', name: '러닝 팁', short: '팁', color: '#C3DAF5', latest: '초보 페이스 조절 이렇게 해보세요' },
  { key: 'GEAR', name: '장비', short: '장', color: '#F6D7B6', latest: '쿠션화 vs 카본화 뭐가 좋을까요?' },
  { key: 'INJURY', name: '부상', short: '부', color: '#F4C6C6', latest: '무릎 통증, 러닝 쉬어야 할까요?' },
] as const;

export type BoardKey = (typeof BOARDS)[number]['key'];

export function findBoard(key: string | undefined) {
  return BOARDS.find((b) => b.key === key);
}

export type Comment = { id: string; author: string; ago: string; text: string };

export type Post = {
  id: string;
  board: BoardKey;
  title: string;
  preview: string; // 목록에 보이는 첫 줄
  body: string;
  author: string;
  place?: string; // 달린 곳
  ago: string; // "10분 전"
  minutesAgo: number; // 최신순 정렬용
  likes: number;
  comments: number;
  run?: { km: number; pace: string }; // 첨부한 러닝 기록
  mine?: boolean; // 내가 쓴 글
};

export const POSTS: Post[] = [
  { id: 'p1', board: 'FREE', title: '아침 러닝 같이 하실 분?', preview: '여의도한강공원에서 7시에 가볍게 5km 뛰어요', body: '내일 아침 7시에 여의도한강공원에서 가볍게 5km 뛰려고 해요. 페이스는 6분 정도로 천천히 갈 거라 초보도 환영해요!', author: '지훈', place: '여의도한강공원', ago: '10분 전', minutesAgo: 10, likes: 24, comments: 8, run: { km: 5.2, pace: `5'40"/km` }, mine: true },
  { id: 'p2', board: 'FREE', title: '오늘 한강 바람 진짜 시원하네요', preview: '가을 되니까 러닝하기 딱 좋은 날씨예요', body: '가을 되니까 러닝하기 딱 좋은 날씨예요. 다들 오늘 뛰셨나요?', author: '수아', ago: '32분 전', minutesAgo: 32, likes: 18, comments: 5 },
  { id: 'p3', board: 'FREE', title: '러닝 3개월차 후기', preview: '처음엔 1km도 힘들었는데 지금은 5km 쉬지 않고 뛰어요', body: '처음엔 1km도 힘들었는데 지금은 5km 쉬지 않고 뛰어요. 꾸준히 하는 게 제일 중요한 것 같아요.', author: '민재', ago: '1시간 전', minutesAgo: 60, likes: 41, comments: 15 },
  { id: 'p4', board: 'FREE', title: '러닝 인증 모아보기', preview: '이번 주 인증 사진 올려주세요', body: '이번 주 인증 사진 올려주세요! 서로 응원해요.', author: '하린', ago: '2시간 전', minutesAgo: 120, likes: 64, comments: 22 },
  { id: 'p5', board: 'FREE', title: '공원 러닝 코스 추천 부탁해요', preview: '분당 쪽에서 뛰기 좋은 곳 있을까요?', body: '분당 쪽에서 뛰기 좋은 곳 있을까요? 5km 정도면 좋겠어요.', author: '도윤', ago: '3시간 전', minutesAgo: 180, likes: 7, comments: 9 },
  { id: 'p6', board: 'FREE', title: '이어폰 뭐 쓰세요?', preview: '러닝용으로 땀에 강한 걸 찾고 있어요', body: '러닝용으로 땀에 강한 걸 찾고 있어요. 추천 부탁드려요.', author: '서연', ago: '5시간 전', minutesAgo: 300, likes: 9, comments: 11 },
  { id: 'p7', board: 'FREE', title: '러닝 크루 처음 가입해봤어요', preview: '분위기가 생각보다 편해서 놀랐어요', body: '분위기가 생각보다 편해서 놀랐어요. 혼자 뛸 때보다 훨씬 재밌네요.', author: '서현', ago: '6시간 전', minutesAgo: 360, likes: 15, comments: 7 },
  { id: 'p8', board: 'FREE', title: '비 오는 날 러닝 어떻게 하세요?', preview: '트레드밀로 갈아타는 분들 많은가요?', body: '트레드밀로 갈아타는 분들 많은가요? 비 맞으면서 뛰는 것도 나름 재밌던데요.', author: '태영', ago: '8시간 전', minutesAgo: 480, likes: 11, comments: 13 },
  { id: 'p9', board: 'FREE', title: '오늘 처음으로 10km 완주했어요', preview: '1시간 5분 걸렸지만 너무 뿌듯해요', body: '1시간 5분 걸렸지만 너무 뿌듯해요. 다음 목표는 하프!', author: '유나', ago: '어제', minutesAgo: 1440, likes: 58, comments: 26 },
  { id: 'p10', board: 'TIP', title: '10km 완주 전 꼭 알아야 할 것', preview: '훈련 루틴부터 당일 컨디션 관리까지 정리했어요', body: '훈련 루틴부터 당일 컨디션 관리까지 정리했어요. 일주일 전부터는 거리를 줄이고 충분히 쉬어 주세요.', author: '하린', ago: '2시간 전', minutesAgo: 120, likes: 41, comments: 15 },
  { id: 'p11', board: 'TIP', title: '호흡이 힘들 때 이렇게 해보세요', preview: '코로 두 번, 입으로 한 번 리듬 호흡을 추천해요', body: '코로 두 번, 입으로 한 번 리듬 호흡을 추천해요. 처음엔 어색하지만 금방 익숙해져요.', author: '도윤', ago: '4시간 전', minutesAgo: 240, likes: 27, comments: 6 },
  { id: 'p12', board: 'TIP', title: '러닝 후 회복 식단 정리', preview: '단백질과 탄수화물을 30분 안에 챙겨보세요', body: '단백질과 탄수화물을 30분 안에 챙겨보세요. 바나나와 우유만으로도 충분해요.', author: '서연', ago: '6시간 전', minutesAgo: 360, likes: 33, comments: 8 },
  { id: 'p13', board: 'TIP', title: '내가 정리한 초보 페이스 팁', preview: '처음엔 천천히가 정답이에요', body: '처음엔 천천히가 정답이에요. 대화할 수 있는 속도로 뛰어 보세요.', author: '지훈', ago: '어제', minutesAgo: 1440, likes: 31, comments: 12, mine: true },
  { id: 'p14', board: 'GEAR', title: '쿠션화 vs 카본화 뭐가 좋을까요?', preview: '하프 마라톤 준비 중인데 추천 부탁드려요', body: '하프 마라톤 준비 중인데 추천 부탁드려요. 발목이 약한 편이에요.', author: '지훈', ago: '15분 전', minutesAgo: 15, likes: 30, comments: 21 },
  { id: 'p15', board: 'GEAR', title: '입문용 러닝화 후기', preview: '한 달 신어본 느낌이에요', body: '한 달 신어본 느낌이에요. 가볍고 쿠션도 적당해서 입문용으로 좋아요.', author: '지훈', ago: '어제', minutesAgo: 1450, likes: 15, comments: 7, mine: true },
  { id: 'p16', board: 'INJURY', title: '병원 가야 하는 신호 정리', preview: '이런 통증은 참지 말고 진료받으세요', body: '이런 통증은 참지 말고 진료받으세요. 붓기가 3일 넘게 가거나 걸을 때도 아프면 꼭 병원에 가세요.', author: '지훈', ago: '6시간 전', minutesAgo: 360, likes: 47, comments: 10 },
  { id: 'p17', board: 'INJURY', title: '무릎 통증, 러닝 쉬어야 할까요?', preview: '계단 내려갈 때 시큰거려요', body: '계단 내려갈 때 시큰거려요. 쉬는 게 맞을까요?', author: '민재', ago: '9시간 전', minutesAgo: 540, likes: 12, comments: 9 },
  { id: 'p18', board: 'INJURY', title: '무릎 통증 경과 공유', preview: '2주 쉬고 많이 나아졌어요', body: '2주 쉬고 많이 나아졌어요. 다시 천천히 시작해 보려고요.', author: '지훈', ago: '3일 전', minutesAgo: 4320, likes: 22, comments: 14, mine: true },
];

export function findPost(id: string | undefined) {
  return POSTS.find((p) => p.id === id);
}

/** 최신순: 쓴 지 얼마 안 된 글부터 / 인기순: 좋아요 많은 글부터 */
export function sortPosts(posts: Post[], sort: 'latest' | 'popular') {
  return [...posts].sort((a, b) => (sort === 'latest' ? a.minutesAgo - b.minutesAgo : b.likes - a.likes));
}

// 글 상세의 예시 댓글 (어느 글이든 같은 3개)
export const SAMPLE_COMMENTS: Comment[] = [
  { id: 'c1', author: '수아', ago: '5분 전', text: '저 참여할게요! 7시에 어디서 모이나요?' },
  { id: 'c2', author: '민재', ago: '8분 전', text: '페이스 6분이면 딱 좋아요' },
  { id: 'c3', author: '하린', ago: '10분 전', text: '다음엔 저도 같이 뛰어요' },
];

// 이번 주 챌린지 (Figma: 챌린지 상세)
export const CHALLENGE = {
  title: '한강 러닝 10km 함께 달리기',
  dDay: 3,
  runners: 128,
  averageKm: 6.2,
  goalKm: 10,
  myKm: 6.2,
  top: [
    { name: '지훈', km: 9.8 },
    { name: '수아', km: 8.4 },
    { name: '민재', km: 7.9 },
  ],
};

// 검색 화면 (Figma: 검색)
export const RECENT_SEARCHES = ['러닝화', '한강 코스', '무릎 통증', '페이스'];
export const POPULAR_SEARCHES: { word: string; change: number | 'new' }[] = [
  { word: '러닝화', change: 2 },
  { word: '한강 코스', change: 0 },
  { word: '무릎 통증', change: 1 },
  { word: '10km 완주', change: -1 },
  { word: '페이스 조절', change: 3 },
  { word: '러닝 크루', change: 0 },
  { word: '스마트워치', change: -2 },
  { word: '야간 러닝', change: 'new' },
];

/** 이름 첫 글자 동그라미 색. Figma 예시 사람은 Figma 색 그대로, 나머지는 이름으로 골라요 (사람마다 늘 같은 색) */
const AVATAR_COLORS = ['#F0FF00', '#C3DAF5', '#F6D7B6', '#CDEBC9', '#F4C6C6', '#E2D6F5'];
const FIGMA_AVATARS: Record<string, string> = { 지훈: '#F0FF00', 수아: '#C3DAF5', 민재: '#F6D7B6', 하린: '#CDEBC9' };
export function avatarColor(name: string) {
  if (FIGMA_AVATARS[name]) return FIGMA_AVATARS[name];
  let sum = 0;
  for (const ch of name) sum += ch.charCodeAt(0);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}
