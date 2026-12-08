/**
 * AI 코스 추천 (코스 추천 탭 맨 위 카드)
 *
 * 서버: GET /api/courses/ai-picks (로그인한 사람만)
 * 서버가 내 최근 4주 기록과 코스 목록을 Google Gemini에 보내서, 나에게 맞는 코스 3개와 이유 한 줄을 받아 와요.
 * - source "AI": Gemini가 고른 것
 * - source "BASIC": Gemini가 바쁘거나 실패해서 서버가 거리 · 지역 · 별점으로 고른 것
 * 같은 날 기록이 그대로면 서버가 아까 결과를 다시 줘요 (Gemini를 다시 부르지 않음).
 * Gemini가 고르는 데 10초쯤 걸릴 수 있어요.
 */
import { api } from '@/lib/api';
import type { Difficulty } from '@/lib/course-tab';

export type AiPick = {
  course: { courseId: number; name: string; distanceKm: number; difficulty: Difficulty | null };
  reason: string;
};

export type AiPicks = { source: 'AI' | 'BASIC'; picks: AiPick[] };

export function fetchAiPicks() {
  return api<AiPicks>('GET', '/api/courses/ai-picks');
}
