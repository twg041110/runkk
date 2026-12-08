/**
 * 크루 상세 화면들(app/crew/*)이 같이 쓰는 것
 *
 * - 크루 탭과 같은 요청(lib/crews.ts의 fetchCrewScreen)으로 내 크루 · 모임 · 공지를 받아서, 그중 하나를 골라 보여 줘요
 * - 멤버 목록만 따로 받아요 (GET /api/crews/{크루 번호}/members)
 * - 아직 가입하지 않은 크루는 크루 번호로 따로 받아요 (GET /api/crews/{크루 번호})
 * - 크루장이 하는 일: 멤버 내보내기, 크루장 넘기기
 * - 모임에 참석 / 불참을 표시한 사람들 (GET /api/crews/meetups/{모임 번호}/attendees)
 */
import { api } from '@/lib/api';
import { fetchCrewScreen, type CrewDetail } from '@/lib/crews';
import type { MemberSimple } from '@/lib/friends';

/** 크루 상세 화면에 보여 줄 크루. myStatus: 나와 이 크루의 사이 (JOINED 가입함 · PENDING 신청 중 · 그 밖은 가입 안 함) */
export type CrewInfo = CrewDetail & { myStatus: 'PENDING' | 'JOINED' | 'REJECTED' | 'LEFT' | null };

/** 크루 번호가 있으면 그 크루를, 없으면 내가 가입한(신청한) 크루를 받아요. 없으면 null */
export async function fetchCrewInfo(crewId?: number): Promise<CrewInfo | null> {
  if (crewId != null) return api<CrewInfo>('GET', `/api/crews/${crewId}`);
  const screen = await fetchCrewScreen();
  if (screen.state === 'none') return null;
  return { ...screen.crew, myStatus: screen.state === 'joined' ? 'JOINED' : 'PENDING' };
}

/** 멤버 내보내기 (크루장만) */
export const kickMember = (crewId: number, crewMemberId: number) => api('DELETE', `/api/crews/${crewId}/members/${crewMemberId}`);

/** 크루장 넘기기 (크루장만). 넘기고 나면 나는 일반 멤버가 돼요 */
export const handOverLeader = (crewId: number, crewMemberId: number) =>
  api('PATCH', `/api/crews/${crewId}/members/${crewMemberId}/leader`);

export type Attendee = { member: MemberSimple; status: 'ATTENDING' | 'ABSENT' };

/** 모임에 참석 / 불참을 표시한 사람들. 참석이 먼저 와요 */
export const fetchAttendees = (meetupId: number) => api<Attendee[]>('GET', `/api/crews/meetups/${meetupId}/attendees`);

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
