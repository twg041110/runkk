/**
 * 러닝 음성 안내 문장 만들기 (화면과 상관없는 계산만 있어요)
 *
 * 1km(거리 단위가 마일이면 1마일)를 새로 넘을 때마다 이렇게 말해요:
 *   "5킬로미터 통과. 시간 31분 10초, 평균 페이스 6분 14초."
 * - 시간: 시작부터 달린 시간 (일시정지한 동안은 빼요)
 * - 평균 페이스: 처음부터 지금까지 1km(1마일)에 걸린 평균 시간
 * 실제로 말하는 부품은 components/run/voice-guide.tsx 예요.
 */
export type DistanceUnit = 'km' | 'mi';

export const UNIT_M: Record<DistanceUnit, number> = { km: 1000, mi: 1609.344 };
const UNIT_WORD: Record<DistanceUnit, string> = { km: '킬로미터', mi: '마일' };

/** 지금까지 다 달린 단위 수 (0.99km → 0, 1.01km → 1) */
export function unitsDone(distanceM: number, unit: DistanceUnit): number {
  return Math.floor(distanceM / UNIT_M[unit] + 1e-9);
}

/** 초 → 소리 내서 읽을 글자: 3725 → "1시간 2분 5초", 60 → "1분", 45 → "45초" */
export function spokenTime(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const parts = [h > 0 && `${h}시간`, m > 0 && `${m}분`, (s > 0 || sec === 0) && `${s}초`].filter(Boolean);
  return parts.join(' ');
}

/** "5킬로미터 통과. 시간 31분 10초, 평균 페이스 6분 14초." */
export function voiceMessage(units: number, elapsedSec: number, distanceM: number, unit: DistanceUnit): string {
  const pace = distanceM > 0 ? elapsedSec / (distanceM / UNIT_M[unit]) : 0;
  return `${units}${UNIT_WORD[unit]} 통과. 시간 ${spokenTime(elapsedSec)}, 평균 페이스 ${spokenTime(pace)}.`;
}
