/**
 * 코스 추천 탭: 서버 요청 모음 (backend/API.md의 /api/courses)
 *
 * 러닝 시작 > 코스 정하기 화면이 쓰는 lib/courses.ts와 같은 서버 코스를 받아요.
 * 이 탭은 지도 경로 대신 별점 · 후기 · 저장 여부를 보여 줘서, 필요한 값이 달라 파일을 나눴어요.
 *
 * 코스는 두 가지예요: 운영자가 backend의 courses.json에 적어 둔 코스(지도 경로 있음)와,
 * 회원이 이 탭에서 등록한 코스(지도 경로 없음. 그래서 러닝 시작 > 코스 정하기에는 안 보여요).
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
export type CourseExtra = { description: string | null; beginnerTip: string | null; reviewed: boolean; reviews: CourseReview[] };

/** 코스 목록 (한 번에 50개까지) */
export async function fetchCourseItems() {
  const page = await api<{ content: CourseItem[] }>('GET', '/api/courses?size=50');
  return page.content;
}

/** 코스 하나의 설명 · 팁 · 후기 */
export async function fetchCourseExtra(courseId: number): Promise<CourseExtra> {
  const [detail, reviews] = await Promise.all([
    api<{ description: string | null; beginnerTip: string | null; reviewed: boolean }>('GET', `/api/courses/${courseId}`),
    api<{ content: (Omit<CourseReview, 'createdAt'> & { createdAt: string })[] }>('GET', `/api/courses/${courseId}/reviews?size=30`),
  ]);
  return {
    description: detail.description,
    beginnerTip: detail.beginnerTip,
    reviewed: detail.reviewed,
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
};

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
  });

/** 내가 등록한 코스 지우기 (후기 · 저장도 같이 지워져요) */
export const removeCourse = (courseId: number) => api('DELETE', `/api/courses/${courseId}`);

/** 저장 / 저장 취소 */
export const setCourseSaved = (courseId: number, saved: boolean) => api(saved ? 'POST' : 'DELETE', `/api/courses/${courseId}/save`);

/** 후기 쓰기 (한 코스에 한 번만. 글은 없어도 돼요) */
export const addCourseReview = (courseId: number, rating: number, content: string) =>
  api('POST', `/api/courses/${courseId}/reviews`, { rating, content: content || null });

export const removeCourseReview = (reviewId: number) => api('DELETE', `/api/courses/reviews/${reviewId}`);
