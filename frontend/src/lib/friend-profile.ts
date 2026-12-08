/**
 * 친구 상세 보기: 서버 요청 모음 (backend/API.md의 /api/friends/{회원 번호}/profile · /mute, /api/reports, /api/blocks)
 *
 * - 친구 프로필에는 친구 코드가 없어요. 친구 코드는 본인만 봐요
 * - 누적 기록(총 거리 · 횟수 · 평균 페이스)은 서버가 그 친구의 모든 러닝 기록으로 계산해 줘요
 */
import { api } from '@/lib/api';
import type { Level } from '@/lib/me';

export type FriendProfile = {
  memberId: number;
  friendshipId: number; // 친구 끊기에 써요
  nickname: string;
  profileImageUrl: string | null;
  bio: string | null;
  region: string | null;
  level: Level | null;
  totalDistanceKm: number;
  runCount: number;
  avgPaceSec: number | null; // 1km에 걸린 초. 달린 기록이 없으면 null
  muted: boolean; // 내가 이 친구 알림을 꺼 두었는지
};

export const fetchFriendProfile = (memberId: number) => api<FriendProfile>('GET', `/api/friends/${memberId}/profile`);

/** 이 친구 알림 끄기(true) / 다시 켜기(false). 꺼 두면 이 친구의 같이 달리기 · 달리기 시작 알림이 안 와요 */
export const setFriendMuted = (memberId: number, muted: boolean) =>
  api<{ muted: boolean }>(muted ? 'PUT' : 'DELETE', `/api/friends/${memberId}/mute`);

/** 회원 신고 */
export const reportMember = (memberId: number, reason: string) =>
  api('POST', '/api/reports', { targetType: 'MEMBER', targetId: memberId, reason });

/** 회원 차단. 서버가 친구 사이도 같이 끊어요 */
export const blockMember = (memberId: number) => api('POST', `/api/blocks/${memberId}`);

/** 평균 페이스를 5'50" 모양으로. 기록이 없으면 "-" */
export function paceText(sec: number | null) {
  if (!sec || sec <= 0) return '-';
  return `${Math.floor(sec / 60)}'${String(sec % 60).padStart(2, '0')}"`;
}

/*
 * 친구 상세에서 친구를 끊거나 차단하고 친구 탭으로 돌아갈 때, 친구 탭 아래에 띄울 안내를 잠깐 맡겨 둬요.
 * (화면이 서로 달라서 직접 넘겨줄 수 없어요. lib/me.ts의 setProfileNotice와 같은 방식이에요)
 */
let notice = '';
export function setFriendNotice(message: string) {
  notice = message;
}
export function takeFriendNotice() {
  const message = notice;
  notice = '';
  return message;
}
