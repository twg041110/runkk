/**
 * 러닝 코스: 서버(GET /api/courses, /api/courses/{id})에서 받아서 앱에서 쓰기 좋은 모양(Course)으로 바꿔요.
 *
 * 코스를 추가하려면 backend/src/main/resources/courses.json에 한 칸 더 쓰고 main에 합치면 돼요.
 * 서버가 켜질 때 들어가고, 앱은 다음에 코스 목록을 열 때 바로 보여 줘요 (앱은 고칠 필요 없어요).
 *
 * 서버 값 → 앱 값
 * - routeData("[[위도, 경도], ...]" 글자) → route
 * - 왕복 / 순환: 서버 loop 값이 아니라 경로 모양으로 정해요. 갔다가 같은 길로 그대로 돌아오면(앞뒤가 대칭) 왕복,
 *   출발점으로 돌아오기만 하면 순환, 출발점으로 안 돌아오는 코스는 배지 없음(null)
 * - 특징 · 초보 팁 · 고도 · 별점 · 저장 여부는 저장한 코스 화면(saved-courses/)에서 써요
 * - difficulty(BEGINNER 등) → 초급 · 중급 · 상급
 * - recommendedMonth("4,5,9,10") → 이번 달이 들어 있으면 "추천" 배지
 */
import { api } from '@/lib/api';
import { routeLength, type LatLng } from '@/utils/geo';

export type Course = {
  id: number; // 서버 코스 번호 (기록 저장 때 courseId로 보내요)
  name: string;
  place: string; // 출발하는 곳 (상세 화면 이름 아래)
  level: '초급' | '중급' | '상급';
  shape: '순환' | '왕복' | null; // 상세 지도 왼쪽 위 배지 (null이면 안 보여요)
  recommended: boolean; // "추천" 배지 (이번 달이 추천 달인 코스)
  route: LatLng[];
  distanceM: number; // 경로를 따라 잰 길이 (완주 판단에 써요)
  minutes: number; // 예상 시간
  region: string; // "서울 강동구"
  features: string[]; // 코스 특징 ("편의점", "한강뷰")
  tip: string; // 초보 팁 (상세에만 있어요. 목록에서는 '')
  elevationM: number | null; // 고도 차이 (모르면 null)
  rating: number; // 별점 평균
  reviewCount: number;
  saved: boolean; // 내가 저장했는지 (로그인 안 했으면 false)
  description: string; // 코스 설명 (상세에만 있어요. 없으면 '')
  mine: boolean; // 내가 등록한 코스인지 (내 코스만 지울 수 있어요)
  reviewed: boolean; // 내가 이미 후기를 썼는지 (상세에만 있어요)
};

/** 서버가 주는 코스 (목록 · 상세 공통으로 쓰는 값만) */
type ServerCourse = {
  courseId: number;
  name: string;
  startPlace: string | null;
  difficulty: 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
  distanceKm: number;
  expectedMinutes: number | null;
  routeData: string | null;
  recommendedMonth: string | null;
  region: string | null;
  features: { type: string; name: string }[];
  beginnerTip?: string | null; // 상세에만 있어요
  description?: string | null; // 상세에만 있어요
  reviewed?: boolean; // 상세에만 있어요
  mine?: boolean;
  elevationM: number | null;
  avgRating: number;
  reviewCount: number;
  saved: boolean;
};

const LEVEL = { BEGINNER: '초급', INTERMEDIATE: '중급', ADVANCED: '상급' } as const;

/** 경로가 출발점으로 돌아오는지 (첫 점 = 마지막 점) */
function returnsToStart(route: LatLng[]) {
  const first = route[0];
  const last = route[route.length - 1];
  return first.lat === last.lat && first.lng === last.lng;
}

/** 경로가 갔다가 같은 길로 돌아오는지 (앞에서 i번째 점 = 뒤에서 i번째 점) */
function isOutAndBack(route: LatLng[]) {
  return route.length >= 3 && route.every((p, i) => {
    const q = route[route.length - 1 - i];
    return p.lat === q.lat && p.lng === q.lng;
  });
}

/**
 * 서버 코스 → 앱 코스. 경로가 없거나 이상하면 null (화면에서 빼요).
 * needRoute = false면 경로 없이 등록한 코스도 받아요 (route는 빈 목록. 코스 상세 화면이 지도 · 달리기 버튼을 숨겨요)
 */
function toCourse(c: ServerCourse, needRoute = true): Course | null {
  let route: LatLng[];
  try {
    route = (JSON.parse(c.routeData ?? '[]') as [number, number][]).map(([lat, lng]) => ({ lat, lng }));
  } catch {
    route = [];
  }
  if (route.length < 2) {
    if (needRoute) return null;
    route = [];
  }
  const thisMonth = new Date().getMonth() + 1;
  return {
    id: c.courseId,
    name: c.name,
    place: c.startPlace ?? '',
    level: LEVEL[c.difficulty] ?? '초급',
    shape: route.length < 2 || !returnsToStart(route) ? null : isOutAndBack(route) ? '왕복' : '순환',
    recommended: (c.recommendedMonth ?? '').split(',').map(Number).includes(thisMonth),
    route,
    // 서버 distanceKm(예: 3.18)는 반올림한 값이라, 경로를 그대로 다 달려도 몇 m 모자랄 수 있어요. 경로로 직접 재요
    distanceM: route.length >= 2 ? routeLength(route) : Math.round(Number(c.distanceKm) * 1000),
    minutes: c.expectedMinutes ?? Math.round(Number(c.distanceKm) * 6), // 없으면 1km에 6분으로 계산
    region: c.region ?? '',
    features: (c.features ?? []).map((f) => f.name),
    tip: c.beginnerTip ?? '',
    elevationM: c.elevationM,
    rating: Number(c.avgRating) || 0,
    reviewCount: c.reviewCount ?? 0,
    saved: c.saved,
    description: c.description ?? '',
    mine: c.mine ?? false,
    reviewed: c.reviewed ?? false,
  };
}

/** 코스 목록 (한 번에 50개까지. 코스가 그보다 많아지면 "더 보기"를 만들어야 해요) */
export async function fetchCourses() {
  const page = await api<{ content: ServerCourse[] }>('GET', '/api/courses?size=50');
  return page.content.map((c) => toCourse(c)).filter((c): c is Course => c !== null);
}

/** 코스 하나 (상세 · 목표 시간 화면) */
export async function fetchCourse(id: number) {
  return toCourse(await api<ServerCourse>('GET', `/api/courses/${id}`));
}

/** 코스 하나, 경로 없이 등록한 코스도 받아요 (코스 상세 · 코스 후기 화면) */
export async function fetchCourseInfo(id: number) {
  return toCourse(await api<ServerCourse>('GET', `/api/courses/${id}`), false);
}

// 코스 상세에서 코스를 지우고 돌아갈 때, 코스 추천 탭이 띄울 안내 ("… 코스를 지웠어요")
let courseNotice = '';
export function setCourseNotice(message: string) {
  courseNotice = message;
}
/** 안내를 꺼내고 비워요 (한 번만 뜨게) */
export function takeCourseNotice() {
  const message = courseNotice;
  courseNotice = '';
  return message;
}

// ───────── 저장한 코스 (내 정보 → 저장한 코스) ─────────

/** 내가 저장한 코스 (최근에 저장한 것부터, 50개까지) */
export async function fetchSavedCourses() {
  const page = await api<{ content: ServerCourse[] }>('GET', '/api/courses/saved?size=50');
  return page.content.map((c) => toCourse(c)).filter((c): c is Course => c !== null);
}

/** 코스 저장하기(true) · 저장 취소(false) */
export function saveCourse(courseId: number, save: boolean) {
  return api(save ? 'POST' : 'DELETE', `/api/courses/${courseId}/save`);
}

/** 코스 후기 (저장한 코스 상세 아래 2개만) */
export type CourseReview = {
  reviewId: number;
  member: { nickname: string };
  rating: number;
  content: string | null;
  createdAt: string;
  mine?: boolean; // 내가 쓴 후기인지 (내 후기에는 신고 버튼을 안 보여 줘요)
};

export async function fetchCourseReviews(courseId: number, size = 2) {
  return (await api<{ content: CourseReview[] }>('GET', `/api/courses/${courseId}/reviews?size=${size}`)).content;
}

/** 코스 후기 전부 (코스 후기 화면). 서버가 한 번에 50개까지 주니까 끝날 때까지 이어 받아요 (최신순) */
export async function fetchAllCourseReviews(courseId: number) {
  const all: CourseReview[] = [];
  for (let page = 0; ; page++) {
    const res = await api<{ content: CourseReview[]; hasNext: boolean }>('GET', `/api/courses/${courseId}/reviews?page=${page}&size=50`);
    all.push(...res.content);
    if (!res.hasNext) return all;
  }
}

// ───────── 코스 후기 (POST /api/courses/{id}/reviews) ─────────

/** 별점 아래 설명 (1 ~ 5점) */
export const RATING_LABELS = ['', '별로였어요', '아쉬웠어요', '보통이에요', '좋았어요', '최고예요'];

/** "어떤 점이 좋았나요?" 고르기. key는 서버 값(CourseReview.GoodPoint), label은 화면 글자 (Figma 순서) */
export const GOOD_POINTS = [
  { key: 'LIGHTS', label: '가로등이 많아요' },
  { key: 'FLAT', label: '평지라 편해요' },
  { key: 'RESTROOM', label: '화장실이 가까워요' },
  { key: 'SCENERY', label: '경치가 좋아요' },
  { key: 'QUIET', label: '사람이 적어요' },
  { key: 'WATER', label: '급수대가 있어요' },
] as const;

export type GoodPoint = (typeof GOOD_POINTS)[number]['key'];

/** 후기 보내기. 글 · 좋았던 점은 없어도 돼요 (별점만 남기기). 한 코스에 한 번만 쓸 수 있어요 (두 번째는 서버가 거절) */
export function sendCourseReview(courseId: number, review: { rating: number; content?: string; goodPoints?: GoodPoint[] }) {
  return api('POST', `/api/courses/${courseId}/reviews`, review);
}

/** 내가 이 코스에 후기를 썼는지 (코스 상세의 reviewed) */
export async function fetchCourseReviewed(courseId: number) {
  const detail = await api<{ reviewed: boolean }>('GET', `/api/courses/${courseId}`);
  return detail.reviewed;
}
