import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@runkk_real_runs_v1';
const GOAL_KEY = '@runkk_weekly_goal_v1';

export interface RunRecord {
  id: string;
  title: string;
  dateLabel: string; // 예: "12월 1일 (화)"
  isoDate: string;
  distanceKm: number; // 예: 3.24
  durationSec: number; // 예: 1180
  paceSecPerKm: number; // 예: 364 (6'04")
  calories: number;
  courseName?: string;
}

// 초 -> "6'12\"" 포맷 변환
export function formatPace(secPerKm: number): string {
  if (!secPerKm || secPerKm <= 0 || !isFinite(secPerKm)) return '-';
  const mins = Math.floor(secPerKm / 60);
  const secs = Math.round(secPerKm % 60);
  return `${mins}'${secs < 10 ? '0' : ''}${secs}"`;
}

// 초 -> "19:40" 또는 "1:05:12" 포맷 변환
export function formatDuration(totalSec: number): string {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = Math.floor(totalSec % 60);
  if (hrs > 0) {
    return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }
  return `${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

// 전체 러닝 기록 불러오기 (초기값은 빈 배열 [])
export async function getRunRecords(): Promise<RunRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

// 새 러닝 기록 저장하기
export async function addRunRecord(newRun: Omit<RunRecord, 'id' | 'dateLabel' | 'isoDate'>): Promise<RunRecord> {
  const existing = await getRunRecords();
  const now = new Date();
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
  const dateLabel = `${now.getMonth() + 1}월 ${now.getDate()}일 (${weekdays[now.getDay()]})`;

  const record: RunRecord = {
    ...newRun,
    id: `run-${Date.now()}`,
    dateLabel,
    isoDate: now.toISOString(),
  };

  const updated = [record, ...existing];
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return record;
}

// 테스트 초기화가 필요할 때 호출하는 함수
export async function clearAllRunRecords(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEY);
}

// 주간 목표 불러오기 / 저장하기
export async function getWeeklyGoal(): Promise<number> {
  try {
    const val = await AsyncStorage.getItem(GOAL_KEY);
    return val ? Number(val) || 15 : 15;
  } catch {
    return 15;
  }
}

export async function setWeeklyGoalStorage(goalKm: number): Promise<void> {
  await AsyncStorage.setItem(GOAL_KEY, String(goalKm));
}

// 누적 통계 & 레벨 자동 계산
export function calculateRunStats(records: RunRecord[]) {
  const count = records.length;
  const totalDistance = records.reduce((sum, r) => sum + r.distanceKm, 0);
  const totalDurationSec = records.reduce((sum, r) => sum + r.durationSec, 0);

  const avgPaceSec = totalDistance > 0 ? totalDurationSec / totalDistance : 0;
  const avgDistancePerRun = count > 0 ? totalDistance / count : 0;

  let level: '초급' | '중급' | '숙련자' = '초급';
  let levelProgressPercent = Math.min(100, Math.round((avgDistancePerRun / 5) * 100));
  let levelHint = '첫 러닝을 완료하면 평균 거리가 계산돼요';

  if (count > 0) {
    if (avgDistancePerRun >= 10) {
      level = '숙련자';
      levelProgressPercent = 100;
      levelHint = '최고 등급인 숙련자 레벨을 달성했어요!';
    } else if (avgDistancePerRun >= 5) {
      level = '중급';
      levelProgressPercent = Math.min(100, Math.round(((avgDistancePerRun - 5) / 5) * 100));
      const remain = Math.max(0.1, 10 - avgDistancePerRun).toFixed(1);
      levelHint = `평균 ${remain}km만 더 길게 달리면 숙련자가 돼요`;
    } else {
      level = '초급';
      levelProgressPercent = Math.min(100, Math.round((avgDistancePerRun / 5) * 100));
      const remain = Math.max(0.1, 5 - avgDistancePerRun).toFixed(1);
      levelHint = `평균 ${remain}km만 더 길게 달리면 중급이 돼요`;
    }
  }

  return {
    count,
    totalDistanceText: totalDistance.toFixed(1),
    avgPaceText: formatPace(avgPaceSec),
    avgDistanceText: avgDistancePerRun.toFixed(1),
    level,
    levelProgressPercent,
    levelHint,
  };
}