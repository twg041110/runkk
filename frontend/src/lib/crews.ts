/**
 * 크루: 서버 요청 모음 (backend/API.md의 /api/crews)
 *
 * - 한 사람은 크루 하나만 가입할 수 있어요 (가입 신청 중인 것도 포함).
 * - 크루를 만든 사람이 크루장이에요. 모임 만들기 · 공지 쓰기 · 가입 승인 · 해체는 크루장만 할 수 있어요.
 * - 남의 크루에 가입하려면 1km 이상 러닝 기록이 5번 필요해요 (서버 규칙).
 */
import { api } from '@/lib/api';
import type { MemberSimple } from '@/lib/friends';
import { toServerTime } from '@/utils/run-format';

export type JoinType = 'AUTO' | 'APPROVAL'; // AUTO: 바로 가입, APPROVAL: 크루장이 승인

/** 크루 목록 · 배너에 쓰는 정보 (backend CrewDto.Summary) */
export type CrewSummary = {
  crewId: number;
  name: string;
  intro: string | null;
  region: string | null;
  meetingPlace: string | null;
  avgPaceSec: number | null;
  meetingDays: string | null;
  meetingTime: string | null;
  memberCount: number;
  maxMembers: number;
  joinType: JoinType;
  genderLimit: 'NONE' | 'FEMALE' | 'MALE';
  minAge: number | null;
  maxAge: number | null;
  recruiting: boolean;
  tags: string[];
};

/** 내 크루 (backend CrewDto.Detail 중 쓰는 값만) */
export type CrewDetail = {
  crew: CrewSummary;
  meetingLat: number | null;
  meetingLng: number | null;
  leader: MemberSimple | null;
  iAmLeader: boolean;
};

type ServerMeetup = {
  meetupId: number;
  runAt: string;
  meetingPlace: string | null;
  description: string | null;
  attendingCount: number;
  myAttendance: 'ATTENDING' | 'ABSENT' | null;
};

export type Meetup = {
  meetupId: number;
  title: string; // 서버의 description 칸에 모임 이름을 넣어요
  meetAt: number;
  place: string;
  attendingCount: number; // 참석한다고 한 사람 수
  attending: boolean | null; // 내 참석 여부. null이면 아직 안 정함
};

/** writer: 공지를 쓴 사람 (공지 상세에서 보여 줘요) */
export type CrewNotice = { noticeId: number; title: string; content: string; createdAt: number; writer?: MemberSimple | null };

/** 가입 신청한 사람 (크루장만 봐요) */
export type CrewApplicant = { crewMemberId: number; member: MemberSimple };

export type CrewScreenData =
  // 가입한(또는 신청 중인) 크루가 없을 때: 둘러볼 크루 목록
  | { state: 'none'; crews: CrewSummary[]; eligible: boolean; runCount: number; required: number }
  // 가입 신청을 보내고 승인을 기다리는 중
  | { state: 'pending'; crew: CrewDetail }
  // 가입한 크루가 있을 때
  | { state: 'joined'; crew: CrewDetail; meetups: Meetup[]; notices: CrewNotice[]; applicants: CrewApplicant[] };

/** 크루 화면에 필요한 것을 한 번에 받아요 */
export async function fetchCrewScreen(): Promise<CrewScreenData> {
  const my = await api<{ crew: CrewDetail | null; status: 'PENDING' | 'JOINED' | null }>('GET', '/api/crews/me');

  if (!my.crew) {
    const [list, eligibility] = await Promise.all([
      api<{ content: CrewSummary[] }>('GET', '/api/crews?recruitingOnly=true&size=30'),
      api<{ eligible: boolean; runCount: number; required: number }>('GET', '/api/crews/eligibility'),
    ]);
    return { state: 'none', crews: list.content, ...eligibility };
  }
  if (my.status !== 'JOINED') return { state: 'pending', crew: my.crew };

  const id = my.crew.crew.crewId;
  const [meetups, notices, applicants] = await Promise.all([
    api<ServerMeetup[]>('GET', `/api/crews/${id}/meetups`),
    api<{ content: { noticeId: number; title: string; content: string; createdAt: string; writer?: MemberSimple | null }[] }>('GET', `/api/crews/${id}/notices?size=30`),
    // 가입 신청 목록은 크루장만 볼 수 있어요
    my.crew.iAmLeader ? api<CrewApplicant[]>('GET', `/api/crews/${id}/members?status=PENDING`) : Promise.resolve([]),
  ]);
  return {
    state: 'joined',
    crew: my.crew,
    meetups: meetups.map((m) => ({
      meetupId: m.meetupId,
      title: m.description || '크루 모임',
      meetAt: new Date(m.runAt).getTime(),
      place: m.meetingPlace ?? '',
      attendingCount: m.attendingCount,
      attending: m.myAttendance === null ? null : m.myAttendance === 'ATTENDING',
    })),
    notices: notices.content.map((n) => ({ ...n, createdAt: new Date(n.createdAt).getTime() })),
    applicants,
  };
}

/** 화면에서 입력받는 크루 정보 */
export type CrewForm = { name: string; region: string; intro: string; joinType: JoinType; maxMembers: number; tags: string[] };

/**
 * 크루 만들기(prev 없음) / 정보 고치기(prev 있음).
 * 고칠 때는 서버가 보낸 값으로 통째로 바꾸기 때문에, 화면에 없는 칸(모임 장소 · 나이 제한 등)은 원래 값을 그대로 다시 보내요.
 */
export function saveCrew(form: CrewForm, prev?: CrewDetail) {
  const body = {
    name: form.name,
    region: form.region,
    intro: form.intro || null,
    joinType: form.joinType,
    maxMembers: form.maxMembers,
    tags: form.tags,
    ...(prev
      ? {
          meetingPlace: prev.crew.meetingPlace,
          meetingLat: prev.meetingLat,
          meetingLng: prev.meetingLng,
          avgPaceSec: prev.crew.avgPaceSec,
          meetingDays: prev.crew.meetingDays,
          meetingTime: prev.crew.meetingTime,
          genderLimit: prev.crew.genderLimit,
          minAge: prev.crew.minAge,
          maxAge: prev.crew.maxAge,
          recruiting: prev.crew.recruiting,
        }
      : {}),
  };
  return prev ? api('PUT', `/api/crews/${prev.crew.crewId}`, body) : api('POST', '/api/crews', body);
}

export const disbandCrew = (crewId: number) => api('DELETE', `/api/crews/${crewId}`);

/** 가입하기 (승인제 크루면 가입 신청) */
export const joinCrew = (crewId: number) => api('POST', `/api/crews/${crewId}/join`);

/** 크루 탈퇴, 또는 가입 신청 취소 (서버 주소가 같아요) */
export const leaveCrew = (crewId: number) => api('DELETE', `/api/crews/${crewId}/members/me`);

export const approveApplicant = (crewId: number, crewMemberId: number) =>
  api('PATCH', `/api/crews/${crewId}/members/${crewMemberId}/approve`);
export const rejectApplicant = (crewId: number, crewMemberId: number) =>
  api('PATCH', `/api/crews/${crewId}/members/${crewMemberId}/reject`);

export function addMeetup(crewId: number, meetup: { title: string; meetAt: number; place: string }) {
  return api('POST', `/api/crews/${crewId}/meetups`, {
    runAt: toServerTime(new Date(meetup.meetAt)),
    meetingPlace: meetup.place || null,
    description: meetup.title,
  });
}

/** 모임 고치기 (크루장만): 이름 · 시간 · 장소 */
export function editMeetup(meetupId: number, meetup: { title: string; meetAt: number; place: string }) {
  return api('PUT', `/api/crews/meetups/${meetupId}`, {
    runAt: toServerTime(new Date(meetup.meetAt)),
    meetingPlace: meetup.place || null,
    description: meetup.title,
  });
}

/** 모임 지우기 (크루장만) */
export const removeMeetup = (meetupId: number) => api('DELETE', `/api/crews/meetups/${meetupId}`);

export const setAttendance = (meetupId: number, attending: boolean) =>
  api('PUT', `/api/crews/meetups/${meetupId}/attendance`, { status: attending ? 'ATTENDING' : 'ABSENT' });

export const addNotice = (crewId: number, title: string, content: string) =>
  api('POST', `/api/crews/${crewId}/notices`, { title, content });

/** 공지 고치기 (크루장만) */
export const editNotice = (noticeId: number, title: string, content: string) =>
  api('PUT', `/api/crews/notices/${noticeId}`, { title, content });

export const removeNotice = (noticeId: number) => api('DELETE', `/api/crews/notices/${noticeId}`);
