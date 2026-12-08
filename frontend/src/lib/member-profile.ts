/**
 * 다른 회원 프로필 보기: 서버 요청 모음
 *
 * 크루 멤버 · 친구 요청을 보낸 사람 · 글쓴이처럼 아직 친구가 아닌 사람의 프로필이에요.
 * - 서버(GET /api/members/{회원 번호})는 닉네임 · 사진 · 소개 · 지역 · 레벨만 줘요. 친구 코드 · 러닝 기록은 주지 않아요
 * - 이미 친구인 사람이면 기록까지 보이는 친구 상세(app/friend/[id].tsx)를 대신 열어요
 */
import { api, hasToken } from '@/lib/api';
import { fetchFriendProfile } from '@/lib/friend-profile';
import type { Level } from '@/lib/me';

export type MemberProfile = {
  memberId: number;
  nickname: string;
  profileImageUrl: string | null;
  bio: string | null;
  region: string | null;
  level: Level | null;
};

/** relation: me 나 자신 · friend 이미 친구 · other 그 밖의 회원 · guest 계정 없이 보는 중 */
export type MemberView = { profile: MemberProfile; relation: 'me' | 'friend' | 'other' | 'guest' };

export async function fetchMemberView(memberId: number): Promise<MemberView> {
  const profile = await api<MemberProfile>('GET', `/api/members/${memberId}`);
  if (!hasToken()) return { profile, relation: 'guest' };

  // 나인지, 이미 친구인지 알아봐요. 친구가 아니면 친구 프로필 요청이 실패해요 (그건 오류가 아니에요)
  const [me, friend] = await Promise.all([
    api<{ memberId: number }>('GET', '/api/members/me').catch(() => null),
    fetchFriendProfile(memberId).catch(() => null),
  ]);
  if (me?.memberId === memberId) return { profile, relation: 'me' };
  return { profile, relation: friend ? 'friend' : 'other' };
}
