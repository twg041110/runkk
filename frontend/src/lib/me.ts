/**
 * 내 정보 (내 정보 · 프로필 수정 · 주간 목표 화면이 같이 써요)
 *
 * - fetchMe(): 서버의 내 정보 (GET /api/members/me)
 * - updateMe(바꿀 칸): 보낸 칸만 바꿔요 (PATCH /api/members/me)
 * - setProfileNotice / takeProfileNotice: 프로필 수정 · 주간 목표 화면에서 저장하고 돌아갈 때,
 *   내 정보 화면이 띄울 안내 ("프로필을 저장했어요")
 * - setPickedRegion / takePickedRegion: 활동 지역 화면에서 고른 지역을 프로필 수정 화면에 넘겨요
 * 키 · 몸무게는 내 정보(이 주소)에만 들어 있고, 다른 사람이 보는 프로필(MemberDto.Profile)에는 없어요
 */
import { api } from '@/lib/api';

export type Level = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';

export const LEVEL_LABEL: Record<Level, string> = { BEGINNER: '초급', INTERMEDIATE: '중급', ADVANCED: '상급' };

/** 서버 내 정보 (backend MemberDto.Me 중 쓰는 값만) */
export type Me = {
  nickname: string;
  profileImageUrl: string | null; // 프로필 사진 "/uploads/…" (없으면 null = 첫 글자 동그라미)
  bio: string | null;
  region: string | null; // 활동 지역 (예: "서울 마포구")
  heightCm: number | null;
  weightKg: number | null;
  level: Level | null;
  friendCode: string;
  weeklyGoalKm: number | null; // 회원가입 때 정한 주간 목표 (안 정했으면 null)
};

export function fetchMe() {
  return api<Me>('GET', '/api/members/me');
}

/** profileImageUrl에 빈 글자를 보내면 기본 이미지(사진 없음)로 돌아가요 */
export function updateMe(
  changes: Partial<Pick<Me, 'nickname' | 'bio' | 'region' | 'heightCm' | 'weightKg' | 'weeklyGoalKm'> & { profileImageUrl: string }>,
) {
  return api<Me>('PATCH', '/api/members/me', changes);
}

let profileNotice = '';
export function setProfileNotice(message: string) {
  profileNotice = message;
}
/** 안내를 꺼내고 비워요 (한 번만 뜨게) */
export function takeProfileNotice() {
  const message = profileNotice;
  profileNotice = '';
  return message;
}

let pickedRegion: string | null = null;
export function setPickedRegion(region: string) {
  pickedRegion = region;
}
/** 고른 지역을 꺼내고 비워요 (안 골랐으면 null) */
export function takePickedRegion() {
  const region = pickedRegion;
  pickedRegion = null;
  return region;
}
