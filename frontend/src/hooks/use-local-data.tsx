/**
 * 친구 · 크루 · 코스 추천 화면이 함께 쓰는 데이터 (React Context)
 *
 * 처음에는 아무것도 없는 빈 상태로 시작하고, 사용자가 화면에서 입력한 값만 들어가요.
 * (피그마 예시 값이나 가짜 데이터는 넣지 않았어요)
 *
 * 지금은 서버 없이 앱 안에서만 들고 있어서, 앱을 껐다 켜면 비어 있는 처음 상태로 돌아가요.
 * 백엔드를 붙일 때는 각 함수 위의 TODO(API)에 적힌 API를 부르고, 응답으로 상태를 바꾸면 돼요.
 * 이름(nickname, joinType, difficulty 등)은 backend/API.md에 맞춰 두었어요.
 */
import { createContext, use, useState, type ReactNode } from 'react';

// ───────────────────────── 친구 ─────────────────────────

export type Friend = {
  id: string;
  nickname: string;
  friendCode: string; // 예: RKK-AB12. 모르면 빈 문자열
  addedAt: number;
};

/** 같이 달리기 약속 (API: run-invites) */
export type RunInvite = {
  id: string;
  friendId: string;
  runAt: number; // 만나는 시각 (밀리초)
  meetingPlace: string; // 비어 있으면 "장소 미정"
  targetPaceSec: number | null; // 1km에 몇 초. null이면 상관없음
};

// ───────────────────────── 크루 ─────────────────────────

export type JoinType = 'AUTO' | 'APPROVAL'; // AUTO: 바로 가입, APPROVAL: 크루장이 승인

export type Crew = {
  name: string;
  region: string;
  description: string;
  joinType: JoinType;
  capacity: number; // 정원 (크루장 포함)
  tags: string[];
  createdAt: number;
};

export type Meetup = {
  id: string;
  title: string;
  meetAt: number;
  place: string;
  attending: boolean | null; // 내 참석 여부. null이면 아직 안 정함
};

export type CrewNotice = {
  id: string;
  content: string;
  createdAt: number;
};

// ───────────────────────── 코스 ─────────────────────────

export type Difficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  BEGINNER: '초급',
  INTERMEDIATE: '중급',
  ADVANCED: '상급',
};

export type CourseReview = {
  id: string;
  rating: number; // 1~5
  content: string;
  createdAt: number;
};

export type CourseItem = {
  id: string;
  name: string;
  region: string; // 출발하는 곳 (예: 암사동 한강공원)
  distanceKm: number;
  difficulty: Difficulty;
  terrain: string; // 평지, 언덕 등
  shape: '순환' | '왕복';
  tip: string; // 처음 달리는 사람에게 알려 줄 말. 비어 있어도 돼요
  saved: boolean;
  reviews: CourseReview[];
  createdAt: number;
};

/** 후기 별점 평균 (후기가 없으면 null) */
export function averageRating(course: CourseItem) {
  if (course.reviews.length === 0) return null;
  return course.reviews.reduce((sum, r) => sum + r.rating, 0) / course.reviews.length;
}

// ───────────────────────── 함께 쓰는 곳 ─────────────────────────

// 새 항목의 id. 서버가 생기면 서버가 준 id를 써요
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

function useLocalDataState() {
  const [friends, setFriends] = useState<Friend[]>([]);
  const [invites, setInvites] = useState<RunInvite[]>([]);
  const [crew, setCrew] = useState<Crew | null>(null);
  const [meetups, setMeetups] = useState<Meetup[]>([]);
  const [notices, setNotices] = useState<CrewNotice[]>([]);
  const [courses, setCourses] = useState<CourseItem[]>([]);

  return {
    friends,
    invites,
    crew,
    meetups,
    notices,
    courses,

    // ── 친구 ──
    // TODO(API): POST /api/friends/requests { friendCode } → 서버에서는 요청을 보내고, 상대가 수락하면 친구가 돼요
    addFriend: (nickname: string, friendCode: string) =>
      setFriends((list) => [...list, { id: newId(), nickname, friendCode, addedAt: Date.now() }]),
    // TODO(API): DELETE /api/friends/{friendshipId}
    removeFriend: (id: string) => {
      setFriends((list) => list.filter((f) => f.id !== id));
      setInvites((list) => list.filter((i) => i.friendId !== id)); // 그 친구와 잡은 약속도 같이 지워요
    },
    // TODO(API): POST /api/run-invites { inviteeId, runAt, meetingPlace, targetPaceSec }
    addInvite: (invite: Omit<RunInvite, 'id'>) => setInvites((list) => [...list, { ...invite, id: newId() }]),
    // TODO(API): PATCH /api/run-invites/{id}/cancel
    cancelInvite: (id: string) => setInvites((list) => list.filter((i) => i.id !== id)),

    // ── 크루 ──
    // TODO(API): 처음 만들 때 POST /api/crews, 고칠 때 PUT /api/crews/{crewId}
    saveCrew: (info: Omit<Crew, 'createdAt'>) => setCrew((prev) => ({ ...info, createdAt: prev?.createdAt ?? Date.now() })),
    // TODO(API): DELETE /api/crews/{crewId}
    deleteCrew: () => {
      setCrew(null);
      setMeetups([]);
      setNotices([]);
    },
    // TODO(API): POST /api/crews/{crewId}/meetups
    addMeetup: (meetup: Omit<Meetup, 'id' | 'attending'>) =>
      setMeetups((list) => [...list, { ...meetup, id: newId(), attending: null }]),
    // TODO(API): PUT /api/crews/meetups/{meetupId}/attendance { status: ATTENDING | ABSENT }
    setAttendance: (id: string, attending: boolean) =>
      setMeetups((list) => list.map((m) => (m.id === id ? { ...m, attending } : m))),
    removeMeetup: (id: string) => setMeetups((list) => list.filter((m) => m.id !== id)),
    // TODO(API): POST /api/crews/{crewId}/notices
    addNotice: (content: string) =>
      setNotices((list) => [{ id: newId(), content, createdAt: Date.now() }, ...list]),
    // TODO(API): DELETE /api/crews/notices/{noticeId}
    removeNotice: (id: string) => setNotices((list) => list.filter((n) => n.id !== id)),

    // ── 코스 ──
    // TODO(API): 지금 서버에는 코스 등록 API가 없어요(courses.json으로만 넣음). 필요하면 백엔드에 POST /api/courses를 만들어요
    addCourse: (course: Omit<CourseItem, 'id' | 'saved' | 'reviews' | 'createdAt'>) =>
      setCourses((list) => [...list, { ...course, id: newId(), saved: false, reviews: [], createdAt: Date.now() }]),
    removeCourse: (id: string) => setCourses((list) => list.filter((c) => c.id !== id)),
    // TODO(API): POST(저장) / DELETE(저장 취소) /api/courses/{courseId}/save
    toggleSaved: (id: string) =>
      setCourses((list) => list.map((c) => (c.id === id ? { ...c, saved: !c.saved } : c))),
    // TODO(API): POST /api/courses/{courseId}/reviews { rating, content }
    addReview: (courseId: string, rating: number, content: string) =>
      setCourses((list) =>
        list.map((c) =>
          c.id === courseId
            ? { ...c, reviews: [{ id: newId(), rating, content, createdAt: Date.now() }, ...c.reviews] }
            : c,
        ),
      ),
    // TODO(API): DELETE /api/courses/reviews/{reviewId}
    removeReview: (courseId: string, reviewId: string) =>
      setCourses((list) =>
        list.map((c) => (c.id === courseId ? { ...c, reviews: c.reviews.filter((r) => r.id !== reviewId) } : c)),
      ),
  };
}

type LocalData = ReturnType<typeof useLocalDataState>;

const LocalDataContext = createContext<LocalData | null>(null);

// 앱 맨 위(_layout.tsx)에서 화면 전체를 감싸요. 탭을 옮겨 다녀도 입력한 값이 남아 있어요.
export function LocalDataProvider({ children }: { children: ReactNode }) {
  const value = useLocalDataState();
  return <LocalDataContext value={value}>{children}</LocalDataContext>;
}

// 화면에서 쓰는 법: const { friends, addFriend } = useLocalData();
export function useLocalData() {
  const value = use(LocalDataContext);
  if (!value) throw new Error('useLocalData는 LocalDataProvider 안에서만 쓸 수 있어요.');
  return value;
}
