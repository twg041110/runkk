/**
 * 코스 고도 (저장한 코스 상세의 "고도 +4m")
 *
 * 서버에 고도 값이 없는 코스는 앱이 Open-Meteo 고도 API(https://open-meteo.com/en/docs/elevation-api)로 계산해요.
 * 키가 필요 없어서 날씨처럼 앱이 바로 불러요 (비상업용 무료).
 * - 경로에서 점을 고르게 100개까지 뽑아 높이를 받고(한 번에 100개까지 물어볼 수 있어요),
 *   앞 점보다 높아진 만큼을 모두 더해요 = "올라가는 높이 합"
 * - 고도 자료가 약 90m 간격이라 평평한 코스는 대략적인 값이에요
 * - 같은 코스는 앱을 끄기 전까지 다시 묻지 않아요
 * 인터넷이 안 되거나 응답이 이상하면 오류를 던져요. 화면에서 잡아서 "-"로 보여 주면 돼요.
 */
import type { LatLng } from '@/utils/geo';

const MAX_POINTS = 100;
const saved = new Map<number, number>(); // 코스 번호 → 계산한 고도

/** 경로에서 처음 · 끝을 포함해 고르게 max개까지 뽑아요 */
export function samplePoints(route: LatLng[], max = MAX_POINTS): LatLng[] {
  if (route.length <= max) return route;
  return Array.from({ length: max }, (_, i) => route[Math.round((i * (route.length - 1)) / (max - 1))]);
}

/** 올라가는 높이 합 (m, 반올림) */
export function gainOf(heights: number[]): number {
  let gain = 0;
  for (let i = 1; i < heights.length; i++) gain += Math.max(heights[i] - heights[i - 1], 0);
  return Math.round(gain);
}

export async function fetchElevationGain(courseId: number, route: LatLng[]): Promise<number> {
  const known = saved.get(courseId);
  if (known !== undefined) return known;
  const pts = samplePoints(route);
  const url =
    'https://api.open-meteo.com/v1/elevation' +
    `?latitude=${pts.map((p) => p.lat.toFixed(5)).join(',')}` +
    `&longitude=${pts.map((p) => p.lng.toFixed(5)).join(',')}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`고도 응답 ${res.status}`);
  const data = await res.json();
  const heights: unknown = data?.elevation;
  if (!Array.isArray(heights) || heights.length !== pts.length || heights.some((h) => typeof h !== 'number')) {
    throw new Error('고도 응답 모양이 달라요');
  }
  const gain = gainOf(heights as number[]);
  saved.set(courseId, gain);
  return gain;
}
