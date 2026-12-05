/**
 * 구간 기록 (내 러닝 기록 상세의 "구간 기록" · "최고 페이스")
 *
 * 지나온 길의 점마다 그 점을 지난 시각이 있어서, 1km를 넘는 순간의 시각을 찾아 구간마다 걸린 시간을 계산해요.
 * - 1km, 2km, ... : 그 1km를 달리는 데 걸린 시간 (= 그 구간의 페이스)
 * - 마지막 남은 거리(예: 0.4km): 그만큼 달리는 데 걸린 시간
 * 1km를 넘는 순간은 두 점 사이에 있어서, 두 점 사이를 같은 빠르기로 달렸다고 보고 나눠요.
 * 시각이 없는 기록(계정 없이 달린 폰 기록)이면 빈 목록이에요.
 */
import { distanceBetween } from '@/utils/geo';

export type Split = { km: number; sec: number }; // km: 이 구간 거리(1 또는 마지막 남은 거리), sec: 걸린 시간

type TimedPoint = { lat: number; lng: number; at: number | null };

export function computeSplits(route: TimedPoint[]): Split[] {
  const points = route.filter((p): p is TimedPoint & { at: number } => p.at !== null);
  if (points.length < 2) return [];

  const splits: Split[] = [];
  let walkedM = 0; // 지금까지 달린 거리
  let splitStartAt = points[0].at; // 이번 구간을 시작한 시각
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const step = distanceBetween(a, b);
    // 이 두 점 사이에서 1km 칸을 넘으면, 넘는 순간의 시각으로 구간을 끊어요 (한 번에 여러 칸을 넘을 수도 있어요)
    while (step > 0 && walkedM + step >= (splits.length + 1) * 1000) {
      const t = ((splits.length + 1) * 1000 - walkedM) / step; // 두 점 사이 어디쯤에서 넘었는지 (0 ~ 1)
      const crossAt = a.at + (b.at - a.at) * t;
      splits.push({ km: 1, sec: (crossAt - splitStartAt) / 1000 });
      splitStartAt = crossAt;
    }
    walkedM += step;
  }
  // 마지막 남은 거리 (10m도 안 되면 빼요)
  const restM = walkedM - splits.length * 1000;
  if (restM >= 10) splits.push({ km: Math.round(restM / 100) / 10, sec: (points[points.length - 1].at - splitStartAt) / 1000 });
  return splits;
}

/** 최고 페이스: 1km 구간 중 가장 빠른 구간의 시간(초). 1km를 못 달렸으면 null */
export function bestPaceSec(splits: Split[]) {
  const full = splits.filter((s) => s.km === 1);
  return full.length > 0 ? Math.min(...full.map((s) => s.sec)) : null;
}
