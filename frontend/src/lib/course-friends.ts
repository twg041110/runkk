/**
 * 이 코스를 달린 친구: 서버 요청 (backend/API.md의 GET /api/courses/{id}/friend-runs)
 * 내 친구가 이 코스로 달린 기록을 친구마다 한 줄로 받아요. 가장 최근에 달린 친구가 먼저 와요.
 */
import { api } from '@/lib/api';

export type CourseFriendRun = {
  memberId: number;
  nickname: string;
  profileImageUrl: string | null;
  runCount: number; // 이 코스를 달린 횟수
  lastRunAt: string; // 가장 최근에 달린 때 "2026-12-05T07:00:00" (한국 시간)
  bestDurationSec: number | null; // 완주한 기록 중 가장 빠른 시간(초). 완주한 적이 없으면 null
  bestPaceSec: number | null; // 그 기록의 평균 페이스 (1km에 걸린 초)
};

export const fetchCourseFriendRuns = (courseId: number) => api<CourseFriendRun[]>('GET', `/api/courses/${courseId}/friend-runs`);
