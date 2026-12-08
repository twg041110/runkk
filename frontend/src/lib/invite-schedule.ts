/**
 * 같이 달리기 약속 → 일정 상세 화면(app/schedule-detail.tsx)에 넘길 값 만들기
 *
 * 친구 탭의 "같이 달리기 약속" 줄을 누르면, 내 정보 → 일정 → 다가오는 일정을 눌렀을 때와 같은 화면이 열려요.
 * 일정 상세 화면은 값을 주소로 받기 때문에(app/schedule.tsx의 openDetail), 같은 모양으로 만들어 줘요.
 */
import type { RunInvite } from '@/lib/friends';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 오늘이면 D-DAY, 3일 뒤면 D-3, 이틀 지났으면 D+2 */
function dDay(time: number) {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(new Date(time)) - startOf(new Date())) / 86_400_000);
  if (days === 0) return 'D-DAY';
  return days > 0 ? `D-${days}` : `D+${-days}`;
}

export function inviteScheduleParams(invite: RunInvite) {
  const d = new Date(invite.runAt);
  const clock = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const name = invite.other.nickname;
  const place = invite.meetingPlace || '장소 미정';
  const pace = invite.targetPaceSec
    ? `${Math.floor(invite.targetPaceSec / 60)}'${String(invite.targetPaceSec % 60).padStart(2, '0')}"/km`
    : '자유 페이스';
  return {
    kind: 'friend',
    rawId: String(invite.inviteId),
    title: `${name}님과 같이 달리기`,
    dDay: dDay(invite.runAt),
    dayTimeHeading: `${WEEKDAYS[d.getDay()]}요일 ${clock}`,
    subLocationSummary: `${d.getMonth() + 1}월 ${d.getDate()}일 · ${place} · ${pace}`,
    meetingPlace: place,
    // 코스를 골라 보낸 약속이면 코스 이름, 아니면 "정하지 않았어요". courseId가 있으면 일정 상세에서 코스를 눌러 볼 수 있어요
    course: invite.courseName ?? '정하지 않았어요',
    courseId: invite.courseId != null ? String(invite.courseId) : '',
    targetPace: pace,
    inviter: invite.mine ? '나' : name,
    // 아직 답하지 않은 약속이면 'pending' (일정 상세가 받은 약속에 수락 · 거절 버튼을 보여 줘요)
    status: invite.status === 'ACCEPTED' ? 'friend' : 'pending',
    friendsJson: JSON.stringify([
      { initial: '나', name: '나', isMe: true },
      { initial: name.slice(0, 1), name },
    ]),
  };
}
