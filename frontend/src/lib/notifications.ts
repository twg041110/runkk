/**
 * 알림 (홈 오른쪽 위 종 → 알림 화면, Figma: 알림 / 전체)
 *
 * 서버: GET /api/notifications (최신 것부터), GET /api/notifications/unread-count,
 *       PATCH /api/notifications/{id}/read, PATCH /api/notifications/read-all
 * 서버 문구는 "새 친구 요청"처럼 짧아서, 여기서 종류마다 Figma 문장으로 바꿔요 (describe).
 * - 카테고리: 친구(친구 요청 · 같이 달리기) · 크루 · 커뮤니티(댓글 · 좋아요 · HOT 게시글). 러닝 알림은 없어요 (12/07 결정)
 * - 같은 글의 좋아요는 하나로 묶어요: "내 글에 좋아요 12개가 달렸어요" (groupLikes)
 * - 묶음: 오늘 · 이번 주(월요일부터) · 이전 (sectionOf), 시간: "10분 전" · "어제" · "2일 전" (timeAgo)
 * - 알림 안 버튼(수락 · 거절 · 참여하기 · 참석하기)은 아직 답하지 않은 것에만 보여요 (fetchOpenTargets, canAnswer)
 * 화면에 상관없는 계산만 있어서 폰 없이도 점검할 수 있어요.
 */
import { api } from '@/lib/api';
import type { Page } from '@/lib/posts';

/** 서버 알림 종류 (backend Notification.Type) */
export type NotiType =
  | 'FRIEND_REQUEST'
  | 'FRIEND_ACCEPTED'
  | 'RUN_INVITE'
  | 'RUN_INVITE_ACCEPTED'
  | 'CREW_JOIN_REQUEST'
  | 'CREW_APPROVED'
  | 'CREW_NOTICE'
  | 'CREW_MEETUP'
  | 'COMMENT'
  | 'LIKE'
  | 'HOT_POST'
  | 'FRIEND_RUN_START';

/** 서버 알림 하나 (backend NotificationService.Item). targetId: 친구 요청 · 초대 · 크루 · 모임 · 글 번호 */
export type Noti = {
  notificationId: number;
  type: NotiType;
  title: string;
  content: string;
  targetId: number | null;
  read: boolean;
  createdAt: string; // "2026-12-07T09:30:00" (한국 시간)
};

export type Category = 'friend' | 'crew' | 'community';
export const CATEGORIES: { key: Category | 'all'; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'friend', label: '친구' },
  { key: 'crew', label: '크루' },
  { key: 'community', label: '커뮤니티' },
];

/** 화면에 그릴 알림 한 줄. 좋아요를 묶으면 ids에 여러 알림 번호가 들어가요 */
export type NotiRow = {
  ids: number[];
  type: NotiType;
  category: Category;
  title: string; // 굵은 문장
  desc: string; // 회색 설명 (없으면 '')
  targetId: number | null;
  read: boolean;
  createdAt: string;
  buttons: string[]; // 알림 안 버튼 (화면에서 아직 답하지 않은 것에만 보여 줘요, canAnswer)
};

export async function fetchNotifications(): Promise<Noti[]> {
  return (await api<Page<Noti>>('GET', '/api/notifications?size=50')).content;
}

export async function fetchUnreadCount(): Promise<number> {
  return (await api<{ count: number }>('GET', '/api/notifications/unread-count')).count;
}

export async function markRead(ids: number[]) {
  await Promise.all(ids.map((id) => api('PATCH', `/api/notifications/${id}/read`)));
}

export async function markAllRead() {
  await api('PATCH', '/api/notifications/read-all');
}

/**
 * 알림 안 버튼을 아직 누를 수 있는 것들의 번호
 * 알림에는 "이미 답했는지"가 없어서, 친구 · 크루 서버에 따로 물어봐요.
 * - friendRequests: 아직 답하지 않은 받은 친구 요청
 * - invites: 아직 답하지 않은 받은 같이 달리기 약속
 * - meetups: 내 크루의 다가오는 모임 중 아직 참석한다고 안 한 것 (지난 모임은 서버가 안 줘요)
 */
export type OpenTargets = {
  friendRequests: number[];
  invites: number[];
  meetups: number[];
  requesters: Record<number, number>; // 친구 요청 번호 → 요청을 보낸 회원 번호 (알림을 누르면 그 사람 프로필을 열 때 써요)
};

export async function fetchOpenTargets(): Promise<OpenTargets> {
  const [requests, invites, myCrew] = await Promise.all([
    api<{ friendshipId: number; member: { memberId: number } }[]>('GET', '/api/friends/requests/received'),
    api<{ inviteId: number; status: string }[]>('GET', '/api/run-invites/received'),
    api<{ crew: { crew: { crewId: number } } | null; status: string | null }>('GET', '/api/crews/me'),
  ]);
  const meetups =
    myCrew.crew && myCrew.status === 'JOINED'
      ? await api<{ meetupId: number; myAttendance: string | null }[]>('GET', `/api/crews/${myCrew.crew.crew.crewId}/meetups`)
      : [];
  return {
    friendRequests: requests.map((r) => r.friendshipId),
    requesters: Object.fromEntries(requests.map((r) => [r.friendshipId, r.member.memberId])),
    invites: invites.filter((i) => i.status === 'PENDING').map((i) => i.inviteId),
    meetups: meetups.filter((m) => m.myAttendance !== 'ATTENDING').map((m) => m.meetupId),
  };
}

/** 이 알림의 버튼을 보여 줄지: 가리키는 요청 · 약속 · 모임이 아직 답하지 않은 것일 때만 */
export function canAnswer(row: NotiRow, open: OpenTargets): boolean {
  if (row.targetId === null) return false;
  if (row.type === 'FRIEND_REQUEST') return open.friendRequests.includes(row.targetId);
  if (row.type === 'RUN_INVITE') return open.invites.includes(row.targetId);
  if (row.type === 'CREW_MEETUP') return open.meetups.includes(row.targetId);
  return false;
}

/** 끝의 마침표를 떼요 ("…보냈어요." → "…보냈어요") */
const trimDot = (s: string) => s.replace(/\.$/, '');
/** "닉네임: 내용" → 앞뒤로 나눠요 (댓글 · 좋아요 알림 내용 모양) */
function afterColon(s: string) {
  const i = s.indexOf(': ');
  return i < 0 ? s : s.slice(i + 2);
}

/** 서버 알림 → 화면 문장 (Figma 알림 / 전체 문구) */
export function describe(n: Noti): Omit<NotiRow, 'ids' | 'read' | 'createdAt' | 'targetId'> {
  const base = { type: n.type, desc: '', buttons: [] as string[] };
  switch (n.type) {
    case 'FRIEND_REQUEST':
      return { ...base, category: 'friend', title: trimDot(n.content), buttons: ['수락', '거절'] };
    case 'FRIEND_ACCEPTED':
    case 'RUN_INVITE_ACCEPTED':
      return { ...base, category: 'friend', title: trimDot(n.content) };
    case 'RUN_INVITE':
      return { ...base, category: 'friend', title: trimDot(n.content), buttons: ['참여하기', '거절'] };
    case 'CREW_JOIN_REQUEST':
    case 'CREW_APPROVED':
      return { ...base, category: 'crew', title: trimDot(n.content) };
    case 'CREW_NOTICE': // 서버: 제목 "한강 새벽런 공지", 내용 = 공지 제목
      return { ...base, category: 'crew', title: `${n.title.replace(/ 공지$/, '')}에 공지가 올라왔어요`, desc: `“${n.content}”` };
    case 'CREW_MEETUP': // 서버: 제목 "한강 새벽런 새 모임"
      return { ...base, category: 'crew', title: `${n.title.replace(/ 새 모임$/, '')}에 새 모임이 생겼어요`, desc: trimDot(n.content), buttons: ['참석하기'] };
    case 'COMMENT': // 서버: 제목 "새 댓글" · "새 답글", 내용 "닉네임: 댓글 앞부분"
      return {
        ...base,
        category: 'community',
        title: n.title === '새 답글' ? '내 댓글에 답글이 달렸어요' : '내 글에 댓글이 달렸어요',
        desc: `“${afterColon(n.content)}”`,
      };
    case 'LIKE': // 서버: 내용 "닉네임님이 내 글을 좋아해요: 글 제목" (몇 개인지는 groupLikes에서)
      return { ...base, category: 'community', title: '내 글에 좋아요가 달렸어요', desc: `‘${afterColon(n.content)}’` };
    case 'FRIEND_RUN_START': // 서버: 제목 "닉네임님이 달리기 시작했어요" (위치 공개를 켠 친구가 달리기 시작할 때). 누르면 친구 탭의 "지금 달리는 중"
      return { ...base, category: 'friend', title: n.title };
    case 'HOT_POST': // 서버: 내용 "내 글이 HOT 게시글에 올랐어요: 글 제목" (좋아요가 처음 10개가 될 때 한 번)
      return { ...base, category: 'community', title: '내 글이 HOT 게시글에 올랐어요', desc: `‘${afterColon(n.content)}’` };
  }
}

/** 서버 알림 목록(최신 것부터) → 화면 줄. 같은 글의 좋아요는 가장 최근 것 자리에 하나로 묶어요 */
export function toRows(list: Noti[]): NotiRow[] {
  const rows: NotiRow[] = [];
  const likeRow = new Map<number, NotiRow>(); // 글 번호 → 묶은 좋아요 줄
  for (const n of list) {
    if (n.type === 'LIKE' && n.targetId !== null) {
      const row = likeRow.get(n.targetId);
      if (row) {
        row.ids.push(n.notificationId);
        row.read = row.read && n.read; // 하나라도 안 읽었으면 안 읽음
        row.title = `내 글에 좋아요 ${row.ids.length}개가 달렸어요`;
        continue;
      }
    }
    const row: NotiRow = { ...describe(n), ids: [n.notificationId], targetId: n.targetId, read: n.read, createdAt: n.createdAt };
    if (n.type === 'LIKE' && n.targetId !== null) likeRow.set(n.targetId, row);
    rows.push(row);
  }
  return rows;
}

/** 오늘 · 이번 주(이번 주 월요일부터 어제까지) · 이전 */
export function sectionOf(createdAt: string, now = new Date()): '오늘' | '이번 주' | '이전' {
  const d = new Date(createdAt);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (d >= today) return '오늘';
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  return d >= monday ? '이번 주' : '이전';
}

/** "방금" · "10분 전" · "3시간 전" · "어제" · "2일 전" · 일주일이 넘으면 "11.30" */
export function timeAgo(createdAt: string, now = new Date()): string {
  const d = new Date(createdAt);
  const min = Math.floor((now.getTime() - d.getTime()) / 60000);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (d >= today) {
    if (min < 1) return '방금';
    if (min < 60) return `${min}분 전`;
    return `${Math.floor(min / 60)}시간 전`;
  }
  const days = Math.round((today.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86400000);
  if (days === 1) return '어제';
  if (days < 7) return `${days}일 전`;
  return `${d.getMonth() + 1}.${d.getDate()}`;
}
