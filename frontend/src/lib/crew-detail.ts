/**
 * 크루 상세 화면들(app/crew/*)이 같이 쓰는 것
 *
 * - 크루 탭과 같은 요청(lib/crews.ts의 fetchCrewScreen)으로 내 크루 · 모임 · 공지를 받아서, 그중 하나를 골라 보여 줘요
 * - 멤버 목록만 따로 받아요 (GET /api/crews/{크루 번호}/members)
 */
import { api } from '@/lib/api';
import type { MemberSimple } from '@/lib/friends';

export type CrewMemberItem = { crewMemberId: number; member: MemberSimple; role: 'LEADER' | 'MEMBER' };

/** 가입한 멤버 목록. 크루장이 맨 위, 나머지는 닉네임 순 */
export async function fetchCrewMembers(crewId: number) {
  const list = await api<CrewMemberItem[]>('GET', `/api/crews/${crewId}/members`);
  return [...list].sort((a, b) => {
    if ((a.role === 'LEADER') !== (b.role === 'LEADER')) return a.role === 'LEADER' ? -1 : 1;
    return a.member.nickname.localeCompare(b.member.nickname);
  });
}

/** 오늘이면 D-DAY, 3일 뒤면 D-3 */
export function dDayLabel(time: number) {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(new Date(time)) - startOf(new Date())) / 86_400_000);
  if (days === 0) return 'D-DAY';
  return days > 0 ? `D-${days}` : `D+${-days}`;
}

/*
 * 상세 화면에서 공지를 지우고 크루 탭으로 돌아갈 때, 크루 탭 아래에 띄울 안내를 잠깐 맡겨 둬요
 * (lib/friend-profile.ts의 setFriendNotice와 같은 방식)
 */
let notice = '';
export function setCrewNotice(message: string) {
  notice = message;
}
export function takeCrewNotice() {
  const message = notice;
  notice = '';
  return message;
}
