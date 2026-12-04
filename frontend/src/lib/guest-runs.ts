/**
 * 계정 없이 달린 기록을 내 계정(서버)으로 옮기기
 *
 * 계정 없이 시작한 사람의 러닝 기록은 폰에 저장돼요 (utils/runStorage.ts, 결과 화면의 "완료").
 * 회원가입 · 로그인하면 components/common/guest-runs-move.tsx가 "옮길까요?"를 물어보고 moveGuestRuns()를 불러요.
 *
 * - 기록을 하나씩 서버에 올리고(POST /api/runs), 올린 기록은 바로 폰에서 지워요.
 *   그래서 중간에 실패해도 이미 올린 기록이 다음에 또 올라가지 않아요 (남은 것만 다음에 다시 물어봐요).
 * - 달린 날짜는 원래 날짜 그대로 들어가요. 페이스 · 칼로리 · 달성률은 서버가 다시 계산해요 (코스 러닝 달성률만 앱 값 그대로).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import { api } from '@/lib/api';
import { toServerTime } from '@/utils/run-format';
import { getRunRecords, STORAGE_KEYS, type RunRecord } from '@/utils/runStorage';

/** 폰 기록 하나를 서버가 받는 모양으로 */
function toServerRun(r: RunRecord) {
  return {
    runType: r.runType ?? 'FREE', // 예전 기록처럼 종류가 없으면 바로 러닝으로
    goalType: r.goalType ?? 'NONE',
    goalValue: r.goalValue ?? null,
    distanceKm: Number(r.distanceKm) || 0,
    durationSec: Math.max(1, Math.round(Number(r.durationSec) || 0)), // 서버는 1초 이상만 받아요
    startedAt: toServerTime(new Date(r.date)),
    courseId: r.courseId,
    completionRate: r.completionRate, // 코스 러닝 달성률은 앱이 계산한 값을 그대로 (서버가 다시 계산하지 않아요)
    routePoints: (r.route ?? []).map((p) => ({ lat: p.latitude, lng: p.longitude })),
  };
}

/** 올린 기록 하나를 폰에서 지워요 */
async function removeFromPhone(id: string) {
  const left = (await getRunRecords()).filter((r) => r.id !== id);
  await AsyncStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(left));
}

/**
 * 폰 기록을 모두 서버로 옮겨요. 옮긴 개수와 남은 개수를 돌려줘요.
 * 하나라도 실패하면 거기서 멈춰요 (서버 연결이 끊긴 경우 등). 남은 기록은 폰에 그대로 있어요.
 */
export async function moveGuestRuns(): Promise<{ moved: number; left: number }> {
  const records = await getRunRecords();
  let moved = 0;
  for (const r of records) {
    try {
      await api('POST', '/api/runs', toServerRun(r));
    } catch {
      break;
    }
    await removeFromPhone(r.id);
    moved += 1;
  }
  return { moved, left: records.length - moved };
}
