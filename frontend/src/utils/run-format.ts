/**
 * 러닝 숫자를 화면에 보여 줄 모양으로 바꾸는 함수들
 *
 * 저장은 항상 미터(m) · 초(s) 단위로 하고, 화면에 보일 때만 km/mi, 분:초로 바꿔요.
 * 거리 단위(km/mi)는 설정 → 거리 단위에서 고른 값을 따라요.
 */
const KM_PER_MILE = 1.609344;

export type DistanceUnit = 'km' | 'mi';

/** 미터 → 고른 단위의 거리 숫자 (예: 2120m → "2.12") */
export function formatDistance(meters: number, unit: DistanceUnit) {
  const km = meters / 1000;
  return (unit === 'mi' ? km / KM_PER_MILE : km).toFixed(2);
}

/** 초 → "12:43" (1시간이 넘으면 "1:02:03") */
export function formatDuration(totalSec: number) {
  const sec = Math.floor(totalSec);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/**
 * 평균 페이스 → 6'00" (1km 또는 1mi를 가는 데 걸린 시간)
 * 너무 조금 달렸으면(10m 미만) 숫자가 튀어서 -'--"로 보여 줘요.
 */
export function formatPace(meters: number, totalSec: number, unit: DistanceUnit) {
  if (meters < 10 || totalSec <= 0) return `-'--"`;
  const unitMeters = unit === 'mi' ? KM_PER_MILE * 1000 : 1000;
  const secPerUnit = Math.round(totalSec / (meters / unitMeters));
  if (secPerUnit >= 100 * 60) return `-'--"`; // 100분이 넘는 페이스는 걷기보다 느려서 표시하지 않아요
  const m = Math.floor(secPerUnit / 60);
  const s = String(secPerUnit % 60).padStart(2, '0');
  return `${m}'${s}"`;
}

/** 서버가 받는 시각 모양: 폰 시간 그대로 "2026-10-02T07:12:05" (서버도 한국 시간이에요) */
export function toServerTime(date: Date) {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`;
}

// 칼로리 계산에 쓰는 몸무게. 프로필에 몸무게를 적은 사람은 그 값, 안 적었거나 계정 없이 들어왔으면 65kg
const DEFAULT_WEIGHT_KG = 65;
let runnerWeightKg = DEFAULT_WEIGHT_KG;

/** 내 몸무게를 알려 둬요 (러닝 화면이 서버 내 정보를 받아서 넣어요). null이면 기본 65kg */
export function setRunnerWeight(weightKg: number | null) {
  runnerWeightKg = weightKg && weightKg > 0 ? weightKg : DEFAULT_WEIGHT_KG;
}

/**
 * 소모 칼로리 (대략값): 1km 달릴 때마다 몸무게(kg) × 1.036 kcal
 * 서버도 기록을 저장할 때 같은 식(프로필 몸무게, 없으면 65kg)으로 계산해요
 */
export function estimateCalories(meters: number, weightKg = runnerWeightKg) {
  return Math.round((meters / 1000) * weightKg * 1.036);
}

// ───────── 목표 러닝에서 쓰는 글자 ─────────

/** 초 → "30분", "1시간 5분", "21분 45초", "12초" (한글로 읽기 쉬운 시간) */
export function formatKoreanDuration(totalSec: number) {
  const sec = Math.round(totalSec);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const parts = [h > 0 && `${h}시간`, m > 0 && `${m}분`, s > 0 && `${s}초`].filter(Boolean);
  return parts.length > 0 ? parts.join(' ') : '0초';
}

/** 목표 거리 → "5.0km" (하프 21097.5m → "21.1km") */
export function formatGoalKm(meters: number) {
  return `${(meters / 1000).toFixed(1)}km`;
}

/** 목표 거리를 짧게 → "5km" (딱 떨어지지 않으면 "21.1km") */
export function formatGoalKmShort(meters: number) {
  return meters % 1000 === 0 ? `${meters / 1000}km` : formatGoalKm(meters);
}

/** 목표 페이스(1km당 초) → 6'00" */
export function formatPaceSec(secPerKm: number) {
  const sec = Math.round(secPerKm);
  return `${Math.floor(sec / 60)}'${String(sec % 60).padStart(2, '0')}"`;
}

/** 목표 → "목표 5.0km", "목표 30분", "목표 5.0km · 30분" (러닝 중 · 결과 화면 오른쪽 위) */
export function formatGoalLabel(goal: { distanceM: number | null; timeSec: number | null }) {
  const parts = [goal.distanceM && formatGoalKm(goal.distanceM), goal.timeSec && formatKoreanDuration(goal.timeSec)];
  return `목표 ${parts.filter(Boolean).join(' · ')}`;
}
