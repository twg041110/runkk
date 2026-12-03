/**
 * 커뮤니티 게시판 목록과 아직 서버에 없는 예시 데이터
 *
 * 글 · 댓글은 서버에서 받아요 (lib/posts.ts). 챌린지는 서버에 아직 없어서 예시예요.
 */

// 게시판 6개. key는 서버의 boardType과 같아요
export const BOARDS = [
  { key: 'FREE', name: '자유', short: '자', color: '#EEFF4A' },
  { key: 'TIP', name: '러닝 팁', short: '팁', color: '#BFD7F2' },
  { key: 'GEAR', name: '장비', short: '장', color: '#F6D9B8' },
  { key: 'INJURY', name: '부상', short: '부', color: '#F4C6C6' },
  { key: 'COURSE_REVIEW', name: '코스 후기', short: '코', color: '#CDEBC9' },
  { key: 'CREW_RECRUIT', name: '크루 모집', short: '크', color: '#E2D6F5' },
] as const;

export type BoardKey = (typeof BOARDS)[number]['key'];

export function findBoard(key: string | undefined) {
  return BOARDS.find((b) => b.key === key);
}

// HOT 게시글: 좋아요를 이만큼 이상 받은 글만 올라가요 (커뮤니티 메인 HOT 2개 · HOT 게시글 화면)
export const HOT_MIN_LIKES = 10;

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

/** 이름 첫 글자 동그라미 색. Figma 예시 사람은 Figma 색 그대로, 나머지는 이름으로 골라요 (사람마다 늘 같은 색) */
const AVATAR_COLORS = ['#EEFF4A', '#BFD7F2', '#F6D9B8', '#CDEBC9', '#F4C6C6', '#E2D6F5'];
const FIGMA_AVATARS: Record<string, string> = { 지훈: '#EEFF4A', 수아: '#BFD7F2', 민재: '#F6D9B8', 하린: '#CDEBC9' };
export function avatarColor(name: string) {
  if (FIGMA_AVATARS[name]) return FIGMA_AVATARS[name];
  let sum = 0;
  for (const ch of name) sum += ch.charCodeAt(0);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}
