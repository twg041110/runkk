/**
 * 코스로 친구 초대 (저장한 코스 상세 [친구와 함께], Figma: 저장한 코스 - 친구와 함께 · 시간 정하기 · 초대 보냄)
 *
 * 서버: GET /api/friends, GET /api/run-invites/sent, POST /api/run-invites
 * 친구 탭의 약속 보내기(팀원 lib/friends.ts)와 같은 서버 기능인데, 여기서는 코스 번호(courseId)도 같이 보내요.
 * 그래서 받은 사람 친구 탭 약속 · 일정에 코스 이름이 같이 보여요.
 */
import { api } from '@/lib/api';
import { toServerTime } from '@/utils/run-format';

export type InviteFriend = { memberId: number; nickname: string };

/** 초대할 수 있는 친구 + 이 코스로 이미 초대해서 답을 기다리는 친구 번호 */
export async function fetchInviteTargets(courseId: number) {
  const [friends, sent] = await Promise.all([
    api<{ friend: InviteFriend }[]>('GET', '/api/friends'),
    api<{ invitee: { memberId: number }; courseId: number | null; status: string }[]>('GET', '/api/run-invites/sent'),
  ]);
  return {
    friends: friends.map((f) => f.friend),
    invited: sent.filter((i) => i.courseId === courseId && i.status === 'PENDING').map((i) => i.invitee.memberId),
  };
}

export function sendCourseInvite(invite: {
  inviteeId: number;
  courseId: number;
  runAt: Date;
  meetingPlace: string;
  targetPaceSec: number;
}) {
  return api('POST', '/api/run-invites', {
    inviteeId: invite.inviteeId,
    courseId: invite.courseId,
    runAt: toServerTime(invite.runAt),
    meetingPlace: invite.meetingPlace.trim() || null,
    targetPaceSec: invite.targetPaceSec,
  });
}
