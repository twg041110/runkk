/**
 * 친구 · 같이 달리기 약속: 서버 요청 모음 (backend/API.md의 /api/friends, /api/run-invites)
 *
 * - 친구는 "요청 → 상대가 수락"해야 맺어져요. 상대가 이미 나에게 요청을 보냈으면 바로 친구가 돼요.
 * - 같이 달리기 약속(초대)은 친구에게만 보낼 수 있고, 받은 사람이 수락 · 거절해요.
 */
import { api } from '@/lib/api';
import { toServerTime } from '@/utils/run-format';

/** 목록에 쓰는 짧은 회원 정보 (backend MemberDto.Simple) */
export type MemberSimple = { memberId: number; nickname: string; profileImageUrl: string | null };

/** 다른 사람 프로필 (backend MemberDto.Profile 중 쓰는 값만). 서버가 상대의 친구 코드는 주지 않아요 */
export type MemberProfile = MemberSimple;

export type Friend = { friendshipId: number; friend: MemberProfile };

/** 친구 요청 한 건. member는 상대방이에요 (받은 요청이면 보낸 사람, 보낸 요청이면 받는 사람) */
export type FriendRequest = { friendshipId: number; member: MemberProfile };

type ServerInvite = {
  inviteId: number;
  inviter: MemberSimple;
  invitee: MemberSimple;
  runAt: string; // "2026-12-05T07:00:00" (한국 시간)
  meetingPlace: string | null;
  targetPaceSec: number | null;
  status: 'PENDING' | 'ACCEPTED';
  courseId?: number | null;
  courseName?: string | null;
};

/** 같이 달리기 약속. mine: 내가 보낸 약속인지, other: 같이 달릴 상대 */
export type RunInvite = {
  inviteId: number;
  mine: boolean;
  other: MemberSimple;
  runAt: number; // 밀리초 숫자 (utils/when.ts가 이 모양을 써요)
  meetingPlace: string;
  targetPaceSec: number | null;
  status: 'PENDING' | 'ACCEPTED';
  // 코스를 골라 보낸 약속이면 그 코스 (코스 상세의 "친구와 함께"로 보낸 약속). 아니면 null
  courseId: number | null;
  courseName: string | null;
};

export type FriendsScreenData = {
  myCode: string; // 내 친구 코드 (친구에게 알려 주는 값)
  friends: Friend[];
  received: FriendRequest[];
  sent: FriendRequest[];
  invites: RunInvite[];
};

const toInvite = (i: ServerInvite, mine: boolean): RunInvite => ({
  inviteId: i.inviteId,
  mine,
  other: mine ? i.invitee : i.inviter,
  runAt: new Date(i.runAt).getTime(),
  meetingPlace: i.meetingPlace ?? '',
  targetPaceSec: i.targetPaceSec,
  status: i.status,
  courseId: i.courseId ?? null,
  courseName: i.courseName ?? null,
});

/** 친구 화면에 필요한 것을 한 번에 받아요 */
export async function fetchFriendsScreen(): Promise<FriendsScreenData> {
  const [me, friends, received, sent, invitesIn, invitesOut] = await Promise.all([
    api<{ friendCode: string | null }>('GET', '/api/members/me'),
    api<Friend[]>('GET', '/api/friends'),
    api<FriendRequest[]>('GET', '/api/friends/requests/received'),
    api<FriendRequest[]>('GET', '/api/friends/requests/sent'),
    api<ServerInvite[]>('GET', '/api/run-invites/received'),
    api<ServerInvite[]>('GET', '/api/run-invites/sent'),
  ]);
  return {
    myCode: me.friendCode ?? '',
    friends,
    received,
    sent,
    invites: [...invitesIn.map((i) => toInvite(i, false)), ...invitesOut.map((i) => toInvite(i, true))],
  };
}

/** 닉네임으로 회원 찾기 */
export function searchMembers(nickname: string) {
  return api<MemberProfile[]>('GET', `/api/members/search?nickname=${encodeURIComponent(nickname)}`);
}

/** 친구 요청 보내기. 친구 코드나 회원 번호 중 하나를 보내요 */
export function sendFriendRequest(target: { friendCode: string } | { memberId: number }) {
  return api('POST', '/api/friends/requests', target);
}

export const acceptFriendRequest = (friendshipId: number) => api('PATCH', `/api/friends/requests/${friendshipId}/accept`);
export const rejectFriendRequest = (friendshipId: number) => api('PATCH', `/api/friends/requests/${friendshipId}/reject`);

/** 친구 끊기, 또는 내가 보낸 요청 취소 (서버 주소가 같아요) */
export const removeFriendship = (friendshipId: number) => api('DELETE', `/api/friends/${friendshipId}`);

/** 같이 달리기 약속 보내기 */
export function sendRunInvite(invite: { inviteeId: number; runAt: number; meetingPlace: string; targetPaceSec: number | null }) {
  return api('POST', '/api/run-invites', {
    inviteeId: invite.inviteeId,
    runAt: toServerTime(new Date(invite.runAt)),
    meetingPlace: invite.meetingPlace || null,
    targetPaceSec: invite.targetPaceSec,
  });
}

export const acceptRunInvite = (inviteId: number) => api('PATCH', `/api/run-invites/${inviteId}/accept`);
export const rejectRunInvite = (inviteId: number) => api('PATCH', `/api/run-invites/${inviteId}/reject`);
export const cancelRunInvite = (inviteId: number) => api('PATCH', `/api/run-invites/${inviteId}/cancel`);
