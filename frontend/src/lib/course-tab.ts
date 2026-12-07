/**
 * 코스 추천 탭: 서버 요청 모음 (backend/API.md의 /api/courses)
 *
 * 러닝 시작 > 코스 정하기 화면이 쓰는 lib/courses.ts와 같은 서버 코스를 받아요.
 * 이 탭은 지도 경로 대신 별점 · 후기 · 저장 여부를 보여 줘서, 필요한 값이 달라 파일을 나눴어요.
 *
 * 코스는 두 가지예요: 운영자가 backend의 courses.json에 적어 둔 코스(지도 경로 있음)와,
 * 회원이 이 탭에서 등록한 코스. 등록할 때 "내가 뛴 코스"를 고르면 그 길이 지도 경로로 같이 저장돼요.
 * (경로 없이 등록한 코스는 러닝 시작 > 코스 정하기에는 안 보여요)
 */
import { api } from '@/lib/api';

export type Difficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export const DIFFICULTY_LABEL: Record<Difficulty, string> = { BEGINNER: '초급', INTERMEDIATE: '중급', ADVANCED: '상급' };

/** 목록에 쓰는 코스 (backend CourseService.Summary 중 쓰는 값만) */
export type CourseItem = {
  courseId: number;
  name: string;
  region: string | null;
  startPlace: string | null;
  difficulty: Difficulty;
  distanceKm: number;
  expectedMinutes: number | null;
  loop: boolean; // 출발점으로 돌아오는 코스인지
  features: { type: string; name: string }[]; // 코스 특징 (예: 평지, 가로등)
  avgRating: number; // 후기가 없으면 0
  reviewCount: number;
  weeklyRunners: number; // 이번 주에 이 코스를 달린 사람 수
  saved: boolean; // 내가 저장했는지 (로그인 안 했으면 false)
  mine: boolean; // 내가 등록한 코스인지 (내 코스만 지울 수 있어요)
};

export type CourseReview = {
  reviewId: number;
  member: { nickname: string } | null;
  rating: number;
  content: string | null;
  createdAt: number;
  mine: boolean; // 내가 쓴 후기인지 (내 후기만 지울 수 있어요)
};

/** 상세 시트에서 더 받는 값 */
export type CourseExtra = {
  description: string | null;
  beginnerTip: string | null;
  reviewed: boolean;
  reviews: CourseReview[];
  route: { lat: number; lng: number }[]; // 지도에 그릴 길. 경로 없이 등록한 코스는 빈 목록
};

/** 서버 경로 글자 "[[위도, 경도], ...]" → 점 목록. 비어 있거나 모양이 이상하면 빈 목록 */
function parseRoute(routeData: string | null) {
  try {
    const points = JSON.parse(routeData ?? '[]') as [number, number][];
    return points.filter((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(([lat, lng]) => ({ lat, lng }));
  } catch {
    return [];
  }
}

/** 코스 목록 (한 번에 50개까지) */
export async function fetchCourseItems() {
  const page = await api<{ content: CourseItem[] }>('GET', '/api/courses?size=50');
  return page.content;
}

/** 코스 하나의 설명 · 팁 · 후기 */
export async function fetchCourseExtra(courseId: number): Promise<CourseExtra> {
  const [detail, reviews] = await Promise.all([
    api<{ description: string | null; beginnerTip: string | null; reviewed: boolean; routeData: string | null }>('GET', `/api/courses/${courseId}`),
    api<{ content: (Omit<CourseReview, 'createdAt'> & { createdAt: string })[] }>('GET', `/api/courses/${courseId}/reviews?size=30`),
  ]);
  return {
    description: detail.description,
    beginnerTip: detail.beginnerTip,
    reviewed: detail.reviewed,
    route: parseRoute(detail.routeData),
    reviews: reviews.content.map((r) => ({ ...r, createdAt: new Date(r.createdAt).getTime() })),
  };
}

/** 코스 등록할 때 적는 값 */
export type NewCourse = {
  name: string;
  startPlace: string; // 출발하는 곳
  distanceKm: number;
  difficulty: Difficulty;
  terrain: string; // 길 모양 (평지 · 언덕 ...). 서버에는 코스 특징(SURFACE)으로 저장해요
  loop: boolean; // true면 순환, false면 왕복
  tip: string; // 처음 달리는 사람에게 한마디 (없어도 돼요)
  route?: { lat: number; lng: number }[]; // 내가 뛴 코스를 골랐으면 그 길
  region?: string; // 달린 곳 (동까지)
};

// 서버에 보내는 경로 점 수. 러닝 기록은 점이 수천 개일 수 있어서 고르게 덜어 내요
const MAX_ROUTE_POINTS = 500;

function thinRoute(route: { lat: number; lng: number }[]) {
  if (route.length <= MAX_ROUTE_POINTS) return route;
  const step = (route.length - 1) / (MAX_ROUTE_POINTS - 1);
  // 처음 점과 마지막 점은 꼭 들어가요
  return Array.from({ length: MAX_ROUTE_POINTS }, (_, i) => route[Math.round(i * step)]);
}

/** 코스 등록 (같은 이름이 있으면 서버가 막아요) */
export const addCourse = (form: NewCourse) =>
  api('POST', '/api/courses', {
    name: form.name,
    startPlace: form.startPlace,
    distanceKm: form.distanceKm,
    difficulty: form.difficulty,
    loop: form.loop,
    beginnerTip: form.tip || null,
    features: [{ type: 'SURFACE', name: form.terrain }],
    region: form.region ? form.region.slice(0, 50) : null, // 서버는 50자까지 받아요
    // 서버는 [[위도, 경도], ...] 모양으로 받아요 (courses.json과 같은 모양)
    route: form.route && form.route.length >= 2 ? thinRoute(form.route).map((p) => [p.lat, p.lng]) : null,
  });

/** 내가 등록한 코스 지우기 (후기 · 저장도 같이 지워져요) */
export const removeCourse = (courseId: number) => api('DELETE', `/api/courses/${courseId}`);

/** 저장 / 저장 취소 */
export const setCourseSaved = (courseId: number, saved: boolean) => api(saved ? 'POST' : 'DELETE', `/api/courses/${courseId}/save`);

/** 후기 쓰기 (한 코스에 한 번만. 글은 없어도 돼요) */
export const addCourseReview = (courseId: number, rating: number, content: string) =>
  api('POST', `/api/courses/${courseId}/reviews`, { rating, content: content || null });

export const removeCourseReview = (reviewId: number) => api('DELETE', `/api/courses/reviews/${reviewId}`);
