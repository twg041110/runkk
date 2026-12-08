/**
 * 달리는 중 친구 위치: 서버 요청 모음 (backend/API.md의 /api/live-location)
 *
 * - 내 위치는 설정 "달리는 중 친구에게 내 위치 보이기"를 켠 사람만 올려요 (기본은 꺼짐)
 * - 서버는 마지막 위치 하나만 가지고 있고, 2분 동안 새 위치가 없으면 친구에게 보여 주지 않아요
 * - 달리기가 끝나면 지워요
 */
import { api } from '@/lib/api';

/** 지도에 그릴 친구 한 명 */
export type FriendLocation = {
  memberId: number;
  nickname: string;
  profileImageUrl: string | null;
  lat: number;
  lng: number;
  /** 이번 달리기에서 지금까지 달린 거리(m) · 시간(초). 서버나 친구 앱이 예전 것이면 없어요 */
  distanceM?: number | null;
  elapsedSec?: number | null;
};

/** 달리는 중 내 위치 올리기. 지금까지 달린 거리 · 시간도 같이 올려서 친구가 마커를 누르면 볼 수 있어요 */
export const sendMyLocation = (point: { lat: number; lng: number }, run?: { distanceM: number; elapsedSec: number }) =>
  api('PUT', '/api/live-location', {
    lat: point.lat,
    lng: point.lng,
    distanceM: run ? Math.round(run.distanceM) : undefined,
    elapsedSec: run ? Math.round(run.elapsedSec) : undefined,
  });

/** 달리기가 끝나면 내 위치 지우기 */
export const clearMyLocation = () => api('DELETE', '/api/live-location');

/** 지금 달리는 중인 내 친구들 (위치 공개를 켠 친구만) */
export const fetchFriendLocations = () => api<FriendLocation[]>('GET', '/api/live-location/friends');

/**
 * 친구가 지금까지 달린 기록을 한 줄로: "1.2km · 7:00 · 5'50\"/km"
 * 거리 · 시간을 모르면(예전 앱) 빈 글자를 돌려줘요. 100m도 안 달렸으면 페이스는 빼요 (숫자가 너무 튀어서)
 */
export function runInfoLabel(f: Pick<FriendLocation, 'distanceM' | 'elapsedSec'>) {
  if (f.distanceM == null || f.elapsedSec == null) return '';
  const km = f.distanceM / 1000;
  const time = `${Math.floor(f.elapsedSec / 60)}:${String(f.elapsedSec % 60).padStart(2, '0')}`;
  const parts = [`${km.toFixed(2)}km`, time];
  if (f.distanceM >= 100) {
    const pace = Math.round(f.elapsedSec / km); // 1km에 걸리는 초
    parts.push(`${Math.floor(pace / 60)}'${String(pace % 60).padStart(2, '0')}"/km`);
  }
  return parts.join(' · ');
}

/**
 * 마커 말풍선에 칸으로 나눠 보여 줄 값: 거리 · 시간 · 페이스
 * 거리 · 시간을 모르면(예전 앱) null. 100m도 안 달렸으면 페이스는 "-"
 */
export function runInfoParts(f: Pick<FriendLocation, 'distanceM' | 'elapsedSec'>) {
  if (f.distanceM == null || f.elapsedSec == null) return null;
  const km = f.distanceM / 1000;
  const pace = f.distanceM >= 100 ? Math.round(f.elapsedSec / km) : null; // 1km에 걸리는 초
  return {
    distance: km.toFixed(2),
    time: `${Math.floor(f.elapsedSec / 60)}:${String(f.elapsedSec % 60).padStart(2, '0')}`,
    pace: pace == null ? '-' : `${Math.floor(pace / 60)}'${String(pace % 60).padStart(2, '0')}"`,
  };
}
