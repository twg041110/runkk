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
};

/** 달리는 중 내 위치 올리기 */
export const sendMyLocation = (point: { lat: number; lng: number }) => api('PUT', '/api/live-location', { lat: point.lat, lng: point.lng });

/** 달리기가 끝나면 내 위치 지우기 */
export const clearMyLocation = () => api('DELETE', '/api/live-location');

/** 지금 달리는 중인 내 친구들 (위치 공개를 켠 친구만) */
export const fetchFriendLocations = () => api<FriendLocation[]>('GET', '/api/live-location/friends');
